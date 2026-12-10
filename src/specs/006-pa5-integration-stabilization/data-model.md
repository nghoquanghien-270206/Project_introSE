# Phase 1 Data Model & Forward-Only Migrations #17–#20: PA5 Integration Stabilization

**Feature Directory**: `specs/006-pa5-integration-stabilization`<br>
**Migration Targets**: `20261206120000_pa5_integration_stabilization.sql` (Migration #17), `20261207120000_create_user_notifications.sql` (Migration #18), `20261207180000_sync_exception_and_pause_states.sql` (Migration #19), `20261208180000_sync_payment_ticket_and_intrial_close.sql` (Migration #20)<br>
**Historical Invariant**: Migrations `1`–`16` (`20261116090000` through `20261205180000`) MUST NOT be modified.<br>
**Author**: Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Hồ Quang Hiển

---

## 1. Schema Evolution Summary (Migration #17)

| Target Object | Change Type | Purpose & Linked Requirements |
|---|---|---|
| `public.get_payment_pilot_clock()` | **NEW RPC** | Single-source PostgreSQL `now()` + `Asia/Ho_Chi_Minh` pilot-window (`[2026-12-01 00:00, 2027-02-01 00:00)`) helper shared by `GET /plans`, `select_tuition_candidate`, `ensure_engagement_for_application`, and `commit_engagement_plan` (`FR-008`). |
| `public.select_tuition_candidate(uuid)` | **REPLACE RPC** | Preserves `(p_application uuid) returns void` signature while atomically inserting/reusing the `public.class_engagements` snapshot (`status = 'selected'`) inside the selection transaction (`FR-001`). |
| `public.tutor_payout_accounts` | **ALTER TABLE + INDEX + RPCs** | Adds `is_active`, `rejection_reason`, `reviewed_by`, `reviewed_at`; enforces partial unique index `(account_id) where is_active = true`; adds `upsert_tutor_payout_account` and `deactivate_tutor_payout_account` (allowing `tutor_profiles.verification_status in ('verified', 'suspended')` per `X2` refund continuity) and updates `review_tutor_payout_account` (`FR-003`). |
| `public.schedule_reports` | **GRANT** | `GRANT INSERT (status) ON public.schedule_reports TO authenticated` so Tutor User-JWT inserts never fail with PostgreSQL `42501` (`FR-009`). |
| `public.ticket_supplements` | **NEW TABLE + RLS + RPC** | Stores chronological participant & Admin clarification notes with `(ticket_id, operation_id)` idempotency; `supplement_support_ticket` inserts notes + evidence and transitions `awaiting_evidence -> under_review` (`FR-015`). |
| `public.insurance_claims` | **REPLACE TRIGGER FN** | Updates `guard_insurance_claim_pre_decision()` to permit `pre_start -> in_coverage` promotion prior to decision creation when `start_date_source = 'admin_verified'` (`FR-017`). |
| `public.arbitration_decisions` & `public.deposit_refunds` | **ALTER TABLE + REPLACE RPCs** | Adds `internal_note`, `admin_contact_record` on `arbitration_decisions` and `review_reason`, `internal_note` on `deposit_refunds`; updates `record_arbitration_decision` and `review_deposit_refund` for full `accept_late_reinstatement`, `reverse_deposit_forfeiture`, `request_clarification`, and `pre_start -> in_coverage` transitions (`FR-016`–`FR-018`). |
| `public.reopen_engagement_recruitment` & `public.resolve_payment_exception` | **REPLACE RPCs** | Allows `22-A5` Learner-consented reopening even when `tuition_requests.status = 'cancelled'`; clears `recruitment_paused_at` and restores `class_applications` / `tuition_requests` on `reinstate_with_learner_consent` (`FR-018`). |
| `public.email_notifications` & `public.complete_manual_disbursement` | **ALTER TABLE + REPLACE RPC** | Wave 007 readiness: adds `body_context jsonb not null default '{}'::jsonb`, `next_retry_at timestamptz`, `'abandoned'` status in `email_notifications_status_check`, and returns `tutor_id`, `amount_vnd`, `transfer_reference` from `complete_manual_disbursement` (`FR-018`, `FR-024`). |
| `public.tutor_credentials` & `public.dismiss_tutor_suspension_referral` | **RLS + RPC HYGIENE** | Drops redundant `tutor_credentials_owner_deactivate_pending` (or adds `active_role = 'tutor'` guard for verified tutors); fixes `dismiss_tutor_suspension_referral` replay to return `'deduplicated': true` (`FR-024`). |
| 4 Operational Lookup Indexes | **CREATE INDEX** | Adds `class_applications(tutor_id, applied_at desc)`, `support_tickets(engagement_id, status)`, `payment_sessions(obligation_id, status)`, and `payment_sessions(status, payment_due_at)` (`FR-024`). |

---

## 2. Detailed Table Additions & Modifications

### 2.1. `public.tutor_payout_accounts` Extensions (`FR-003`)

**Additive Columns**:
- `is_active boolean not null default true`
- `rejection_reason text`
- `reviewed_by uuid references public.profiles(id) on delete set null`
- `reviewed_at timestamptz`

**Indexes & Constraints**:
- Drop `tutor_payout_accounts_one_default_per_account` if superseded or align alongside:
  `create unique index if not exists tutor_payout_accounts_one_active_per_account on public.tutor_payout_accounts (account_id) where is_active = true;`
- Check constraint `tutor_payout_accounts_rejected_requires_reason`: when `verification_status = 'rejected'` on rows updated after Migration #17 (or enforced in `review_tutor_payout_account`), `coalesce(trim(rejection_reason), '') <> ''`.
- Update `guard_tutor_payout_account_update()` so archiving (`new.is_active = false`, `new.is_default = false`) is permitted on `verified` accounts without triggering `'Verified payout account bank details are immutable'`, while keeping `bank_code`, `bank_name`, `account_number_last4`, `account_number_ref`, and `account_holder_name` immutable once `verified`.
- Update `guard_deposit_refund_integrity()` and `guard_payment_exception_disposition_integrity()` so `INSERT` requires `tpa.verification_status = 'verified' and tpa.is_active = true`, while `UPDATE` (e.g., completing an already-created payout after a Tutor later replaced their account) continues to allow the originally snapshotted `payout_account_id`.

### 2.2. `public.ticket_supplements` (`FR-015`, `FR-016`)

```sql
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
```

**Row-Level Security**:
- `ENABLE ROW LEVEL SECURITY`; `REVOKE ALL` from `public, anon, authenticated`; `GRANT SELECT ON public.ticket_supplements TO authenticated`; `GRANT ALL ON public.ticket_supplements TO service_role`.
- Policy `ticket_supplements_participant_or_admin_select`: `FOR SELECT TO authenticated` allows `public.is_current_user_admin()` OR caller is `ce.learner_id` (with `active_role = 'learner'`) OR caller is `ce.tutor_id` (with `is_tutor = true and active_role = 'tutor'`) for the engagement owning `ticket_id`.
- Writes execute strictly via `public.supplement_support_ticket(...)` and `public.record_arbitration_decision(...)` (`request_clarification`).

### 2.3. `public.arbitration_decisions` & `public.deposit_refunds` Audit Columns (`FR-016`)

- `public.arbitration_decisions`:
  - `internal_note text not null default ''`
  - `admin_contact_record text`
- `public.deposit_refunds`:
  - `review_reason text`
  - `internal_note text not null default ''`
- **Column-Level Confidentiality Guard (`U1`)**: Because `arbitration_decisions` and `deposit_refunds` are readable by engagement participants under existing RLS, Migration #17 revokes table-wide `SELECT` from `authenticated` on both tables, grants column-level `SELECT (id, ticket_id, decided_by, outcome, reason, decided_at, created_at, operation_id)` on `public.arbitration_decisions` and `SELECT (id, engagement_id, deposit_ledger_id, approved_amount_vnd, return_due_at, payout_account_id, payout_destination_ref, status, transfer_reference, proof_storage_path, processed_by, completed_at, created_at, updated_at, operation_id, review_reason)` on `public.deposit_refunds` to `authenticated`, and provides Admin-only `SECURITY DEFINER` reader RPCs `public.get_admin_arbitration_notes(p_ticket_id uuid)` and `public.get_admin_deposit_refund_notes(p_deposit_refund_id uuid)` (enforcing `public.is_current_user_admin()`) so Learner/Tutor JWTs can never read `internal_note` or `admin_contact_record`.

### 2.4. `public.email_notifications` Wave 007 Forward-Compatibility (`FR-024`)

- `ALTER TABLE public.email_notifications ADD COLUMN IF NOT EXISTS body_context jsonb NOT NULL DEFAULT '{}'::jsonb;`
- `ALTER TABLE public.email_notifications ADD COLUMN IF NOT EXISTS next_retry_at timestamptz;`
- `ALTER TABLE public.email_notifications DROP CONSTRAINT IF EXISTS email_notifications_status_check;`
- `ALTER TABLE public.email_notifications ADD CONSTRAINT email_notifications_status_check CHECK (status IN ('pending', 'sent', 'failed', 'abandoned'));`

### 2.5. Performance Indexes (`FR-024`)

1. `create index if not exists class_applications_tutor_applied_idx on public.class_applications (tutor_id, applied_at desc);`
2. `create index if not exists support_tickets_engagement_status_idx on public.support_tickets (engagement_id, status);`
3. `create index if not exists payment_sessions_obligation_status_idx on public.payment_sessions (obligation_id, status);`
4. `create index if not exists payment_sessions_status_due_idx on public.payment_sessions (status, payment_due_at);`

---

## 3. Atomic RPC Specifications (Migration #17)

### 3.1. `public.get_payment_pilot_clock() returns jsonb`
- Callable by `authenticated, service_role`.
- Evaluates `v_now := now()`, `v_now_ict := v_now at time zone 'Asia/Ho_Chi_Minh'`, `v_is_pilot := v_now_ict >= timestamp '2026-12-01 00:00:00' and v_now_ict < timestamp '2027-02-01 00:00:00'`.
- Returns `{'server_now': v_now, 'is_pilot_window': v_is_pilot}`.

### 3.2. `public.select_tuition_candidate(p_application uuid) returns void`
- Preserves Admin-only check (`public.is_current_user_admin()`), `recruitment_paused_at is null` check, `tuition_requests` & `class_applications` `FOR UPDATE` locks, and `is_tutor = true` + `verification_status = 'verified'` check.
- On idempotent replay (`a.status = 'selected'`), ensures a non-cancelled `public.class_engagements` row exists for `selected_application_id = a.id` before returning.
- On fresh selection:
  1. Updates `class_applications` (`status = 'selected'`, `selected_at = v_now`).
  2. Computes `session_duration_minutes`, `monthly_tuition_vnd`, pilot-window `commission_rate` (`0.3000` inside pilot window, `0.3500` outside), and `fee_due_vnd = public.round_vnd_to_thousand(monthly_tuition_vnd * commission_rate)` using the same formula as `ensure_engagement_for_application`.
  3. Inserts `public.class_engagements` (`status = 'selected'`, `selected_at = v_now`, `payment_plan = 'prepaid'`, etc.).
  4. Inserts `public.tuition_request_events` (`event_type = 'candidate_selected'`, including `'engagement_id'` in `payload`).

### 3.3. Tutor Payout Account RPCs (`FR-003`, `X2` Continuity)
- `public.upsert_tutor_payout_account(p_bank_code text, p_bank_name text, p_account_number text, p_account_holder_name text) returns jsonb`:
  - Requires `auth.uid()` owning a `public.tutor_profiles` row with `verification_status in ('verified', 'suspended')` (does NOT require `profiles.is_tutor = true` or `active_role = 'tutor'`, matching Clarified Q2 and `x2_rls_access_control_audit.md` §3.2 line 71 & §4.3 item 1 so `UC-09.2` suspended Tutors can supply bank details for prior-engagement deposit/insurance refunds while unverified learners/applicants are rejected and Postpaid new-class selection remains blocked via `VerifiedTutorAccount` / `commit_engagement_plan`).
  - Validates trimmed inputs and digits/alphanumeric account number (`>= 6` chars), computes `account_number_last4 = right(regexp_replace(trim(p_account_number), '\s+', '', 'g'), 4)`.
  - Atomically sets `is_active = false, is_default = false, updated_at = now()` on any existing active row for `account_id = auth.uid()`, then inserts the new row with `is_active = true, is_default = true, verification_status = 'pending'`.
- `public.deactivate_tutor_payout_account(p_payout_account_id uuid) returns jsonb`:
  - Requires owning Tutor (`account_id = auth.uid()` with `tutor_profiles.verification_status in ('verified', 'suspended')`).
  - Sets `is_active = false, is_default = false, updated_at = now()` (idempotent if already inactive).
- `public.review_tutor_payout_account(p_payout_account_id uuid, p_status text, p_rejection_reason text default null) returns uuid`:
  - Requires `public.is_current_user_admin()`.
  - Requires `p_status in ('verified', 'rejected')` and non-empty `p_rejection_reason` when `p_status = 'rejected'`.
  - Updates `verification_status = p_status`, `rejection_reason = case when p_status = 'rejected' then trim(p_rejection_reason) else null end`, `reviewed_by = auth.uid()`, `reviewed_at = now()`, `updated_at = now()` on active payout account.

### 3.4. `public.supplement_support_ticket(p_ticket_id uuid, p_operation_id uuid, p_note text default null, p_evidence_paths text[] default '{}') returns jsonb`
- Verifies caller is an authorized engagement participant (`ce.learner_id` in Learner Mode or `ce.tutor_id` Verified Tutor in Tutor Mode) or Admin, and locks `support_tickets` `FOR UPDATE`.
- Rejects `resolved` / `closed` tickets (`409`).
- Deduplicates on `(ticket_id, operation_id)`.
- Inserts `public.ticket_supplements` using `coalesce(nullif(trim(p_note), ''), 'Đã bổ sung tệp minh chứng đính kèm.')` (ensuring evidence-only supplements satisfy `char_length(trim(note)) between 1 and 2000` while recording chronological history, `I2`) and inserts any new `public.ticket_evidence` paths (enforcing `v_caller::text || '/%'` namespace).
- Transitions `support_tickets.status` from `'awaiting_evidence'` to `'under_review'` (`updated_at = now()`).

### 3.5. Updated `record_arbitration_decision`, `review_deposit_refund`, `reopen_engagement_recruitment`, `resolve_payment_exception`, & `complete_manual_disbursement`
- **`record_arbitration_decision`** (adds `p_internal_note text default null, p_admin_contact_record text default null`):
  - `request_clarification`: persists Admin prompt into `public.ticket_supplements` (`author_role = 'admin'`, `note = trim(p_participant_reason)`, `operation_id = p_operation_id`) with `(ticket_id, operation_id)` deduplication, and transitions ticket to `'awaiting_evidence'`.
  - `approve_insurance_refund`: when `v_sessions > 0` or `v_start_date is not null`, sets `claim_kind = 'in_coverage'` alongside `official_start_date`, `coverage_end_at`, `sessions_taught`, `calculated_refund_vnd`, `start_date_source = 'admin_verified'`.
  - `reverse_deposit_forfeiture`: checks for an existing `public.deposit_refunds` row on `v_ce.id`; if present, transitions that row to `status = 'approved'` (recording `review_reason = trim(p_participant_reason)`, `internal_note = coalesce(p_internal_note, '')`) and sets `v_db_outcome := 'no_payout'` on `arbitration_decisions` (avoiding duplicate `payouts` row violation in `guard_payout_decision_outcome`); only creates a `payouts` (`kind = 'deposit_refund'`) row if no `deposit_refunds` row exists.
  - `accept_late_reinstatement`: marks the engagement's active/exception `payment_obligations` row `'paid'`; sets `contact_released_at = coalesce(contact_released_at, now())`; if obligation `kind = 'postpaid_deposit'`, sets `v_next_ce_status := 'trial_pending'` and restores candidate `class_applications` to `'selected'` + clears `tuition_requests.recruitment_paused_at`; if `prepaid_fee` or `postpaid_fee`, sets `v_next_ce_status := 'assigned'`, `assigned_at = coalesce(assigned_at, now())`, marks selected `class_applications` `'assigned'`, closes remaining `'pending'` reserve applications (`status = 'closed_unselected'`, `closed_by_assignment_id = v_ce.selected_application_id`), and sets `tuition_requests.status = 'assigned'`, `recruitment_paused_at = null`.
  - When `v_next_ce_status = 'cancelled'` and `not p_learner_reopen_consent`: sets `tuition_requests.recruitment_paused_at = coalesce(recruitment_paused_at, now())` and `recruitment_pause_reason = 'arbitration_cancelled'` so the Learner sees **Mở lại tuyển gia sư** on `/bookings` (`22-A5`).
- **`review_deposit_refund`** (adds `p_internal_note text default null`): persists `review_reason = trim(p_reason)` and `internal_note = coalesce(p_internal_note, '')`.
- **`reopen_engagement_recruitment`** (`22-A5`): branches into the post-assignment/post-cancellation reopen path whenever `v_req.status in ('assigned', 'cancelled')` (restoring `closed_by_assignment_id` reserve rows to `'pending'`, setting `tuition_requests.status = 'available'`, `recruitment_paused_at = null`, `recruitment_pause_reason = ''`, `closed_at = null`), and updates `reopen_tuition_recruitment` to clear `recruitment_paused_at = null, recruitment_pause_reason = ''` on pre-assignment paused requests.
- **`resolve_payment_exception`** (`reinstate_with_learner_consent`): clears `tuition_requests.recruitment_paused_at = null, recruitment_pause_reason = ''`; for `postpaid_deposit`, restores `class_applications` (`id = v_ce.selected_application_id`) to `'selected'`; for `prepaid_fee` / `postpaid_fee`, sets `class_applications` (`id = v_ce.selected_application_id`) to `'assigned'`, closes `'pending'` reserves (`closed_by_assignment_id = v_ce.selected_application_id`), and sets `tuition_requests.status = 'assigned'`. Also filters `tpa.is_active = true` on `refund_unapplied_transfer`.
- **`complete_manual_disbursement`**: resolves `v_tutor_id` and `v_amount_vnd` for `'payout'`, `'deposit_refund'`, and `'payment_exception'` and returns `'tutor_id'`, `'amount_vnd'`, and `'transfer_reference'` in both fresh and deduplicated JSONB responses.

---

## 4. Migration #18 — Shared In-App Notification Bell (`20261207120000_create_user_notifications.sql`, `FR-026`)

| Target Object | Change Type | Purpose & Access Control |
|---|---|---|
| `public.user_notifications` | **NEW TABLE (#28)** | Dual-channel in-app notification bell records paired with `email_notifications` via `UNIQUE (source_event_type, source_event_id, recipient_id, template_key)`. Enforces `target_area in ('learner', 'tutor', 'admin', 'account')`, non-empty `title` (`1..160`), `body` (`1..600`), and internal-route-only `action_href` (`left(action_href, 1) = '/'`). Indexed on `(recipient_id, created_at desc)` and partial unread `(recipient_id) where read_at is null`. |
| `user_notifications` RLS & Grants | **FAIL-CLOSED X2** | `REVOKE ALL` from `public, anon, authenticated`; `GRANT SELECT` to `authenticated`; policy `user_notifications_owner_select` (`recipient_id = (select auth.uid())`). Server-side writes use `service_role`. |
| `public.mark_user_notifications_read(p_notification_id uuid default null)` | **NEW RPC (`SECURITY DEFINER`)** | Atomically sets `read_at = coalesce(read_at, now())` for one notification or all unread rows scoped strictly to `recipient_id = auth.uid()` and returns `{ updated_count, unread_count }`. |

---

## 5. Migration #19 — Payment Exception, Cancellation & Pause Sync (`20261207180000_sync_exception_and_pause_states.sql`, `FR-030`)

1. **`public.resolve_payment_exception` (Single 9-Parameter Overload)**:
   - Drops the prior 8-parameter overload and adds `p_learner_reopen_consent boolean default false` (verified via `pg_proc` single-overload check).
   - Cancels `payment_obligations.status` (`'exception' -> 'cancelled'`) on non-reinstated resolutions when the obligation is not already `'paid'` (preserving `'paid'` obligations on duplicate-transfer exceptions).
   - Cancels non-assigned `'disputed'` engagements (`status -> 'cancelled'`), closes `selected`/`trial_scheduled` applications (`status -> 'closed_unselected'`), refreshes `tuition_requests.recruitment_pause_reason = 'class_cancelled'` (preserving `'selection_expired'`), and invokes `reopen_engagement_recruitment(v_ce.id, p_operation_id, true)` immediately when `p_learner_reopen_consent = true` on `assigned_at is null`.
2. **`public.complete_manual_disbursement`**:
   - When completing a `'payment_exception'` disbursement (`disposition <> 'reinstate_with_learner_consent'`), also cancels any still-stuck `'exception'` `payment_obligations` row linked to the ledger entry.
3. **`public.record_arbitration_decision`**:
   - On `accept_late_reinstatement` for `prepaid_fee` / `postpaid_fee` obligations, restores `class_applications` (`'assigned'`), closes pending reserve applications (`closed_by_assignment_id`), sets `tuition_requests.status = 'assigned'`, and clears `recruitment_paused_at = null, recruitment_pause_reason = ''` uniformly across all obligation kinds.
   - On `approve_unapplied_payment_refund`, locates the latest `payment_ledger` row with `status = 'exception'` for `v_ce.id`, validates positive `v_refund = coalesce(p_approved_refund_vnd, v_exc_ledger.amount_received_vnd)` and an active verified `tutor_payout_accounts` row (`v_ce.tutor_id`), creates/updates `public.payment_exception_dispositions` (`disposition = 'refund_unapplied_transfer'`, `status = 'approved'`, `approved_refund_vnd = v_refund`, `operation_id = p_operation_id`), records `arbitration_decisions` (`outcome = 'no_payout'`, `ticket.status = 'resolved'`), and includes `'disposition_id'` in the returned JSONB.
   - When terminating `v_next_ce_status = 'cancelled'`, cancels remaining `'exception'` obligations and normalizes `tuition_requests.recruitment_pause_reason = 'class_cancelled'`.
4. **`public.close_tuition_request`**:
   - Explicitly clears `recruitment_paused_at = null` and `recruitment_pause_reason = ''` when the Learner closes a tuition request with `closure_reason`.
5. **Idempotent Backfill**:
   - Cancels stuck `'exception'` obligations and unassigned `'disputed'` engagements for already-resolved non-reinstated payment exceptions, clears stale pause flags on explicitly Learner-closed requests, and pauses non-reinstated cancelled exception requests **excluding** any request that already recorded a subsequent `tuition_request_events` (`event_type = 'recruitment_reopened'`, `created_at >= ped.created_at`) so legitimately reopened requests stay active.

---

## 6. Migration #20 — Payment Ticket Auto-Resolution & Paused `in_trial` Close Sync (`20261208180000_sync_payment_ticket_and_intrial_close.sql`, `FR-030`)

1. **`public.complete_manual_disbursement` (5-Parameter Signature Preserved)**:
   - When completing a `'payment_exception'` disbursement (`disposition <> 'reinstate_with_learner_consent'`), if zero open unresolved `'exception'` `payment_ledger` rows remain on the engagement (ledgers lacking a finalized or `'reinstate_with_learner_consent'` disposition), automatically resolves open (`'open'`, `'in_progress'`, `'under_review'`, `'awaiting_evidence'`) `category = 'payment'` `support_tickets` on that engagement to `'resolved'` and inserts `arbitration_decisions` (`outcome = 'no_payout'`) when absent.
2. **`public.resolve_payment_exception`**:
   - On non-consent cancellation, lowers paused Postpaid `tuition_requests` (`status = 'in_trial'`) to `'available'` alongside setting `recruitment_paused_at` and `recruitment_pause_reason = 'class_cancelled'`, so the Learner can either reopen recruitment or explicitly close the request.
   - On `apply_or_close_no_refund`, checks remaining open exception ledgers on the engagement and auto-resolves open `'payment'` `support_tickets` (`outcome = 'no_payout'`) when none remain.
3. **`public.record_arbitration_decision`**:
   - When terminating an engagement (`v_next_ce_status = 'cancelled'`) without `p_learner_reopen_consent`, lowers any paused `'in_trial'` `tuition_requests` row to `'available'` while keeping pause metadata intact.
4. **`public.close_tuition_request`**:
   - Permits closing paused `'in_trial'` `tuition_requests` (`recruitment_paused_at is not null`) provided no active `'pending'`, `'selected'`, `'trial_scheduled'`, or `'assigned'` `class_applications` row remains on the request, clearing pause flags on close.
5. **Idempotent Backfill**:
   - Lowers pre-Migration `#20` paused `'in_trial'` cancelled requests (without active applications) to `'available'` and auto-resolves pre-Migration `#20` open `'payment'` tickets whose exception ledgers are already finalized (`completed` / `no_refund` with zero open exceptions).
