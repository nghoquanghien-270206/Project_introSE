# Data Model & Migration Design: Managing, Fee Settlement & 30-Day Class Insurance

**Feature Directory**: `specs/004-bookings-insurance`<br>
**Baseline**: `main` (`specs/004-bookings-insurance`)<br>
**Date**: 2026-11-29<br>
**Author**: Nguyễn Thúy Hiền | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Thúy Hiền

---

## 1. Existing Deployed Schema Baseline (`20261126092000` & `20261128090000`)

All 12 baseline Managing/Insurance/`X5` tables (extended through Migrations `#17`–`#19` in [006/data-model.md](../006-pa5-integration-stabilization/data-model.md)), 1 view, 1 RPC, and 1 private Storage bucket exist in `src/supabase/migrations/`. Every financial/audit FK uses `ON DELETE RESTRICT`.

### 1.1. Entity Relationship Overview

```mermaid
erDiagram
    tuition_requests ||--o{ class_engagements : commits_to
    class_applications ||--o| class_engagements : selected_for
    profiles ||--o{ class_engagements : participates
    class_engagements ||--o{ schedule_reports : records
    class_engagements ||--o{ payment_obligations : creates
    payment_obligations ||--o{ payment_sessions : opens_qr
    payment_obligations ||--o{ payment_ledger : settles
    payment_ledger ||--o| deposit_refunds : refunds_deposit
    payment_ledger ||--o| payment_exception_dispositions : resolves_exception
    tutor_payout_accounts ||--o{ deposit_refunds : receives
    tutor_payout_accounts ||--o{ payment_exception_dispositions : receives_refund
    class_engagements ||--o{ support_tickets : raises
    support_tickets ||--o{ ticket_evidence : attaches
    support_tickets ||--o| insurance_claims : backs
    support_tickets ||--o{ arbitration_decisions : decides
    arbitration_decisions ||--o| payouts : authorizes
    profiles ||--o{ email_notifications : receives
```

### 1.2. Core Table Summary & X2 RLS Boundaries

| Table / Object | Key Columns & Constraints | Deployed X2 Access Matrix |
| :--- | :--- | :--- |
| `public.class_engagements` | `id`, composite FKs `(tuition_request_id, learner_id) -> tuition_requests(id, user_id)` & `(selected_application_id, tuition_request_id, tutor_id) -> class_applications(id, request_id, tutor_id)`, `selected_at`, `payment_plan` (`prepaid`/`postpaid`), `commission_rate` (`0 < r <= 1`), `tuition_amount_vnd`, `tuition_unit` (`session` for new PA4 requests; `hour` retained for legacy rows), `sessions_per_week`, `session_duration_minutes`, `monthly_tuition_vnd`, `fee_due_vnd`, `status` (`selected`/`awaiting_payment`/`trial_pending`/`awaiting_postpaid_fee`/`assigned`/`cancelled`/`disputed`), `contact_released_at`, `assigned_at`, `official_start_date`, `UNIQUE(selected_application_id) WHERE status <> 'cancelled'` | `SELECT`: participant (`learner_id` / `tutor_id`) or Admin. Writes: `service_role` / `SECURITY DEFINER` RPC only. |
| `public.schedule_reports` | `engagement_id`, `reported_by`, `report_kind` (`weekly_schedule`/`first_trial`/`weekly_and_first_trial`), `weekly_weekdays text[]`, `weekly_slots jsonb` (required in the API for flexible classes; unused for fixed classes), `first_trial_start_at`, `first_trial_end_at` (`>` start), `reported_at`, `due_at`, `status` (`submitted`/`superseded`) | `SELECT`: participant or Admin. `INSERT`: verified Tutor in `Tutor Mode` (`is_tutor = true AND active_role = 'tutor'`) for own non-cancelled engagement. |
| `public.payment_obligations` | `engagement_id`, `kind` (`prepaid_fee`/`postpaid_deposit`/`postpaid_fee`), `amount_due_vnd`, `plan_snapshot jsonb`, `open_due_at`, `status` (`pending`/`open`/`paid`/`expired`/`exception`/`cancelled`), `UNIQUE(engagement_id, kind) WHERE status NOT IN ('expired', 'cancelled')` | `SELECT`: verified Tutor in `Tutor Mode` only (`X2-DB-05`) or Admin. Learners denied (`0` rows). Writes: `service_role` / RPC. |
| `public.payment_sessions` | `obligation_id`, `qr_created_at`, `payment_due_at` (`> qr_created_at`), `reference UNIQUE`, `amount_vnd`, `status` (`open`/`expired`/`paid`/`uncertain`), `UNIQUE(id, obligation_id)` | Same as `payment_obligations` (Tutor in `Tutor Mode` or Admin). |
| `public.payment_ledger` | `obligation_id`, `session_id` (composite FK `(session_id, obligation_id)`), `provider_transaction_id UNIQUE`, `bank_completed_at`, `reconciled_at`, `amount_received_vnd`, `status` (`received`/`matched`/`exception`/`reversed`), `exception_reason` (`underpaid`/`overpaid`/`wrong_reference`/`late`/`duplicate`/`unknown`), `UNIQUE(obligation_id) WHERE status = 'matched'` | Immutable ledger. `SELECT`: Tutor in `Tutor Mode` or Admin. Writes: `service_role` webhook/reconciliation only. |
| `public.deposit_refunds` | `engagement_id`, `deposit_ledger_id UNIQUE`, `approved_amount_vnd`, `return_due_at`, `payout_account_id NOT NULL -> tutor_payout_accounts(id)`, `payout_destination_ref`, `status` (`pending_review`/`approved`/`rejected`/`processing`/`completed`/`failed`), `transfer_reference UNIQUE`, `proof_storage_path`, `processed_by`, `completed_at`. Trigger `guard_deposit_refund_integrity()` locks engagement `FOR UPDATE`, verifies `verified` payout account, blocks completed reversion, and blocks cross-path double deposit refund against `payouts`. | `SELECT`: Tutor in `Tutor Mode` or Admin. `UPDATE` settlement columns: Admin User-JWT (`X2-DB-11`). `INSERT`: `service_role` / RPC. |
| `public.support_tickets` | `engagement_id`, `opened_by`, `category` (`insurance`/`deposit`/`trial_dispute`/`payment`/`general`), `description`, `status` (`open`/`under_review`/`awaiting_evidence`/`resolved`/`closed`), `UNIQUE(id, engagement_id)` | `SELECT`: participant or Admin. `INSERT` (`status = 'open'`): participant (`learner_id` / `tutor_id`). `UPDATE (status, updated_at)`: Admin User-JWT. |
| `public.ticket_evidence` | `ticket_id`, `storage_path UNIQUE` (`{uploaded_by}/%`, non-URL), `uploaded_by` | `SELECT`: participant or Admin. `INSERT`: participant only while ticket `status IN ('open', 'under_review', 'awaiting_evidence')`. |
| `public.insurance_claims` | `engagement_id`, `ticket_id UNIQUE` (composite FK `(ticket_id, engagement_id)`), `claimant_id`, `reason`, `official_start_date`, `coverage_end_at`, `sessions_taught`, `tuition_per_session_vnd`, `fee_paid_vnd`, `commission_rate`, `calculated_refund_vnd`, `status` (`submitted`/`under_review`/`approved`/`rejected`/`closed`). Trigger checks `category = 'insurance'` & participant. | `SELECT`: participant or Admin. `UPDATE (status, updated_at)`: Admin User-JWT. `INSERT`: via new atomic `SECURITY DEFINER` RPC (below). |
| `public.arbitration_decisions` | `ticket_id`, `decided_by`, `outcome` (`approve_insurance_refund`/`approve_deposit_refund`/`reject`/`no_payout`), `reason`, `decided_at`, `UNIQUE(ticket_id) WHERE outcome IN ('approve_insurance_refund', 'approve_deposit_refund')`. Trigger blocks post-creation mutation of `outcome`, `ticket_id`, `decided_by`. | `SELECT`: participant or Admin. `INSERT`: Admin User-JWT (`decided_by = auth.uid()`). |
| `public.payouts` | `decision_id UNIQUE`, `kind` (`insurance_refund`/`deposit_refund`), `amount_vnd`, `status` (`approved`/`processing`/`completed`/`failed`/`cancelled`), `transfer_reference UNIQUE`, `proof_storage_path`, `processed_by`, `completed_at`. Trigger `guard_payout_decision_outcome()` enforces Admin proof, immutability once `completed`, single active payout per ticket & `(engagement_id, kind)`, and anti-double deposit refund vs `deposit_refunds`. | `SELECT`: Tutor in `Tutor Mode` or Admin. `INSERT`/`UPDATE`: Admin User-JWT. |
| `public.email_notifications` | `source_event_id`, `source_event_type`, `recipient_id`, `recipient_email`, `template_key`, `status` (`pending`/`sent`/`failed`), `attempt_count`, `last_attempt_at`, `sent_at`, `provider_message_id`, `last_error`, `UNIQUE(source_event_type, source_event_id, recipient_id, template_key)` | `service_role` only. |
| `public.get_released_engagement_contact(uuid)` | Returns `learner_display_name`, `learner_contact_phone`, `full_address`, `contact_released_at` | `authenticated` (Learner owner, Admin, or assigned Tutor strictly when `contact_released_at IS NOT NULL AND status <> 'cancelled'`). |
| `public.tutor_schedule_overview` | Security-barrier view for `UC-11` | `authenticated` Tutor (`ca.tutor_id = auth.uid()`, `is_tutor = true`, `active_role = 'tutor'`, `verification_status = 'verified'`). |
| `storage.objects` (`insurance-evidence`) | Private bucket (`public = false`), `10 MB`, `application/pdf`, `image/png`, `image/jpeg` | Upload/View own `{auth.uid()}/%`; Admin view all; Delete own unreferenced orphan files only. Opposing-party & payout-proof views served via backend short-lived signed URLs (`120 s`). |

---

## 2. Implemented Additive Migration 10 (`20261129110000_extend_insurance_for_prestart_and_rpcs.sql`)

All adjustments remain strictly additive and never disable existing protection triggers for normal client roles (`anon`, `authenticated`).

### 2.1. Schema Extensions (`19-A1`, `17a-A6`, `18-A6/A10`, `22-A3`, `22-A5`, `FR-013`, `FR-018`, `FR-019`)

1. **`public.insurance_claims` Pre-Start Support & Legacy Hourly Compatibility (`FR-008`, `FR-019`)**:
   - Add `claim_kind text not null default 'in_coverage' check (claim_kind in ('in_coverage', 'pre_start'))`.
   - Add `start_date_source text not null default 'tutor_declared' check (start_date_source in ('tutor_declared', 'trial_report', 'admin_verified', 'none'))`.
   - `ALTER COLUMN official_start_date DROP NOT NULL` and `ALTER COLUMN coverage_end_at DROP NOT NULL`.
   - Replace `insurance_claims_coverage_after_start` with:
     ```sql
     check (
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
     )
     ```
   - Add `UNIQUE (engagement_id)` (guarantees at most one insurance claim per engagement per `19-A4` / `FR-022`).
   - Grant Admin User-JWT `UPDATE (status, official_start_date, coverage_end_at, sessions_taught, calculated_refund_vnd, start_date_source, updated_at)` guarded by trigger blocking edits once an `arbitration_decisions` row exists for `ticket_id`.
   - **PA4 fee basis and legacy rows (`FR-008`)**: New requests use `session` pricing with one uniform `session_duration_minutes`; fixed slots with unequal durations are rejected by Migration 13. The four-week estimate is `tuition_per_session_vnd * sessions_per_week * 4`. The `hour` enum and historical slot snapshots remain in the database for legacy records created before this rule; the backend retains their calculation path for compatibility, not as a new PA4 input option. Existing claims on such records require source-data verification before payout.

2. **`public.schedule_reports` Single Active Report (`17a-A6`, `FR-006`)**:
   - Add `CREATE UNIQUE INDEX schedule_reports_one_submitted_per_engagement ON public.schedule_reports (engagement_id) WHERE status = 'submitted';` so duplicate Tutor schedule submissions are blocked at PostgreSQL level as well as FastAPI (`409 Conflict`).

3. **Standalone Payment Exception Dispositions (`18-A6`, `18-A10`, `UC-22`)**:
   - Keep `public.arbitration_decisions.outcome` (`approve_insurance_refund`, `approve_deposit_refund`, `reject`, `no_payout`) and `public.payouts.kind` (`insurance_refund`, `deposit_refund`) intact for 100% X1/X2 backward compatibility.
   - Add **`public.payment_exception_dispositions`**:
     - Columns: `id uuid primary key default gen_random_uuid()`, `ledger_id uuid not null unique references public.payment_ledger(id) on delete restrict`, `engagement_id uuid not null references public.class_engagements(id) on delete restrict`, `ticket_id uuid references public.support_tickets(id) on delete restrict`, `disposition text not null check (disposition in ('reinstate_with_learner_consent', 'refund_unapplied_transfer', 'apply_or_close_no_refund'))`, `learner_consent_recorded boolean not null default false`, `participant_reason text not null`, `internal_note text not null default ''`, `approved_refund_vnd bigint not null default 0 check (approved_refund_vnd >= 0)`, `payout_account_id uuid references public.tutor_payout_accounts(id) on delete restrict`, `status text not null check (status in ('approved', 'processing', 'completed', 'failed', 'closed_no_payout'))`, `transfer_reference text`, `proof_storage_path text`, `processed_by uuid references public.profiles(id) on delete restrict`, `completed_at timestamptz`, `operation_id uuid`, `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`.
     - Constraints & trigger:
       - `reinstate_with_learner_consent` requires `learner_consent_recorded = true` and `approved_refund_vnd = 0`, closing as `closed_no_payout` without erasing `payment_ledger` lateness timestamps (`18-A6`, `22-A5d`).
       - `refund_unapplied_transfer` requires `approved_refund_vnd > 0` and `approved_refund_vnd <= source payment_ledger.amount_received_vnd`, verified `tutor_payout_accounts`, unique `transfer_reference` + non-URL private `proof_storage_path` + Admin `processed_by` + `completed_at` when `status = 'completed'`, and immutability trigger once `status = 'completed'`.
     - X2 RLS: `SELECT` strictly restricted to verified Tutor in `Tutor Mode` (`X2-DB-05`) or Admin (`is_current_user_admin()`). Writes via Admin User-JWT RPCs (`resolve_payment_exception`, `complete_manual_disbursement`).

4. **Pause Recruitment (`FR-013`) & Post-Assignment Reserve Restoration (`22-A5`, `FR-031`)**:
   - Add `recruitment_paused_at timestamptz` and `recruitment_pause_reason text not null default ''` on `public.tuition_requests`.
   - Update `public.select_tuition_candidate()` and RLS policy `applications_insert` (`20261126091000`) to require `r.recruitment_paused_at IS NULL` so an expired/paused request (`FR-013`) **cannot** accept new applications or select another candidate until explicitly reopened by the Learner.
   - Add `closed_by_assignment_id uuid references public.class_applications(id) on delete set null` on `public.class_applications`, and update `record_tuition_application_result()` so when an application transitions to `assigned`, automatically closed `pending` reserve applications record `closed_by_assignment_id = new.id`.
   - Inside trusted `SECURITY DEFINER` RPCs (`reopen_engagement_recruitment` and `record_arbitration_decision`), authorize internal transition flags via transaction-local setting checked alongside `NOT EXISTS` invalid direct-client mutations in `guard_tuition_application()`, ensuring:
     - When `reopen_engagement_recruitment(p_engagement_id, p_learner_consent)` executes with explicit Learner consent after an `assigned` match terminates (`class_engagements.status = 'cancelled'`), ONLY reserves where `closed_by_assignment_id = v_assigned_application_id AND status = 'closed_unselected'` (excluding `withdrawn` and earlier expired selections) return to `'pending'`, the terminated `assigned` application moves to `'closed_unselected'`, `tuition_requests.status = 'available'`, `recruitment_paused_at = NULL`, and `recruitment_reopened` event is emitted.
     - When an `assigned` match terminates (`class_engagements.status = 'cancelled'`) and Learner does **not** consent to reopen (`FR-031`), the terminated `assigned` application closes to `'closed_unselected'` and `tuition_requests.status` transitions to `'cancelled'` (with `closed_at = now()`) rather than remaining stuck in `'assigned'`.

5. **Complete Idempotency Keys (`operation_id`) & Grants (`18-A3`, `21-A3`, `22-A3`, `22-A4`)**:
   - Add `operation_id uuid` + unique partial indexes on:
     - `public.class_engagements (tutor_id, commit_operation_id) WHERE commit_operation_id IS NOT NULL` & `(tutor_id, continuation_operation_id) WHERE continuation_operation_id IS NOT NULL`
     - `public.payment_obligations (engagement_id, kind, operation_id) WHERE operation_id IS NOT NULL`
     - `public.payment_sessions (obligation_id, operation_id) WHERE operation_id IS NOT NULL`
     - `public.support_tickets (opened_by, operation_id) WHERE operation_id IS NOT NULL` (added to `GRANT INSERT`)
     - `public.arbitration_decisions (ticket_id, operation_id) WHERE operation_id IS NOT NULL` (added to `GRANT INSERT`)
     - `public.payouts (decision_id, operation_id) WHERE operation_id IS NOT NULL` (added to `GRANT INSERT` & `GRANT UPDATE`)
     - `public.deposit_refunds (id, operation_id) WHERE operation_id IS NOT NULL` (added to `GRANT UPDATE`)
     - `public.payment_exception_dispositions (ledger_id, operation_id) WHERE operation_id IS NOT NULL`

### 2.2. Atomic `SECURITY DEFINER` RPCs (All Set `search_path = ''`, Verify `auth.uid()`/Role/Ownership & `FOR UPDATE` Locking)

1. `public.ensure_engagement_for_application(p_application_id uuid)`: Provisions or returns `class_engagements` for a `selected` `class_applications` row (`auth.uid() = ca.tutor_id AND active_role = 'tutor'`).
2. `public.commit_engagement_plan(p_engagement_id uuid, p_operation_id uuid, p_payment_plan text, p_expected_monthly_vnd bigint, p_expected_fee_vnd bigint)`: Idempotent on `p_operation_id`, checks `active_role = 'tutor'`, quote freshness (`18-A12`), `UTC+7` pilot cutoff, `EXISTS verified tutor_payout_accounts` if `postpaid` (`FR-018`), creates/returns active `payment_obligations` and moves `selected -> awaiting_payment`.
3. `public.confirm_postpaid_continuation(p_engagement_id uuid, p_operation_id uuid)`: Idempotent on `p_operation_id`, verifies `trial_pending`, `now() >= first_trial_end_at` and `now() <= first_trial_end_at + interval '24 hours'`, creates full `35%` `postpaid_fee` obligation (without deposit deduction), moves `trial_pending -> awaiting_postpaid_fee`.
4. `public.submit_support_ticket(p_engagement_id uuid, p_operation_id uuid, p_category text, p_description text, p_evidence_paths text[])`: Idempotent on `(opened_by, p_operation_id)`, checks engagement participant (`learner_id` or `tutor_id`), inserts `support_tickets` (`status = 'open'`) + optional `ticket_evidence`, and transitions `trial_pending` / `assigned` engagement to `'disputed'` when `category IN ('trial_dispute', 'deposit')` so `18-A4` deadline forfeiture is safely held pending arbitration.
5. `public.submit_insurance_claim(p_engagement_id uuid, p_operation_id uuid, p_claim_kind text, p_reason text, p_declared_start_date date, p_stop_date date, p_sessions_taught smallint, p_evidence_paths text[])`: Idempotent on `(opened_by, p_operation_id)` and enforces `UNIQUE (engagement_id)` (`19-A4`), checks `active_role = 'tutor'`, `matched` brokerage fee, `UTC+7` 30-day window (or `pre_start` with `sessions_taught = 0`, `official_start_date IS NULL`, `coverage_end_at IS NULL`, `start_date_source = 'none'`), inserts `support_tickets` + `insurance_claims` + optional `ticket_evidence`, and updates engagement status to `'disputed'`.
6. `public.record_arbitration_decision(p_ticket_id uuid, p_operation_id uuid, p_action text, p_participant_reason text, p_verified_start_date date, p_verified_sessions_taught smallint, p_approved_refund_vnd bigint, p_learner_reopen_consent boolean, p_learner_reinstatement_consent boolean, p_internal_note text, p_admin_contact_record text, p_ledger_id uuid default null)`: Verifies `is_admin = true`, locks `support_tickets` `FOR UPDATE`, supports all 8 canonical arbitration actions (`approve_unapplied_payment_refund` targets `p_ledger_id` when provided or selects the newest non-completed `'exception'` ledger—preferring ledgers without an existing disposition—to create/sync `payment_exception_dispositions`), verifies/updates `insurance_claims` & `class_engagements`, and clears pause state on `accept_late_reinstatement`.
7. `public.review_deposit_refund(p_deposit_refund_id uuid, p_operation_id uuid, p_action text, p_reason text, p_internal_note text)`: Admin User-JWT RPC for standalone `deposit_refunds` (`approve`, `reject`, `reverse_forfeiture`), enforcing `FOR UPDATE` and `guard_deposit_refund_integrity`.
8. `public.resolve_payment_exception(p_ledger_id uuid, p_operation_id uuid, p_disposition text, p_participant_reason text, p_approved_refund_vnd bigint, p_learner_consent boolean, p_internal_note text, p_ticket_id uuid, p_learner_reopen_consent boolean)`: Admin User-JWT RPC (9-parameter signature finalized across Migrations `#19`–`#20`) resolving `payment_ledger` exceptions (`reinstate_with_learner_consent`, `refund_unapplied_transfer`, `apply_or_close_no_refund`), handling `p_learner_reopen_consent` reopening, lowering paused `'in_trial'` requests to `'available'` on non-consent cancellation, and auto-resolving open `'payment'` tickets when zero open exception ledgers remain.
9. `public.complete_manual_disbursement(p_kind text, p_record_id uuid, p_operation_id uuid, p_transfer_reference text, p_proof_storage_path text)`: Admin User-JWT RPC locking target `payouts` / `deposit_refunds` / `payment_exception_dispositions` `FOR UPDATE`, ensuring idempotency on `operation_id`, requiring non-empty unique `transfer_reference` and non-URL `{admin_uid}/...` proof in `insurance-evidence`, marking `status = 'completed'`, `processed_by = auth.uid()`, `completed_at = now()` while keeping `return_due_at` immutable, and (from Migration `#20`) auto-resolving open `'payment'` `support_tickets` when all exception ledgers on the engagement are finalized.
10. `public.reopen_engagement_recruitment(p_engagement_id uuid, p_operation_id uuid, p_learner_consent boolean)`: Supports both Learner (`active_role = 'learner'`) reopening paused pre-assignment cancellations (`FR-013`) and Admin/Learner-consented post-assignment reopening (`22-A5`), verifying `p_learner_consent = true` and `class_engagements.status = 'cancelled'`, clearing `recruitment_paused_at`, and restoring only `closed_by_assignment_id`-linked reserve applicants.

---

## 3. State Transition Diagram

```mermaid
stateDiagram-v2
    [*] --> selected : UC-16 Administrator selects Tutor
    selected --> awaiting_payment : Commit Prepaid or Pilot Postpaid plan
    selected --> cancelled : 24h open_due_at elapsed (no active 15m QR & no pending tx)
    awaiting_payment --> cancelled : 24h open_due_at elapsed & active 15m QR expired (unpaid)
    awaiting_payment --> assigned : Prepaid timely full fee matched
    awaiting_payment --> trial_pending : Pilot 100k deposit matched (contacts released)
    trial_pending --> awaiting_postpaid_fee : UC-17b Confirm continuation <= trial_end + 24h
    trial_pending --> cancelled : UC-17c refusal approved or 24h continuation_due_at missed
    trial_pending --> disputed : UC-21 Trial / deposit dispute opened
    awaiting_postpaid_fee --> assigned : Postpaid 35% timely full fee matched
    awaiting_postpaid_fee --> awaiting_postpaid_fee : 15m QR expired while now() <= continuation_due_at (allow fresh QR)
    awaiting_postpaid_fee --> cancelled : 24h continuation_due_at elapsed & active 15m QR expired / no pending tx (unpaid)
    awaiting_postpaid_fee --> disputed : Late transfer / mismatch exception or active dispute
    assigned --> disputed : UC-19 / UC-21 Insurance or support claim
    disputed --> assigned : Admin rejects / no_payout with continuation / consent reinstatement
    disputed --> cancelled : Admin terminates engagement (with/without refund; UC-16 reopen only on Learner consent)
```

---

## 4. Cross-Module Reference: `public.tutor_suspension_referrals` (Owned by Tutor Module `002-tutor-profiles`)

*(Not owned or modified by `004-bookings-insurance` migrations; deployed by Tutor-module Migration #16 [`src/supabase/migrations/20261205180000_tutor_suspension_management.sql`](../../supabase/migrations/20261205180000_tutor_suspension_management.sql).)*

- **Table**: `public.tutor_suspension_referrals`
  - **Key columns**: `id` (`uuid` PK), `tutor_profile_id` (`uuid` FK → `public.tutor_profiles(id) ON DELETE RESTRICT`), `account_id` (`uuid` FK → `public.profiles(id) ON DELETE RESTRICT`, matching `class_engagements.tutor_id` / `tutor_profiles.account_id`), `source_ticket_id` (`uuid NOT NULL UNIQUE REFERENCES public.support_tickets(id) ON DELETE RESTRICT`), `reason_summary` (`text`, 10–1000 trimmed chars), `status` (`'pending' | 'suspended' | 'dismissed'`), `referred_by`, `referred_at`, `decided_by`, `decided_at`, `decision_note`, `review_version` (`integer >= 1`), `last_decision_op_id` (`uuid`).
  - **Cross-table & RLS Boundary**: `public.create_tutor_suspension_referral(p_source_ticket_id, p_tutor_account_id, p_reason_summary)` validates `support_tickets.engagement_id -> class_engagements.tutor_id = p_tutor_account_id` (`422 INVALID_REFERRAL_TARGET` on mismatch). RLS permits `SELECT` strictly for Admin (`public.is_current_user_admin()`), keeping referrals completely hidden from Tutors (`UC-08`) and Learners prior to a confirmed suspension in `UC-09.2`. Consumed read-only by `GET /api/admin/disputes/{ticket_id}` (surfacing `suspension_referral` on ticket reload) and written exclusively through sibling `POST /api/tutors/admin/suspension-referrals` (`UC-09.2`).
