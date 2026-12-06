-- ============================================================================
-- Migration #17: PA5 Integration Stabilization & Cross-Module Bug Remediation (Wave 006)
-- File: src/supabase/migrations/20261206120000_pa5_integration_stabilization.sql
-- Author: Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ
-- Reviewer: Nguyễn Hồ Quang Hiển | Editor: Nguyễn Hồ Quang Hiển
--
-- Execution Order: Runs strictly AFTER Migration #16 (20261205180000_tutor_suspension_management.sql).
-- Historical Invariant: Migrations 1-16 MUST NOT be modified.
--
-- Scope (Wave 006 + Wave 007 Forward-Compatible Schema Readiness):
--   1. Single-source PostgreSQL ICT pilot-window clock RPC (get_payment_pilot_clock).
--   2. Atomic UC-16 -> UC-18 provisioning in select_tuition_candidate(uuid) creating class_engagements.
--   3. FR-018 single-active tutor_payout_accounts lifecycle (is_active, rejection_reason, reviewed_by,
--      reviewed_at, partial unique index, upsert/deactivate/review RPCs, active-account filtering).
--   4. UC-17a column grant: GRANT INSERT (status) ON public.schedule_reports TO authenticated.
--   5. Durable ticket supplements (public.ticket_supplements + RLS + supplement_support_ticket RPC
--      with I2 default note for evidence-only supplements and awaiting_evidence -> under_review).
--   6. UC-19/UC-22 trigger/CHECK deadlock fix (pre_start -> in_coverage promotion), U1 column-level
--      confidentiality on arbitration_decisions & deposit_refunds + Admin note reader RPCs,
--      and complete record_arbitration_decision / review_deposit_refund side effects.
--   7. 22-A5 Learner-consented reopen on 'cancelled' requests & resolve_payment_exception pause/app sync
--      (preserving Migration #13 guard_tuition_application price_unit rules).
--   8. Wave 007 readiness: email_notifications (body_context, next_retry_at, 'abandoned' status)
--      and complete_manual_disbursement returning tutor_id, amount_vnd, transfer_reference.
--   9. X2 RLS/RPC hygiene (drop redundant tutor_credentials_owner_deactivate_pending; fix
--      dismiss_tutor_suspension_referral replay deduplicated=true) and 4 composite lookup indexes.
-- ============================================================================

-- ============================================================================
-- 1. Single-Source Pilot Window Clock Helper (P2-CLOCK, FR-008)
-- ============================================================================
create or replace function public.get_payment_pilot_clock() returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_now_ict timestamp := v_now at time zone 'Asia/Ho_Chi_Minh';
  v_is_pilot boolean := (
    v_now_ict >= timestamp '2026-12-01 00:00:00'
    and v_now_ict < timestamp '2027-02-01 00:00:00'
  );
begin
  return jsonb_build_object(
    'server_now', v_now,
    'is_pilot_window', v_is_pilot
  );
end;
$$;

revoke all on function public.get_payment_pilot_clock() from public, anon, authenticated;
grant execute on function public.get_payment_pilot_clock() to authenticated, service_role;

-- ============================================================================
-- 2. Atomic UC-16 -> UC-18 Candidate Selection & Engagement Snapshot (DB-17-1, P0-2, FR-001)
-- ============================================================================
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

  if r.recruitment_paused_at is not null then
    raise exception 'Recruitment is paused';
  end if;

  select * into a from public.class_applications where id = p_application for update;

  -- Compute deterministic engagement snapshot metrics matching ensure_engagement_for_application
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

  -- Idempotent replay when already selected: ensure non-cancelled engagement exists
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
end $$;

revoke all on function public.select_tuition_candidate(uuid) from public, anon;
grant execute on function public.select_tuition_candidate(uuid) to authenticated;

-- ============================================================================
-- 3. FR-018 Tutor Payout Accounts Lifecycle (P0-7, FR-003)
-- ============================================================================
alter table public.tutor_payout_accounts
  add column if not exists is_active boolean not null default true,
  add column if not exists rejection_reason text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

-- Archive any older duplicate rows if multiple rows existed per account prior to Migration #17
with ranked_payout_accounts as (
  select
    id,
    row_number() over (
      partition by account_id
      order by is_default desc, (verification_status = 'verified') desc, created_at desc, id desc
    ) as rn
  from public.tutor_payout_accounts
  where is_active = true
)
update public.tutor_payout_accounts tpa
set is_active = false, is_default = false, updated_at = now()
from ranked_payout_accounts rpa
where tpa.id = rpa.id and rpa.rn > 1;

create unique index if not exists tutor_payout_accounts_one_active_per_account
  on public.tutor_payout_accounts (account_id)
  where is_active = true;

grant update (is_active) on public.tutor_payout_accounts to authenticated;

create or replace function public.guard_tutor_payout_account_update() returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_bank_changed boolean := (
    new.bank_code is distinct from old.bank_code
    or new.bank_name is distinct from old.bank_name
    or new.account_number_last4 is distinct from old.account_number_last4
    or new.account_number_ref is distinct from old.account_number_ref
    or new.account_holder_name is distinct from old.account_holder_name
  );
begin
  if new.account_id is distinct from old.account_id then
    raise exception 'Payout account ownership cannot be transferred';
  end if;

  if old.verification_status = 'verified' and v_bank_changed then
    raise exception 'Verified payout account bank details are immutable; add a new payout account for re-verification';
  end if;

  if current_user = 'authenticated' and old.verification_status = 'rejected' and v_bank_changed then
    new.verification_status := 'pending';
    new.rejection_reason := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;

  new.updated_at := now();
  return new;
end $$;

revoke all on function public.guard_tutor_payout_account_update() from public, anon, authenticated;

create or replace function public.upsert_tutor_payout_account(
  p_bank_code text,
  p_bank_name text,
  p_account_number text,
  p_account_holder_name text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_clean_number text := regexp_replace(coalesce(trim(p_account_number), ''), '\s+', '', 'g');
  v_last4 text;
  v_row public.tutor_payout_accounts;
begin
  if v_caller is null or not exists (
    select 1
    from public.tutor_profiles tp
    where tp.account_id = v_caller
      and tp.verification_status in ('verified', 'suspended')
  ) then
    raise exception 'Verified tutor account required';
  end if;

  if coalesce(trim(p_bank_code), '') = ''
     or coalesce(trim(p_bank_name), '') = ''
     or coalesce(trim(p_account_holder_name), '') = ''
     or char_length(v_clean_number) < 6
     or char_length(v_clean_number) > 34 then
    raise exception 'Valid bank code, bank name, account holder name, and account number (6-34 chars) required';
  end if;

  v_last4 := right(v_clean_number, 4);

  update public.tutor_payout_accounts
  set is_active = false, is_default = false, updated_at = now()
  where account_id = v_caller and is_active = true;

  insert into public.tutor_payout_accounts (
    account_id, bank_code, bank_name, account_number_last4,
    account_number_ref, account_holder_name, verification_status,
    is_default, is_active
  ) values (
    v_caller, trim(p_bank_code), trim(p_bank_name), v_last4,
    v_clean_number, upper(trim(p_account_holder_name)), 'pending',
    true, true
  )
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'bank_code', v_row.bank_code,
    'bank_name', v_row.bank_name,
    'account_number_last4', v_row.account_number_last4,
    'account_holder_name', v_row.account_holder_name,
    'verification_status', v_row.verification_status,
    'rejection_reason', v_row.rejection_reason,
    'reviewed_at', v_row.reviewed_at,
    'is_active', v_row.is_active,
    'created_at', v_row.created_at,
    'updated_at', v_row.updated_at
  );
end;
$$;

revoke all on function public.upsert_tutor_payout_account(text, text, text, text) from public, anon, authenticated;
grant execute on function public.upsert_tutor_payout_account(text, text, text, text) to authenticated, service_role;

create or replace function public.deactivate_tutor_payout_account(
  p_payout_account_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_row public.tutor_payout_accounts;
begin
  if v_caller is null or not exists (
    select 1
    from public.tutor_profiles tp
    where tp.account_id = v_caller
      and tp.verification_status in ('verified', 'suspended')
  ) then
    raise exception 'Verified tutor account required';
  end if;

  select * into v_row
  from public.tutor_payout_accounts
  where id = p_payout_account_id and account_id = v_caller
  for update;

  if not found then
    raise exception 'Tutor payout account not found';
  end if;

  if v_row.is_active then
    update public.tutor_payout_accounts
    set is_active = false, is_default = false, updated_at = now()
    where id = v_row.id;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'deactivated', true
  );
end;
$$;

revoke all on function public.deactivate_tutor_payout_account(uuid) from public, anon, authenticated;
grant execute on function public.deactivate_tutor_payout_account(uuid) to authenticated, service_role;

drop function if exists public.review_tutor_payout_account(uuid, text);
create or replace function public.review_tutor_payout_account(
  p_payout_account_id uuid,
  p_status text,
  p_rejection_reason text default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_updated_id uuid;
begin
  if v_admin_id is null or not exists (
    select 1 from public.profiles where id = v_admin_id and is_admin = true
  ) then
    raise exception 'Admin privileges required';
  end if;

  if p_status not in ('verified', 'rejected') then
    raise exception 'Invalid payout account review status';
  end if;

  if p_status = 'rejected' and coalesce(trim(p_rejection_reason), '') = '' then
    raise exception 'Rejection reason is required when rejecting a payout account';
  end if;

  update public.tutor_payout_accounts
  set
    verification_status = p_status,
    rejection_reason = case when p_status = 'rejected' then trim(p_rejection_reason) else null end,
    reviewed_by = v_admin_id,
    reviewed_at = now(),
    updated_at = now()
  where id = p_payout_account_id
    and is_active = true
  returning id into v_updated_id;

  if v_updated_id is null then
    raise exception 'Active tutor payout account not found';
  end if;

  return v_updated_id;
end;
$$;

revoke all on function public.review_tutor_payout_account(uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_tutor_payout_account(uuid, text, text) to authenticated, service_role;

-- Filter is_active = true on INSERT in deposit_refunds & payment_exception_dispositions while keeping archived history valid on UPDATE
create or replace function public.guard_deposit_refund_integrity() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_engagement_tutor_id uuid;
begin
  if tg_op = 'UPDATE' and old.status = 'completed' and (
    new.status is distinct from old.status
    or new.engagement_id is distinct from old.engagement_id
    or new.deposit_ledger_id is distinct from old.deposit_ledger_id
    or new.approved_amount_vnd is distinct from old.approved_amount_vnd
    or new.payout_account_id is distinct from old.payout_account_id
    or new.transfer_reference is distinct from old.transfer_reference
    or new.proof_storage_path is distinct from old.proof_storage_path
    or new.processed_by is distinct from old.processed_by
    or new.completed_at is distinct from old.completed_at
  ) then
    raise exception 'Completed deposit refund is immutable and cannot be reverted';
  end if;

  select ce.tutor_id
    into v_engagement_tutor_id
  from public.class_engagements ce
  where ce.id = new.engagement_id
  for update;

  if v_engagement_tutor_id is null then
    raise exception 'Deposit refund must reference an existing class engagement';
  end if;

  if not exists (
    select 1
    from public.payment_ledger pl
    join public.payment_obligations po on po.id = pl.obligation_id
    where pl.id = new.deposit_ledger_id
      and po.engagement_id = new.engagement_id
      and po.kind = 'postpaid_deposit'
      and pl.status = 'matched'
  ) then
    raise exception 'Deposit refund must reference a matched postpaid_deposit payment ledger of the same engagement';
  end if;

  if not exists (
    select 1
    from public.tutor_payout_accounts tpa
    where tpa.id = new.payout_account_id
      and tpa.account_id = v_engagement_tutor_id
      and tpa.verification_status = 'verified'
      and (tg_op = 'UPDATE' and new.payout_account_id = old.payout_account_id or tpa.is_active = true)
  ) then
    raise exception 'Deposit refund payout_account_id must be an active verified payout account belonging to the engagement tutor';
  end if;

  if new.processed_by is not null and not exists (
    select 1 from public.profiles p where p.id = new.processed_by and p.is_admin = true
  ) then
    raise exception 'Deposit refund processed_by must reference an admin profile';
  end if;

  if new.status in ('approved', 'processing', 'completed') and exists (
    select 1
    from public.payouts pay
    join public.arbitration_decisions ad on ad.id = pay.decision_id
    join public.support_tickets st on st.id = ad.ticket_id
    where st.engagement_id = new.engagement_id
      and pay.kind = 'deposit_refund'
      and pay.status in ('approved', 'processing', 'completed')
  ) then
    raise exception 'Deposit refund already authorized via arbitration payout for this engagement';
  end if;

  return new;
end $$;

revoke all on function public.guard_deposit_refund_integrity() from public, anon, authenticated;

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
      and (tg_op = 'UPDATE' and new.payout_account_id = old.payout_account_id or tpa.is_active = true)
  ) then
    raise exception 'Exception refund payout_account_id must be an active verified payout account of the tutor';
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

-- Update commit_engagement_plan to require an active verified payout account (tpa.is_active = true)
create or replace function public.commit_engagement_plan(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_payment_plan text,
  p_expected_monthly_vnd bigint,
  p_expected_fee_vnd bigint
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
    where tpa.account_id = v_caller
      and tpa.is_active = true
      and tpa.verification_status = 'verified'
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

-- ============================================================================
-- 4. UC-17a Schedule Report Column Grant (DB-17-2, P0-4, FR-009)
-- ============================================================================
grant insert (status) on public.schedule_reports to authenticated;

-- ============================================================================
-- 5. Durable Ticket Supplements & RPC (DB-17-5, P1-SUPP, I1, I2, FR-015)
-- ============================================================================
create table if not exists public.ticket_supplements (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete restrict,
  author_id uuid not null references public.profiles(id) on delete restrict,
  author_role text not null check (author_role in ('learner', 'tutor', 'admin')),
  note text not null check (char_length(trim(note)) between 1 and 2000),
  evidence_paths text[] not null default '{}',
  operation_id uuid,
  created_at timestamptz not null default now()
);

create unique index if not exists ticket_supplements_ticket_operation_unique
  on public.ticket_supplements (ticket_id, operation_id)
  where operation_id is not null;

create index if not exists ticket_supplements_ticket_created_idx
  on public.ticket_supplements (ticket_id, created_at asc);

alter table public.ticket_supplements enable row level security;
revoke all on public.ticket_supplements from public, anon, authenticated;
grant select on public.ticket_supplements to authenticated;
grant all on public.ticket_supplements to service_role;

drop policy if exists ticket_supplements_participant_or_admin_select on public.ticket_supplements;
create policy ticket_supplements_participant_or_admin_select on public.ticket_supplements
  for select to authenticated
  using (
    public.is_current_user_admin()
    or exists (
      select 1
      from public.support_tickets st
      join public.class_engagements ce on ce.id = st.engagement_id
      join public.profiles p on p.id = (select auth.uid())
      where st.id = ticket_id
        and (
          (ce.learner_id = (select auth.uid()) and p.active_role = 'learner')
          or (ce.tutor_id = (select auth.uid()) and p.is_tutor = true and p.active_role = 'tutor')
        )
    )
  );

create or replace function public.supplement_support_ticket(
  p_ticket_id uuid,
  p_operation_id uuid,
  p_note text default null,
  p_evidence_paths text[] default '{}'
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_profile public.profiles;
  v_ticket public.support_tickets;
  v_ce public.class_engagements;
  v_existing public.ticket_supplements;
  v_author_role text;
  v_note text;
  v_clean_paths text[] := coalesce(p_evidence_paths, '{}');
  v_path text;
  v_next_status text;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  select * into v_profile from public.profiles where id = v_caller;
  if not found then
    raise exception 'Account profile not found';
  end if;

  select * into v_ticket from public.support_tickets where id = p_ticket_id for update;
  if not found then
    raise exception 'Support ticket not found';
  end if;

  select * into v_ce from public.class_engagements where id = v_ticket.engagement_id;
  if not found then
    raise exception 'Engagement not found';
  end if;

  if v_profile.is_admin then
    v_author_role := 'admin';
  elsif v_ce.learner_id = v_caller and v_profile.active_role = 'learner' then
    v_author_role := 'learner';
  elsif v_ce.tutor_id = v_caller and v_profile.is_tutor and v_profile.active_role = 'tutor' then
    v_author_role := 'tutor';
  else
    raise exception 'Participant in active role or Administrator required';
  end if;

  if p_operation_id is not null then
    select * into v_existing
    from public.ticket_supplements
    where ticket_id = v_ticket.id and operation_id = p_operation_id
    limit 1;
    if found then
      return jsonb_build_object(
        'ticket_id', v_ticket.id,
        'supplement_id', v_existing.id,
        'ticket_status', v_ticket.status,
        'note_recorded', true,
        'evidence_added', coalesce(array_length(v_existing.evidence_paths, 1), 0),
        'deduplicated', true
      );
    end if;
  end if;

  if v_ticket.status in ('resolved', 'closed') then
    raise exception 'Support ticket is already closed and cannot accept supplements';
  end if;

  if coalesce(trim(p_note), '') = '' and coalesce(array_length(v_clean_paths, 1), 0) = 0 then
    raise exception 'Supplement note or evidence attachment is required';
  end if;

  -- I2: Evidence-only supplements default cleanly to Vietnamese summary text
  v_note := coalesce(nullif(trim(p_note), ''), 'Đã bổ sung tệp minh chứng đính kèm.');

  foreach v_path in array v_clean_paths loop
    if v_path not like v_caller::text || '/%' or v_path ~* '^https?://' then
      raise exception 'Invalid private evidence storage path namespace';
    end if;
    insert into public.ticket_evidence (ticket_id, storage_path, uploaded_by)
    values (v_ticket.id, v_path, v_caller)
    on conflict (storage_path) do nothing;
  end loop;

  insert into public.ticket_supplements (
    ticket_id, author_id, author_role, note, evidence_paths, operation_id
  ) values (
    v_ticket.id, v_caller, v_author_role, v_note, v_clean_paths, p_operation_id
  )
  returning * into v_existing;

  v_next_status := case
    when v_ticket.status = 'awaiting_evidence' and v_author_role <> 'admin' then 'under_review'
    else v_ticket.status
  end;

  if v_next_status is distinct from v_ticket.status then
    update public.support_tickets
    set status = v_next_status, updated_at = now()
    where id = v_ticket.id;
  end if;

  return jsonb_build_object(
    'ticket_id', v_ticket.id,
    'supplement_id', v_existing.id,
    'ticket_status', v_next_status,
    'note_recorded', true,
    'evidence_added', coalesce(array_length(v_clean_paths, 1), 0),
    'deduplicated', false
  );
end;
$$;

revoke all on function public.supplement_support_ticket(uuid, uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.supplement_support_ticket(uuid, uuid, text, text[]) to authenticated, service_role;

-- ============================================================================
-- 6. Application Reopen Guard Extension (Preserves Migration #13 price_unit check)
-- ============================================================================
create or replace function public.guard_tuition_application() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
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
      or (v_allow_reopen and old.status = 'closed_unselected' and new.status in ('pending', 'selected', 'trial_scheduled', 'assigned'))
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
-- 7. UC-19/UC-22 Pre-Start Promotion, U1 Admin Notes & Reopen/Arbitration RPCs
-- ============================================================================
grant update (claim_kind) on public.insurance_claims to authenticated;

create or replace function public.guard_insurance_claim_pre_decision() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_has_decision boolean := exists (
    select 1 from public.arbitration_decisions ad where ad.ticket_id = old.ticket_id
  );
begin
  if new.ticket_id is distinct from old.ticket_id
     or new.engagement_id is distinct from old.engagement_id
     or new.claimant_id is distinct from old.claimant_id then
    raise exception 'Insurance claim identity is immutable';
  end if;

  if new.claim_kind is distinct from old.claim_kind then
    if v_has_decision
       or not (
         old.claim_kind = 'pre_start'
         and new.claim_kind = 'in_coverage'
         and new.start_date_source = 'admin_verified'
       ) then
      raise exception 'Insurance claim identity and claim_kind are immutable';
    end if;
  end if;

  if v_has_decision and (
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

-- U1: Add Admin-only audit columns and protect internal_note / admin_contact_record via column-level SELECT
alter table public.arbitration_decisions
  add column if not exists internal_note text not null default '',
  add column if not exists admin_contact_record text;

alter table public.deposit_refunds
  add column if not exists review_reason text,
  add column if not exists internal_note text not null default '';

revoke select on public.arbitration_decisions from authenticated;
grant select (
  id, ticket_id, decided_by, outcome, reason, decided_at, created_at, operation_id
) on public.arbitration_decisions to authenticated;

revoke select on public.deposit_refunds from authenticated;
grant select (
  id, engagement_id, deposit_ledger_id, approved_amount_vnd, return_due_at,
  payout_account_id, payout_destination_ref, status, transfer_reference,
  proof_storage_path, processed_by, completed_at, created_at, updated_at,
  operation_id, review_reason
) on public.deposit_refunds to authenticated;

create or replace function public.get_admin_arbitration_notes(p_ticket_id uuid) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin privileges required';
  end if;

  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'decision_id', ad.id,
          'internal_note', ad.internal_note,
          'admin_contact_record', ad.admin_contact_record
        )
        order by ad.decided_at desc
      )
      from public.arbitration_decisions ad
      where ad.ticket_id = p_ticket_id
    ),
    '[]'::jsonb
  );
end;
$$;

revoke all on function public.get_admin_arbitration_notes(uuid) from public, anon, authenticated;
grant execute on function public.get_admin_arbitration_notes(uuid) to authenticated, service_role;

create or replace function public.get_admin_deposit_refund_notes(p_deposit_refund_id uuid) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_dr public.deposit_refunds;
begin
  if not public.is_current_user_admin() then
    raise exception 'Admin privileges required';
  end if;

  select * into v_dr from public.deposit_refunds where id = p_deposit_refund_id;
  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'deposit_refund_id', v_dr.id,
    'review_reason', v_dr.review_reason,
    'internal_note', v_dr.internal_note
  );
end;
$$;

revoke all on function public.get_admin_deposit_refund_notes(uuid) from public, anon, authenticated;
grant execute on function public.get_admin_deposit_refund_notes(uuid) to authenticated, service_role;

-- 22-A5 Coordinated Reopening (allows reopening 'assigned' OR arbitration-'cancelled' requests upon Learner consent)
create or replace function public.reopen_tuition_recruitment(p_request uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.tuition_requests;
begin
  select * into r from public.tuition_requests where id = p_request for update;
  if not found or r.status = 'assigned' then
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
      closed_at = null,
      updated_at = now()
  where id = r.id;

  insert into public.tuition_request_events (request_id, event_type)
  values (r.id, 'recruitment_reopened');
end $$;

revoke all on function public.reopen_tuition_recruitment(uuid) from public, anon, authenticated;
grant execute on function public.reopen_tuition_recruitment(uuid) to service_role;

create or replace function public.reopen_engagement_recruitment(
  p_engagement_id uuid,
  p_operation_id uuid,
  p_learner_consent boolean
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
    raise exception 'Explicit Learner consent required to reopen recruitment';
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

  if v_req.status in ('assigned', 'cancelled') then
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

-- Updated Admin Arbitration Decision RPC (DB-17-3)
drop function if exists public.record_arbitration_decision(uuid, uuid, text, text, date, smallint, bigint, boolean, boolean);
create or replace function public.record_arbitration_decision(
  p_ticket_id uuid,
  p_operation_id uuid,
  p_action text,
  p_participant_reason text,
  p_verified_start_date date default null,
  p_verified_sessions_taught smallint default null,
  p_approved_refund_vnd bigint default null,
  p_learner_reopen_consent boolean default false,
  p_learner_reinstatement_consent boolean default false,
  p_internal_note text default null,
  p_admin_contact_record text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_ticket public.support_tickets;
  v_ce public.class_engagements;
  v_claim public.insurance_claims;
  v_decision public.arbitration_decisions;
  v_payout public.payouts;
  v_existing_supp public.ticket_supplements;
  v_existing_dr public.deposit_refunds;
  v_target_ob public.payment_obligations;
  v_db_outcome text;
  v_refund bigint := 0;
  v_sessions smallint;
  v_start_date date;
  v_coverage_end timestamptz;
  v_next_ticket_status text;
  v_next_ce_status text;
  v_now timestamptz := now();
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

    if p_action = 'request_clarification' then
      select * into v_existing_supp
      from public.ticket_supplements
      where ticket_id = v_ticket.id and operation_id = p_operation_id
      limit 1;
      if found then
        select * into v_ce from public.class_engagements where id = v_ticket.engagement_id;
        return jsonb_build_object(
          'ticket_id', v_ticket.id,
          'decision_id', null,
          'payout_id', null,
          'supplement_id', v_existing_supp.id,
          'ticket_status', v_ticket.status,
          'engagement_status', v_ce.status,
          'deduplicated', true
        );
      end if;
    end if;
  end if;

  if v_ticket.status not in ('open', 'under_review', 'awaiting_evidence') then
    raise exception '22-A3: Ticket already resolved or closed (%)', v_ticket.status;
  end if;

  select * into v_ce from public.class_engagements where id = v_ticket.engagement_id for update;

  if p_action = 'request_clarification' then
    insert into public.ticket_supplements (
      ticket_id, author_id, author_role, note, operation_id
    ) values (
      v_ticket.id, v_admin, 'admin', trim(p_participant_reason), p_operation_id
    )
    returning * into v_existing_supp;

    update public.support_tickets
    set status = 'awaiting_evidence', updated_at = v_now
    where id = v_ticket.id;

    update public.insurance_claims
    set status = 'under_review', updated_at = v_now
    where ticket_id = v_ticket.id;

    return jsonb_build_object(
      'ticket_id', v_ticket.id,
      'decision_id', null,
      'payout_id', null,
      'supplement_id', v_existing_supp.id,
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
      v_refund := coalesce(p_approved_refund_vnd, v_claim.fee_paid_vnd);
      update public.insurance_claims
      set status = case when v_refund = 0 then 'closed' else 'approved' end,
          sessions_taught = 0,
          calculated_refund_vnd = v_refund,
          updated_at = v_now
      where id = v_claim.id;
    else
      v_start_date := coalesce(p_verified_start_date, v_claim.official_start_date);
      if v_start_date is null then
        raise exception 'Admin verification of actual official_start_date is required when sessions_taught > 0';
      end if;
      v_coverage_end := (((v_start_date + 30)::text || ' 23:59:59')::timestamp at time zone 'Asia/Ho_Chi_Minh');
      v_refund := coalesce(
        p_approved_refund_vnd,
        least(v_claim.fee_paid_vnd, public.round_vnd_to_thousand(v_claim.fee_paid_vnd::numeric - (v_claim.commission_rate * v_claim.tuition_per_session_vnd::numeric * v_sessions::numeric)))
      );
      -- Promote pre_start -> in_coverage cleanly alongside start_date_source = 'admin_verified'
      update public.insurance_claims
      set
        start_date_source = 'admin_verified',
        claim_kind = 'in_coverage',
        official_start_date = v_start_date,
        coverage_end_at = v_coverage_end,
        sessions_taught = v_sessions,
        calculated_refund_vnd = v_refund,
        status = case when v_refund = 0 then 'closed' else 'approved' end,
        updated_at = v_now
      where id = v_claim.id;

      update public.class_engagements
      set official_start_date = v_start_date, updated_at = v_now
      where id = v_ce.id;
    end if;

    v_db_outcome := case when v_refund = 0 then 'no_payout' else 'approve_insurance_refund' end;
    v_next_ticket_status := 'resolved';
    v_next_ce_status := 'cancelled';
  elsif p_action = 'approve_deposit_refund' then
    select * into v_existing_dr
    from public.deposit_refunds
    where engagement_id = v_ce.id
    order by created_at desc
    limit 1
    for update;

    v_refund := coalesce(p_approved_refund_vnd, 100000);
    if v_existing_dr.id is not null and v_existing_dr.status in ('pending_review', 'rejected', 'failed') then
      update public.deposit_refunds
      set
        status = 'approved',
        approved_amount_vnd = case when v_refund > 0 then v_refund else approved_amount_vnd end,
        review_reason = trim(p_participant_reason),
        internal_note = coalesce(p_internal_note, ''),
        operation_id = coalesce(p_operation_id, operation_id),
        updated_at = v_now
      where id = v_existing_dr.id;
      v_db_outcome := 'no_payout';
    else
      v_db_outcome := 'approve_deposit_refund';
    end if;
    v_next_ticket_status := 'resolved';
    v_next_ce_status := 'cancelled';
  elsif p_action = 'reverse_deposit_forfeiture' then
    select * into v_existing_dr
    from public.deposit_refunds
    where engagement_id = v_ce.id
    order by created_at desc
    limit 1
    for update;

    v_refund := coalesce(p_approved_refund_vnd, 100000);
    if v_existing_dr.id is not null then
      if v_existing_dr.status = 'completed' then
        raise exception 'Deposit refund is already completed';
      end if;
      update public.deposit_refunds
      set
        status = 'approved',
        approved_amount_vnd = case when v_refund > 0 then v_refund else approved_amount_vnd end,
        review_reason = trim(p_participant_reason),
        internal_note = coalesce(p_internal_note, ''),
        operation_id = coalesce(p_operation_id, operation_id),
        updated_at = v_now
      where id = v_existing_dr.id;
      v_db_outcome := 'no_payout';
    else
      v_db_outcome := 'approve_deposit_refund';
    end if;
    v_next_ticket_status := 'resolved';
    v_next_ce_status := 'cancelled';
  elsif p_action = 'reject' then
    v_db_outcome := 'reject';
    v_next_ticket_status := 'closed';
    v_next_ce_status := case when v_ce.assigned_at is not null then 'assigned' else 'cancelled' end;
    if v_claim.id is not null then
      update public.insurance_claims set status = 'rejected', updated_at = v_now where id = v_claim.id;
    end if;
  elsif p_action = 'no_payout' then
    v_db_outcome := 'no_payout';
    v_next_ticket_status := 'resolved';
    v_next_ce_status := case when v_claim.id is not null then 'cancelled' when v_ce.assigned_at is not null then 'assigned' else 'cancelled' end;
    if v_claim.id is not null then
      update public.insurance_claims set status = 'closed', calculated_refund_vnd = 0, updated_at = v_now where id = v_claim.id;
    end if;
  elsif p_action = 'accept_late_reinstatement' then
    if not p_learner_reinstatement_consent then
      raise exception 'Explicit Learner consent is required for late transfer reinstatement';
    end if;
    if exists (
      select 1 from public.class_applications ca
      where ca.request_id = v_ce.tuition_request_id
        and ca.id <> v_ce.selected_application_id
        and ca.status in ('selected', 'trial_scheduled', 'assigned')
    ) then
      raise exception 'Another candidate already holds an active selection or assignment';
    end if;

    select * into v_target_ob
    from public.payment_obligations
    where engagement_id = v_ce.id
    order by
      (status in ('open', 'pending')) desc,
      created_at desc
    limit 1
    for update;

    if v_target_ob.id is not null then
      update public.payment_obligations
      set status = 'paid', updated_at = v_now
      where id = v_target_ob.id;
    end if;

    v_db_outcome := 'no_payout';
    v_next_ticket_status := 'resolved';
    if v_target_ob.id is not null and v_target_ob.kind = 'postpaid_deposit' then
      v_next_ce_status := 'trial_pending';
      update public.class_engagements
      set contact_released_at = coalesce(contact_released_at, v_now),
          updated_at = v_now
      where id = v_ce.id;

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'selected'
      where id = v_ce.selected_application_id and status = 'closed_unselected';
      perform set_config('app.tb_allow_assignment_reopen', '0', true);

      update public.tuition_requests
      set recruitment_paused_at = null, recruitment_pause_reason = '', updated_at = v_now
      where id = v_ce.tuition_request_id;
    else
      v_next_ce_status := 'assigned';
      update public.class_engagements
      set assigned_at = coalesce(assigned_at, v_now),
          contact_released_at = coalesce(contact_released_at, v_now),
          updated_at = v_now
      where id = v_ce.id;

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'assigned'
      where id = v_ce.selected_application_id
        and status in ('selected', 'trial_scheduled', 'closed_unselected');
      perform set_config('app.tb_allow_assignment_reopen', '0', true);
    end if;
  elsif p_action = 'approve_unapplied_payment_refund' then
    v_db_outcome := 'no_payout';
    v_next_ticket_status := 'resolved';
    v_next_ce_status := case when v_ce.assigned_at is not null then 'assigned' else 'cancelled' end;
  else
    raise exception 'Unsupported arbitration action (%)', p_action;
  end if;

  insert into public.arbitration_decisions (
    ticket_id, decided_by, outcome, reason, operation_id, internal_note, admin_contact_record
  ) values (
    v_ticket.id, v_admin, v_db_outcome, trim(p_participant_reason), p_operation_id,
    coalesce(p_internal_note, ''), nullif(trim(coalesce(p_admin_contact_record, '')), '')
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
  set status = v_next_ticket_status, updated_at = v_now
  where id = v_ticket.id;

  update public.class_engagements
  set status = v_next_ce_status, updated_at = v_now
  where id = v_ce.id;

  -- Close candidate application & pause request awaiting Learner reopen consent (FR-031 / 22-A5)
  if v_next_ce_status = 'cancelled' and not p_learner_reopen_consent then
    perform set_config('app.tb_allow_assignment_reopen', '1', true);
    update public.class_applications
    set status = 'closed_unselected'
    where id = v_ce.selected_application_id and status in ('selected', 'trial_scheduled', 'assigned');
    perform set_config('app.tb_allow_assignment_reopen', '0', true);

    update public.tuition_requests
    set
      status = case when status = 'assigned' then 'cancelled' else status end,
      recruitment_paused_at = coalesce(recruitment_paused_at, v_now),
      recruitment_pause_reason = coalesce(nullif(recruitment_pause_reason, ''), 'class_cancelled'),
      closed_at = case when status = 'assigned' then v_now else closed_at end,
      updated_at = v_now
    where id = v_ce.tuition_request_id;
  end if;

  if p_learner_reopen_consent and v_next_ce_status = 'cancelled' then
    perform public.reopen_engagement_recruitment(v_ce.id, p_operation_id, true);
  end if;

  return jsonb_build_object(
    'ticket_id', v_ticket.id,
    'decision_id', v_decision.id,
    'payout_id', v_payout.id,
    'deposit_refund_id', v_existing_dr.id,
    'ticket_status', v_next_ticket_status,
    'engagement_status', v_next_ce_status,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.record_arbitration_decision(uuid, uuid, text, text, date, smallint, bigint, boolean, boolean, text, text) from public, anon, authenticated;
grant execute on function public.record_arbitration_decision(uuid, uuid, text, text, date, smallint, bigint, boolean, boolean, text, text) to authenticated, service_role;

-- Updated Deposit Refund Review RPC (persists review_reason & internal_note)
drop function if exists public.review_deposit_refund(uuid, uuid, text, text);
create or replace function public.review_deposit_refund(
  p_deposit_refund_id uuid,
  p_operation_id uuid,
  p_action text,
  p_reason text,
  p_internal_note text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'Deposit refund review reason is required';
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
  set
    status = v_next_status,
    review_reason = trim(p_reason),
    internal_note = coalesce(p_internal_note, internal_note, ''),
    operation_id = coalesce(p_operation_id, operation_id),
    updated_at = now()
  where id = v_dr.id;

  return jsonb_build_object('deposit_refund_id', v_dr.id, 'status', v_next_status, 'deduplicated', false);
end;
$$;

revoke all on function public.review_deposit_refund(uuid, uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.review_deposit_refund(uuid, uuid, text, text, text) to authenticated, service_role;

-- Updated Payment Exception Resolution RPC (DB-17-4: clears recruitment_paused_at & syncs class_applications)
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
language plpgsql
security definer
set search_path = ''
as $$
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
    where tpa.account_id = v_ce.tutor_id
      and tpa.is_active = true
      and tpa.verification_status = 'verified'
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

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'selected'
      where id = v_ce.selected_application_id and status = 'closed_unselected';
      perform set_config('app.tb_allow_assignment_reopen', '0', true);

      update public.tuition_requests
      set recruitment_paused_at = null, recruitment_pause_reason = '', updated_at = v_now
      where id = v_ce.tuition_request_id;
    else
      update public.class_engagements
      set status = 'assigned',
          assigned_at = coalesce(assigned_at, v_now),
          contact_released_at = coalesce(contact_released_at, v_now),
          updated_at = v_now
      where id = v_ce.id;

      perform set_config('app.tb_allow_assignment_reopen', '1', true);
      update public.class_applications
      set status = 'assigned'
      where id = v_ce.selected_application_id
        and status in ('selected', 'trial_scheduled', 'closed_unselected');
      perform set_config('app.tb_allow_assignment_reopen', '0', true);

      update public.tuition_requests
      set status = 'assigned', recruitment_paused_at = null, recruitment_pause_reason = '', updated_at = v_now
      where id = v_ce.tuition_request_id;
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

-- ============================================================================
-- 8. Wave 007 Readiness: email_notifications & complete_manual_disbursement (DB-17-6..7)
-- ============================================================================
alter table public.email_notifications
  add column if not exists body_context jsonb not null default '{}'::jsonb,
  add column if not exists next_retry_at timestamptz;

alter table public.email_notifications
  drop constraint if exists email_notifications_status_check;

alter table public.email_notifications
  add constraint email_notifications_status_check
  check (status in ('pending', 'sent', 'failed', 'abandoned'));

create or replace function public.complete_manual_disbursement(
  p_kind text,
  p_record_id uuid,
  p_operation_id uuid,
  p_transfer_reference text,
  p_proof_storage_path text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := auth.uid();
  v_now timestamptz := now();
  v_cur_status text;
  v_cur_op uuid;
  v_completed_at timestamptz;
  v_tutor_id uuid;
  v_amount_vnd bigint;
  v_ref text;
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
    select pay.status, pay.operation_id, pay.completed_at, ce.tutor_id, pay.amount_vnd, pay.transfer_reference
      into v_cur_status, v_cur_op, v_completed_at, v_tutor_id, v_amount_vnd, v_ref
    from public.payouts pay
    join public.arbitration_decisions ad on ad.id = pay.decision_id
    join public.support_tickets st on st.id = ad.ticket_id
    join public.class_engagements ce on ce.id = st.engagement_id
    where pay.id = p_record_id
    for update of pay;
    if not found then raise exception 'Payout not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object(
        'kind', p_kind, 'record_id', p_record_id, 'status', 'completed',
        'completed_at', v_completed_at, 'tutor_id', v_tutor_id,
        'amount_vnd', v_amount_vnd, 'transfer_reference', v_ref, 'deduplicated', true
      );
    end if;
    update public.payouts
    set status = 'completed', transfer_reference = trim(p_transfer_reference),
        proof_storage_path = trim(p_proof_storage_path), processed_by = v_admin,
        completed_at = v_now, operation_id = coalesce(p_operation_id, operation_id), updated_at = v_now
    where id = p_record_id;
  elsif p_kind = 'deposit_refund' then
    select dr.status, dr.operation_id, dr.completed_at, ce.tutor_id, dr.approved_amount_vnd, dr.transfer_reference
      into v_cur_status, v_cur_op, v_completed_at, v_tutor_id, v_amount_vnd, v_ref
    from public.deposit_refunds dr
    join public.class_engagements ce on ce.id = dr.engagement_id
    where dr.id = p_record_id
    for update of dr;
    if not found then raise exception 'Deposit refund not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object(
        'kind', p_kind, 'record_id', p_record_id, 'status', 'completed',
        'completed_at', v_completed_at, 'tutor_id', v_tutor_id,
        'amount_vnd', v_amount_vnd, 'transfer_reference', v_ref, 'deduplicated', true
      );
    end if;
    update public.deposit_refunds
    set status = 'completed', transfer_reference = trim(p_transfer_reference),
        proof_storage_path = trim(p_proof_storage_path), processed_by = v_admin,
        completed_at = v_now, operation_id = coalesce(p_operation_id, operation_id), updated_at = v_now
    where id = p_record_id;
  elsif p_kind = 'payment_exception' then
    select ped.status, ped.operation_id, ped.completed_at, ce.tutor_id, ped.approved_refund_vnd, ped.transfer_reference
      into v_cur_status, v_cur_op, v_completed_at, v_tutor_id, v_amount_vnd, v_ref
    from public.payment_exception_dispositions ped
    join public.class_engagements ce on ce.id = ped.engagement_id
    where ped.id = p_record_id
    for update of ped;
    if not found then raise exception 'Payment exception disposition not found'; end if;
    if v_cur_status = 'completed' and p_operation_id is not null and v_cur_op = p_operation_id then
      return jsonb_build_object(
        'kind', p_kind, 'record_id', p_record_id, 'status', 'completed',
        'completed_at', v_completed_at, 'tutor_id', v_tutor_id,
        'amount_vnd', v_amount_vnd, 'transfer_reference', v_ref, 'deduplicated', true
      );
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
    'tutor_id', v_tutor_id,
    'amount_vnd', v_amount_vnd,
    'transfer_reference', trim(p_transfer_reference),
    'deduplicated', false
  );
end;
$$;

revoke all on function public.complete_manual_disbursement(text, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.complete_manual_disbursement(text, uuid, uuid, text, text) to authenticated, service_role;

-- ============================================================================
-- 9. X2 RLS/RPC Hygiene & 4 Performance Lookup Indexes (DB-17-7, DB-17-8)
-- ============================================================================
drop policy if exists tutor_credentials_owner_deactivate_pending on public.tutor_credentials;

create or replace function public.dismiss_tutor_suspension_referral(
  p_referral_id uuid,
  p_note text,
  p_expected_review_version integer,
  p_operation_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := auth.uid();
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_now timestamptz := now();
  v_ref public.tutor_suspension_referrals;
begin
  if v_admin_id is null or not public.is_current_user_admin() then
    raise exception 'Admin privileges required';
  end if;

  if p_operation_id is null then
    raise exception 'Operation id is required (INVALID_OPERATION_ID)';
  end if;

  select * into v_ref
  from public.tutor_suspension_referrals
  where id = p_referral_id
  for update;

  if not found then
    raise exception 'Suspension referral not found (RECORD_NOT_FOUND)';
  end if;

  if v_ref.last_decision_op_id = p_operation_id and v_ref.status = 'dismissed' then
    return jsonb_build_object(
      'id', v_ref.id,
      'tutor_profile_id', v_ref.tutor_profile_id,
      'account_id', v_ref.account_id,
      'source_ticket_id', v_ref.source_ticket_id,
      'reason_summary', v_ref.reason_summary,
      'status', v_ref.status,
      'referred_by', v_ref.referred_by,
      'referred_at', v_ref.referred_at,
      'decided_by', v_ref.decided_by,
      'decided_at', v_ref.decided_at,
      'decision_note', v_ref.decision_note,
      'review_version', v_ref.review_version,
      'last_decision_op_id', v_ref.last_decision_op_id,
      'deduplicated', true
    );
  end if;

  if v_ref.review_version <> p_expected_review_version then
    raise exception 'Referral review_version conflict (STALE_STATE)';
  end if;

  if v_ref.status <> 'pending' then
    raise exception 'Suspension referral has already been decided (ALREADY_DECIDED)';
  end if;

  update public.tutor_suspension_referrals
  set
    status = 'dismissed',
    decided_by = v_admin_id,
    decided_at = v_now,
    decision_note = v_note,
    review_version = v_ref.review_version + 1,
    last_decision_op_id = p_operation_id
  where id = v_ref.id
  returning * into v_ref;

  return jsonb_build_object(
    'id', v_ref.id,
    'tutor_profile_id', v_ref.tutor_profile_id,
    'account_id', v_ref.account_id,
    'source_ticket_id', v_ref.source_ticket_id,
    'reason_summary', v_ref.reason_summary,
    'status', v_ref.status,
    'referred_by', v_ref.referred_by,
    'referred_at', v_ref.referred_at,
    'decided_by', v_ref.decided_by,
    'decided_at', v_ref.decided_at,
    'decision_note', v_ref.decision_note,
    'review_version', v_ref.review_version,
    'last_decision_op_id', v_ref.last_decision_op_id,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.dismiss_tutor_suspension_referral(uuid, text, integer, uuid) from public, anon, authenticated;
grant execute on function public.dismiss_tutor_suspension_referral(uuid, text, integer, uuid) to authenticated;

create index if not exists class_applications_tutor_applied_idx
  on public.class_applications (tutor_id, applied_at desc);

create index if not exists support_tickets_engagement_status_idx
  on public.support_tickets (engagement_id, status);

create index if not exists payment_sessions_obligation_status_idx
  on public.payment_sessions (obligation_id, status);

create index if not exists payment_sessions_status_due_idx
  on public.payment_sessions (status, payment_due_at);
