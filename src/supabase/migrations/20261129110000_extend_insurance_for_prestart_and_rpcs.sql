-- Migration 8: Managing & 30-Day Class Insurance Extensions & Atomic SECURITY DEFINER RPCs
-- Preserves Migrations 1-7 unchanged (strictly additive extensions + coordinated UC-16 hooks).
-- Covers:
--   1. Pre-start insurance claims (19-A1) with NULL official_start_date / coverage_end_at & pre-decision trigger guard
--   2. Single submitted schedule report uniqueness (17a-A6)
--   3. Standalone payment_exception_dispositions for Admin resolution (18-A6 / 18-A10)
--   4. Recruitment pause (FR-013) & selective reserve restoration (22-A5 closed_by_assignment_id)
--   5. UUID operation_id idempotency keys across engagements, obligations, sessions, tickets, decisions, payouts, deposit_refunds
--   6. Atomic SECURITY DEFINER RPCs enforcing caller auth.uid(), role mode, ownership, and FOR UPDATE serialization

-- ============================================================================
-- 1. public.insurance_claims: Pre-Start (19-A1), One Claim/Engagement & Guard
-- ============================================================================
alter table public.insurance_claims
  add column if not exists claim_kind text not null default 'in_coverage'
    check (claim_kind in ('in_coverage', 'pre_start')),
  add column if not exists start_date_source text not null default 'tutor_declared'
    check (start_date_source in ('tutor_declared', 'trial_report', 'admin_verified', 'none'));

alter table public.insurance_claims
  alter column official_start_date drop not null,
  alter column coverage_end_at drop not null;

alter table public.insurance_claims
  drop constraint if exists insurance_claims_coverage_after_start;

alter table public.insurance_claims
  add constraint insurance_claims_coverage_after_start check (
    (
      claim_kind = 'pre_start'
      and sessions_taught = 0
      and official_start_date is null
      and coverage_end_at is null
      and start_date_source = 'none'
    )
    or (
      claim_kind = 'in_coverage'
      and official_start_date is not null
      and coverage_end_at is not null
      and coverage_end_at >= official_start_date::timestamptz
      and start_date_source <> 'none'
    )
  );

alter table public.insurance_claims
  drop constraint if exists insurance_claims_one_per_engagement;

alter table public.insurance_claims
  add constraint insurance_claims_one_per_engagement unique (engagement_id);

grant update (
  official_start_date,
  coverage_end_at,
  sessions_taught,
  calculated_refund_vnd,
  start_date_source
) on public.insurance_claims to authenticated;

create or replace function public.guard_insurance_claim_pre_decision() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ticket_id is distinct from old.ticket_id
     or new.engagement_id is distinct from old.engagement_id
     or new.claimant_id is distinct from old.claimant_id
     or new.claim_kind is distinct from old.claim_kind then
    raise exception 'Insurance claim identity and claim_kind are immutable';
  end if;

  if exists (
    select 1 from public.arbitration_decisions ad where ad.ticket_id = old.ticket_id
  ) and (
    new.official_start_date is distinct from old.official_start_date
    or new.coverage_end_at is distinct from old.coverage_end_at
    or new.sessions_taught is distinct from old.sessions_taught
    or new.calculated_refund_vnd is distinct from old.calculated_refund_vnd
    or new.start_date_source is distinct from old.start_date_source
  ) then
    raise exception 'Verified insurance claim metrics cannot be altered after an arbitration decision exists';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_insurance_claim_pre_decision() from public, anon, authenticated;

drop trigger if exists trg_insurance_claims_pre_decision_guard on public.insurance_claims;
create trigger trg_insurance_claims_pre_decision_guard
  before update on public.insurance_claims
  for each row execute function public.guard_insurance_claim_pre_decision();

-- ============================================================================
-- 2. public.schedule_reports: Single Submitted Schedule Report (17a-A6)
-- ============================================================================
create unique index if not exists schedule_reports_one_submitted_per_engagement
  on public.schedule_reports (engagement_id)
  where status = 'submitted';

-- ============================================================================
-- 3. public.payment_exception_dispositions (18-A6 Late & 18-A10 Mismatch Admin Flow)
-- ============================================================================
create table if not exists public.payment_exception_dispositions (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null unique references public.payment_ledger(id) on delete restrict,
  engagement_id uuid not null references public.class_engagements(id) on delete restrict,
  ticket_id uuid references public.support_tickets(id) on delete restrict,
  disposition text not null check (
    disposition in ('reinstate_with_learner_consent', 'refund_unapplied_transfer', 'apply_or_close_no_refund')
  ),
  learner_consent_recorded boolean not null default false,
  participant_reason text not null,
  internal_note text not null default '',
  approved_refund_vnd bigint not null default 0 check (approved_refund_vnd >= 0),
  payout_account_id uuid references public.tutor_payout_accounts(id) on delete restrict,
  status text not null check (
    status in ('approved', 'processing', 'completed', 'failed', 'closed_no_payout')
  ),
  transfer_reference text,
  proof_storage_path text,
  processed_by uuid references public.profiles(id) on delete restrict,
  completed_at timestamptz,
  operation_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_exception_dispositions_consistency check (
    (
      disposition = 'reinstate_with_learner_consent'
      and learner_consent_recorded = true
      and approved_refund_vnd = 0
      and status = 'closed_no_payout'
    )
    or (
      disposition = 'apply_or_close_no_refund'
      and approved_refund_vnd = 0
      and status = 'closed_no_payout'
    )
    or (
      disposition = 'refund_unapplied_transfer'
      and approved_refund_vnd > 0
      and payout_account_id is not null
      and status in ('approved', 'processing', 'completed', 'failed')
    )
  ),
  constraint payment_exception_dispositions_completed_requires_proof check (
    status <> 'completed'
    or (
      coalesce(trim(transfer_reference), '') <> ''
      and coalesce(trim(proof_storage_path), '') <> ''
      and proof_storage_path !~* '^https?://'
      and processed_by is not null
      and completed_at is not null
    )
  )
);

create unique index if not exists payment_exception_dispositions_transfer_reference_unique
  on public.payment_exception_dispositions (transfer_reference)
  where transfer_reference is not null;

create unique index if not exists payment_exception_dispositions_operation_unique
  on public.payment_exception_dispositions (ledger_id, operation_id)
  where operation_id is not null;

create or replace function public.guard_payment_exception_disposition_integrity() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ledger_status text;
  v_amount_received bigint;
  v_ledger_engagement uuid;
  v_tutor_id uuid;
begin
  if tg_op = 'UPDATE' and old.status = 'completed' and (
    new.status is distinct from old.status
    or new.ledger_id is distinct from old.ledger_id
    or new.engagement_id is distinct from old.engagement_id
    or new.disposition is distinct from old.disposition
    or new.approved_refund_vnd is distinct from old.approved_refund_vnd
    or new.transfer_reference is distinct from old.transfer_reference
    or new.proof_storage_path is distinct from old.proof_storage_path
    or new.processed_by is distinct from old.processed_by
    or new.completed_at is distinct from old.completed_at
  ) then
    raise exception 'Completed payment exception disposition is immutable';
  end if;

  select pl.status, pl.amount_received_vnd, po.engagement_id, ce.tutor_id
    into v_ledger_status, v_amount_received, v_ledger_engagement, v_tutor_id
  from public.payment_ledger pl
  join public.payment_obligations po on po.id = pl.obligation_id
  join public.class_engagements ce on ce.id = po.engagement_id
  where pl.id = new.ledger_id
  for update of ce;

  if v_ledger_status is null or v_ledger_status <> 'exception' or v_ledger_engagement <> new.engagement_id then
    raise exception 'Payment exception disposition must reference an exception ledger of the same engagement';
  end if;

  if new.approved_refund_vnd > v_amount_received then
    raise exception 'Approved exception refund cannot exceed received amount';
  end if;

  if new.payout_account_id is not null and not exists (
    select 1 from public.tutor_payout_accounts tpa
    where tpa.id = new.payout_account_id
      and tpa.account_id = v_tutor_id
      and tpa.verification_status = 'verified'
  ) then
    raise exception 'Exception refund payout_account_id must be a verified payout account of the tutor';
  end if;

  if new.processed_by is not null and not exists (
    select 1 from public.profiles p where p.id = new.processed_by and p.is_admin = true
  ) then
    raise exception 'Exception disposition processed_by must reference an admin profile';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.guard_payment_exception_disposition_integrity() from public, anon, authenticated;

drop trigger if exists trg_payment_exception_disposition_integrity on public.payment_exception_dispositions;
create trigger trg_payment_exception_disposition_integrity
  before insert or update on public.payment_exception_dispositions
  for each row execute function public.guard_payment_exception_disposition_integrity();

alter table public.payment_exception_dispositions enable row level security;
revoke all on public.payment_exception_dispositions from public, anon, authenticated;
grant select on public.payment_exception_dispositions to authenticated;
grant all on public.payment_exception_dispositions to service_role;

drop policy if exists payment_exception_dispositions_tutor_or_admin_select on public.payment_exception_dispositions;
create policy payment_exception_dispositions_tutor_or_admin_select on public.payment_exception_dispositions
  for select to authenticated using (
    (
      exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.is_tutor = true
          and p.active_role = 'tutor'
      )
      and exists (
        select 1 from public.class_engagements ce
        where ce.id = engagement_id and ce.tutor_id = (select auth.uid())
      )
    )
    or public.is_current_user_admin()
  );

create or replace function public.is_insurance_storage_path_referenced(
  p_path text
) returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (select 1 from public.ticket_evidence te where te.storage_path = p_path)
    or exists (select 1 from public.deposit_refunds dr where dr.proof_storage_path = p_path)
    or exists (select 1 from public.payouts pay where pay.proof_storage_path = p_path)
    or exists (select 1 from public.payment_exception_dispositions ped where ped.proof_storage_path = p_path)
$$;

revoke all on function public.is_insurance_storage_path_referenced(text) from public, anon, authenticated;
grant execute on function public.is_insurance_storage_path_referenced(text) to authenticated, service_role;

-- ============================================================================
-- 4. UC-16 Pause (FR-013) & Selective Reserve Restoration (22-A5)
-- ============================================================================
alter table public.tuition_requests
  add column if not exists recruitment_paused_at timestamptz,
  add column if not exists recruitment_pause_reason text not null default '';

alter table public.class_applications
  add column if not exists closed_by_assignment_id uuid references public.class_applications(id) on delete set null;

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
        and recruitment_paused_at is null
        and user_id <> (select auth.uid())
    )
  );

create or replace function public.select_tuition_candidate(p_application uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  a public.class_applications;
  r public.tuition_requests;
begin
  select * into a from public.class_applications where id = p_application;
  if not found then
    raise exception 'Application unavailable';
  end if;

  select * into r from public.tuition_requests where id = a.request_id for update;
  if r.user_id is distinct from auth.uid() or not exists (
    select 1 from public.profiles where id = auth.uid() and active_role = 'learner'
  ) then
    raise exception 'Learner owner required';
  end if;

  select * into a from public.class_applications where id = p_application for update;
  if a.status = 'selected' then
    return;
  end if;

  if r.needs_spec_review
    or r.recruitment_paused_at is not null
    or r.status <> 'available'
    or a.status <> 'pending'
    or exists (
      select 1 from public.class_applications
      where request_id = r.id and status in ('selected', 'trial_scheduled', 'assigned')
    )
  then
    raise exception 'Candidate no longer eligible';
  end if;

  if not exists (select 1 from public.profiles where id = a.tutor_id and is_tutor = true) then
    raise exception 'Tutor approval required';
  end if;

  update public.class_applications
  set status = 'selected', selected_at = now()
  where id = a.id;

  insert into public.tuition_request_events (request_id, application_id, event_type, payload)
  values (
    a.request_id,
    a.id,
    'candidate_selected',
    jsonb_build_object(
      'tutor_id', a.tutor_id,
      'selected_at', now(),
      'payment_open_by', now() + interval '24 hours',
      'tuition_amount', r.budget,
      'tuition_unit', r.price_unit,
      'sessions_per_week', r.sessions_per_week,
      'monthly_tuition', public.tuition_monthly_estimate(r.id)
    )
  );
end $$;

revoke all on function public.select_tuition_candidate(uuid) from public, anon, authenticated;
grant execute on function public.select_tuition_candidate(uuid) to authenticated;

create or replace function public.guard_tuition_application() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  request_state text;
  v_allow_reopen boolean := current_setting('app.tb_allow_assignment_reopen', true) = '1';
begin
  if TG_OP = 'UPDATE' and (
    new.id <> old.id
    or new.request_id <> old.request_id
    or new.tutor_id <> old.tutor_id
    or new.applied_at <> old.applied_at
  ) then
    raise exception 'Application identity is immutable';
  end if;

  select status into request_state
  from public.tuition_requests
  where id = new.request_id
  for update;

  if TG_OP = 'INSERT' then
    if new.status <> 'pending' or request_state <> 'available' then
      raise exception 'Request is not accepting applications';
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

  new.updated_at = now();
  return new;
end $$;

revoke all on function public.guard_tuition_application() from public, anon, authenticated;

create or replace function public.record_tuition_application_result() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'trial_scheduled' then
    update public.tuition_requests
    set status = 'in_trial', updated_at = now()
    where id = new.request_id;
  elsif new.status = 'assigned' then
    update public.tuition_requests
    set status = 'assigned', recruitment_paused_at = null, recruitment_pause_reason = '', updated_at = now()
    where id = new.request_id;

    update public.class_applications
    set status = 'closed_unselected',
        closed_by_assignment_id = new.id
    where request_id = new.request_id
      and id <> new.id
      and status = 'pending';

    insert into public.tuition_request_events (request_id, application_id, event_type)
    values (new.request_id, new.id, 'class_assigned');
  end if;

  return new;
end $$;

revoke all on function public.record_tuition_application_result() from public, anon, authenticated;

create or replace function public.reopen_tuition_recruitment(p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  r public.tuition_requests;
begin
  select * into r from public.tuition_requests where id = p_request for update;
  if not found or r.status in ('assigned', 'cancelled') then
    raise exception 'Recruitment cannot reopen';
  end if;

  if r.status = 'available' and r.recruitment_paused_at is null and not exists (
    select 1 from public.class_applications
    where request_id = r.id and status in ('selected', 'trial_scheduled')
  ) then
    return;
  end if;

  update public.class_applications
  set status = 'closed_unselected'
  where request_id = r.id and status in ('selected', 'trial_scheduled');

  update public.tuition_requests
  set status = 'available',
      recruitment_paused_at = null,
      recruitment_pause_reason = '',
      updated_at = now()
  where id = r.id;

  insert into public.tuition_request_events (request_id, event_type)
  values (r.id, 'recruitment_reopened');
end $$;

revoke all on function public.reopen_tuition_recruitment(uuid) from public, anon, authenticated;
grant execute on function public.reopen_tuition_recruitment(uuid) to service_role;

-- ============================================================================
-- 5. Idempotency Columns (operation_id) & Grants
-- ============================================================================
alter table public.class_engagements
  add column if not exists commit_operation_id uuid,
  add column if not exists continuation_operation_id uuid;

create unique index if not exists class_engagements_commit_operation_unique
  on public.class_engagements (tutor_id, commit_operation_id)
  where commit_operation_id is not null;

create unique index if not exists class_engagements_continuation_operation_unique
  on public.class_engagements (tutor_id, continuation_operation_id)
  where continuation_operation_id is not null;

alter table public.payment_obligations
  add column if not exists operation_id uuid;

create unique index if not exists payment_obligations_operation_unique
  on public.payment_obligations (engagement_id, kind, operation_id)
  where operation_id is not null;

alter table public.payment_sessions
  add column if not exists operation_id uuid;

create unique index if not exists payment_sessions_operation_unique
  on public.payment_sessions (obligation_id, operation_id)
  where operation_id is not null;

alter table public.support_tickets
  add column if not exists operation_id uuid;

create unique index if not exists support_tickets_operation_unique
  on public.support_tickets (opened_by, operation_id)
  where operation_id is not null;

grant insert (operation_id) on public.support_tickets to authenticated;

alter table public.arbitration_decisions
  add column if not exists operation_id uuid;

create unique index if not exists arbitration_decisions_operation_unique
  on public.arbitration_decisions (ticket_id, operation_id)
  where operation_id is not null;

grant insert (operation_id) on public.arbitration_decisions to authenticated;

alter table public.payouts
  add column if not exists operation_id uuid;

create unique index if not exists payouts_operation_unique
  on public.payouts (decision_id, operation_id)
  where operation_id is not null;

grant insert (operation_id), update (operation_id) on public.payouts to authenticated;

alter table public.deposit_refunds
  add column if not exists operation_id uuid;

create unique index if not exists deposit_refunds_operation_unique
  on public.deposit_refunds (id, operation_id)
  where operation_id is not null;

grant update (operation_id) on public.deposit_refunds to authenticated;

-- ============================================================================
-- 6. Atomic SECURITY DEFINER RPCs
-- ============================================================================

-- Helper: Half-up round numeric VND amount to nearest 1,000 VND
create or replace function public.round_vnd_to_thousand(p_raw numeric) returns bigint
language sql immutable set search_path = '' as $$
  select greatest(0::bigint, (round(p_raw / 1000.0, 0)::bigint * 1000))
$$;

revoke all on function public.round_vnd_to_thousand(numeric) from public, anon, authenticated;
grant execute on function public.round_vnd_to_thousand(numeric) to authenticated, service_role;

-- 6.1 Provision or return engagement snapshot for a selected class_application
create or replace function public.ensure_engagement_for_application(p_application_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := auth.uid();
  v_app public.class_applications;
  v_req public.tuition_requests;
  v_existing_id uuid;
  v_duration integer;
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

  if v_req.schedule_type = 'flexible' then
    v_duration := coalesce(v_req.session_minutes, 90);
  else
    select coalesce(sum(round(extract(epoch from (s.end_time - s.start_time)) / 60)::integer), 0)
      into v_total_slot_minutes
    from public.availability_slots s
    where s.request_id = v_req.id;
    v_duration := coalesce(
      v_req.session_minutes,
      greatest(1, round(v_total_slot_minutes::numeric / greatest(1, v_req.sessions_per_week))::integer)
    );
  end if;

  if v_req.price_unit = 'session' then
    v_monthly := v_req.budget * v_req.sessions_per_week * 4;
  elsif v_req.schedule_type = 'flexible' then
    v_monthly := v_req.budget * (v_duration::numeric / 60.0) * v_req.sessions_per_week * 4;
  else
    select coalesce(sum(extract(epoch from (s.end_time - s.start_time)) / 3600.0), 0)
      into v_monthly
    from public.availability_slots s
    where s.request_id = v_req.id;
    v_monthly := v_req.budget * v_monthly * 4;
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
    sessions_per_week, session_duration_minutes, monthly_tuition_vnd, fee_due_vnd, status
  ) values (
    v_req.id, v_app.id, v_req.user_id, v_app.tutor_id,
    coalesce(v_app.selected_at, now()), v_default_plan, v_default_rate,
    round(v_req.budget, 0)::bigint, v_req.price_unit, v_req.sessions_per_week,
    v_duration::smallint, v_monthly_int, v_default_fee, 'selected'
  )
  returning id into v_existing_id;

  return v_existing_id;
end;
$$;

revoke all on function public.ensure_engagement_for_application(uuid) from public, anon, authenticated;
grant execute on function public.ensure_engagement_for_application(uuid) to authenticated, service_role;

-- 6.2 Commit prepaid or postpaid plan + verified payout account gate (FR-018) + quote check (18-A12)
create or replace function public.commit_engagement_plan(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_payment_plan text,
  p_expected_monthly_vnd bigint,
  p_expected_fee_vnd bigint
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

  select * into v_req from public.tuition_requests where id = v_ce.tuition_request_id;
  select array_agg(round(extract(epoch from (s.end_time - s.start_time)) / 60)::integer order by s.start_time)
    into v_slot_durations
  from public.availability_slots s
  where s.request_id = v_req.id;

  if v_req.schedule_type = 'flexible' then
    v_duration := coalesce(v_req.session_minutes, v_ce.session_duration_minutes);
  else
    v_duration := coalesce(
      v_req.session_minutes,
      greatest(1, round((select coalesce(sum(d), 0)::numeric from unnest(coalesce(v_slot_durations, array[v_ce.session_duration_minutes::integer])) d) / greatest(1, v_req.sessions_per_week))::integer)::smallint
    );
  end if;

  if v_req.price_unit = 'session' then
    v_monthly := v_req.budget * v_req.sessions_per_week * 4;
  elsif v_req.schedule_type = 'flexible' then
    v_monthly := v_req.budget * (v_duration::numeric / 60.0) * v_req.sessions_per_week * 4;
  else
    select coalesce(sum(extract(epoch from (s.end_time - s.start_time)) / 3600.0), 0)
      into v_monthly
    from public.availability_slots s where s.request_id = v_req.id;
    v_monthly := v_req.budget * v_monthly * 4;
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

revoke all on function public.commit_engagement_plan(uuid, uuid, text, bigint, bigint) from public, anon, authenticated;
grant execute on function public.commit_engagement_plan(uuid, uuid, text, bigint, bigint) to authenticated, service_role;

-- 6.3 Confirm Postpaid continuation (UC-17b)
create or replace function public.confirm_postpaid_continuation(
  p_engagement_id uuid,
  p_operation_id uuid
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := auth.uid();
  v_ce public.class_engagements;
  v_report public.schedule_reports;
  v_ob public.payment_obligations;
  v_cont_due timestamptz;
  v_now timestamptz := now();
begin
  if v_caller is null or not exists (
    select 1 from public.profiles p
    where p.id = v_caller and p.is_tutor = true and p.active_role = 'tutor'
  ) then
    raise exception 'Verified tutor in Tutor Mode required';
  end if;

  select * into v_ce from public.class_engagements where id = p_engagement_id for update;
  if not found or v_ce.tutor_id <> v_caller then
    raise exception 'Engagement not found or forbidden';
  end if;

  if p_operation_id is not null and v_ce.continuation_operation_id = p_operation_id then
    select * into v_ob from public.payment_obligations
    where engagement_id = v_ce.id and kind = 'postpaid_fee' and status not in ('expired', 'cancelled')
    limit 1;
    return jsonb_build_object(
      'engagement_id', v_ce.id,
      'obligation_id', v_ob.id,
      'amount_due_vnd', v_ob.amount_due_vnd,
      'open_due_at', v_ob.open_due_at,
      'status', v_ce.status,
      'deduplicated', true
    );
  end if;

  if v_ce.payment_plan <> 'postpaid' or v_ce.status <> 'trial_pending' then
    raise exception 'Engagement is not awaiting Postpaid trial continuation';
  end if;

  select * into v_report
  from public.schedule_reports
  where engagement_id = v_ce.id and status = 'submitted' and first_trial_end_at is not null
  order by reported_at desc limit 1;

  if not found then
    raise exception 'Postpaid first trial report is required before continuation';
  end if;

  v_cont_due := v_report.first_trial_end_at + interval '24 hours';
  if v_now < v_report.first_trial_end_at then
    raise exception 'Cannot confirm continuation before first trial end time';
  end if;
  if v_now > v_cont_due then
    raise exception '24-hour continuation window has expired';
  end if;

  update public.class_engagements
  set
    status = 'awaiting_postpaid_fee',
    continuation_operation_id = coalesce(p_operation_id, continuation_operation_id),
    updated_at = v_now
  where id = v_ce.id;

  insert into public.payment_obligations (
    engagement_id, kind, amount_due_vnd, open_due_at, status, operation_id, plan_snapshot
  ) values (
    v_ce.id,
    'postpaid_fee',
    v_ce.fee_due_vnd,
    v_cont_due,
    'pending',
    p_operation_id,
    jsonb_build_object(
      'payment_plan', 'postpaid',
      'commission_rate', v_ce.commission_rate,
      'monthly_tuition_vnd', v_ce.monthly_tuition_vnd,
      'fee_due_vnd', v_ce.fee_due_vnd,
      'deposit_deducted', false
    )
  )
  on conflict (engagement_id, kind) where status not in ('expired', 'cancelled') do update
    set updated_at = v_now
  returning * into v_ob;

  return jsonb_build_object(
    'engagement_id', v_ce.id,
    'obligation_id', v_ob.id,
    'amount_due_vnd', v_ob.amount_due_vnd,
    'open_due_at', v_ob.open_due_at,
    'status', 'awaiting_postpaid_fee',
    'deduplicated', false
  );
end;
$$;

revoke all on function public.confirm_postpaid_continuation(uuid, uuid) from public, anon, authenticated;
grant execute on function public.confirm_postpaid_continuation(uuid, uuid) to authenticated, service_role;

-- 6.4 Submit general/deposit/payment/trial_dispute ticket atomically (21-A3, UC-17c)
create or replace function public.submit_support_ticket(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_category text,
  p_description text,
  p_evidence_paths text[] default '{}'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := auth.uid();
  v_ce public.class_engagements;
  v_ticket public.support_tickets;
  v_path text;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;
  if p_category not in ('deposit', 'trial_dispute', 'payment', 'general') then
    raise exception 'Unsupported support ticket category for direct intake';
  end if;
  if coalesce(trim(p_description), '') = '' then
    raise exception 'Ticket description is required';
  end if;

  if p_operation_id is not null then
    select * into v_ticket
    from public.support_tickets
    where opened_by = v_caller and operation_id = p_operation_id
    limit 1;
    if found then
      return jsonb_build_object(
        'ticket_id', v_ticket.id,
        'status', v_ticket.status,
        'engagement_id', v_ticket.engagement_id,
        'deduplicated', true
      );
    end if;
  end if;

  select * into v_ce from public.class_engagements where id = p_engagement_id for update;
  if not found or v_caller not in (v_ce.learner_id, v_ce.tutor_id) then
    raise exception 'Engagement not found or forbidden';
  end if;

  insert into public.support_tickets (
    engagement_id, opened_by, category, description, status, operation_id
  ) values (
    v_ce.id, v_caller, p_category, trim(p_description), 'open', p_operation_id
  )
  returning * into v_ticket;

  foreach v_path in array coalesce(p_evidence_paths, '{}') loop
    if v_path not like v_caller::text || '/%' or v_path ~* '^https?://' then
      raise exception 'Invalid private evidence storage path namespace';
    end if;
    insert into public.ticket_evidence (ticket_id, storage_path, uploaded_by)
    values (v_ticket.id, v_path, v_caller);
  end loop;

  if p_category in ('trial_dispute', 'deposit') and v_ce.status in ('trial_pending', 'awaiting_postpaid_fee') then
    update public.class_engagements
    set status = 'disputed', updated_at = now()
    where id = v_ce.id;
  end if;

  return jsonb_build_object(
    'ticket_id', v_ticket.id,
    'status', v_ticket.status,
    'engagement_id', v_ce.id,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.submit_support_ticket(uuid, uuid, text, text, text[]) from public, anon, authenticated;
grant execute on function public.submit_support_ticket(uuid, uuid, text, text, text[]) to authenticated, service_role;

-- 6.5 Submit 30-day insurance claim + ticket atomically (UC-19 + 19-A1 pre-start)
create or replace function public.submit_insurance_claim(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_claim_kind text,
  p_reason text,
  p_declared_start_date date default null,
  p_stop_date date default null,
  p_sessions_taught smallint default 0,
  p_evidence_paths text[] default '{}'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := auth.uid();
  v_ce public.class_engagements;
  v_existing public.insurance_claims;
  v_ticket public.support_tickets;
  v_fee_paid bigint;
  v_per_session bigint;
  v_start_date date;
  v_start_source text;
  v_coverage_end timestamptz;
  v_now_ict date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_raw numeric;
  v_refund bigint;
  v_path text;
begin
  if v_caller is null or not exists (
    select 1 from public.profiles p
    where p.id = v_caller and p.is_tutor = true and p.active_role = 'tutor'
  ) then
    raise exception 'Verified tutor in Tutor Mode required';
  end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Insurance reason is required';
  end if;
  if p_claim_kind not in ('in_coverage', 'pre_start') then
    raise exception 'Invalid claim_kind';
  end if;

  if p_operation_id is not null then
    select * into v_ticket
    from public.support_tickets
    where opened_by = v_caller and operation_id = p_operation_id
    limit 1;
    if found then
      select * into v_existing from public.insurance_claims where ticket_id = v_ticket.id;
      return jsonb_build_object(
        'ticket_id', v_ticket.id,
        'claim_id', v_existing.id,
        'calculated_refund_vnd', v_existing.calculated_refund_vnd,
        'claim_kind', v_existing.claim_kind,
        'deduplicated', true
      );
    end if;
  end if;

  select * into v_ce from public.class_engagements where id = p_engagement_id for update;
  if not found or v_ce.tutor_id <> v_caller then
    raise exception 'Engagement not found or forbidden';
  end if;

  select * into v_existing from public.insurance_claims where engagement_id = v_ce.id;
  if found then
    raise exception '19-A4: Insurance claim already exists (%)', v_existing.ticket_id;
  end if;

  select pl.amount_received_vnd
    into v_fee_paid
  from public.payment_ledger pl
  join public.payment_obligations po on po.id = pl.obligation_id
  where po.engagement_id = v_ce.id
    and po.kind in ('prepaid_fee', 'postpaid_fee')
    and pl.status = 'matched'
  limit 1;

  if v_fee_paid is null or v_fee_paid <= 0 then
    raise exception '19-A3: Settled brokerage fee required for insurance claim';
  end if;

  v_per_session := greatest(1::bigint, round(v_ce.monthly_tuition_vnd::numeric / (v_ce.sessions_per_week * 4), 0)::bigint);

  if p_claim_kind = 'pre_start' then
    if coalesce(p_sessions_taught, 0) <> 0 then
      raise exception '19-A1: Pre-start claims require sessions_taught = 0';
    end if;
    if p_declared_start_date is not null then
      raise exception 'FR-019: Pre-start claim must not record official_start_date';
    end if;
    v_start_date := null;
    v_coverage_end := null;
    v_start_source := 'none';
    v_refund := v_fee_paid;
  else
    if coalesce(p_sessions_taught, 0) < 0 or p_stop_date is null then
      raise exception 'stop_date and non-negative sessions_taught required for in-coverage claim';
    end if;
    if p_declared_start_date is not null then
      v_start_date := p_declared_start_date;
      v_start_source := case when v_ce.payment_plan = 'postpaid' then 'trial_report' else 'tutor_declared' end;
    elsif v_ce.official_start_date is not null then
      v_start_date := v_ce.official_start_date;
      v_start_source := 'admin_verified';
    elsif v_ce.payment_plan = 'postpaid' then
      select (sr.first_trial_start_at at time zone 'Asia/Ho_Chi_Minh')::date
        into v_start_date
      from public.schedule_reports sr
      where sr.engagement_id = v_ce.id and sr.status = 'submitted' and sr.first_trial_start_at is not null
      order by sr.reported_at desc limit 1;
      v_start_source := 'trial_report';
    end if;

    if v_start_date is null then
      raise exception 'FR-019: Actual first lesson date must be declared or reported';
    end if;
    if p_stop_date < v_start_date then
      raise exception 'Stop date cannot precede first lesson date';
    end if;

    v_coverage_end := (((v_start_date + 30)::text || ' 23:59:59')::timestamp at time zone 'Asia/Ho_Chi_Minh');
    if p_stop_date > (v_start_date + 30) or v_now_ict > (v_start_date + 30) then
      raise exception '19-A2: Stop date or submission exceeds 30-day coverage window (UTC+7)';
    end if;

    v_raw := v_fee_paid::numeric - (v_ce.commission_rate * v_per_session::numeric * p_sessions_taught::numeric);
    v_refund := least(v_fee_paid, public.round_vnd_to_thousand(v_raw));
  end if;

  insert into public.support_tickets (
    engagement_id, opened_by, category, description, status, operation_id
  ) values (
    v_ce.id, v_caller, 'insurance', trim(p_reason), 'open', p_operation_id
  )
  returning * into v_ticket;

  insert into public.insurance_claims (
    engagement_id, ticket_id, claimant_id, reason, claim_kind, start_date_source,
    official_start_date, coverage_end_at, sessions_taught, tuition_per_session_vnd,
    fee_paid_vnd, commission_rate, calculated_refund_vnd, status
  ) values (
    v_ce.id, v_ticket.id, v_caller, trim(p_reason), p_claim_kind, v_start_source,
    v_start_date, v_coverage_end, p_sessions_taught, v_per_session,
    v_fee_paid, v_ce.commission_rate, v_refund, 'submitted'
  )
  returning * into v_existing;

  foreach v_path in array coalesce(p_evidence_paths, '{}') loop
    if v_path not like v_caller::text || '/%' or v_path ~* '^https?://' then
      raise exception 'Invalid private evidence storage path namespace';
    end if;
    insert into public.ticket_evidence (ticket_id, storage_path, uploaded_by)
    values (v_ticket.id, v_path, v_caller);
  end loop;

  if v_ce.status in ('assigned', 'trial_pending', 'awaiting_postpaid_fee') then
    update public.class_engagements
    set status = 'disputed', updated_at = now()
    where id = v_ce.id;
  end if;

  return jsonb_build_object(
    'ticket_id', v_ticket.id,
    'claim_id', v_existing.id,
    'calculated_refund_vnd', v_refund,
    'claim_kind', p_claim_kind,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.submit_insurance_claim(uuid, uuid, text, text, date, date, smallint, text[]) from public, anon, authenticated;
grant execute on function public.submit_insurance_claim(uuid, uuid, text, text, date, date, smallint, text[]) to authenticated, service_role;

-- 6.6 Admin Arbitration Decision RPC (locks ALL outcomes against 22-A3 concurrency)
create or replace function public.record_arbitration_decision(
  p_ticket_id uuid,
  p_operation_id uuid,
  p_action text,
  p_participant_reason text,
  p_verified_start_date date default null,
  p_verified_sessions_taught smallint default null,
  p_approved_refund_vnd bigint default null,
  p_learner_reopen_consent boolean default false,
  p_learner_reinstatement_consent boolean default false
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := auth.uid();
  v_ticket public.support_tickets;
  v_ce public.class_engagements;
  v_claim public.insurance_claims;
  v_decision public.arbitration_decisions;
  v_payout public.payouts;
  v_db_outcome text;
  v_refund bigint := 0;
  v_sessions smallint;
  v_start_date date;
  v_coverage_end timestamptz;
  v_next_ticket_status text;
  v_next_ce_status text;
  v_deposit_ledger_id uuid;
  v_payout_account_id uuid;
  v_payout_dest text;
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p where p.id = v_admin and p.is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;
  if coalesce(trim(p_participant_reason), '') = '' then
    raise exception 'Participant reason required';
  end if;

  select * into v_ticket from public.support_tickets where id = p_ticket_id for update;
  if not found then
    raise exception 'Support ticket not found';
  end if;

  if p_operation_id is not null then
    select * into v_decision
    from public.arbitration_decisions
    where ticket_id = v_ticket.id and operation_id = p_operation_id
    limit 1;
    if found then
      select * into v_payout from public.payouts where decision_id = v_decision.id;
      return jsonb_build_object(
        'ticket_id', v_ticket.id,
        'decision_id', v_decision.id,
        'payout_id', v_payout.id,
        'ticket_status', v_ticket.status,
        'deduplicated', true
      );
    end if;
  end if;

  if v_ticket.status not in ('open', 'under_review', 'awaiting_evidence') then
    raise exception '22-A3: Ticket already resolved or closed (%)', v_ticket.status;
  end if;

  select * into v_ce from public.class_engagements where id = v_ticket.engagement_id for update;

  if p_action = 'request_clarification' then
    update public.support_tickets
    set status = 'awaiting_evidence', updated_at = now()
    where id = v_ticket.id;

    update public.insurance_claims
    set status = 'under_review', updated_at = now()
    where ticket_id = v_ticket.id;

    return jsonb_build_object(
      'ticket_id', v_ticket.id,
      'decision_id', null,
      'payout_id', null,
      'ticket_status', 'awaiting_evidence',
      'engagement_status', v_ce.status,
      'deduplicated', false
    );
  end if;

  select * into v_claim from public.insurance_claims where ticket_id = v_ticket.id for update;

  if p_action = 'approve_insurance_refund' then
    if not found then
      raise exception 'No insurance claim attached to this ticket';
    end if;
    v_sessions := coalesce(p_verified_sessions_taught, v_claim.sessions_taught);
    if v_sessions = 0 and p_verified_start_date is null and v_claim.claim_kind = 'pre_start' then
      v_start_date := null;
      v_coverage_end := null;
      v_refund := v_claim.fee_paid_vnd;
      update public.insurance_claims
      set status = 'approved', sessions_taught = 0, calculated_refund_vnd = v_refund, updated_at = now()
      where id = v_claim.id;
    else
      v_start_date := coalesce(p_verified_start_date, v_claim.official_start_date);
      if v_start_date is null then
        raise exception 'FR-019: Admin verification of actual official_start_date is required when sessions_taught > 0';
      end if;
      v_coverage_end := (((v_start_date + 30)::text || ' 23:59:59')::timestamp at time zone 'Asia/Ho_Chi_Minh');
      v_refund := coalesce(
        p_approved_refund_vnd,
        least(v_claim.fee_paid_vnd, public.round_vnd_to_thousand(v_claim.fee_paid_vnd::numeric - (v_claim.commission_rate * v_claim.tuition_per_session_vnd::numeric * v_sessions::numeric)))
      );
      update public.insurance_claims
      set
        official_start_date = v_start_date,
        coverage_end_at = v_coverage_end,
        sessions_taught = v_sessions,
        calculated_refund_vnd = v_refund,
        start_date_source = 'admin_verified',
        status = case when v_refund = 0 then 'closed' else 'approved' end,
        updated_at = now()
      where id = v_claim.id;

      update public.class_engagements
      set official_start_date = v_start_date, updated_at = now()
      where id = v_ce.id;
    end if;

    v_db_outcome := case when v_refund = 0 then 'no_payout' else 'approve_insurance_refund' end;
    v_next_ticket_status := 'resolved';
    v_next_ce_status := 'cancelled';
  elsif p_action in ('approve_deposit_refund', 'reverse_deposit_forfeiture') then
    v_db_outcome := 'approve_deposit_refund';
    v_refund := coalesce(p_approved_refund_vnd, 100000);
    v_next_ticket_status := 'resolved';
    v_next_ce_status := 'cancelled';
  elsif p_action = 'reject' then
    v_db_outcome := 'reject';
    v_next_ticket_status := 'closed';
    v_next_ce_status := case when v_ce.assigned_at is not null then 'assigned' else 'cancelled' end;
    if v_claim.id is not null then
      update public.insurance_claims set status = 'rejected', updated_at = now() where id = v_claim.id;
    end if;
  elsif p_action = 'no_payout' then
    v_db_outcome := 'no_payout';
    v_next_ticket_status := 'resolved';
    v_next_ce_status := case when v_claim.id is not null then 'cancelled' when v_ce.assigned_at is not null then 'assigned' else 'cancelled' end;
    if v_claim.id is not null then
      update public.insurance_claims set status = 'closed', calculated_refund_vnd = 0, updated_at = now() where id = v_claim.id;
    end if;
  elsif p_action in ('accept_late_reinstatement', 'approve_unapplied_payment_refund') then
    v_db_outcome := 'no_payout';
    v_next_ticket_status := 'resolved';
    if p_action = 'accept_late_reinstatement' then
      if not p_learner_reinstatement_consent then
        raise exception 'Explicit Learner consent is required for late transfer reinstatement';
      end if;
      v_next_ce_status := 'assigned';
    else
      v_next_ce_status := 'cancelled';
    end if;
  else
    raise exception 'Unsupported arbitration action (%)', p_action;
  end if;

  insert into public.arbitration_decisions (
    ticket_id, decided_by, outcome, reason, operation_id
  ) values (
    v_ticket.id, v_admin, v_db_outcome, trim(p_participant_reason), p_operation_id
  )
  returning * into v_decision;

  if v_db_outcome in ('approve_insurance_refund', 'approve_deposit_refund') and v_refund > 0 then
    insert into public.payouts (
      decision_id,
      kind,
      amount_vnd,
      status,
      operation_id
    ) values (
      v_decision.id,
      case when v_db_outcome = 'approve_insurance_refund' then 'insurance_refund' else 'deposit_refund' end,
      v_refund,
      'approved',
      p_operation_id
    )
    returning * into v_payout;
  end if;

  update public.support_tickets
  set status = v_next_ticket_status, updated_at = now()
  where id = v_ticket.id;

  update public.class_engagements
  set status = v_next_ce_status, updated_at = now()
  where id = v_ce.id;

  -- Close assigned application / tuition_request cleanly when terminated without reopening (FR-031)
  if v_next_ce_status = 'cancelled' and not p_learner_reopen_consent then
    perform set_config('app.tb_allow_assignment_reopen', '1', true);
    update public.class_applications
    set status = 'closed_unselected'
    where id = v_ce.selected_application_id and status in ('selected', 'trial_scheduled', 'assigned');
    perform set_config('app.tb_allow_assignment_reopen', '0', true);

    update public.tuition_requests
    set
      status = case when status = 'assigned' then 'cancelled' else status end,
      recruitment_paused_at = case when status <> 'assigned' then coalesce(recruitment_paused_at, now()) else null end,
      recruitment_pause_reason = case when status <> 'assigned' then coalesce(nullif(recruitment_pause_reason, ''), 'class_cancelled') else recruitment_pause_reason end,
      closed_at = case when status = 'assigned' then now() else closed_at end,
      updated_at = now()
    where id = v_ce.tuition_request_id;
  end if;

  if p_learner_reopen_consent and v_next_ce_status = 'cancelled' then
    perform public.reopen_engagement_recruitment(v_ce.id, p_operation_id, true);
  end if;

  return jsonb_build_object(
    'ticket_id', v_ticket.id,
    'decision_id', v_decision.id,
    'payout_id', v_payout.id,
    'ticket_status', v_next_ticket_status,
    'engagement_status', v_next_ce_status,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.record_arbitration_decision(uuid, uuid, text, text, date, smallint, bigint, boolean, boolean) from public, anon, authenticated;
grant execute on function public.record_arbitration_decision(uuid, uuid, text, text, date, smallint, bigint, boolean, boolean) to authenticated, service_role;

-- 6.7 Standalone Deposit Refund Admin Review RPC (22-R2)
create or replace function public.review_deposit_refund(
  p_deposit_refund_id uuid,
  p_operation_id uuid,
  p_action text,
  p_reason text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := auth.uid();
  v_dr public.deposit_refunds;
  v_next_status text;
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p where p.id = v_admin and p.is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;
  if p_action not in ('approve', 'reject', 'reverse_forfeiture') then
    raise exception 'Invalid deposit refund review action';
  end if;

  select * into v_dr from public.deposit_refunds where id = p_deposit_refund_id for update;
  if not found then
    raise exception 'Deposit refund record not found';
  end if;

  if p_operation_id is not null and v_dr.operation_id = p_operation_id then
    return jsonb_build_object('deposit_refund_id', v_dr.id, 'status', v_dr.status, 'deduplicated', true);
  end if;

  if v_dr.status = 'completed' then
    raise exception 'Completed deposit refund is immutable';
  end if;

  if p_action = 'approve' and v_dr.status in ('pending_review', 'failed') then
    v_next_status := 'approved';
  elsif p_action = 'reverse_forfeiture' and v_dr.status = 'rejected' then
    v_next_status := 'approved';
  elsif p_action = 'reject' and v_dr.status in ('pending_review', 'approved', 'failed') then
    v_next_status := 'rejected';
  else
    raise exception 'Deposit refund status (%) cannot transition via %', v_dr.status, p_action;
  end if;

  update public.deposit_refunds
  set status = v_next_status, operation_id = coalesce(p_operation_id, operation_id), updated_at = now()
  where id = v_dr.id;

  return jsonb_build_object('deposit_refund_id', v_dr.id, 'status', v_next_status, 'deduplicated', false);
end;
$$;

revoke all on function public.review_deposit_refund(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_deposit_refund(uuid, uuid, text, text) to authenticated, service_role;

-- 6.8 Standalone Payment Exception Resolution RPC (18-A6 / 18-A10)
create or replace function public.resolve_payment_exception(
  p_ledger_id uuid,
  p_operation_id uuid,
  p_disposition text,
  p_participant_reason text,
  p_approved_refund_vnd bigint default 0,
  p_learner_consent boolean default false,
  p_internal_note text default '',
  p_ticket_id uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := auth.uid();
  v_pl public.payment_ledger;
  v_po public.payment_obligations;
  v_ce public.class_engagements;
  v_disp public.payment_exception_dispositions;
  v_payout_account_id uuid;
  v_status text;
  v_now timestamptz := now();
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p where p.id = v_admin and p.is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;

  select * into v_pl from public.payment_ledger where id = p_ledger_id for update;
  if not found or v_pl.status <> 'exception' then
    raise exception 'Exception payment ledger entry not found';
  end if;

  if p_operation_id is not null then
    select * into v_disp
    from public.payment_exception_dispositions
    where ledger_id = v_pl.id and operation_id = p_operation_id
    limit 1;
    if found then
      return jsonb_build_object(
        'disposition_id', v_disp.id,
        'status', v_disp.status,
        'engagement_id', v_disp.engagement_id,
        'deduplicated', true
      );
    end if;
  end if;

  select * into v_po from public.payment_obligations where id = v_pl.obligation_id for update;
  select * into v_ce from public.class_engagements where id = v_po.engagement_id for update;

  if p_disposition = 'reinstate_with_learner_consent' then
    if not p_learner_consent then
      raise exception '18-A6: Explicit Learner consent required for late transfer reinstatement';
    end if;
    if exists (
      select 1 from public.class_applications ca
      where ca.request_id = v_ce.tuition_request_id
        and ca.id <> v_ce.selected_application_id
        and ca.status in ('selected', 'trial_scheduled', 'assigned')
    ) then
      raise exception 'Another candidate already holds an active selection or assignment';
    end if;
    v_status := 'closed_no_payout';
  elsif p_disposition = 'refund_unapplied_transfer' then
    select tpa.id into v_payout_account_id
    from public.tutor_payout_accounts tpa
    where tpa.account_id = v_ce.tutor_id and tpa.verification_status = 'verified'
    order by tpa.is_default desc, tpa.created_at desc limit 1;
    if v_payout_account_id is null then
      raise exception 'Verified tutor payout account required to issue unapplied transfer refund';
    end if;
    v_status := 'approved';
  elsif p_disposition = 'apply_or_close_no_refund' then
    v_status := 'closed_no_payout';
  else
    raise exception 'Invalid payment exception disposition';
  end if;

  insert into public.payment_exception_dispositions (
    ledger_id, engagement_id, ticket_id, disposition, learner_consent_recorded,
    participant_reason, internal_note, approved_refund_vnd, payout_account_id,
    status, operation_id
  ) values (
    v_pl.id, v_ce.id, p_ticket_id, p_disposition, coalesce(p_learner_consent, false),
    trim(p_participant_reason), coalesce(p_internal_note, ''), coalesce(p_approved_refund_vnd, 0),
    v_payout_account_id, v_status, p_operation_id
  )
  returning * into v_disp;

  if p_disposition = 'reinstate_with_learner_consent' then
    update public.payment_obligations set status = 'paid', updated_at = v_now where id = v_po.id;
    if v_po.kind = 'postpaid_deposit' then
      update public.class_engagements
      set status = 'trial_pending', contact_released_at = coalesce(contact_released_at, v_now), updated_at = v_now
      where id = v_ce.id;
    else
      update public.class_engagements
      set status = 'assigned', assigned_at = coalesce(assigned_at, v_now), contact_released_at = coalesce(contact_released_at, v_now), updated_at = v_now
      where id = v_ce.id;
      update public.class_applications
      set status = 'assigned'
      where id = v_ce.selected_application_id and status in ('selected', 'trial_scheduled');
    end if;
  end if;

  return jsonb_build_object(
    'disposition_id', v_disp.id,
    'status', v_disp.status,
    'engagement_id', v_ce.id,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.resolve_payment_exception(uuid, uuid, text, text, bigint, boolean, text, uuid) from public, anon, authenticated;
grant execute on function public.resolve_payment_exception(uuid, uuid, text, text, bigint, boolean, text, uuid) to authenticated, service_role;

-- 6.9 Manual Outbound Payout / Deposit Return Completion RPC (FR-029)
create or replace function public.complete_manual_disbursement(
  p_kind text,
  p_record_id uuid,
  p_operation_id uuid,
  p_transfer_reference text,
  p_proof_storage_path text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := auth.uid();
  v_now timestamptz := now();
  v_cur_status text;
  v_cur_op uuid;
  v_completed_at timestamptz;
begin
  if v_admin is null or not exists (
    select 1 from public.profiles p where p.id = v_admin and p.is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;
  if coalesce(trim(p_transfer_reference), '') = ''
     or coalesce(trim(p_proof_storage_path), '') = ''
     or p_proof_storage_path ~* '^https?://'
     or p_proof_storage_path not like v_admin::text || '/%' then
    raise exception 'Valid transfer_reference and admin private proof_storage_path required';
  end if;

  if p_kind = 'payout' then
    select status, operation_id, completed_at into v_cur_status, v_cur_op, v_completed_at
    from public.payouts where id = p_record_id for update;
    if not found then raise exception 'Payout not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object('kind', p_kind, 'record_id', p_record_id, 'status', 'completed', 'completed_at', v_completed_at, 'deduplicated', true);
    end if;
    update public.payouts
    set status = 'completed', transfer_reference = trim(p_transfer_reference),
        proof_storage_path = trim(p_proof_storage_path), processed_by = v_admin,
        completed_at = v_now, operation_id = coalesce(p_operation_id, operation_id), updated_at = v_now
    where id = p_record_id;
  elsif p_kind = 'deposit_refund' then
    select status, operation_id, completed_at into v_cur_status, v_cur_op, v_completed_at
    from public.deposit_refunds where id = p_record_id for update;
    if not found then raise exception 'Deposit refund not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object('kind', p_kind, 'record_id', p_record_id, 'status', 'completed', 'completed_at', v_completed_at, 'deduplicated', true);
    end if;
    update public.deposit_refunds
    set status = 'completed', transfer_reference = trim(p_transfer_reference),
        proof_storage_path = trim(p_proof_storage_path), processed_by = v_admin,
        completed_at = v_now, operation_id = coalesce(p_operation_id, operation_id), updated_at = v_now
    where id = p_record_id;
  elsif p_kind = 'payment_exception' then
    select status, operation_id, completed_at into v_cur_status, v_cur_op, v_completed_at
    from public.payment_exception_dispositions where id = p_record_id for update;
    if not found then raise exception 'Payment exception disposition not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object('kind', p_kind, 'record_id', p_record_id, 'status', 'completed', 'completed_at', v_completed_at, 'deduplicated', true);
    end if;
    update public.payment_exception_dispositions
    set status = 'completed', transfer_reference = trim(p_transfer_reference),
        proof_storage_path = trim(p_proof_storage_path), processed_by = v_admin,
        completed_at = v_now, operation_id = coalesce(p_operation_id, operation_id), updated_at = v_now
    where id = p_record_id;
  else
    raise exception 'Unsupported manual disbursement kind (%)', p_kind;
  end if;

  return jsonb_build_object(
    'kind', p_kind,
    'record_id', p_record_id,
    'status', 'completed',
    'completed_at', v_now,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.complete_manual_disbursement(text, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.complete_manual_disbursement(text, uuid, uuid, text, text) to authenticated, service_role;

-- 6.10 Coordinated Recruitment Reopening (FR-013 pre-assign & 22-A5 post-assign)
create or replace function public.reopen_engagement_recruitment(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_learner_consent boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_caller uuid := auth.uid();
  v_is_admin boolean := false;
  v_ce public.class_engagements;
  v_req public.tuition_requests;
  v_restored uuid[] := '{}';
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;
  if not coalesce(p_learner_consent, false) then
    raise exception 'FR-013 / FR-031: Explicit Learner consent required to reopen recruitment';
  end if;

  select exists (select 1 from public.profiles p where p.id = v_caller and p.is_admin = true) into v_is_admin;
  select * into v_ce from public.class_engagements where id = p_engagement_id for update;
  if not found then
    raise exception 'Engagement not found';
  end if;

  if not v_is_admin and (
    v_ce.learner_id <> v_caller
    or not exists (select 1 from public.profiles p where p.id = v_caller and p.active_role = 'learner')
  ) then
    raise exception 'Learner owner in Learner Mode or Admin required';
  end if;

  if v_ce.status <> 'cancelled' then
    raise exception 'Engagement must be cancelled before reopening recruitment';
  end if;

  select * into v_req from public.tuition_requests where id = v_ce.tuition_request_id for update;

  if v_req.status = 'assigned' then
    perform set_config('app.tb_allow_assignment_reopen', '1', true);

    update public.class_applications
    set status = 'closed_unselected'
    where id = v_ce.selected_application_id
      and status in ('selected', 'trial_scheduled', 'assigned');

    with restored as (
      update public.class_applications
      set status = 'pending', closed_by_assignment_id = null
      where request_id = v_req.id
        and closed_by_assignment_id = v_ce.selected_application_id
        and status = 'closed_unselected'
      returning id
    )
    select coalesce(array_agg(id), '{}') into v_restored from restored;

    perform set_config('app.tb_allow_assignment_reopen', '0', true);

    update public.tuition_requests
    set
      status = 'available',
      recruitment_paused_at = null,
      recruitment_pause_reason = '',
      closed_at = null,
      updated_at = now()
    where id = v_req.id;

    insert into public.tuition_request_events (request_id, event_type)
    values (v_req.id, 'recruitment_reopened');
  else
    perform public.reopen_tuition_recruitment(v_req.id);
  end if;

  return jsonb_build_object(
    'engagement_id', v_ce.id,
    'request_id', v_req.id,
    'restored_application_ids', v_restored,
    'status', 'available'
  );
end;
$$;

revoke all on function public.reopen_engagement_recruitment(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.reopen_engagement_recruitment(uuid, uuid, boolean) to authenticated, service_role;
