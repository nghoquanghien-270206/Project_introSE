-- X1 Shared Database Foundation (Migration 3 of 3): Managing, 30-Day Insurance, Shared Email Notifications (X5) & UC-11 Schedule View
-- Consolidates Thúy Hiền's PA4 proposal (docs/analysis-and-design/pa4_insurance_schema_proposal.md)
-- and cross-module contracts with Auth (profiles), Tutor (tutor_payout_accounts, UC-11), and Tuition (class_applications, private_details).
-- Execution order: Runs strictly after Tutor (20261126090000) and Tuition (20261126091000).
-- Note: Baseline least-privilege grants and RLS are enabled here; full role-matrix RLS verification follows in X2.

-- ============================================================================
-- 1. public.class_engagements (Financial Commitment Snapshot)
-- ============================================================================
create table public.class_engagements (
  id uuid primary key default gen_random_uuid(),
  tuition_request_id uuid not null references public.tuition_requests(id) on delete restrict,
  selected_application_id uuid not null references public.class_applications(id) on delete restrict,
  learner_id uuid not null references public.profiles(id) on delete restrict,
  tutor_id uuid not null references public.profiles(id) on delete restrict,
  selected_at timestamptz not null,
  payment_plan text not null check (payment_plan in ('prepaid', 'postpaid')),
  commission_rate numeric(5, 4) not null check (commission_rate > 0 and commission_rate <= 1),
  tuition_amount_vnd bigint not null check (tuition_amount_vnd > 0),
  tuition_unit text not null check (tuition_unit in ('hour', 'session')),
  sessions_per_week smallint not null check (sessions_per_week between 1 and 7),
  session_duration_minutes smallint not null check (session_duration_minutes between 1 and 1440),
  monthly_tuition_vnd bigint not null check (monthly_tuition_vnd > 0),
  fee_due_vnd bigint not null check (fee_due_vnd >= 0),
  status text not null default 'selected' check (
    status in (
      'selected',
      'awaiting_payment',
      'trial_pending',
      'awaiting_postpaid_fee',
      'assigned',
      'cancelled',
      'disputed'
    )
  ),
  contact_released_at timestamptz,
  assigned_at timestamptz,
  official_start_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint class_engagements_request_learner_fk
    foreign key (tuition_request_id, learner_id)
    references public.tuition_requests(id, user_id)
    on delete restrict,
  constraint class_engagements_application_request_tutor_fk
    foreign key (selected_application_id, tuition_request_id, tutor_id)
    references public.class_applications(id, request_id, tutor_id)
    on delete restrict,
  constraint class_engagements_distinct_parties check (learner_id <> tutor_id)
);

-- At most one active (non-cancelled) engagement per selected application
create unique index class_engagements_one_active_per_application
  on public.class_engagements (selected_application_id)
  where status <> 'cancelled';

create index class_engagements_tutor_status_idx on public.class_engagements (tutor_id, status);
create index class_engagements_learner_status_idx on public.class_engagements (learner_id, status);

-- ============================================================================
-- 2. public.schedule_reports (UC-17a Reported Schedule & Trial Time + UC-11 weekly_slots)
-- ============================================================================
create table public.schedule_reports (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references public.class_engagements(id) on delete restrict,
  reported_by uuid not null references public.profiles(id) on delete restrict,
  report_kind text not null check (
    report_kind in ('weekly_schedule', 'first_trial', 'weekly_and_first_trial')
  ),
  weekly_weekdays text[] check (
    weekly_weekdays is null
    or weekly_weekdays <@ array[
      'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'
    ]
  ),
  weekly_slots jsonb check (weekly_slots is null or jsonb_typeof(weekly_slots) = 'array'),
  first_trial_start_at timestamptz,
  first_trial_end_at timestamptz,
  reported_at timestamptz not null default now(),
  due_at timestamptz not null,
  status text not null default 'submitted' check (status in ('submitted', 'superseded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedule_reports_trial_window_check check (
    (first_trial_start_at is null and first_trial_end_at is null)
    or (
      first_trial_start_at is not null
      and first_trial_end_at is not null
      and first_trial_end_at > first_trial_start_at
    )
  ),
  constraint schedule_reports_kind_fields_check check (
    (
      report_kind = 'weekly_schedule'
      and coalesce(array_length(weekly_weekdays, 1), 0) > 0
      and first_trial_start_at is null
      and first_trial_end_at is null
    )
    or (
      report_kind = 'first_trial'
      and first_trial_start_at is not null
      and first_trial_end_at is not null
    )
    or (
      report_kind = 'weekly_and_first_trial'
      and coalesce(array_length(weekly_weekdays, 1), 0) > 0
      and first_trial_start_at is not null
      and first_trial_end_at is not null
    )
  )
);

create index schedule_reports_engagement_status_idx
  on public.schedule_reports (engagement_id, status, reported_at desc);

-- ============================================================================
-- 3. public.payment_obligations (UC-18 Prepaid Fee, Postpaid Deposit & Fee)
-- ============================================================================
create table public.payment_obligations (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references public.class_engagements(id) on delete restrict,
  kind text not null check (kind in ('prepaid_fee', 'postpaid_deposit', 'postpaid_fee')),
  amount_due_vnd bigint not null check (amount_due_vnd > 0),
  plan_snapshot jsonb not null default '{}'::jsonb,
  open_due_at timestamptz not null,
  status text not null default 'pending' check (
    status in ('pending', 'open', 'paid', 'expired', 'exception', 'cancelled')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index payment_obligations_engagement_kind_idx
  on public.payment_obligations (engagement_id, kind, status);

create unique index payment_obligations_one_active_per_engagement_kind
  on public.payment_obligations (engagement_id, kind)
  where status not in ('expired', 'cancelled');

-- ============================================================================
-- 4. public.payment_sessions (15-minute VietQR Payment Sessions)
-- ============================================================================
create table public.payment_sessions (
  id uuid primary key default gen_random_uuid(),
  obligation_id uuid not null references public.payment_obligations(id) on delete restrict,
  qr_created_at timestamptz not null default now(),
  payment_due_at timestamptz not null,
  reference text not null unique,
  amount_vnd bigint not null check (amount_vnd > 0),
  status text not null default 'open' check (status in ('open', 'expired', 'paid', 'uncertain')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_sessions_due_after_create check (payment_due_at > qr_created_at),
  constraint payment_sessions_id_obligation_unique unique (id, obligation_id)
);

-- ============================================================================
-- 5. public.payment_ledger (Immutable Reconciled Payment Ledger)
-- ============================================================================
create table public.payment_ledger (
  id uuid primary key default gen_random_uuid(),
  obligation_id uuid not null references public.payment_obligations(id) on delete restrict,
  session_id uuid,
  provider_transaction_id text not null unique,
  bank_completed_at timestamptz not null,
  reconciled_at timestamptz,
  amount_received_vnd bigint not null check (amount_received_vnd > 0),
  status text not null default 'received' check (status in ('received', 'matched', 'exception', 'reversed')),
  exception_reason text check (
    exception_reason is null
    or exception_reason in ('underpaid', 'overpaid', 'wrong_reference', 'late', 'duplicate', 'unknown')
  ),
  created_at timestamptz not null default now(),
  constraint payment_ledger_exception_reason_consistency check (
    (status = 'exception' and exception_reason is not null)
    or (status <> 'exception' and exception_reason is null)
  ),
  constraint payment_ledger_session_same_obligation
    foreign key (session_id, obligation_id)
    references public.payment_sessions(id, obligation_id)
    on delete restrict
);

create unique index payment_ledger_one_matched_per_obligation
  on public.payment_ledger (obligation_id)
  where status = 'matched';

-- ============================================================================
-- 6. public.deposit_refunds (Postpaid Deposit Return <= 24h)
-- ============================================================================
create table public.deposit_refunds (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references public.class_engagements(id) on delete restrict,
  deposit_ledger_id uuid not null unique references public.payment_ledger(id) on delete restrict,
  approved_amount_vnd bigint not null check (approved_amount_vnd > 0),
  return_due_at timestamptz,
  payout_account_id uuid not null references public.tutor_payout_accounts(id) on delete restrict,
  payout_destination_ref text not null,
  status text not null default 'pending_review' check (
    status in ('pending_review', 'approved', 'rejected', 'processing', 'completed', 'failed')
  ),
  transfer_reference text,
  proof_storage_path text,
  processed_by uuid references public.profiles(id) on delete restrict,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deposit_refunds_completed_requires_proof check (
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

create unique index deposit_refunds_transfer_reference_unique
  on public.deposit_refunds (transfer_reference)
  where transfer_reference is not null;

create function public.guard_deposit_refund_integrity() returns trigger
language plpgsql security definer set search_path = '' as $$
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
  ) then
    raise exception 'Deposit refund payout_account_id must be a verified payout account belonging to the engagement tutor';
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

create trigger trg_deposit_refund_integrity
  before insert or update on public.deposit_refunds
  for each row execute function public.guard_deposit_refund_integrity();

-- ============================================================================
-- 7. public.support_tickets & public.ticket_evidence (UC-21)
-- ============================================================================
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references public.class_engagements(id) on delete restrict,
  opened_by uuid not null references public.profiles(id) on delete restrict,
  category text not null check (category in ('insurance', 'deposit', 'trial_dispute', 'payment', 'general')),
  description text not null,
  status text not null default 'open' check (
    status in ('open', 'under_review', 'awaiting_evidence', 'resolved', 'closed')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint support_tickets_id_engagement_unique unique (id, engagement_id)
);

create table public.ticket_evidence (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete restrict,
  storage_path text not null unique,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint ticket_evidence_storage_path_namespace check (
    storage_path like uploaded_by::text || '/%'
    and storage_path !~* '^https?://'
  )
);

-- ============================================================================
-- 8. public.insurance_claims (UC-19 30-Day Class Insurance Claims)
-- ============================================================================
create table public.insurance_claims (
  id uuid primary key default gen_random_uuid(),
  engagement_id uuid not null references public.class_engagements(id) on delete restrict,
  ticket_id uuid not null unique,
  claimant_id uuid not null references public.profiles(id) on delete restrict,
  reason text not null,
  official_start_date date not null,
  coverage_end_at timestamptz not null,
  sessions_taught smallint not null check (sessions_taught >= 0),
  tuition_per_session_vnd bigint not null check (tuition_per_session_vnd > 0),
  fee_paid_vnd bigint not null check (fee_paid_vnd > 0),
  commission_rate numeric(5, 4) not null check (commission_rate > 0 and commission_rate <= 1),
  calculated_refund_vnd bigint not null check (
    calculated_refund_vnd >= 0 and calculated_refund_vnd <= fee_paid_vnd
  ),
  status text not null default 'submitted' check (
    status in ('submitted', 'under_review', 'approved', 'rejected', 'closed')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint insurance_claims_ticket_same_engagement
    foreign key (ticket_id, engagement_id)
    references public.support_tickets(id, engagement_id)
    on delete restrict,
  constraint insurance_claims_coverage_after_start check (
    coverage_end_at >= official_start_date::timestamptz
  )
);

create function public.guard_insurance_claim_ticket_category() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.support_tickets
    where id = new.ticket_id and engagement_id = new.engagement_id and category = 'insurance'
  ) then
    raise exception 'Insurance claim must reference a support ticket with category = insurance in the same engagement';
  end if;

  if not exists (
    select 1 from public.class_engagements ce
    where ce.id = new.engagement_id
      and new.claimant_id in (ce.learner_id, ce.tutor_id)
  ) then
    raise exception 'Insurance claim claimant_id must be a participant of the engagement';
  end if;

  return new;
end $$;

revoke all on function public.guard_insurance_claim_ticket_category() from public, anon, authenticated;

create trigger trg_insurance_claim_ticket_category
  before insert or update on public.insurance_claims
  for each row execute function public.guard_insurance_claim_ticket_category();

-- ============================================================================
-- 9. public.arbitration_decisions & public.payouts (UC-22 Admin Arbitration)
-- ============================================================================
create table public.arbitration_decisions (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete restrict,
  decided_by uuid not null references public.profiles(id) on delete restrict,
  outcome text not null check (
    outcome in ('approve_insurance_refund', 'approve_deposit_refund', 'reject', 'no_payout')
  ),
  reason text not null,
  decided_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- At most one payout-authorizing arbitration decision per support ticket
-- (allows prior reject/no_payout history before an appeal approval, but blocks double payout approvals)
create unique index arbitration_decisions_one_payout_approval_per_ticket
  on public.arbitration_decisions (ticket_id)
  where outcome in ('approve_insurance_refund', 'approve_deposit_refund');

create function public.guard_arbitration_decision_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (
    new.outcome is distinct from old.outcome
    or new.ticket_id is distinct from old.ticket_id
    or new.decided_by is distinct from old.decided_by
  ) then
    raise exception 'Arbitration decision outcome and identity are immutable after creation';
  end if;

  if not exists (
    select 1 from public.profiles p where p.id = new.decided_by and p.is_admin = true
  ) then
    raise exception 'Arbitration decision decided_by must reference an admin profile';
  end if;
  return new;
end $$;

revoke all on function public.guard_arbitration_decision_admin() from public, anon, authenticated;

create trigger trg_arbitration_decision_admin
  before insert or update on public.arbitration_decisions
  for each row execute function public.guard_arbitration_decision_admin();

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  decision_id uuid not null unique references public.arbitration_decisions(id) on delete restrict,
  kind text not null check (kind in ('insurance_refund', 'deposit_refund')),
  amount_vnd bigint not null check (amount_vnd > 0),
  status text not null default 'approved' check (
    status in ('approved', 'processing', 'completed', 'failed', 'cancelled')
  ),
  transfer_reference text,
  proof_storage_path text,
  processed_by uuid references public.profiles(id) on delete restrict,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payouts_completed_requires_proof check (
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

create unique index payouts_transfer_reference_unique
  on public.payouts (transfer_reference)
  where transfer_reference is not null;

create function public.guard_payout_decision_outcome() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_outcome text;
  v_ticket_id uuid;
  v_engagement_id uuid;
begin
  if tg_op = 'UPDATE' and old.status = 'completed' and (
    new.status is distinct from old.status
    or new.decision_id is distinct from old.decision_id
    or new.kind is distinct from old.kind
    or new.amount_vnd is distinct from old.amount_vnd
    or new.transfer_reference is distinct from old.transfer_reference
    or new.proof_storage_path is distinct from old.proof_storage_path
    or new.processed_by is distinct from old.processed_by
    or new.completed_at is distinct from old.completed_at
  ) then
    raise exception 'Completed payout is immutable and cannot be reverted';
  end if;

  select ad.outcome, ad.ticket_id, st.engagement_id
    into v_outcome, v_ticket_id, v_engagement_id
  from public.arbitration_decisions ad
  join public.support_tickets st on st.id = ad.ticket_id
  where ad.id = new.decision_id;

  if v_outcome is null or v_outcome in ('reject', 'no_payout') then
    raise exception 'Cannot create or update payout for a rejected or no_payout arbitration decision';
  end if;

  if (v_outcome = 'approve_insurance_refund' and new.kind <> 'insurance_refund')
     or (v_outcome = 'approve_deposit_refund' and new.kind <> 'deposit_refund') then
    raise exception 'Payout kind (%) does not match arbitration decision outcome (%)', new.kind, v_outcome;
  end if;

  if new.processed_by is not null and not exists (
    select 1 from public.profiles p where p.id = new.processed_by and p.is_admin = true
  ) then
    raise exception 'Payout processed_by must reference an admin profile';
  end if;

  -- Serialize concurrent payout / deposit-refund checks on the owning engagement
  perform 1 from public.class_engagements ce where ce.id = v_engagement_id for update;

  if new.status not in ('failed', 'cancelled') then
    if exists (
      select 1
      from public.payouts pay
      join public.arbitration_decisions ad on ad.id = pay.decision_id
      where ad.ticket_id = v_ticket_id
        and pay.id <> new.id
        and pay.status not in ('failed', 'cancelled')
    ) then
      raise exception 'An active payout already exists for this support ticket';
    end if;

    if exists (
      select 1
      from public.payouts pay
      join public.arbitration_decisions ad on ad.id = pay.decision_id
      join public.support_tickets st on st.id = ad.ticket_id
      where st.engagement_id = v_engagement_id
        and pay.kind = new.kind
        and pay.id <> new.id
        and pay.status not in ('failed', 'cancelled')
    ) then
      raise exception 'An active % payout already exists for this engagement', new.kind;
    end if;

    if new.kind = 'deposit_refund'
       and exists (
         select 1
         from public.deposit_refunds dr
         where dr.engagement_id = v_engagement_id
           and dr.status in ('approved', 'processing', 'completed')
       ) then
      raise exception 'Deposit refund already authorized via deposit_refunds for this engagement';
    end if;
  end if;

  return new;
end $$;

revoke all on function public.guard_payout_decision_outcome() from public, anon, authenticated;

create trigger trg_payout_decision_outcome
  before insert or update on public.payouts
  for each row execute function public.guard_payout_decision_outcome();

-- ============================================================================
-- 10. public.email_notifications (Shared X5 Transactional Email Deduplication Log)
-- ============================================================================
create table public.email_notifications (
  id uuid primary key default gen_random_uuid(),
  source_event_id uuid not null,
  source_event_type text not null,
  recipient_id uuid not null references public.profiles(id) on delete restrict,
  recipient_email text not null,
  template_key text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_attempt_at timestamptz,
  sent_at timestamptz,
  provider_message_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint email_notifications_dedup_unique
    unique (source_event_type, source_event_id, recipient_id, template_key)
);

create index email_notifications_pending_idx
  on public.email_notifications (status, created_at asc)
  where status in ('pending', 'failed');

-- ============================================================================
-- 11. Controlled Contact-Release RPC (UC-18: Never Exposes legacy_payload)
-- ============================================================================
create or replace function public.get_released_engagement_contact(p_engagement_id uuid)
returns table (
  engagement_id uuid,
  tuition_request_id uuid,
  learner_display_name text,
  learner_contact_phone text,
  full_address text,
  contact_released_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := auth.uid();
  v_is_admin boolean := false;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  select exists (
    select 1 from public.profiles where id = v_caller and is_admin = true
  ) into v_is_admin;

  return query
  select
    ce.id as engagement_id,
    ce.tuition_request_id,
    lp.display_name as learner_display_name,
    lp.contact_phone as learner_contact_phone,
    coalesce(pd.full_address, '') as full_address,
    ce.contact_released_at
  from public.class_engagements ce
  join public.tuition_requests tr
    on tr.id = ce.tuition_request_id
   and tr.user_id = ce.learner_id
  join public.class_applications ca
    on ca.id = ce.selected_application_id
   and ca.request_id = ce.tuition_request_id
   and ca.tutor_id = ce.tutor_id
  join public.profiles lp on lp.id = tr.user_id
  left join public.tuition_request_private_details pd on pd.request_id = tr.id
  where ce.id = p_engagement_id
    and (
      v_is_admin
      or tr.user_id = v_caller
      or (ca.tutor_id = v_caller and ce.contact_released_at is not null)
    );
end;
$$;

revoke all on function public.get_released_engagement_contact(uuid) from public, anon, authenticated;
grant execute on function public.get_released_engagement_contact(uuid) to authenticated, service_role;

-- ============================================================================
-- 12. Security-Barrier View for UC-11 Tutor Schedule Overview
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
  tr.grade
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

-- ============================================================================
-- 13. Baseline Least-Privilege Grants & RLS (Full Role Matrix Audited in X2)
-- ============================================================================
alter table public.class_engagements enable row level security;
alter table public.schedule_reports enable row level security;
alter table public.payment_obligations enable row level security;
alter table public.payment_sessions enable row level security;
alter table public.payment_ledger enable row level security;
alter table public.deposit_refunds enable row level security;
alter table public.support_tickets enable row level security;
alter table public.ticket_evidence enable row level security;
alter table public.insurance_claims enable row level security;
alter table public.arbitration_decisions enable row level security;
alter table public.payouts enable row level security;
alter table public.email_notifications enable row level security;

revoke all on
  public.class_engagements,
  public.schedule_reports,
  public.payment_obligations,
  public.payment_sessions,
  public.payment_ledger,
  public.deposit_refunds,
  public.support_tickets,
  public.ticket_evidence,
  public.insurance_claims,
  public.arbitration_decisions,
  public.payouts,
  public.email_notifications
from public, anon, authenticated;

grant select on
  public.class_engagements,
  public.schedule_reports,
  public.payment_obligations,
  public.payment_sessions,
  public.payment_ledger,
  public.deposit_refunds,
  public.support_tickets,
  public.ticket_evidence,
  public.insurance_claims,
  public.arbitration_decisions,
  public.payouts
to authenticated;

grant insert (
  engagement_id, reported_by, report_kind, weekly_weekdays, weekly_slots,
  first_trial_start_at, first_trial_end_at, due_at
) on public.schedule_reports to authenticated;

grant insert (engagement_id, opened_by, category, description) on public.support_tickets to authenticated;
grant insert (ticket_id, storage_path, uploaded_by) on public.ticket_evidence to authenticated;

grant all on
  public.class_engagements,
  public.schedule_reports,
  public.payment_obligations,
  public.payment_sessions,
  public.payment_ledger,
  public.deposit_refunds,
  public.support_tickets,
  public.ticket_evidence,
  public.insurance_claims,
  public.arbitration_decisions,
  public.payouts,
  public.email_notifications
to service_role;

create policy engagements_participant_or_admin_select on public.class_engagements
  for select to authenticated using (
    learner_id = (select auth.uid())
    or tutor_id = (select auth.uid())
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy schedule_reports_participant_or_admin_select on public.schedule_reports
  for select to authenticated using (
    exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy schedule_reports_selected_tutor_insert on public.schedule_reports
  for insert to authenticated with check (
    reported_by = (select auth.uid())
    and exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id and ce.tutor_id = (select auth.uid()) and ce.status <> 'cancelled'
    )
  );

create policy obligations_participant_or_admin_select on public.payment_obligations
  for select to authenticated using (
    exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy sessions_participant_or_admin_select on public.payment_sessions
  for select to authenticated using (
    exists (
      select 1
      from public.payment_obligations po
      join public.class_engagements ce on ce.id = po.engagement_id
      where po.id = obligation_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy ledger_participant_or_admin_select on public.payment_ledger
  for select to authenticated using (
    exists (
      select 1
      from public.payment_obligations po
      join public.class_engagements ce on ce.id = po.engagement_id
      where po.id = obligation_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy deposit_refunds_participant_or_admin_select on public.deposit_refunds
  for select to authenticated using (
    exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy support_tickets_participant_or_admin_select on public.support_tickets
  for select to authenticated using (
    exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy support_tickets_participant_insert on public.support_tickets
  for insert to authenticated with check (
    opened_by = (select auth.uid())
    and exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
  );

create policy ticket_evidence_participant_or_admin_select on public.ticket_evidence
  for select to authenticated using (
    exists (
      select 1
      from public.support_tickets st
      join public.class_engagements ce on ce.id = st.engagement_id
      where st.id = ticket_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy ticket_evidence_participant_insert on public.ticket_evidence
  for insert to authenticated with check (
    uploaded_by = (select auth.uid())
    and exists (
      select 1
      from public.support_tickets st
      join public.class_engagements ce on ce.id = st.engagement_id
      where st.id = ticket_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
  );

create policy insurance_claims_participant_or_admin_select on public.insurance_claims
  for select to authenticated using (
    exists (
      select 1 from public.class_engagements ce
      where ce.id = engagement_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy arbitration_decisions_participant_or_admin_select on public.arbitration_decisions
  for select to authenticated using (
    exists (
      select 1
      from public.support_tickets st
      join public.class_engagements ce on ce.id = st.engagement_id
      where st.id = ticket_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

create policy payouts_participant_or_admin_select on public.payouts
  for select to authenticated using (
    exists (
      select 1
      from public.arbitration_decisions ad
      join public.support_tickets st on st.id = ad.ticket_id
      join public.class_engagements ce on ce.id = st.engagement_id
      where ad.id = decision_id
        and (ce.learner_id = (select auth.uid()) or ce.tutor_id = (select auth.uid()))
    )
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  );

-- ============================================================================
-- 14. Private Supabase Storage Bucket: insurance-evidence (Dispute & Payout Proofs)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'insurance-evidence',
  'insurance-evidence',
  false,
  10485760,
  array['application/pdf', 'image/png', 'image/jpeg']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg'];

drop policy if exists "Users upload own insurance evidence" on storage.objects;
create policy "Users upload own insurance evidence"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'insurance-evidence'
  and name like (select auth.uid())::text || '/%'
);

drop policy if exists "Owners and admins view insurance evidence" on storage.objects;
create policy "Owners and admins view insurance evidence"
on storage.objects for select
to authenticated
using (
  bucket_id = 'insurance-evidence'
  and (
    name like (select auth.uid())::text || '/%'
    or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin = true)
  )
);
