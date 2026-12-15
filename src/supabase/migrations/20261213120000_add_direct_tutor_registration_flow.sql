-- PA5 Wave 008 Amendment: Direct Tutor Registration Flow (Migration #24)
-- Author: Nguyễn Hồ Quang Hiển & Nguyễn Thúy Hiền
-- Execution order: Runs strictly after 20261212120000_add_direct_messaging_and_ratings.sql.
-- Historical invariant: Migrations #1-#23 MUST remain strictly untouched.
--
-- Purpose:
--   1. Add is_direct_booking & direct_booking_expires_at on public.tuition_requests for
--      private 1-to-1 direct tutor registration requests (7-day tutor response window).
--   2. Enforce private RLS on public.tuition_requests & public.availability_slots so
--      is_direct_booking = true rows are readable strictly by the owning Learner, the single
--      targeted Tutor (via preferred_tutor_profile_id), and Admin (0 rows to Guests & other Tutors).
--   3. Keep 4-arg public.publish_tuition_request() setting is_direct_booking = true and
--      direct_booking_expires_at = now() + interval '7 days' when preferred_tutor_profile_id is set.
--   4. Prevent standard public applications and Admin candidate selection on direct bookings.
--   5. Provide atomic SECURITY DEFINER RPCs:
--      - public.accept_direct_tuition_request(p_request uuid) -> uuid (engagement_id)
--      - public.decline_direct_tuition_request(p_request uuid, p_reason text default '') -> void
--      - public.expire_direct_tuition_requests() -> table(request_id uuid, learner_id uuid, title text)

-- ============================================================================
-- 1. Extend public.tuition_requests for direct tutor registration
-- ============================================================================
alter table public.tuition_requests
  add column if not exists is_direct_booking boolean not null default false,
  add column if not exists direct_booking_expires_at timestamptz null;

alter table public.tuition_requests
  drop constraint if exists tuition_requests_direct_booking_consistency;

alter table public.tuition_requests
  add constraint tuition_requests_direct_booking_consistency check (
    (not is_direct_booking and direct_booking_expires_at is null)
    or is_direct_booking
  );

create index if not exists tuition_requests_direct_booking_tutor_idx
  on public.tuition_requests (preferred_tutor_profile_id, status, direct_booking_expires_at)
  where is_direct_booking = true;

-- ============================================================================
-- 2. Private visibility helper & updated RLS policies on requests & slots
-- ============================================================================
create or replace function public.is_targeted_direct_tutor(p_tutor_profile_id uuid) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_tutor_profile_id is not null
    and auth.uid() is not null
    and exists (
      select 1
      from public.tutor_profiles tp
      where tp.id = p_tutor_profile_id
        and tp.account_id = auth.uid()
    );
$$;

revoke all on function public.is_targeted_direct_tutor(uuid) from public;
grant execute on function public.is_targeted_direct_tutor(uuid) to anon, authenticated, service_role;

drop policy if exists requests_read on public.tuition_requests;
create policy requests_read on public.tuition_requests
  for select to anon, authenticated using (
    (not needs_spec_review and not is_direct_booking and status in ('available', 'in_trial'))
    or (not needs_spec_review and is_direct_booking and public.is_targeted_direct_tutor(preferred_tutor_profile_id))
    or user_id = (select auth.uid())
  );

drop policy if exists slots_read on public.availability_slots;
create policy slots_read on public.availability_slots
  for select to anon, authenticated using (
    exists (
      select 1
      from public.tuition_requests r
      where r.id = request_id
        and (
          (not r.needs_spec_review and not r.is_direct_booking and r.status in ('available', 'in_trial'))
          or (not r.needs_spec_review and r.is_direct_booking and public.is_targeted_direct_tutor(r.preferred_tutor_profile_id))
          or r.user_id = (select auth.uid())
          or public.has_tuition_application(r.id)
        )
    )
  );

drop policy if exists applications_insert on public.class_applications;
create policy applications_insert on public.class_applications
  for insert to authenticated with check (
    tutor_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.profiles
      where id = (select auth.uid()) and is_tutor = true and active_role = 'tutor'
    )
    and exists (
      select 1 from public.tuition_requests
      where id = request_id
        and status = 'available'
        and not needs_spec_review
        and not is_direct_booking
        and user_id <> (select auth.uid())
    )
  );

-- ============================================================================
-- 3. Update guard_tuition_application & select_tuition_candidate
-- ============================================================================
create or replace function public.guard_tuition_application() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_state text;
  request_price_unit text;
  request_is_direct boolean;
  v_allow_reopen boolean := coalesce(current_setting('app.tb_allow_assignment_reopen', true), '') = '1';
  v_allow_direct boolean := coalesce(current_setting('app.tb_direct_booking_accept', true), '') = '1';
begin
  if TG_OP = 'UPDATE' and (
    new.id <> old.id
    or new.request_id <> old.request_id
    or new.tutor_id <> old.tutor_id
    or new.applied_at <> old.applied_at
  ) then
    raise exception 'Application identity is immutable';
  end if;

  select status, price_unit, is_direct_booking
    into request_state, request_price_unit, request_is_direct
  from public.tuition_requests
  where id = new.request_id
  for update;

  if not found then
    raise exception 'Tuition request not found';
  end if;

  if TG_OP = 'INSERT' then
    if request_is_direct and not v_allow_direct then
      raise exception 'Direct booking requests require explicit tutor confirmation';
    end if;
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
end;
$$;

revoke all on function public.guard_tuition_application() from public, anon, authenticated;

-- Prevent Admin select_tuition_candidate from touching direct booking requests
create or replace function public.select_tuition_candidate(p_application uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.class_applications;
  r public.tuition_requests;
  v_now timestamptz := now();
  v_now_ict timestamp := v_now at time zone 'Asia/Ho_Chi_Minh';
  v_is_pilot boolean := (
    v_now_ict >= timestamp '2026-12-01 00:00:00'
    and v_now_ict < timestamp '2027-02-01 00:00:00'
  );
  v_existing_engagement_id uuid;
  v_duration integer;
  v_total_slot_minutes integer;
  v_monthly numeric;
  v_monthly_int bigint;
  v_default_plan text := 'prepaid';
  v_default_rate numeric(5,4);
  v_default_fee bigint;
begin
  if not public.is_current_user_admin() then
    raise exception 'Administrator privileges required';
  end if;

  select * into a from public.class_applications where id = p_application;
  if not found then
    raise exception 'Application unavailable';
  end if;

  select * into r from public.tuition_requests where id = a.request_id for update;
  if not found then
    raise exception 'Request not found';
  end if;

  if r.is_direct_booking then
    raise exception 'Direct booking requests do not use admin selection';
  end if;

  if r.recruitment_paused_at is not null then
    raise exception 'Recruitment is paused';
  end if;

  select * into a from public.class_applications where id = p_application for update;

  if r.schedule_type = 'flexible' then
    v_duration := coalesce(r.session_minutes, 90);
  else
    select coalesce(sum(round(extract(epoch from (s.end_time - s.start_time)) / 60)::integer), 0)
      into v_total_slot_minutes
    from public.availability_slots s
    where s.request_id = r.id;
    v_duration := coalesce(
      r.session_minutes,
      greatest(1, round(v_total_slot_minutes::numeric / greatest(1, r.sessions_per_week))::integer)
    );
  end if;

  if r.price_unit = 'session' then
    v_monthly := r.budget * r.sessions_per_week * 4;
  elsif r.schedule_type = 'flexible' then
    v_monthly := r.budget * (v_duration::numeric / 60.0) * r.sessions_per_week * 4;
  else
    select coalesce(sum(extract(epoch from (s.end_time - s.start_time)) / 3600.0), 0)
      into v_monthly
    from public.availability_slots s
    where s.request_id = r.id;
    v_monthly := r.budget * v_monthly * 4;
  end if;

  v_monthly_int := round(v_monthly, 0)::bigint;
  v_default_rate := case when v_is_pilot then 0.3000 else 0.3500 end;
  v_default_fee := public.round_vnd_to_thousand(v_monthly_int::numeric * v_default_rate);

  if a.status = 'selected' then
    select ce.id into v_existing_engagement_id
    from public.class_engagements ce
    where ce.selected_application_id = a.id
      and ce.status <> 'cancelled'
    limit 1;

    if v_existing_engagement_id is null then
      insert into public.class_engagements (
        tuition_request_id, selected_application_id, learner_id, tutor_id,
        selected_at, payment_plan, commission_rate, tuition_amount_vnd, tuition_unit,
        sessions_per_week, session_duration_minutes, monthly_tuition_vnd, fee_due_vnd, status
      ) values (
        r.id, a.id, r.user_id, a.tutor_id,
        coalesce(a.selected_at, v_now), v_default_plan, v_default_rate,
        round(r.budget, 0)::bigint, r.price_unit, r.sessions_per_week,
        v_duration::smallint, v_monthly_int, v_default_fee, 'selected'
      );
    end if;
    return;
  end if;

  if r.needs_spec_review
    or r.status <> 'available'
    or a.status <> 'pending'
    or exists (
      select 1 from public.class_applications
      where request_id = r.id and status in ('selected', 'trial_scheduled', 'assigned')
    )
  then
    raise exception 'Candidate no longer eligible';
  end if;

  if not exists (
    select 1
    from public.profiles p
    join public.tutor_profiles tp on tp.account_id = p.id
    where p.id = a.tutor_id
      and p.is_tutor = true
      and tp.verification_status = 'verified'
  ) then
    raise exception 'Tutor approval required';
  end if;

  update public.class_applications
  set status = 'selected', selected_at = v_now
  where id = a.id;

  insert into public.class_engagements (
    tuition_request_id, selected_application_id, learner_id, tutor_id,
    selected_at, payment_plan, commission_rate, tuition_amount_vnd, tuition_unit,
    sessions_per_week, session_duration_minutes, monthly_tuition_vnd, fee_due_vnd, status
  ) values (
    r.id, a.id, r.user_id, a.tutor_id,
    v_now, v_default_plan, v_default_rate,
    round(r.budget, 0)::bigint, r.price_unit, r.sessions_per_week,
    v_duration::smallint, v_monthly_int, v_default_fee, 'selected'
  )
  returning id into v_existing_engagement_id;

  insert into public.tuition_request_events (request_id, application_id, event_type, payload)
  values (
    a.request_id,
    a.id,
    'candidate_selected',
    jsonb_build_object(
      'tutor_id', a.tutor_id,
      'engagement_id', v_existing_engagement_id,
      'selected_by_admin_id', auth.uid(),
      'selected_at', v_now,
      'payment_open_by', v_now + interval '24 hours',
      'tuition_amount', r.budget,
      'tuition_unit', r.price_unit,
      'sessions_per_week', r.sessions_per_week,
      'monthly_tuition', public.tuition_monthly_estimate(r.id)
    )
  );
end;
$$;

revoke all on function public.select_tuition_candidate(uuid) from public, anon;
grant execute on function public.select_tuition_candidate(uuid) to authenticated;

-- ============================================================================
-- 4. Update 4-arg publish_tuition_request() to activate 7-day direct bookings
-- ============================================================================
create or replace function public.publish_tuition_request(
  p_key uuid,
  p_details jsonb,
  p_slots jsonb,
  p_private_address text default ''
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  result_id uuid;
  v_preferred_raw text;
  v_preferred_tutor_profile_id uuid;
  v_is_direct boolean;
  v_expires_at timestamptz;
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
    v_is_direct := true;
    v_expires_at := now() + interval '7 days';
  else
    v_preferred_tutor_profile_id := null;
    v_is_direct := false;
    v_expires_at := null;
  end if;

  insert into public.tuition_requests (
    user_id, publication_key, title, subject, grade, budget, price_unit,
    schedule_type, sessions_per_week, session_minutes, learning_mode,
    public_street, district, public_area, additional_subjects,
    student_information, tutor_requirements, student_notes,
    preferred_tutor_profile_id, is_direct_booking, direct_booking_expires_at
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
    v_preferred_tutor_profile_id,
    v_is_direct,
    v_expires_at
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
-- 5. Atomic Direct Registration Accept, Decline & 7-Day Expiry RPCs
-- ============================================================================
create or replace function public.accept_direct_tuition_request(p_request uuid) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_now_ict timestamp := v_now at time zone 'Asia/Ho_Chi_Minh';
  v_is_pilot boolean := (
    v_now_ict >= timestamp '2026-12-01 00:00:00'
    and v_now_ict < timestamp '2027-02-01 00:00:00'
  );
  v_profile_id uuid;
  v_verification_status text;
  v_is_tutor boolean;
  v_active_role text;
  r public.tuition_requests;
  v_existing_app_id uuid;
  v_existing_eng_id uuid;
  v_app_id uuid;
  v_engagement_id uuid;
  v_duration integer;
  v_total_slot_minutes integer;
  v_monthly numeric;
  v_monthly_int bigint;
  v_default_plan text := 'prepaid';
  v_default_rate numeric(5,4);
  v_default_fee bigint;
begin
  if v_uid is null then
    raise exception 'Verified tutor session required';
  end if;

  select p.is_tutor, p.active_role, tp.id, tp.verification_status
    into v_is_tutor, v_active_role, v_profile_id, v_verification_status
  from public.profiles p
  left join public.tutor_profiles tp on tp.account_id = p.id
  where p.id = v_uid;

  if not coalesce(v_is_tutor, false) or coalesce(v_verification_status, '') <> 'verified' or v_profile_id is null then
    raise exception 'Verified tutor approval required';
  end if;
  if coalesce(v_active_role, '') <> 'tutor' then
    raise exception 'Tutor mode required to accept direct class';
  end if;

  select * into r
  from public.tuition_requests
  where id = p_request
  for update;

  if not found then
    raise exception 'Direct booking request not found';
  end if;
  if not r.is_direct_booking or r.preferred_tutor_profile_id is distinct from v_profile_id then
    raise exception 'Only the targeted tutor can accept this direct booking';
  end if;
  if r.user_id = v_uid then
    raise exception 'Cannot accept your own tuition request';
  end if;

  -- Idempotent replay when targeted tutor already accepted and active engagement exists
  select ce.id into v_existing_eng_id
  from public.class_engagements ce
  where ce.tuition_request_id = r.id
    and ce.tutor_id = v_uid
    and ce.status <> 'cancelled'
  limit 1;
  if v_existing_eng_id is not null then
    return v_existing_eng_id;
  end if;

  if r.needs_spec_review or r.recruitment_paused_at is not null or r.status <> 'available' then
    raise exception 'Direct booking request is no longer available';
  end if;
  if r.direct_booking_expires_at is not null and r.direct_booking_expires_at <= v_now then
    raise exception 'Direct booking request has expired after 7 days';
  end if;
  if exists (
    select 1 from public.class_applications
    where request_id = r.id and status in ('selected', 'trial_scheduled', 'assigned')
  ) then
    raise exception 'Direct booking request already has an active selection';
  end if;

  -- Compute deterministic engagement snapshot identical to select_tuition_candidate
  if r.schedule_type = 'flexible' then
    v_duration := coalesce(r.session_minutes, 90);
  else
    select coalesce(sum(round(extract(epoch from (s.end_time - s.start_time)) / 60)::integer), 0)
      into v_total_slot_minutes
    from public.availability_slots s
    where s.request_id = r.id;
    v_duration := coalesce(
      r.session_minutes,
      greatest(1, round(v_total_slot_minutes::numeric / greatest(1, r.sessions_per_week))::integer)
    );
  end if;

  if r.price_unit = 'session' then
    v_monthly := r.budget * r.sessions_per_week * 4;
  elsif r.schedule_type = 'flexible' then
    v_monthly := r.budget * (v_duration::numeric / 60.0) * r.sessions_per_week * 4;
  else
    select coalesce(sum(extract(epoch from (s.end_time - s.start_time)) / 3600.0), 0)
      into v_monthly
    from public.availability_slots s
    where s.request_id = r.id;
    v_monthly := r.budget * v_monthly * 4;
  end if;

  v_monthly_int := round(v_monthly, 0)::bigint;
  v_default_rate := case when v_is_pilot then 0.3000 else 0.3500 end;
  v_default_fee := public.round_vnd_to_thousand(v_monthly_int::numeric * v_default_rate);

  select id into v_existing_app_id
  from public.class_applications
  where request_id = r.id and tutor_id = v_uid
  for update;

  if v_existing_app_id is null then
    perform set_config('app.tb_direct_booking_accept', '1', true);
    insert into public.class_applications (
      request_id, tutor_id, proposed_rate, proposed_rate_unit, note, status
    ) values (
      r.id, v_uid, null, r.price_unit, 'Gia sư đã xác nhận dạy lời mời đăng ký trực tiếp.', 'pending'
    )
    returning id into v_app_id;
    perform set_config('app.tb_direct_booking_accept', '0', true);
  else
    v_app_id := v_existing_app_id;
  end if;

  update public.class_applications
  set status = 'selected', selected_at = v_now, updated_at = v_now
  where id = v_app_id;

  insert into public.class_engagements (
    tuition_request_id, selected_application_id, learner_id, tutor_id,
    selected_at, payment_plan, commission_rate, tuition_amount_vnd, tuition_unit,
    sessions_per_week, session_duration_minutes, monthly_tuition_vnd, fee_due_vnd, status
  ) values (
    r.id, v_app_id, r.user_id, v_uid,
    v_now, v_default_plan, v_default_rate,
    round(r.budget, 0)::bigint, r.price_unit, r.sessions_per_week,
    v_duration::smallint, v_monthly_int, v_default_fee, 'selected'
  )
  returning id into v_engagement_id;

  insert into public.tuition_request_events (request_id, application_id, event_type, payload)
  values (
    r.id,
    v_app_id,
    'candidate_selected',
    jsonb_build_object(
      'tutor_id', v_uid,
      'engagement_id', v_engagement_id,
      'direct_booking', true,
      'selected_at', v_now,
      'payment_open_by', v_now + interval '24 hours',
      'tuition_amount', r.budget,
      'tuition_unit', r.price_unit,
      'sessions_per_week', r.sessions_per_week,
      'monthly_tuition', public.tuition_monthly_estimate(r.id)
    )
  );

  return v_engagement_id;
end;
$$;

revoke all on function public.accept_direct_tuition_request(uuid) from public, anon;
grant execute on function public.accept_direct_tuition_request(uuid) to authenticated, service_role;

create or replace function public.decline_direct_tuition_request(
  p_request uuid,
  p_reason text default ''
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_profile_id uuid;
  v_verification_status text;
  v_is_tutor boolean;
  v_active_role text;
  r public.tuition_requests;
  v_trimmed_reason text := left(btrim(coalesce(p_reason, '')), 300);
  v_closure text;
begin
  if v_uid is null then
    raise exception 'Verified tutor session required';
  end if;

  select p.is_tutor, p.active_role, tp.id, tp.verification_status
    into v_is_tutor, v_active_role, v_profile_id, v_verification_status
  from public.profiles p
  left join public.tutor_profiles tp on tp.account_id = p.id
  where p.id = v_uid;

  if not coalesce(v_is_tutor, false) or coalesce(v_verification_status, '') <> 'verified' or v_profile_id is null then
    raise exception 'Verified tutor approval required';
  end if;
  if coalesce(v_active_role, '') <> 'tutor' then
    raise exception 'Tutor mode required to decline direct class';
  end if;

  select * into r
  from public.tuition_requests
  where id = p_request
  for update;

  if not found then
    raise exception 'Direct booking request not found';
  end if;
  if not r.is_direct_booking or r.preferred_tutor_profile_id is distinct from v_profile_id then
    raise exception 'Only the targeted tutor can decline this direct booking';
  end if;

  if r.status = 'cancelled' then
    return;
  end if;

  if r.status <> 'available' or exists (
    select 1 from public.class_applications
    where request_id = r.id and status in ('selected', 'trial_scheduled', 'assigned')
  ) then
    raise exception 'Direct booking request can no longer be declined';
  end if;

  v_closure := case
    when v_trimmed_reason <> '' then 'Gia sư đã từ chối lời mời dạy trực tiếp: ' || v_trimmed_reason
    else 'Gia sư đã từ chối lời mời dạy trực tiếp.'
  end;

  update public.tuition_requests
  set status = 'cancelled',
      closure_reason = v_closure,
      closed_at = v_now,
      recruitment_paused_at = null,
      recruitment_pause_reason = '',
      updated_at = v_now
  where id = r.id;

  insert into public.tuition_request_events (request_id, event_type, payload)
  values (
    r.id,
    'request_closed',
    jsonb_build_object(
      'direct_booking', true,
      'declined_by_tutor_id', v_uid,
      'reason', v_closure
    )
  );
end;
$$;

revoke all on function public.decline_direct_tuition_request(uuid, text) from public, anon;
grant execute on function public.decline_direct_tuition_request(uuid, text) to authenticated, service_role;

create or replace function public.expire_direct_tuition_requests()
returns table (
  request_id uuid,
  learner_id uuid,
  title text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_reason text := 'Đã quá hạn 7 ngày đăng ký nhưng gia sư chưa phản hồi.';
  rec record;
begin
  for rec in
    select r.id, r.user_id, r.title
    from public.tuition_requests r
    where r.is_direct_booking = true
      and r.status = 'available'
      and r.direct_booking_expires_at is not null
      and r.direct_booking_expires_at <= v_now
      and not exists (
        select 1 from public.class_applications ca
        where ca.request_id = r.id
          and ca.status in ('selected', 'trial_scheduled', 'assigned')
      )
      and not exists (
        select 1 from public.class_engagements ce
        where ce.tuition_request_id = r.id
          and ce.status <> 'cancelled'
      )
    for update of r skip locked
  loop
    update public.tuition_requests
    set status = 'cancelled',
        closure_reason = v_reason,
        closed_at = v_now,
        recruitment_paused_at = null,
        recruitment_pause_reason = '',
        updated_at = v_now
    where id = rec.id;

    insert into public.tuition_request_events (request_id, event_type, payload)
    values (
      rec.id,
      'request_closed',
      jsonb_build_object(
        'direct_booking', true,
        'expired_after_7d', true,
        'reason', v_reason
      )
    );

    request_id := rec.id;
    learner_id := rec.user_id;
    title := rec.title;
    return next;
  end loop;
end;
$$;

revoke all on function public.expire_direct_tuition_requests() from public, anon, authenticated;
grant execute on function public.expire_direct_tuition_requests() to service_role;
