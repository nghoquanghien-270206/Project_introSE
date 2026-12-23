# Phase 0 Research & Architectural Decisions: PA5 Integration Stabilization (Wave 006)

**Feature Directory**: `specs/006-pa5-integration-stabilization`<br>
**Author**: Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Hồ Quang Hiển<br>
**Date**: 2026-12-06

---

## R1. Forward-Only Migration #17 & Atomic `UC-16 -> UC-18` Provisioning

- **Decision**: Introduce a single forward-only migration `src/supabase/migrations/20261206120000_pa5_integration_stabilization.sql` (Migration #17, leaving Migrations `1`–`16` untouched) and update `public.select_tuition_candidate(p_application uuid) returns void` so it atomically provisions (or idempotently reuses) the `public.class_engagements` snapshot (`status = 'selected'`, 4-week tuition estimate, brokerage fee snapshot using PostgreSQL `now() at time zone 'Asia/Ho_Chi_Minh'`) inside the same transaction that sets `class_applications.status = 'selected'`. Retain `POST /api/transactions/from-application/{application_id}` (`ensure_engagement_for_application`) and wire a fallback recovery button in `MyApplicationsList.tsx` for any legacy selected rows created prior to Migration #17.
- **Rationale**: Preserving the exact `select_tuition_candidate(uuid) returns void` signature maintains 100% backward compatibility with `services/candidate_queue.py:471-504`, where `_fetch_active_engagement(...)` immediately reads the newly created `class_engagements` row and returns a non-null `engagement_id`, while immediately activating the 24-hour `deadline_sweep` clock and populating `/transactions`, `/applications`, and `/bookings`.
- **Alternatives considered**:
  - *Provisioning `class_engagements` via a second REST call in FastAPI after `select_tuition_candidate`*: Rejected because partial failure between the two calls leaves orphan `selected` applications without an engagement or 24-hour deadline tracking.
  - *Editing Migration #15 (`20261205120000_transfer_candidate_selection_to_admin.sql`) in place*: Rejected; violates repository migration immutability rules since Migrations `1`–`16` are already deployed.

---

## R2. `FR-018` Single Active Tutor Payout Account Lifecycle & Dual-Role Auth Gate

- **Decision**:
  1. Extend `public.tutor_payout_accounts` in Migration #17 with `is_active boolean not null default true`, `rejection_reason text`, `reviewed_by uuid references public.profiles(id) on delete set null`, `reviewed_at timestamptz`, and a partial unique index `tutor_payout_accounts_one_active_per_account` on `(account_id) where is_active = true`.
  2. Add atomic RPCs (`upsert_tutor_payout_account`, `deactivate_tutor_payout_account`, and updated `review_tutor_payout_account(p_payout_account_id uuid, p_status text, p_rejection_reason text default null)`) allowing callers whose `public.tutor_profiles.verification_status` is in `('verified', 'suspended')` (without gating on `profiles.is_tutor = true`, which `UC-09.2` sets to `false` upon suspension, while rejecting unverified learners/applicants), and filter `tpa.is_active = true` across `commit_engagement_plan`, `payments.py`, `transactions.py`, `complete_payment_reconciliation`, `record_arbitration_decision`, and `resolve_payment_exception` (while `guard_deposit_refund_integrity` and `guard_payment_exception_disposition_integrity` enforce `is_active = true` on `INSERT` and allow historical archived accounts on `UPDATE`).
  3. Expose `GET / POST / DELETE /api/tutors/me/payout-accounts` guarded by a dedicated `VerifiedTutorProfileAccount` dependency querying `public.tutor_profiles` directly (`verification_status in ('verified', 'suspended')`, independent of `active_role` and `profiles.is_tutor`) so `/account/settings` works across Learner/Tutor modes AND preserves `X2` refund payout continuity for suspended Tutors (`x2_rls_access_control_audit.md` §3.2 & §4.3, Clarified Q2, while keeping Postpaid new-class plan selection gated behind active `VerifiedTutorAccount`), and expose `GET /api/admin/payout-accounts` + `POST /api/admin/payout-accounts/{id}/review` rendered inside a dedicated sub-tab/panel of **Giao dịch** (`/admin?view=transactions` in `AdminDisputeQueue.tsx`, Clarified Q1).
- **Rationale**: `deposit_refunds` and `payment_exception_dispositions` hold `ON DELETE RESTRICT` foreign keys to `tutor_payout_accounts`. Soft-archiving (`is_active = false`) with a partial unique active index enforces the "one active payout account at a time" rule cleanly, avoids ambiguity in automatic refund destination selection, preserves historical audit FKs, and ensures Tutors suspended after completing or depositing on earlier classes can still supply bank details to receive owed refunds.
- **Alternatives considered**:
  - *Requiring `VerifiedTutorAccount` (`is_tutor == true` and `active_role == 'tutor'`) on `/api/tutors/me/payout-accounts` and `upsert_tutor_payout_account`*: Rejected because Clarified Q2 and `x2_rls_access_control_audit.md` (§3.2 line 71 & §4.3 item 1) require both Learner-mode Verified Tutors and `UC-09.2` Suspended Tutors (`is_tutor = false`, `verification_status = 'suspended'`) to manage their payout account on `/account/settings` for prior-engagement refunds while keeping unverified learners blocked (`403`).
  - *Hard `DELETE` on `tutor_payout_accounts`*: Rejected because PostgreSQL `ON DELETE RESTRICT` blocks removal once any deposit refund or exception disposition references the row.

---

## R3. Fault-Isolated Privileged Side Effects & Read-vs-Write Client Error Semantics

- **Decision**:
  1. Wrap `privileged_client()` inside `services/notifications.py:enqueue_notification` and `services/privileged_supabase.py:create_signed_evidence_url` with `try/except Exception` (catching `HTTPException(503)` when `SUPABASE_SERVICE_ROLE_KEY` is blank and `httpx.HTTPError`), logging structured warnings and returning `None` so committed mutations and detail reads never fail due to optional side effects.
  2. Update `frontend/src/lib/apiClient.ts` so `kind: "outcome_unknown"` applies strictly to network/timeout errors on write methods (`POST`, `PUT`, `PATCH`, `DELETE`) and `5xx` responses on mutating requests (excluding explicit `503` configuration messages on `GET`), preserving genuine server `detail` messages on `GET` requests.
  3. Strip internal spec/rule prefixes (`(17a-A6)`, `FR-018:`, `18-A12`, `22-A3`, etc.) from user-facing Vietnamese HTTP error strings across backend routers and SQL error mappers.
- **Rationale**: In PA5 localhost testing, missing `SUPABASE_SERVICE_ROLE_KEY` caused `enqueue_notification` to throw `503` *after* the database RPC had already committed, which `apiClient.ts` translated into `"Chưa xác định được kết quả gửi"`, locking UI forms and crashing detail views.
- **Alternatives considered**:
  - *Making `SUPABASE_SERVICE_ROLE_KEY` mandatory for booting FastAPI*: Rejected because User-JWT + RLS routes (schedule reports, ticket creation, arbitration decisions) are designed per Constitution Principle I to run without service-role privilege escalation.

---

## R4. Live SePay Reconciliation, Bank BIN Mapping, QR Regeneration & Non-Production Sandbox Simulator

- **Decision**:
  1. In `services/payment_provider.py` and `routers/payments.py`: validate `provider == "sepay"` on `POST /api/webhooks/payments/{provider}`; ignore `transferType != "in"`; parse amounts via `Decimal(str(raw_amount))` (rejecting non-integral fractional VND cleanly while accepting `"100000.00"`); extract `TB[A-F0-9]{14}` case-insensitively from `code`, `referenceCode`, or `content`; attach `ZoneInfo("Asia/Ho_Chi_Minh")` (`UTC+7`) to timezone-naive `transactionDate` strings before converting to UTC; return `{"success": True, ...}` per SePay webhook spec; map common Vietnam Napas bank BINs (`970436` -> `Vietcombank`, `970422` -> `MB Bank`, `970415` -> `VietinBank`, `970418` -> `BIDV`, `970407` -> `Techcombank`, `970416` -> `ACB`, `970432` -> `VPBank`, `970423` -> `TPBank`, etc.); only reuse an `operation_id`-matched or `open` `payment_sessions` row if `payment_due_at > now`; and when `exception_reason == "duplicate"` arrives on an already `paid` obligation / `assigned` engagement, record the `payment_ledger` exception row for Admin refund review without downgrading `payment_obligations.status` or `class_engagements.status`.
  2. Add `POST /api/payments/sessions/{session_id}/sandbox-simulate` (guarded by `VerifiedTutorAccount` ownership, `PAYMENT_PROVIDER_MODE == "sandbox"`, and non-production runtime `APP_ENV != "production"` and `VERCEL_ENV != "production"`) supporting `scenario: "timely" | "late" | "underpaid" | "duplicate"` routed through `reconcile_transfer_event`, and expose `sandbox_enabled: bool` in QR session responses so `VietQrPaymentView.tsx` renders the primary one-click timely button + compact scenario selector strictly in non-production sandbox mode (Clarified Q4).
  3. Add a lightweight PostgreSQL RPC `public.get_payment_pilot_clock()` returning DB `now()` and `is_pilot_window` in `Asia/Ho_Chi_Minh` so `GET /api/transactions/{id}/plans` and `commit_engagement_plan` share a single clock source.
- **Rationale**: Eliminates the +7h timezone bug that marked 100% of live SePay transfers `late`, fixes `int("100000.00")` crashes, prevents duplicate webhook retries, protects `assigned` classes from accidental `disputed` downgrades, and enables deterministic UI-driven E2E verification of both happy-path and `UC-22` exception flows.
- **Alternatives considered**:
  - *Direct DB status mutation for sandbox simulation*: Rejected because routing synthetic `WebhookTransferEvent` objects through `reconcile_transfer_event` exercises the exact same SQL RPC (`complete_payment_reconciliation`) and ledger/exception logic used in production.

---

## R5. `UC-17a` Column Grant + Multi-Slot Flexible Validation & `UC-11` Calendar Projection

- **Decision**:
  1. Grant `INSERT (status)` on `public.schedule_reports` to `authenticated` in Migration #17 *and* omit `"status": "submitted"` from the PostgREST insert payload in `routers/bookings.py` (relying on `DEFAULT 'submitted'`), eliminating PostgreSQL `42501` errors on both existing and newly migrated instances.
  2. Relax `ScheduleReportCreate` and `routers/bookings.py` flexible validation: when `weekly_slots` are provided, derive deduplicated `weekly_weekdays` in weekday order rather than rejecting `len(available_weekdays) < sessions_per_week`, and validate that `len(weekly_slots) == sessions_per_week`, each slot matches `session_duration_minutes`, no two slots on the same weekday overlap (`s1.start_time < s2.end_time and s2.start_time < s1.end_time`), and each slot `[start_time, end_time]` is contained within at least one posted `availability_slots` window on that weekday. Update `ScheduleReportForm.tsx` accordingly.
  3. Update `services/tutor_schedule.py` and `TutorScheduleCalendar.tsx` to treat `"flexible"` as canonical (accepting legacy `"arrange_later"` defensive aliases), project recurring weekly lessons for `prepaid` + `fixed` engagements directly from `request_availability_slots` on `tutor_schedule_overview` instead of placing them in `unresolved_classes`, and handle null `official_start_date` cleanly.
  4. Tighten `/bookings` (`routers/bookings.py`) so `paused_reopen_items` checks `tr.get("recruitment_paused_at") is not None` ONLY, and scope all `schedule_reports`, `support_tickets`, `payment_obligations`, `deposit_refunds`, and `payouts` queries in `bookings.py` and `transactions.py` to the caller's owned `engagement_ids` / `opened_by` and active role.
- **Rationale**: Directly resolves `P0-4` (`42501`), allows valid multi-session-same-day flexible schedules, aligns `UC-11` with Vision §5.1.4 (`prepaid_fixed` needs no schedule report), stops the infinite reopen card loop, and enforces Constitution Principle II role/ownership isolation.
- **Alternatives considered**:
  - *Requiring `schedule_reports` rows to be auto-inserted for `prepaid_fixed` classes*: Rejected because `tutor_schedule_overview` already joins `request_availability_slots` directly, keeping `schedule_reports` strictly for tutor-submitted reports per Vision §5.1.4.

---

## R6. `UC-19` / `UC-21` / `UC-22` Deadlock Resolution, Ticket Supplements & Arbitration Completeness

- **Decision**:
  1. **Migration #17 (`insurance_claims` & `record_arbitration_decision`)**: Update `guard_insurance_claim_pre_decision()` to allow `old.claim_kind = 'pre_start' -> new.claim_kind = 'in_coverage'` before an arbitration decision exists when `new.start_date_source = 'admin_verified'`, and update `record_arbitration_decision` to set `claim_kind = 'in_coverage'` whenever `v_sessions > 0` or `v_start_date is not null`.
  2. **Durable Ticket Supplements (`public.ticket_supplements`)**: Create `public.ticket_supplements` (`id`, `ticket_id`, `author_id`, `author_role`, `note`, `operation_id`, `created_at`, unique `(ticket_id, operation_id)`) with participant/Admin `SELECT` RLS and atomic `public.supplement_support_ticket(p_ticket_id, p_operation_id, p_note, p_evidence_paths)` RPC that inserts the note + any `ticket_evidence` rows and transitions `support_tickets.status` from `'awaiting_evidence'` to `'under_review'`. Also record Admin `request_clarification` prompts into `public.ticket_supplements` (`author_role = 'admin'`) inside `record_arbitration_decision` so clarification history appears chronologically in `TicketDetailView.tsx` and `AdminDisputeDetail.tsx`.
  3. **Arbitration & Exception Side Effects**: Add `internal_note` and `admin_contact_record` columns to `public.arbitration_decisions` and `review_reason` + `internal_note` columns to `public.deposit_refunds`; update `accept_late_reinstatement` to mark the obligation `'paid'`, set `contact_released_at` / `assigned_at`, clear `recruitment_paused_at`, and update `class_applications` + `tuition_requests`; update `reverse_deposit_forfeiture` to transition an existing `'rejected'` `deposit_refunds` row to `'approved'` without inserting a conflicting `payouts` row; update `reopen_engagement_recruitment` (`22-A5`) to allow reopening when `v_req.status in ('assigned', 'cancelled')` upon `p_learner_consent = true`; and update `resolve_payment_exception` (`reinstate_with_learner_consent`) to clear `tuition_requests.recruitment_paused_at` and synchronize `class_applications` + `tuition_requests`.
  4. **Frontend `UC-19` / `UC-21` / `UC-22` Alignment**: Update `InsuranceEstimatorView.tsx` (`declared_start_date`, live `POST /insurance/estimate`, reason textarea, `PrivateEvidenceUploader`, optional `stop_date` when `sessions === 0`), `TicketFormStepper.tsx` (hide Tutor-only categories in Learner Mode; navigate directly to `/transactions/{id}/insurance` when Tutor selects **Hoàn phí bảo hiểm 30 ngày** per Clarified Q3; engagement dropdown selector from `/api/bookings/overview`), and `AdminDisputeDetail.tsx` (canonical backend action enums, `approved_refund_vnd: 0` fallback, exact DTO field names).
- **Rationale**: Resolves `P0-3`, `P0-5`, `P0-6`, the `pre_start -> in_coverage` SQL trigger/CHECK deadlock, silent loss of user supplement notes, and `22-A5` reopen failures in one cohesive DB+API+UI contract.
- **Alternatives considered**:
  - *Appending supplement notes by mutating `support_tickets.description`*: Rejected because `support_tickets` should remain an immutable initial statement while chronological participant/admin supplements require attribution, timestamps, and `operation_id` deduplication.

---

## R7. `UC-09.2` Display Names, `UC-24`/`UC-25` Guardrails, Next.js 15 Dev-Overlay Hygiene & Wave 007 Readiness

- **Decision**:
  1. **`UC-09.2` Name Resolution**: Update `services/tutor_profiles.py:_fetch_display_name_map` to query `public.profiles` (`profiles_admin_read` RLS) when the caller is an Administrator so suspended tutors (`is_tutor = false`) and non-tutor Admin reviewers retain full display names.
  2. **`UC-25` & `UC-24` Hardening**: Default `DEFAULT_GEMINI_CV_MODEL = "gemini-3.6-flash"` in `services/gemini_cv.py`; reuse `VN_PHONE_RE`, `EMAIL_RE`, and `CCCD_12_RE` in `services/tutor_cv.py:_strip_pii()`; lower CV curation temperature to `0.25` with whitespace/boilerplate tolerance; harden `AssistantRateLimiter` in `routers/ai_assistant.py` to trust `request.client.host` by default (only reading `X-Forwarded-For` rightmost/trusted hop when behind configured proxy) and evict expired buckets (`max_buckets = 2048`); raise policy synthesis `max_output_tokens` to `768` and strip markdown fences; push PostgREST filter predicates (`approved_applicant_group`, `approved_subjects`, `approved_grade_levels`) in `mcp_assistant_tools.py`; and update `learner-public-policy-catalogue.md` (both `src/backend/data/` and `docs/policies/`) to reflect Admin-only `UC-16` candidate selection.
  3. **Next.js 15 Dev-Overlay & ESLint**: Remove `/messages` from `navigation.ts`; fix HTML nesting in `FeePlanSelector.tsx`, `Accordion.tsx`, `app/admin/page.tsx`, and `app/tutors/schedule/page.tsx`; remove raw `console.error` calls in `AuthContext.tsx`; guard `Dialog.tsx` `createPortal`; add `src/frontend/src/app/icon.svg`; and add a non-interactive flat/Next ESLint config in `src/frontend` so `npm run lint` runs cleanly in CI and locally.
  4. **Wave 007 Forward-Compatibility**: Include `email_notifications.body_context jsonb not null default '{}'::jsonb`, `next_retry_at timestamptz`, `'abandoned'` status in `email_notifications_status_check`, and `tutor_id` / `amount_vnd` / `transfer_reference` in `complete_manual_disbursement`'s JSONB return payload inside Migration #17 so Wave 007 (live `X5` email delivery and scheduled jobs) needs zero DB migrations.
- **Rationale**: Eliminates every trigger of Next.js 15.5's red `'N'` error overlay, closes PII and rate-limit bypass vectors, and front-loads Wave 007's additive schema requirements cleanly into Migration #17.
- **Alternatives considered**:
  - *Deferring `email_notifications` schema columns to a Migration #18 in Wave 007*: Rejected per explicit Wave 006 architectural direction to consolidate all PA5 schema updates into forward-only Migration #17.
