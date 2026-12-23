-- Migration #25: Allow Verified Tutors to Reapply After Withdrawal (OBS-01)
-- Forward-only additive migration on top of the 24 committed migrations.
-- Preserves Migrations #1-#24, preserves UNIQUE (request_id, tutor_id), and
-- preserves existing strict class_applications UPDATE RLS (applications_edit).

-- ============================================================================
-- 1. Extend public.tuition_request_events event_type CHECK for 'application_reapplied'
-- ============================================================================
do $$
declare
  v_conname text;
begin
  for v_conname in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'tuition_request_events'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) like '%event_type%'
  loop
    execute format('alter table public.tuition_request_events drop constraint if exists %I', v_conname);
  end loop;

  alter table public.tuition_request_events
    add constraint tuition_request_events_event_type_check
    check (
      event_type in (
        'candidate_selected',
        'class_assigned',
        'request_closed',
        'application_withdrawn',
        'application_reapplied',
        'recruitment_reopened'
      )
    );
end
$$;

-- ============================================================================
-- 2. Gate withdrawn -> pending strictly under RPC transaction-local GUC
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
  v_allow_reapply boolean := coalesce(current_setting('app.tb_allow_application_reapply', true), '') = '1';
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
      or (v_allow_reapply and old.status = 'withdrawn' and new.status = 'pending' and request_state = 'available')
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

-- ============================================================================
-- 3. SECURITY DEFINER RPC: public.reapply_tuition_application(...)
-- ============================================================================
create or replace function public.reapply_tuition_application(
  p_request uuid,
  p_note text default '',
  p_proposed_rate numeric default null,
  p_proposed_rate_unit text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_is_tutor boolean;
  v_active_role text;
  v_verification_status text;
  v_suspended_at timestamptz;
  r public.tuition_requests;
  a public.class_applications;
  v_rate_unit text;
  v_note text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select p.is_tutor, p.active_role, tp.verification_status, tp.suspended_at
    into v_is_tutor, v_active_role, v_verification_status, v_suspended_at
  from public.profiles p
  left join public.tutor_profiles tp on tp.account_id = p.id
  where p.id = v_uid;

  if not found
    or not coalesce(v_is_tutor, false)
    or coalesce(v_active_role, '') <> 'tutor'
    or coalesce(v_verification_status, '') <> 'verified'
    or v_suspended_at is not null
  then
    raise exception 'Verified tutor in tutor mode required';
  end if;

  select * into r
  from public.tuition_requests
  where id = p_request
  for update;

  if not found then
    raise exception 'Tuition request not found';
  end if;

  if r.status <> 'available'
    or r.needs_spec_review
    or r.recruitment_paused_at is not null
    or r.is_direct_booking
    or r.user_id = v_uid
  then
    raise exception 'Request is not accepting applications';
  end if;

  if exists (
    select 1 from public.class_applications ca
    where ca.request_id = r.id
      and ca.status in ('selected', 'trial_scheduled', 'assigned')
  ) or exists (
    select 1 from public.class_engagements ce
    where ce.tuition_request_id = r.id
      and ce.status <> 'cancelled'
  ) then
    raise exception 'Request already has an active candidate';
  end if;

  select * into a
  from public.class_applications
  where request_id = r.id
    and tutor_id = v_uid
  for update;

  if not found then
    raise exception 'No prior application found';
  end if;

  if a.status = 'pending' then
    return a.id;
  end if;

  if a.status <> 'withdrawn' then
    raise exception 'Only withdrawn applications can be reapplied';
  end if;

  if p_proposed_rate is not null then
    if p_proposed_rate <= 0 then
      raise exception 'Proposed rate must be positive';
    end if;
    v_rate_unit := coalesce(nullif(btrim(p_proposed_rate_unit), ''), r.price_unit);
    if v_rate_unit is distinct from r.price_unit then
      raise exception 'Application proposed_rate_unit (%) must match request price_unit (%)',
        v_rate_unit, r.price_unit;
    end if;
  else
    v_rate_unit := r.price_unit;
  end if;

  v_note := btrim(coalesce(p_note, ''));
  if char_length(v_note) > 1000 then
    raise exception 'Application note exceeds 1000 characters';
  end if;

  perform set_config('app.tb_allow_application_reapply', '1', true);
  update public.class_applications
  set
    status = 'pending',
    note = v_note,
    proposed_rate = p_proposed_rate,
    proposed_rate_unit = v_rate_unit,
    selected_at = null,
    updated_at = now()
  where id = a.id;
  perform set_config('app.tb_allow_application_reapply', '0', true);

  insert into public.tuition_request_events (request_id, application_id, event_type, payload)
  values (
    r.id,
    a.id,
    'application_reapplied',
    jsonb_build_object(
      'tutor_id', v_uid,
      'note', v_note,
      'proposed_rate', p_proposed_rate,
      'proposed_rate_unit', v_rate_unit
    )
  );

  return a.id;
end;
$$;

revoke all on function public.reapply_tuition_application(uuid, text, numeric, text) from public, anon;
grant execute on function public.reapply_tuition_application(uuid, text, numeric, text) to authenticated, service_role;
