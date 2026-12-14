-- Migration #34: Server-side Paginated Public Classes RPC with Batched Slots
-- Execution order: Runs strictly after 20261213180000_allow_reapply_withdrawn_application.sql.
-- Historical invariant: Migrations #1-#33 remain untouched.
--
-- Purpose:
--   1. Add partial composite index tuition_requests_public_board_idx for fast open-board sorting.
--   2. Add immutable literal subject/area normalization helpers matching backend schemas.
--   3. Add SECURITY INVOKER RPC public.list_public_classes(...) that enforces existing RLS,
--      preserves direct-booking visibility/expiration/accepted-exclusion/pinning, literal-matches
--      subject & area filters, deterministically orders & paginates in SQL, preserves total count
--      even on empty/out-of-range pages, and batches availability_slots for the current page only.

-- ============================================================================
-- 1. Partial Index for Open Public Class Board Ordering
-- ============================================================================
create index if not exists tuition_requests_public_board_idx
  on public.tuition_requests (created_at desc, id desc)
  where status = 'available'
    and needs_spec_review = false
    and recruitment_paused_at is null;

-- ============================================================================
-- 2. Immutable Subject & Area Normalization Helpers (Parity with Python Schemas)
-- ============================================================================
create or replace function public.normalize_class_subject(p_raw text) returns text
language sql
immutable
set search_path = ''
as $$
  select case lower(btrim(regexp_replace(coalesce(p_raw, ''), '\s+', ' ', 'g')))
    when 'toán' then 'toán'
    when 'toán học' then 'toán'
    when 'ngữ văn' then 'ngữ văn'
    when 'văn' then 'ngữ văn'
    when 'tiếng anh' then 'tiếng anh'
    when 'anh văn' then 'tiếng anh'
    when 'vật lý' then 'vật lý'
    when 'lý' then 'vật lý'
    when 'hóa học' then 'hóa học'
    when 'hóa' then 'hóa học'
    when 'sinh học' then 'sinh học'
    when 'tin học' then 'tin học'
    else lower(btrim(regexp_replace(coalesce(p_raw, ''), '\s+', ' ', 'g')))
  end;
$$;

revoke all on function public.normalize_class_subject(text) from public;
grant execute on function public.normalize_class_subject(text) to anon, authenticated, service_role;

create or replace function public.normalize_class_area(p_raw text) returns text
language sql
immutable
set search_path = ''
as $$
  select case lower(btrim(regexp_replace(coalesce(p_raw, ''), '\s+', ' ', 'g')))
    when 'tp. thủ đức' then 'thủ đức'
    when 'tp thủ đức' then 'thủ đức'
    when 'thành phố thủ đức' then 'thủ đức'
    when 'thủ đức' then 'thủ đức'
    else lower(btrim(regexp_replace(coalesce(p_raw, ''), '\s+', ' ', 'g')))
  end;
$$;

revoke all on function public.normalize_class_area(text) from public;
grant execute on function public.normalize_class_area(text) to anon, authenticated, service_role;

-- ============================================================================
-- 3. SECURITY INVOKER Paginated RPC: public.list_public_classes(...)
-- ============================================================================
create or replace function public.list_public_classes(
  p_subject text default null,
  p_grade text default null,
  p_area text default null,
  p_schedule_type text default null,
  p_min_budget_vnd numeric default null,
  p_max_budget_vnd numeric default null,
  p_price_unit text default null,
  p_page integer default 1,
  p_page_size integer default 12
) returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := case when current_user = 'anon' then null else auth.uid() end;
  v_now timestamptz := now();
  v_viewer_profile_id uuid := null;
  v_excluded_direct_ids uuid[] := '{}'::uuid[];
  v_grade text := nullif(btrim(coalesce(p_grade, '')), '');
  v_schedule_type text := nullif(btrim(coalesce(p_schedule_type, '')), '');
  v_effective_unit text := nullif(btrim(coalesce(p_price_unit, '')), '');
  v_subject_needle text := public.normalize_class_subject(p_subject);
  v_area_needle text := public.normalize_class_area(p_area);
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_page_size integer := least(greatest(coalesce(p_page_size, 12), 1), 50);
  v_offset bigint;
  v_result jsonb;
begin
  if p_min_budget_vnd is not null
     and p_max_budget_vnd is not null
     and p_min_budget_vnd > p_max_budget_vnd then
    raise exception 'Minimum budget cannot exceed maximum budget';
  end if;

  if v_effective_unit is null and (p_min_budget_vnd is not null or p_max_budget_vnd is not null) then
    v_effective_unit := 'session';
  end if;

  v_offset := (v_page::bigint - 1) * v_page_size::bigint;

  -- Only touch authenticated-scoped tables when caller has an authenticated session.
  if v_uid is not null then
    select tp.id
      into v_viewer_profile_id
    from public.profiles p
    join public.tutor_profiles tp on tp.account_id = p.id
    where p.id = v_uid
      and p.is_tutor = true
      and tp.verification_status = 'verified'
    limit 1;

    if v_viewer_profile_id is not null then
      select coalesce(array_agg(ca.request_id), '{}'::uuid[])
        into v_excluded_direct_ids
      from public.class_applications ca
      join public.tuition_requests tr on tr.id = ca.request_id
      where ca.tutor_id = v_uid
        and ca.status in ('selected', 'trial_scheduled', 'assigned')
        and tr.is_direct_booking = true
        and tr.preferred_tutor_profile_id = v_viewer_profile_id;
    end if;
  end if;

  with filtered as (
    select
      r.id,
      (
        v_viewer_profile_id is not null
        and r.is_direct_booking = true
        and r.preferred_tutor_profile_id = v_viewer_profile_id
        and r.user_id <> v_uid
      ) as is_targeted_for_viewer,
      r.created_at
    from public.tuition_requests r
    where r.status = 'available'
      and r.needs_spec_review = false
      and r.recruitment_paused_at is null
      and (
        r.is_direct_booking = false
        or (
          v_viewer_profile_id is not null
          and r.is_direct_booking = true
          and r.preferred_tutor_profile_id = v_viewer_profile_id
          and r.user_id <> v_uid
          and (r.direct_booking_expires_at is null or r.direct_booking_expires_at > v_now)
          and not (r.id = any(v_excluded_direct_ids))
        )
      )
      and (v_grade is null or r.grade = v_grade)
      and (v_schedule_type is null or r.schedule_type = v_schedule_type)
      and (v_effective_unit is null or r.price_unit = v_effective_unit)
      and (p_min_budget_vnd is null or r.budget >= p_min_budget_vnd)
      and (p_max_budget_vnd is null or r.budget <= p_max_budget_vnd)
      and (
        v_subject_needle = ''
        or exists (
          select 1
          from unnest(array[r.subject] || coalesce(r.additional_subjects, '{}'::text[])) as subj(val)
          where subj.val <> ''
            and (
              strpos(public.normalize_class_subject(subj.val), v_subject_needle) > 0
              or strpos(lower(subj.val), v_subject_needle) > 0
            )
        )
      )
      and (
        v_area_needle = ''
        or (v_area_needle = 'online' and r.learning_mode = 'online')
        or (
          v_area_needle <> 'online'
          and (
            (coalesce(r.district, '') <> '' and strpos(public.normalize_class_area(r.district), v_area_needle) > 0)
            or (coalesce(r.public_area, '') <> '' and strpos(public.normalize_class_area(r.public_area), v_area_needle) > 0)
            or (coalesce(r.public_street, '') <> '' and strpos(public.normalize_class_area(r.public_street), v_area_needle) > 0)
          )
        )
      )
  ),
  total_cte as (
    select count(*)::bigint as total
    from filtered
  ),
  paged as (
    select f.id, f.is_targeted_for_viewer, f.created_at
    from filtered f
    order by f.is_targeted_for_viewer desc, f.created_at desc, f.id desc
    limit v_page_size
    offset v_offset
  ),
  ordered_items as (
    select
      jsonb_build_object(
        'id', r.id,
        'title', r.title,
        'subject', r.subject,
        'additional_subjects', to_jsonb(coalesce(r.additional_subjects, '{}'::text[])),
        'grade', r.grade,
        'learning_mode', r.learning_mode,
        'public_street', coalesce(r.public_street, ''),
        'district', coalesce(r.district, ''),
        'public_area', coalesce(r.public_area, ''),
        'schedule_type', r.schedule_type,
        'sessions_per_week', r.sessions_per_week,
        'session_minutes', r.session_minutes,
        'budget', r.budget,
        'price_unit', r.price_unit,
        'status', r.status,
        'created_at', r.created_at,
        'student_information', coalesce(r.student_information, ''),
        'tutor_requirements', coalesce(r.tutor_requirements, ''),
        'student_notes', coalesce(r.student_notes, ''),
        'is_direct_booking', r.is_direct_booking,
        'direct_booking_expires_at', r.direct_booking_expires_at,
        'is_targeted_for_viewer', p.is_targeted_for_viewer,
        'schedule_slots', coalesce(av.schedule_slots, '[]'::jsonb)
      ) as item_json,
      p.is_targeted_for_viewer,
      p.created_at,
      p.id
    from paged p
    join public.tuition_requests r on r.id = p.id
    left join lateral (
      select jsonb_agg(
        jsonb_build_object(
          'day_of_week', s.day_of_week,
          'start_time', to_char(s.start_time, 'HH24:MI'),
          'end_time', to_char(s.end_time, 'HH24:MI')
        )
        order by s.day_of_week asc, s.start_time asc
      ) as schedule_slots
      from public.availability_slots s
      where s.request_id = p.id
    ) av on true
  )
  select jsonb_build_object(
    'total', (select total from total_cte),
    'items', coalesce(
      (
        select jsonb_agg(o.item_json order by o.is_targeted_for_viewer desc, o.created_at desc, o.id desc)
        from ordered_items o
      ),
      '[]'::jsonb
    )
  )
  into v_result;

  return v_result;
end;
$$;

revoke all on function public.list_public_classes(text, text, text, text, numeric, numeric, text, integer, integer) from public;
grant execute on function public.list_public_classes(text, text, text, text, numeric, numeric, text, integer, integer) to anon, authenticated, service_role;
