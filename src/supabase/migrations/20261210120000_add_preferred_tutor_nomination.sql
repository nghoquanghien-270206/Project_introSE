-- PA5 Wave 007: Preferred Tutor Nomination (Migration 21)
-- Author: Nguyễn Hồ Quang Hiển & Ức Nguyễn Anh Võ
-- Execution order: Runs strictly after 20261208180000_sync_payment_ticket_and_intrial_close.sql.
-- Purpose:
--   1. Add optional, immutable public.tuition_requests.preferred_tutor_profile_id referencing
--      public.tutor_profiles(id) ON DELETE SET NULL with a partial lookup index.
--   2. Enforce via BEFORE INSERT OR UPDATE trigger that any nominated preferred tutor must be
--      an existing verified public tutor owned by a different account than the requesting learner,
--      and cannot be mutated by authenticated callers after publication.
--   3. Extend public.publish_tuition_request(uuid, jsonb, jsonb, text) (preserving its 4-argument
--      signature) to persist optional p_details->>'preferred_tutor_profile_id'.
--   4. Keep Migrations #1-#20 strictly untouched and reserve Migration #22 for UC-20 / UC-23.

-- ============================================================================
-- 1. Add preferred_tutor_profile_id column and partial index
-- ============================================================================
alter table public.tuition_requests
  add column if not exists preferred_tutor_profile_id uuid null
    references public.tutor_profiles(id) on delete set null;

create index if not exists tuition_requests_preferred_tutor_idx
  on public.tuition_requests (preferred_tutor_profile_id)
  where preferred_tutor_profile_id is not null;

-- ============================================================================
-- 2. Trigger guard: verified public non-self tutor + post-publication immutability
-- ============================================================================
create or replace function public.guard_tuition_request_preferred_tutor() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_tutor_account_id uuid;
  v_verification_status text;
  v_is_public boolean;
begin
  if TG_OP = 'UPDATE' and new.preferred_tutor_profile_id is distinct from old.preferred_tutor_profile_id then
    if not (new.preferred_tutor_profile_id is null and current_user <> 'authenticated') then
      raise exception 'Preferred tutor selection is immutable after publication';
    end if;
    return new;
  end if;

  if new.preferred_tutor_profile_id is not null then
    select tp.account_id, tp.verification_status, tp.is_public
      into v_tutor_account_id, v_verification_status, v_is_public
    from public.tutor_profiles tp
    where tp.id = new.preferred_tutor_profile_id;

    if not found or v_verification_status <> 'verified' or v_is_public is not true then
      raise exception 'Preferred tutor must be a verified public tutor';
    end if;

    if v_tutor_account_id = new.user_id then
      raise exception 'Cannot prefer your own tutor profile';
    end if;
  end if;

  return new;
end $$;

revoke all on function public.guard_tuition_request_preferred_tutor() from public, anon, authenticated;

drop trigger if exists trg_tuition_request_preferred_tutor_guard on public.tuition_requests;
create trigger trg_tuition_request_preferred_tutor_guard
  before insert or update of preferred_tutor_profile_id on public.tuition_requests
  for each row execute function public.guard_tuition_request_preferred_tutor();

-- ============================================================================
-- 3. Extend publish_tuition_request() RPC (preserving 4-arg signature)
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
  v_preferred_raw text;
  v_preferred_tutor_profile_id uuid;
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

  v_preferred_raw := nullif(trim(coalesce(p_details->>'preferred_tutor_profile_id', '')), '');
  if v_preferred_raw is not null then
    if v_preferred_raw !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception 'Preferred tutor must be a verified public tutor';
    end if;
    v_preferred_tutor_profile_id := v_preferred_raw::uuid;
  else
    v_preferred_tutor_profile_id := null;
  end if;

  insert into public.tuition_requests (
    user_id, publication_key, title, subject, grade, budget, price_unit,
    schedule_type, sessions_per_week, session_minutes, learning_mode,
    public_street, district, public_area, additional_subjects,
    student_information, tutor_requirements, student_notes,
    preferred_tutor_profile_id
  ) values (
    auth.uid(),
    p_key,
    p_details->>'title',
    p_details->>'subject',
    p_details->>'grade',
    (p_details->>'budget')::numeric,
    coalesce(nullif(trim(p_details->>'price_unit'), ''), 'session'),
    coalesce(p_details->>'schedule_type', 'fixed'),
    (p_details->>'sessions_per_week')::smallint,
    nullif(p_details->>'session_minutes', '')::integer,
    coalesce(p_details->>'learning_mode', 'in_person'),
    coalesce(p_details->>'public_street', ''),
    coalesce(p_details->>'district', ''),
    coalesce(p_details->>'public_area', ''),
    array(select jsonb_array_elements_text(coalesce(p_details->'additional_subjects', '[]'::jsonb))),
    coalesce(p_details->>'student_information', ''),
    coalesce(p_details->>'tutor_requirements', ''),
    coalesce(p_details->>'student_notes', ''),
    v_preferred_tutor_profile_id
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
end $$;

revoke all on function public.publish_tuition_request(uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.publish_tuition_request(uuid, jsonb, jsonb, text) to authenticated, service_role;
