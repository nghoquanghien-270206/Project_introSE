-- PA4 Tuition DB Rules Hardening (Migration 13)
-- Author: Nguyễn Hồ Quang Hiển (Shared Database Owner, requested by PR #84 review)
-- Execution order: Runs strictly after 20261201090000_limit_tutor_cv_generations.sql.
-- Purpose:
--   1. Default new tuition_requests.price_unit and class_applications.proposed_rate_unit to 'session'
--      while preserving the ('hour', 'session') CHECK constraints for legacy 'hour' records.
--   2. Update publish_tuition_request() RPC fallback from 'hour' to 'session' when price_unit is omitted/blank.
--   3. Enforce equal lesson duration across all availability_slots for fixed-schedule tuition requests.
--   4. Enforce class_applications.proposed_rate_unit = tuition_requests.price_unit on INSERT and rate/unit UPDATE
--      so direct PostgREST writes cannot bypass FastAPI validation.

-- ============================================================================
-- 1. Switch column defaults to 'session' (keep legacy 'hour' rows valid)
-- ============================================================================
alter table public.tuition_requests
  alter column price_unit set default 'session';

alter table public.class_applications
  alter column proposed_rate_unit set default 'session';

-- ============================================================================
-- 2. Harden validate_tuition_schedule() for equal fixed-schedule lesson durations
-- ============================================================================
create or replace function public.validate_tuition_schedule(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.tuition_requests;
  n integer;
  capacity integer;
  distinct_durations integer;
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
    if n <> r.sessions_per_week then
      raise exception 'Fixed frequency must match scheduled lessons';
    end if;

    select count(distinct extract(epoch from (end_time - start_time)))::integer
      into distinct_durations
    from public.availability_slots
    where request_id = p_request;

    if distinct_durations > 1 then
      raise exception 'Fixed schedule lessons must have equal duration';
    end if;

    if r.session_minutes is not null and exists (
      select 1
      from public.availability_slots s
      where s.request_id = p_request
        and extract(epoch from (s.end_time - s.start_time)) / 60 <> r.session_minutes
    ) then
      raise exception 'Fixed schedule lesson duration must match session_minutes';
    end if;
  else
    if r.session_minutes is null then
      raise exception 'Flexible schedule requires session duration';
    end if;
    select sum(floor(extract(epoch from (end_time - start_time)) / 60 / r.session_minutes))::integer
      into capacity
    from public.availability_slots
    where request_id = p_request;
    if coalesce(capacity, 0) < r.sessions_per_week then
      raise exception 'Flexible windows cannot fit intended lessons';
    end if;
  end if;
end $$;

revoke all on function public.validate_tuition_schedule(uuid) from public, anon, authenticated;

-- ============================================================================
-- 3. Harden guard_tuition_application() to enforce matching price_unit
-- ============================================================================
create or replace function public.guard_tuition_application() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  request_state text;
  request_price_unit text;
  v_allow_reopen boolean := coalesce(current_setting('app.tb_allow_assignment_reopen', true), '') = '1';
begin
  if TG_OP = 'UPDATE' and (
    new.id <> old.id
    or new.request_id <> old.request_id
    or new.tutor_id <> old.tutor_id
    or new.applied_at <> old.applied_at
  ) then
    raise exception 'Application identity is immutable';
  end if;

  select status, price_unit
    into request_state, request_price_unit
  from public.tuition_requests
  where id = new.request_id
  for update;

  if not found then
    raise exception 'Tuition request not found';
  end if;

  if TG_OP = 'INSERT' then
    if new.status <> 'pending' or request_state <> 'available' then
      raise exception 'Request is not accepting applications';
    end if;
    if new.proposed_rate_unit is distinct from request_price_unit then
      raise exception 'Application proposed_rate_unit (%) must match request price_unit (%)',
        new.proposed_rate_unit, request_price_unit;
    end if;
  elsif old.status is distinct from new.status then
    if not (
      (old.status = 'pending' and new.status in ('selected', 'withdrawn', 'closed_unselected'))
      or (old.status = 'selected' and new.status in ('trial_scheduled', 'assigned', 'closed_unselected'))
      or (old.status = 'trial_scheduled' and new.status in ('assigned', 'closed_unselected'))
      or (v_allow_reopen and old.status = 'assigned' and new.status = 'closed_unselected')
      or (v_allow_reopen and old.status = 'closed_unselected' and new.status = 'pending')
    ) then
      raise exception 'Invalid application transition';
    end if;
  elsif current_user = 'authenticated' and old.status <> 'pending' then
    raise exception 'Only pending applications can be edited';
  end if;

  if TG_OP = 'UPDATE' and (
    new.proposed_rate_unit is distinct from old.proposed_rate_unit
    or new.proposed_rate is distinct from old.proposed_rate
  ) and new.proposed_rate_unit is distinct from request_price_unit then
    raise exception 'Application proposed_rate_unit (%) must match request price_unit (%)',
      new.proposed_rate_unit, request_price_unit;
  end if;

  new.updated_at = now();
  return new;
end $$;

revoke all on function public.guard_tuition_application() from public, anon, authenticated;

-- ============================================================================
-- 3b. Block changing tuition_requests.price_unit when applications exist with another unit
-- ============================================================================
create or replace function public.guard_tuition_request_price_unit_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.price_unit is distinct from old.price_unit then
    if exists (
      select 1
      from public.class_applications ca
      where ca.request_id = new.id
        and ca.proposed_rate_unit is distinct from new.price_unit
    ) then
      raise exception 'Cannot change tuition request price_unit to % while applications exist with a different proposed_rate_unit',
        new.price_unit;
    end if;
  end if;
  return new;
end $$;

revoke all on function public.guard_tuition_request_price_unit_change() from public, anon, authenticated;

drop trigger if exists trg_tuition_request_price_unit_guard on public.tuition_requests;
create trigger trg_tuition_request_price_unit_guard
  before update of price_unit on public.tuition_requests
  for each row execute function public.guard_tuition_request_price_unit_change();

-- ============================================================================
-- 4. Update publish_tuition_request() RPC fallback from 'hour' to 'session'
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

  insert into public.tuition_requests (
    user_id, publication_key, title, subject, grade, budget, price_unit,
    schedule_type, sessions_per_week, session_minutes, learning_mode,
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
end $$;

revoke all on function public.publish_tuition_request(uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.publish_tuition_request(uuid, jsonb, jsonb, text) to authenticated, service_role;
