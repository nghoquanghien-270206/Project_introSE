-- Migration 14: Support Per-Lesson Variable Durations & Snapshot Coherence
-- Execution order: Runs strictly after 20261202150000_harden_tuition_schedule_and_unit_rules.sql.
-- Purpose:
--   1. Add additive flexible duration vector (tuition_requests.lesson_durations_minutes),
--      versioned engagement terms (class_engagements.lesson_terms), nullable CE common scalar,
--      and schedule_reports.first_trial_lesson_index without modifying applied migrations or
--      silently rewriting historical rows.
--   2. Provide canonical duration/terms/exact-subset-packing helpers (revoked from direct caller access).
--   3. Supersede fixed equal-duration rejection in validate_tuition_schedule() with per-lesson rules
--      and exact flexible packing, while adding a parent-request lock trigger on availability_slots.
--   4. Update publish_tuition_request() and ensure_engagement_for_application() for truthful nullable
--      summaries and complete version-1 lesson_terms without fabricated 90-minute/average fallbacks.
--   5. Preserve 5-arg commit_engagement_plan() for uniform/hourly clients and add 6-arg
--      commit_engagement_plan_with_terms() for duration-aware commits with atomic term comparison.
--   6. Guard direct schedule_reports writes for variable durations and preserve tutor_schedule_overview.

-- ============================================================================
-- 1. Additive Schema Columns & Least-Privilege Grants
-- ============================================================================
alter table public.tuition_requests
  add column if not exists lesson_durations_minutes integer[] null;

alter table public.tuition_requests
  drop constraint if exists tuition_requests_lesson_durations_valid;

alter table public.tuition_requests
  add constraint tuition_requests_lesson_durations_valid check (
    lesson_durations_minutes is null
    or (
      schedule_type = 'flexible'
      and cardinality(lesson_durations_minutes) between 1 and 7
      and array_position(lesson_durations_minutes, null) is null
    )
  );

grant insert (lesson_durations_minutes), update (lesson_durations_minutes)
  on public.tuition_requests to authenticated;

alter table public.class_engagements
  add column if not exists lesson_terms jsonb null;

alter table public.class_engagements
  alter column session_duration_minutes drop not null;

alter table public.schedule_reports
  add column if not exists first_trial_lesson_index smallint null;

alter table public.schedule_reports
  drop constraint if exists schedule_reports_first_trial_lesson_index_valid;

alter table public.schedule_reports
  add constraint schedule_reports_first_trial_lesson_index_valid check (
    first_trial_lesson_index is null
    or first_trial_lesson_index between 0 and 6
  );

grant insert (first_trial_lesson_index)
  on public.schedule_reports to authenticated;

-- ============================================================================
-- 2. Internal Canonical Helpers & Exact Subset Packing (Revoked from callers)
-- ============================================================================
create or replace function public.tuition_lesson_durations(p_request uuid) returns integer[]
language plpgsql stable security definer set search_path = '' as $$
declare
  r public.tuition_requests;
  v_durations integer[];
begin
  select * into r from public.tuition_requests where id = p_request;
  if not found then
    return null;
  end if;

  if r.schedule_type = 'fixed' then
    select array_agg(
      round(extract(epoch from (s.end_time - s.start_time)) / 60)::integer
      order by
        array_position(
          array['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
          s.day_of_week
        ),
        s.start_time,
        s.end_time
    )
    into v_durations
    from public.availability_slots s
    where s.request_id = p_request
      and s.end_time > s.start_time;
    return v_durations;
  end if;

  if r.lesson_durations_minutes is not null and cardinality(r.lesson_durations_minutes) > 0 then
    return r.lesson_durations_minutes;
  end if;

  if r.session_minutes is not null and r.session_minutes > 0 and r.sessions_per_week >= 1 then
    return array_fill(r.session_minutes, array[r.sessions_per_week::integer]);
  end if;

  return null;
end;
$$;

revoke all on function public.tuition_lesson_durations(uuid) from public, anon, authenticated;

create or replace function public.tuition_lesson_terms(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  r public.tuition_requests;
  v_durations integer[];
  v_slots jsonb;
begin
  select * into r from public.tuition_requests where id = p_request;
  if not found then
    return null;
  end if;

  v_durations := public.tuition_lesson_durations(p_request);
  if v_durations is null or cardinality(v_durations) <> r.sessions_per_week then
    return null;
  end if;

  select jsonb_agg(
    jsonb_build_object(
      'day_of_week', s.day_of_week,
      'start_time', to_char(s.start_time, 'HH24:MI'),
      'end_time', to_char(s.end_time, 'HH24:MI')
    )
    order by
      array_position(
        array['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        s.day_of_week
      ),
      s.start_time,
      s.end_time
  )
  into v_slots
  from public.availability_slots s
  where s.request_id = p_request;

  if v_slots is null or jsonb_array_length(v_slots) = 0 then
    return null;
  end if;

  if r.schedule_type = 'fixed' and jsonb_array_length(v_slots) <> r.sessions_per_week then
    return null;
  end if;

  return jsonb_build_object(
    'version', 1,
    'schedule_type', r.schedule_type,
    'sessions_per_week', r.sessions_per_week,
    'lesson_durations_minutes', to_jsonb(v_durations),
    'schedule_slots', v_slots
  );
end;
$$;

revoke all on function public.tuition_lesson_terms(uuid) from public, anon, authenticated;

create or replace function public.tuition_windows_fit_lessons(
  p_durations integer[],
  p_slots jsonb
) returns boolean
language plpgsql immutable security definer set search_path = '' as $$
declare
  v_n integer;
  v_full_mask integer;
  v_mask_sum integer[];
  v_reachable boolean[];
  v_next boolean[];
  v_i integer;
  v_mask integer;
  v_rem integer;
  v_sub integer;
  v_cap integer;
  v_day text;
  v_rec record;
  v_cur_start integer;
  v_cur_end integer;
  v_caps integer[] := array[]::integer[];
begin
  if p_durations is null or cardinality(p_durations) = 0 then
    return true;
  end if;
  v_n := cardinality(p_durations);
  if v_n > 7 then
    return false;
  end if;
  for v_i in 1..v_n loop
    if p_durations[v_i] is null or p_durations[v_i] < 1 or p_durations[v_i] > 1440 then
      return false;
    end if;
  end loop;

  if p_slots is null or jsonb_typeof(p_slots) <> 'array' or jsonb_array_length(p_slots) = 0 then
    return false;
  end if;

  -- Coalesce touching same-day windows into continuous block capacities
  for v_day in
    select distinct coalesce(s->>'day_of_week', s->>'weekday')
    from jsonb_array_elements(p_slots) s
  loop
    v_cur_start := null;
    v_cur_end := null;
    for v_rec in
      select
        (split_part(s->>'start_time', ':', 1)::integer * 60 + split_part(s->>'start_time', ':', 2)::integer) as s_min,
        (split_part(s->>'end_time', ':', 1)::integer * 60 + split_part(s->>'end_time', ':', 2)::integer) as e_min
      from jsonb_array_elements(p_slots) s
      where coalesce(s->>'day_of_week', s->>'weekday') = v_day
      order by 1, 2
    loop
      if v_rec.e_min <= v_rec.s_min then
        return false;
      end if;
      if v_cur_start is null then
        v_cur_start := v_rec.s_min;
        v_cur_end := v_rec.e_min;
      elsif v_rec.s_min = v_cur_end then
        v_cur_end := v_rec.e_min;
      else
        v_caps := array_append(v_caps, v_cur_end - v_cur_start);
        v_cur_start := v_rec.s_min;
        v_cur_end := v_rec.e_min;
      end if;
    end loop;
    if v_cur_start is not null then
      v_caps := array_append(v_caps, v_cur_end - v_cur_start);
    end if;
  end loop;

  v_full_mask := (1 << v_n) - 1;
  v_mask_sum := array_fill(0, array[v_full_mask + 1]);
  for v_mask in 1..v_full_mask loop
    v_i := 0;
    while ((v_mask >> v_i) & 1) = 0 loop
      v_i := v_i + 1;
    end loop;
    v_mask_sum[v_mask + 1] := v_mask_sum[(v_mask # (1 << v_i)) + 1] + p_durations[v_i + 1];
  end loop;

  v_reachable := array_fill(false, array[v_full_mask + 1]);
  v_reachable[1] := true; -- mask 0

  foreach v_cap in array v_caps loop
    v_next := v_reachable;
    for v_mask in 0..v_full_mask loop
      if v_reachable[v_mask + 1] then
        v_rem := v_full_mask # v_mask;
        v_sub := v_rem;
        while v_sub > 0 loop
          if v_mask_sum[v_sub + 1] <= v_cap then
            v_next[(v_mask | v_sub) + 1] := true;
          end if;
          v_sub := (v_sub - 1) & v_rem;
        end loop;
      end if;
    end loop;
    v_reachable := v_next;
    if v_reachable[v_full_mask + 1] then
      return true;
    end if;
  end loop;

  return v_reachable[v_full_mask + 1];
end;
$$;

revoke all on function public.tuition_windows_fit_lessons(integer[], jsonb) from public, anon, authenticated;

-- ============================================================================
-- 3. Parent-Request Lock Trigger on availability_slots
-- ============================================================================
create or replace function public.lock_parent_tuition_request_for_slot() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_first uuid;
  v_second uuid;
begin
  if tg_op = 'INSERT' then
    perform 1 from public.tuition_requests where id = new.request_id for update;
    return new;
  elsif tg_op = 'DELETE' then
    perform 1 from public.tuition_requests where id = old.request_id for update;
    return old;
  else
    if old.request_id = new.request_id then
      perform 1 from public.tuition_requests where id = new.request_id for update;
    else
      if old.request_id < new.request_id then
        v_first := old.request_id;
        v_second := new.request_id;
      else
        v_first := new.request_id;
        v_second := old.request_id;
      end if;
      perform 1 from public.tuition_requests where id = v_first for update;
      perform 1 from public.tuition_requests where id = v_second for update;
    end if;
    return new;
  end if;
end;
$$;

revoke all on function public.lock_parent_tuition_request_for_slot() from public, anon, authenticated;

drop trigger if exists trg_availability_slots_lock_parent on public.availability_slots;
create trigger trg_availability_slots_lock_parent
  before insert or update or delete on public.availability_slots
  for each row execute function public.lock_parent_tuition_request_for_slot();

-- ============================================================================
-- 4. Update validate_tuition_schedule(uuid) for Per-Lesson Rules & Exact Packing
-- ============================================================================
create or replace function public.validate_tuition_schedule(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.tuition_requests;
  n integer;
  v_durations integer[];
  v_slots jsonb;
  v_dur integer;
begin
  select * into r from public.tuition_requests where id = p_request;
  if not found or r.status = 'cancelled' or r.needs_spec_review then
    return;
  end if;

  if r.learning_mode = 'in_person' and (
    trim(r.public_street) = ''
    or trim(r.district) = ''
    or not exists (
      select 1 from public.tuition_request_private_details p
      where p.request_id = r.id and trim(p.full_address) <> ''
    )
  ) then
    raise exception 'In-person learning requires public street/district and private address';
  end if;

  select count(*) into n from public.availability_slots where request_id = p_request;
  if n = 0 then
    raise exception 'At least one valid schedule range is required';
  end if;

  if exists (
    select 1
    from public.availability_slots a
    join public.availability_slots b
      on a.request_id = b.request_id
     and a.day_of_week = b.day_of_week
     and a.id < b.id
     and a.start_time < b.end_time
     and b.start_time < a.end_time
    where a.request_id = p_request
  ) then
    raise exception 'Schedule ranges must not overlap';
  end if;

  if r.schedule_type = 'fixed' then
    if r.lesson_durations_minutes is not null then
      raise exception 'Fixed schedule must not store explicit lesson_durations_minutes';
    end if;
    if n <> r.sessions_per_week then
      raise exception 'Fixed frequency must match scheduled lessons';
    end if;

    if r.session_minutes is not null and exists (
      select 1
      from public.availability_slots s
      where s.request_id = p_request
        and round(extract(epoch from (s.end_time - s.start_time)) / 60)::integer <> r.session_minutes
    ) then
      raise exception 'Fixed schedule lesson duration must match session_minutes';
    end if;
  else
    v_durations := public.tuition_lesson_durations(p_request);
    if v_durations is null or cardinality(v_durations) <> r.sessions_per_week then
      raise exception 'Flexible schedule requires valid lesson durations matching sessions_per_week';
    end if;

    foreach v_dur in array v_durations loop
      if v_dur is null or v_dur < 1 or v_dur > 1440 then
        raise exception 'Each flexible lesson duration must be between 1 and 1440 minutes';
      end if;
      if r.session_minutes is not null and v_dur <> r.session_minutes then
        raise exception 'Flexible session_minutes conflicts with lesson_durations_minutes';
      end if;
    end loop;

    select jsonb_agg(
      jsonb_build_object(
        'day_of_week', s.day_of_week,
        'start_time', to_char(s.start_time, 'HH24:MI'),
        'end_time', to_char(s.end_time, 'HH24:MI')
      )
    )
    into v_slots
    from public.availability_slots s
    where s.request_id = p_request;

    if not public.tuition_windows_fit_lessons(v_durations, v_slots) then
      raise exception 'Flexible windows cannot fit intended lessons';
    end if;
  end if;
end;
$$;

revoke all on function public.validate_tuition_schedule(uuid) from public, anon, authenticated;

-- ============================================================================
-- 5. Update publish_tuition_request() (Preserving Signature & Grants)
-- ============================================================================
create or replace function public.publish_tuition_request(
  p_key uuid,
  p_details jsonb,
  p_slots jsonb,
  p_private_address text default ''
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  result_id uuid;
  v_schedule_type text;
  v_sessions smallint;
  v_raw_scalar integer;
  v_raw_vector integer[];
  v_common integer;
  v_distinct_count integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles where id = auth.uid() and active_role = 'learner'
  ) then
    raise exception 'Learner session required';
  end if;
  if p_key is null then
    raise exception 'Publication key required';
  end if;

  select id into result_id
  from public.tuition_requests
  where user_id = auth.uid() and publication_key = p_key;
  if found then
    return result_id;
  end if;

  if jsonb_typeof(p_details) is distinct from 'object'
    or jsonb_typeof(p_slots) is distinct from 'array'
    or jsonb_array_length(p_slots) = 0
  then
    raise exception 'Request details and schedule required';
  end if;

  v_schedule_type := coalesce(p_details->>'schedule_type', 'fixed');
  v_sessions := (p_details->>'sessions_per_week')::smallint;
  v_raw_scalar := nullif(p_details->>'session_minutes', '')::integer;

  if p_details ? 'lesson_durations_minutes'
     and jsonb_typeof(p_details->'lesson_durations_minutes') = 'array' then
    select array_agg(elem::integer)
      into v_raw_vector
    from jsonb_array_elements_text(p_details->'lesson_durations_minutes') elem;
  else
    v_raw_vector := null;
  end if;

  if v_schedule_type = 'fixed' then
    if v_raw_vector is not null then
      raise exception 'Fixed schedule must not store explicit lesson_durations_minutes';
    end if;
    -- Derive truthful common scalar from slots if not explicitly supplied
    if v_raw_scalar is null then
      select count(distinct round(extract(epoch from ((s->>'end_time')::time - (s->>'start_time')::time)) / 60)::integer),
             min(round(extract(epoch from ((s->>'end_time')::time - (s->>'start_time')::time)) / 60)::integer)
        into v_distinct_count, v_common
      from jsonb_array_elements(p_slots) s;
      if v_distinct_count = 1 then
        v_raw_scalar := v_common;
      end if;
    end if;
  else
    if v_raw_vector is null and v_raw_scalar is not null and v_sessions between 1 and 7 then
      v_raw_vector := array_fill(v_raw_scalar, array[v_sessions::integer]);
    elsif v_raw_vector is not null and v_raw_scalar is null then
      select count(distinct d), min(d)
        into v_distinct_count, v_common
      from unnest(v_raw_vector) d;
      if v_distinct_count = 1 then
        v_raw_scalar := v_common;
      end if;
    end if;
  end if;

  insert into public.tuition_requests (
    user_id, publication_key, title, subject, grade, budget, price_unit,
    schedule_type, sessions_per_week, session_minutes, lesson_durations_minutes, learning_mode,
    public_street, district, public_area, additional_subjects,
    student_information, tutor_requirements, student_notes
  ) values (
    auth.uid(),
    p_key,
    p_details->>'title',
    p_details->>'subject',
    p_details->>'grade',
    (p_details->>'budget')::numeric,
    coalesce(nullif(trim(p_details->>'price_unit'), ''), 'session'),
    v_schedule_type,
    v_sessions,
    v_raw_scalar,
    v_raw_vector,
    coalesce(p_details->>'learning_mode', 'in_person'),
    coalesce(p_details->>'public_street', ''),
    coalesce(p_details->>'district', ''),
    coalesce(p_details->>'public_area', ''),
    array(select jsonb_array_elements_text(coalesce(p_details->'additional_subjects', '[]'::jsonb))),
    coalesce(p_details->>'student_information', ''),
    coalesce(p_details->>'tutor_requirements', ''),
    coalesce(p_details->>'student_notes', '')
  )
  on conflict (user_id, publication_key) do nothing
  returning id into result_id;

  if result_id is null then
    select id into result_id
    from public.tuition_requests
    where user_id = auth.uid() and publication_key = p_key;
    return result_id;
  end if;

  insert into public.tuition_request_private_details (request_id, full_address)
  values (result_id, coalesce(p_private_address, ''));

  insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
  select
    result_id,
    s->>'day_of_week',
    (s->>'start_time')::time,
    (s->>'end_time')::time
  from jsonb_array_elements(p_slots) s;

  perform public.validate_tuition_schedule(result_id);
  return result_id;
end;
$$;

revoke all on function public.publish_tuition_request(uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.publish_tuition_request(uuid, jsonb, jsonb, text) to authenticated, service_role;

-- ============================================================================
-- 6. Update ensure_engagement_for_application(uuid) (Truthful Nullable Scalar + lesson_terms)
-- ============================================================================
create or replace function public.ensure_engagement_for_application(p_application_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := auth.uid();
  v_app public.class_applications;
  v_req public.tuition_requests;
  v_existing_id uuid;
  v_durations integer[];
  v_terms jsonb;
  v_distinct_count integer;
  v_min_dur integer;
  v_duration smallint;
  v_monthly numeric;
  v_monthly_int bigint;
  v_total_slot_minutes integer;
  v_default_plan text;
  v_default_rate numeric(5,4);
  v_default_fee bigint;
  v_now_ict timestamp;
  v_is_pilot boolean;
begin
  if v_caller is null or not exists (
    select 1 from public.profiles p
    where p.id = v_caller and p.is_tutor = true and p.active_role = 'tutor'
  ) then
    raise exception 'Verified tutor in Tutor Mode required';
  end if;

  select * into v_app from public.class_applications where id = p_application_id for update;
  if not found or v_app.tutor_id <> v_caller then
    raise exception 'Application not found or forbidden';
  end if;

  select id into v_existing_id
  from public.class_engagements
  where selected_application_id = v_app.id and status <> 'cancelled'
  limit 1;
  if v_existing_id is not null then
    return v_existing_id;
  end if;

  if v_app.status not in ('selected', 'trial_scheduled', 'assigned') then
    raise exception 'Application is not currently selected';
  end if;

  select * into v_req from public.tuition_requests where id = v_app.request_id for update;

  v_durations := public.tuition_lesson_durations(v_req.id);
  v_terms := public.tuition_lesson_terms(v_req.id);

  if v_req.price_unit = 'session' then
    if v_terms is null or v_durations is null then
      raise exception 'Complete per-lesson schedule terms required for per-session engagement';
    end if;
    select count(distinct d), min(d)
      into v_distinct_count, v_min_dur
    from unnest(v_durations) d;
    v_duration := case when v_distinct_count = 1 then v_min_dur::smallint else null end;
    v_monthly := v_req.budget * v_req.sessions_per_week * 4;
  else
    -- Preserve legacy hourly calculation unchanged
    if v_req.schedule_type = 'flexible' then
      v_duration := coalesce(v_req.session_minutes, 90)::smallint;
      v_monthly := v_req.budget * (v_duration::numeric / 60.0) * v_req.sessions_per_week * 4;
    else
      select coalesce(sum(round(extract(epoch from (s.end_time - s.start_time)) / 60)::integer), 0)
        into v_total_slot_minutes
      from public.availability_slots s
      where s.request_id = v_req.id;
      v_duration := coalesce(
        v_req.session_minutes,
        greatest(1, round(v_total_slot_minutes::numeric / greatest(1, v_req.sessions_per_week))::integer)
      )::smallint;
      select coalesce(sum(extract(epoch from (s.end_time - s.start_time)) / 3600.0), 0)
        into v_monthly
      from public.availability_slots s
      where s.request_id = v_req.id;
      v_monthly := v_req.budget * v_monthly * 4;
    end if;
  end if;

  v_monthly_int := round(v_monthly, 0)::bigint;
  v_now_ict := now() at time zone 'Asia/Ho_Chi_Minh';
  v_is_pilot := v_now_ict >= timestamp '2026-12-01 00:00:00' and v_now_ict < timestamp '2027-02-01 00:00:00';
  v_default_plan := 'prepaid';
  v_default_rate := case when v_is_pilot then 0.3000 else 0.3500 end;
  v_default_fee := public.round_vnd_to_thousand(v_monthly_int::numeric * v_default_rate);

  insert into public.class_engagements (
    tuition_request_id, selected_application_id, learner_id, tutor_id,
    selected_at, payment_plan, commission_rate, tuition_amount_vnd, tuition_unit,
    sessions_per_week, session_duration_minutes, lesson_terms, monthly_tuition_vnd, fee_due_vnd, status
  ) values (
    v_req.id, v_app.id, v_req.user_id, v_app.tutor_id,
    coalesce(v_app.selected_at, now()), v_default_plan, v_default_rate,
    round(v_req.budget, 0)::bigint, v_req.price_unit, v_req.sessions_per_week,
    v_duration, v_terms, v_monthly_int, v_default_fee, 'selected'
  )
  returning id into v_existing_id;

  return v_existing_id;
end;
$$;

revoke all on function public.ensure_engagement_for_application(uuid) from public, anon, authenticated;
grant execute on function public.ensure_engagement_for_application(uuid) to authenticated, service_role;

-- ============================================================================
-- 7. Shared Guarded Plan Commit + 5-Arg Compatibility Wrapper + 6-Arg Duration-Aware RPC
-- ============================================================================
create or replace function public._commit_engagement_plan_core(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_payment_plan text,
  p_expected_monthly_vnd bigint,
  p_expected_fee_vnd bigint,
  p_expected_lesson_terms jsonb,
  p_require_expected_terms_for_variable boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := auth.uid();
  v_ce public.class_engagements;
  v_req public.tuition_requests;
  v_ob public.payment_obligations;
  v_now timestamptz := now();
  v_now_ict timestamp;
  v_is_pilot boolean;
  v_rate numeric(5,4);
  v_monthly numeric;
  v_monthly_int bigint;
  v_fee_due bigint;
  v_ob_kind text;
  v_ob_amount bigint;
  v_open_due timestamptz;
  v_slot_durations integer[];
  v_durations integer[];
  v_live_terms jsonb;
  v_distinct_count integer;
  v_min_dur integer;
  v_duration smallint;
begin
  if v_caller is null or not exists (
    select 1 from public.profiles p
    where p.id = v_caller and p.is_tutor = true and p.active_role = 'tutor'
  ) then
    raise exception 'Verified tutor in Tutor Mode required';
  end if;

  if p_payment_plan not in ('prepaid', 'postpaid') then
    raise exception 'Invalid payment plan';
  end if;

  select * into v_ce from public.class_engagements where id = p_engagement_id for update;
  if not found or v_ce.tutor_id <> v_caller then
    raise exception 'Engagement not found or forbidden';
  end if;

  if p_operation_id is not null and v_ce.commit_operation_id = p_operation_id then
    select * into v_ob from public.payment_obligations
    where engagement_id = v_ce.id and kind in ('prepaid_fee', 'postpaid_deposit') and status not in ('expired', 'cancelled')
    limit 1;
    return jsonb_build_object(
      'engagement_id', v_ce.id,
      'obligation_id', v_ob.id,
      'obligation_kind', v_ob.kind,
      'amount_due_vnd', v_ob.amount_due_vnd,
      'open_due_at', v_ob.open_due_at,
      'status', v_ce.status,
      'deduplicated', true
    );
  end if;

  if v_ce.status = 'cancelled' then
    raise exception 'Engagement is cancelled';
  end if;

  v_open_due := v_ce.selected_at + interval '24 hours';
  if v_now > v_open_due then
    raise exception 'Initial 24-hour payment opening deadline has expired';
  end if;

  v_now_ict := v_now at time zone 'Asia/Ho_Chi_Minh';
  v_is_pilot := v_now_ict >= timestamp '2026-12-01 00:00:00' and v_now_ict < timestamp '2027-02-01 00:00:00';
  if p_payment_plan = 'postpaid' and not v_is_pilot then
    raise exception 'Postpaid plan is only offered during the pilot window';
  end if;

  if p_payment_plan = 'postpaid' and not exists (
    select 1 from public.tutor_payout_accounts tpa
    where tpa.account_id = v_caller and tpa.verification_status = 'verified'
  ) then
    raise exception 'FR-018: Verified tutor payout account required before Postpaid selection';
  end if;

  -- Lock source request before validating/reading its schedule
  select * into v_req from public.tuition_requests where id = v_ce.tuition_request_id for update;

  if v_req.schedule_type = 'fixed' then
    v_slot_durations := public.tuition_lesson_durations(v_req.id);
  else
    v_slot_durations := array[]::integer[];
  end if;

  v_durations := public.tuition_lesson_durations(v_req.id);
  v_live_terms := public.tuition_lesson_terms(v_req.id);

  if v_req.price_unit = 'session' then
    if v_live_terms is null or v_durations is null then
      raise exception 'Complete per-lesson schedule terms required before committing plan';
    end if;
    select count(distinct d), min(d)
      into v_distinct_count, v_min_dur
    from unnest(v_durations) d;
    v_duration := case when v_distinct_count = 1 then v_min_dur::smallint else null end;

    if p_expected_lesson_terms is not null then
      if p_expected_lesson_terms is distinct from v_live_terms then
        raise exception '18-A12: Underlying quote changed; refresh quote before committing plan';
      end if;
    elsif p_require_expected_terms_for_variable and v_duration is null then
      raise exception '18-A12: Variable lesson terms require explicit expected_lesson_terms; refresh quote before committing plan';
    end if;

    v_monthly := v_req.budget * v_req.sessions_per_week * 4;
  else
    -- Legacy hourly compatibility path
    if v_req.schedule_type = 'flexible' then
      v_duration := coalesce(v_req.session_minutes, v_ce.session_duration_minutes);
      v_monthly := v_req.budget * (v_duration::numeric / 60.0) * v_req.sessions_per_week * 4;
    else
      v_duration := coalesce(
        v_req.session_minutes,
        greatest(1, round((select coalesce(sum(d), 0)::numeric from unnest(coalesce(v_slot_durations, array[v_ce.session_duration_minutes::integer])) d) / greatest(1, v_req.sessions_per_week))::integer)::smallint
      );
      select coalesce(sum(extract(epoch from (s.end_time - s.start_time)) / 3600.0), 0)
        into v_monthly
      from public.availability_slots s where s.request_id = v_req.id;
      v_monthly := v_req.budget * v_monthly * 4;
    end if;

    if p_expected_lesson_terms is not null and v_live_terms is not null and p_expected_lesson_terms is distinct from v_live_terms then
      raise exception '18-A12: Underlying quote changed; refresh quote before committing plan';
    end if;
  end if;

  v_monthly_int := round(v_monthly, 0)::bigint;
  v_rate := case when p_payment_plan = 'prepaid' and v_is_pilot then 0.3000 else 0.3500 end;
  v_fee_due := public.round_vnd_to_thousand(v_monthly_int::numeric * v_rate);

  if p_expected_monthly_vnd <> v_monthly_int or p_expected_fee_vnd <> v_fee_due then
    raise exception '18-A12: Underlying quote changed; refresh quote before committing plan';
  end if;

  if exists (
    select 1 from public.payment_obligations po
    where po.engagement_id = v_ce.id and po.status in ('open', 'paid')
  ) then
    raise exception 'Cannot switch plan after payment session or settlement started';
  end if;

  update public.payment_obligations
  set status = 'cancelled', updated_at = v_now
  where engagement_id = v_ce.id and status = 'pending';

  update public.class_engagements
  set
    payment_plan = p_payment_plan,
    commission_rate = v_rate,
    tuition_amount_vnd = round(v_req.budget, 0)::bigint,
    tuition_unit = v_req.price_unit,
    sessions_per_week = v_req.sessions_per_week,
    session_duration_minutes = v_duration,
    lesson_terms = v_live_terms,
    monthly_tuition_vnd = v_monthly_int,
    fee_due_vnd = v_fee_due,
    status = 'awaiting_payment',
    commit_operation_id = coalesce(p_operation_id, commit_operation_id),
    updated_at = v_now
  where id = v_ce.id;

  v_ob_kind := case when p_payment_plan = 'prepaid' then 'prepaid_fee' else 'postpaid_deposit' end;
  v_ob_amount := case when p_payment_plan = 'prepaid' then v_fee_due else 100000 end;

  insert into public.payment_obligations (
    engagement_id, kind, amount_due_vnd, open_due_at, status, operation_id, plan_snapshot
  ) values (
    v_ce.id,
    v_ob_kind,
    v_ob_amount,
    v_open_due,
    'pending',
    p_operation_id,
    jsonb_build_object(
      'policy_version', case when v_is_pilot then 'pilot_2026_12' else 'standard_2027_02' end,
      'payment_plan', p_payment_plan,
      'commission_rate', v_rate,
      'tuition_amount_vnd', round(v_req.budget, 0)::bigint,
      'tuition_unit', v_req.price_unit,
      'sessions_per_week', v_req.sessions_per_week,
      'session_duration_minutes', v_duration,
      'lesson_terms', v_live_terms,
      'slot_durations_minutes', coalesce(to_jsonb(v_slot_durations), '[]'::jsonb),
      'monthly_tuition_vnd', v_monthly_int,
      'fee_due_vnd', v_fee_due,
      'deposit_vnd', case when p_payment_plan = 'postpaid' then 100000 else 0 end
    )
  )
  returning * into v_ob;

  return jsonb_build_object(
    'engagement_id', v_ce.id,
    'obligation_id', v_ob.id,
    'obligation_kind', v_ob.kind,
    'amount_due_vnd', v_ob.amount_due_vnd,
    'open_due_at', v_ob.open_due_at,
    'status', 'awaiting_payment',
    'deduplicated', false
  );
end;
$$;

revoke all on function public._commit_engagement_plan_core(uuid, uuid, text, bigint, bigint, jsonb, boolean) from public, anon, authenticated;

create or replace function public.commit_engagement_plan(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_payment_plan text,
  p_expected_monthly_vnd bigint,
  p_expected_fee_vnd bigint
) returns jsonb
language sql security definer set search_path = '' as $$
  select public._commit_engagement_plan_core(
    p_engagement_id,
    p_operation_id,
    p_payment_plan,
    p_expected_monthly_vnd,
    p_expected_fee_vnd,
    null::jsonb,
    true
  );
$$;

revoke all on function public.commit_engagement_plan(uuid, uuid, text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.commit_engagement_plan(uuid, uuid, text, bigint, bigint) to authenticated, service_role;

create or replace function public.commit_engagement_plan_with_terms(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_payment_plan text,
  p_expected_monthly_vnd bigint,
  p_expected_fee_vnd bigint,
  p_expected_lesson_terms jsonb
) returns jsonb
language sql security definer set search_path = '' as $$
  select public._commit_engagement_plan_core(
    p_engagement_id,
    p_operation_id,
    p_payment_plan,
    p_expected_monthly_vnd,
    p_expected_fee_vnd,
    p_expected_lesson_terms,
    true
  );
$$;

revoke all on function public.commit_engagement_plan_with_terms(uuid, uuid, text, bigint, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.commit_engagement_plan_with_terms(uuid, uuid, text, bigint, bigint, jsonb) to authenticated, service_role;

-- ============================================================================
-- 8. Guard Direct schedule_reports Writes for Variable Durations
-- ============================================================================
create or replace function public.guard_schedule_report_variable_terms() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_ce public.class_engagements;
  v_durations integer[];
  v_distinct_count integer;
  v_is_variable boolean := false;
  v_expected_trial integer;
  v_actual_trial integer;
  v_slot jsonb;
  v_normalized_slots jsonb := '[]'::jsonb;
  v_idx integer := 0;
  v_day text;
  v_start_min integer;
  v_end_min integer;
begin
  select * into v_ce from public.class_engagements where id = new.engagement_id;
  if not found then
    return new;
  end if;

  if v_ce.lesson_terms is not null
     and jsonb_typeof(v_ce.lesson_terms->'lesson_durations_minutes') = 'array' then
    select array_agg(elem::integer)
      into v_durations
    from jsonb_array_elements_text(v_ce.lesson_terms->'lesson_durations_minutes') elem;
    select count(distinct d) into v_distinct_count from unnest(v_durations) d;
    v_is_variable := coalesce(v_distinct_count, 0) > 1;
  end if;

  -- Normalize weekly_slots weekday -> day_of_week for calendar reader compatibility
  if new.weekly_slots is not null and jsonb_typeof(new.weekly_slots) = 'array' then
    for v_slot in select jsonb_array_elements(new.weekly_slots) loop
      v_day := coalesce(v_slot->>'day_of_week', v_slot->>'weekday');
      v_start_min := split_part(v_slot->>'start_time', ':', 1)::integer * 60 + split_part(v_slot->>'start_time', ':', 2)::integer;
      v_end_min := split_part(v_slot->>'end_time', ':', 1)::integer * 60 + split_part(v_slot->>'end_time', ':', 2)::integer;
      if v_end_min <= v_start_min then
        raise exception 'Reported weekly slot end_time must be after start_time';
      end if;
      if v_durations is not null and v_idx + 1 <= cardinality(v_durations) then
        if (v_end_min - v_start_min) <> v_durations[v_idx + 1] then
          raise exception 'Reported weekly slot % duration does not match agreed lesson duration', v_idx + 1;
        end if;
      end if;
      v_normalized_slots := v_normalized_slots || jsonb_build_array(
        jsonb_build_object(
          'day_of_week', v_day,
          'start_time', v_slot->>'start_time',
          'end_time', v_slot->>'end_time'
        )
      );
      v_idx := v_idx + 1;
    end loop;
    new.weekly_slots := v_normalized_slots;
  elsif v_is_variable and new.report_kind in ('weekly_schedule', 'weekly_and_first_trial') then
    raise exception 'Variable flexible schedule reports require explicit weekly_slots';
  end if;

  if new.report_kind in ('first_trial', 'weekly_and_first_trial')
     and new.first_trial_start_at is not null
     and new.first_trial_end_at is not null then
    v_actual_trial := round(extract(epoch from (new.first_trial_end_at - new.first_trial_start_at)) / 60)::integer;
    if v_is_variable then
      if new.first_trial_lesson_index is null or new.first_trial_lesson_index + 1 > cardinality(v_durations) then
        raise exception 'Variable postpaid report requires valid first_trial_lesson_index';
      end if;
      v_expected_trial := v_durations[new.first_trial_lesson_index + 1];
      if v_actual_trial <> v_expected_trial then
        raise exception 'First trial duration (%) does not match selected lesson duration (%)', v_actual_trial, v_expected_trial;
      end if;
    elsif new.first_trial_lesson_index is not null and v_durations is not null then
      if new.first_trial_lesson_index + 1 > cardinality(v_durations) then
        raise exception 'Invalid first_trial_lesson_index';
      end if;
      v_expected_trial := v_durations[new.first_trial_lesson_index + 1];
      if v_actual_trial <> v_expected_trial then
        raise exception 'First trial duration (%) does not match selected lesson duration (%)', v_actual_trial, v_expected_trial;
      end if;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_schedule_report_variable_terms() from public, anon, authenticated;

drop trigger if exists trg_schedule_reports_variable_terms on public.schedule_reports;
create trigger trg_schedule_reports_variable_terms
  before insert on public.schedule_reports
  for each row execute function public.guard_schedule_report_variable_terms();

-- ============================================================================
-- 9. Preserve tutor_schedule_overview Column Order & Security Barrier
-- ============================================================================
create or replace view public.tutor_schedule_overview
with (security_invoker = false, security_barrier = true) as
select
  ce.id as engagement_id,
  ce.tuition_request_id,
  ce.selected_application_id,
  ce.tutor_id,
  ce.learner_id,
  lp.display_name as learner_display_name,
  tr.title as class_title,
  tr.subject,
  tr.learning_mode,
  tr.schedule_type,
  ce.sessions_per_week,
  ce.session_duration_minutes as session_minutes,
  ce.status as engagement_status,
  ce.payment_plan,
  ce.commission_rate,
  ce.official_start_date,
  ce.contact_released_at,
  sr.id as schedule_report_id,
  sr.report_kind,
  sr.weekly_weekdays,
  sr.weekly_slots,
  sr.first_trial_start_at,
  sr.first_trial_end_at,
  sr.reported_at as schedule_reported_at,
  coalesce(av.request_availability_slots, '[]'::jsonb) as request_availability_slots,
  tr.grade,
  ce.lesson_terms
from public.class_engagements ce
join public.tuition_requests tr
  on tr.id = ce.tuition_request_id
 and tr.user_id = ce.learner_id
join public.class_applications ca
  on ca.id = ce.selected_application_id
 and ca.request_id = ce.tuition_request_id
 and ca.tutor_id = ce.tutor_id
join public.profiles lp on lp.id = tr.user_id
left join lateral (
  select r.*
  from public.schedule_reports r
  where r.engagement_id = ce.id and r.status = 'submitted'
  order by r.reported_at desc, r.created_at desc, r.id desc
  limit 1
) sr on true
left join lateral (
  select jsonb_agg(
    jsonb_build_object(
      'day_of_week', s.day_of_week,
      'start_time', to_char(s.start_time, 'HH24:MI'),
      'end_time', to_char(s.end_time, 'HH24:MI')
    )
    order by
      array_position(
        array['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        s.day_of_week
      ),
      s.start_time,
      s.end_time
  ) as request_availability_slots
  from public.availability_slots s
  where s.request_id = tr.id
) av on true
where ca.tutor_id = (select auth.uid())
  and exists (
    select 1 from public.profiles tp_self
    where tp_self.id = (select auth.uid()) and tp_self.is_tutor = true
  );

revoke all on public.tutor_schedule_overview from public, anon, authenticated;
grant select on public.tutor_schedule_overview to authenticated;
