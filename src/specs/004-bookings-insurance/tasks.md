---
description: "Dependency-ordered implementation tasks for TutorBridge Managing & 30-Day Class Insurance"
---

# Tasks: Managing, Fee Settlement & 30-Day Class Insurance

**Author**: Nguyễn Thúy Hiền | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Thúy Hiền<br>
**Input**: Design documents from `specs/004-bookings-insurance/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)<br>
**Baseline**: `main` (`specs/004-bookings-insurance`; do not mix AI module scope)<br>
**Prerequisites**: `specs/001-authentication` Auth/Header foundation and the ordered SQL migration chain in `src/supabase/migrations/README.md`

## Format: `[ID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (touches distinct files with no unmet dependencies)
- **[Story]**: Maps to `spec.md` User Stories (`[US1]`–`[US6]`). Setup, Foundational, and Cross-Story QA Gate tasks omit story labels.
- All code & documentation identifiers are in English; all customer-facing UI text, labels, errors, and badges MUST be in clear Vietnamese without UC IDs, API paths, developer notes, or simulator controls (`FR-035`).

---

## Phase 1: Setup (Environment & Project Scaffolding)

**Purpose**: Prepare environment templates (variable names + placeholders only, zero secrets), QA tooling dependencies, and test directories without altering deployed migrations or peer modules.

- [x] T001 Extend backend environment template with `SUPABASE_SERVICE_ROLE_KEY`, `PAYMENT_PROVIDER_MODE=sandbox`, `PAYMENT_WEBHOOK_SECRET`, `SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME`, `EMAIL_PROVIDER=disabled`, `EMAIL_FROM`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `CRON_SECRET` placeholders in `backend/.env.example` (linked: `FR-015`, `FR-032`, `FR-033`)
- [x] T002 [P] Verify `frontend/.env.example` public Supabase/API variables contain zero secrets, add `playwright` to `devDependencies` in `frontend/package.json` for headless verification, and scaffold feature directories `frontend/src/components/support/`, `frontend/src/components/transactions/`, and `frontend/src/components/admin/disputes/` (`FR-033`, `FR-034`, `SC-006`)

---

## Phase 2: Foundational (Blocking Prerequisites — DB Migration 10, Shared Backend Core & Shared UI/Motion Shell)

**Purpose**: Establish database schema extensions, exact financial math, privilege boundaries, X5 email service, and shared UI/motion primitives required before any User Story (`US1`–`US6`).

**⚠️ CRITICAL**: No User Story work begins until this phase completes and Migration 10 + unit/PGlite gates pass.

### Database Extension (Migration 10 — Runs after Migrations 1–9)

- [x] T003 Author additive Migration 10 `supabase/migrations/20261129110000_extend_insurance_for_prestart_and_rpcs.sql` strictly after Migration 9 (`20261129100000_tutor_workflow_helpers_gender_and_guard.sql`):
  - Alter `public.insurance_claims`: add `claim_kind` (`in_coverage`/`pre_start`), `start_date_source` (`tutor_declared`/`trial_report`/`admin_verified`/`none`), drop `NOT NULL` on `official_start_date` and `coverage_end_at`, replace `insurance_claims_coverage_after_start`, add `UNIQUE (engagement_id)`, and grant Admin User-JWT `UPDATE (status, official_start_date, coverage_end_at, sessions_taught, calculated_refund_vnd, start_date_source, updated_at)` blocked by trigger once `arbitration_decisions` exists (`FR-019`, `FR-020`, `FR-022`).
  - Add `CREATE UNIQUE INDEX schedule_reports_one_submitted_per_engagement ON public.schedule_reports (engagement_id) WHERE status = 'submitted'` (`17a-A6`, `FR-006`).
  - Add `public.payment_exception_dispositions` (`ledger_id UNIQUE`, `disposition`, `learner_consent_recorded`, `approved_refund_vnd`, `payout_account_id`, `status`, `transfer_reference UNIQUE`, `proof_storage_path`, `processed_by`, `completed_at`, `operation_id`, immutability & proof triggers, `X2-DB-05` Tutor Mode SELECT + Admin SELECT) (`18-A6`, `18-A10`, `FR-028`, `FR-029`).
  - Add `recruitment_paused_at` / `recruitment_pause_reason` on `public.tuition_requests` (checked by `select_tuition_candidate()` and `applications_insert` RLS), add `closed_by_assignment_id` on `public.class_applications` + update `record_tuition_application_result()` so post-assignment closure tracks the triggering assignment (`FR-013`, `22-A5`, `FR-031`).
  - Add nullable UUID `operation_id` (`commit_operation_id`/`continuation_operation_id` on `class_engagements`, `operation_id` on `payment_obligations`, `payment_sessions`, `support_tickets`, `arbitration_decisions`, `payouts`, `deposit_refunds`, `payment_exception_dispositions`) with unique partial indexes and updated column `GRANT`s (`21-A3`, `22-A3`, `22-A4`).
  - Create atomic `SECURITY DEFINER` RPCs (`SET search_path = ''`, `auth.uid()` caller/role/ownership validation, `FOR UPDATE` locking, explicit `REVOKE ALL` / `GRANT EXECUTE`, never disabling triggers for clients): `ensure_engagement_for_application`, `commit_engagement_plan`, `confirm_postpaid_continuation`, `submit_support_ticket`, `submit_insurance_claim`, `record_arbitration_decision` (locking `support_tickets` `FOR UPDATE` for ALL outcomes incl. `reject`/`no_payout` and handling `assigned -> cancelled` non-reopen termination), `review_deposit_refund`, `resolve_payment_exception`, `complete_manual_disbursement`, and `reopen_engagement_recruitment`.
- [x] T004 Update `supabase/migrations/README.md` documenting Migration 10 (`20261129110000_extend_insurance_for_prestart_and_rpcs.sql`) in the shared migration order (depends on T003)
- [x] T005 Extend PGlite role-matrix test suite in `supabase/tests/rls_x2_audit.test.mjs` to replay the ordered migration chain through Migration 10 (via `@electric-sql/pglite` `NODE_PATH`) and verify: `insurance_claims` `pre_start` (`NULL` dates, `sessions_taught = 0`) vs `in_coverage` constraints, rejection of fabricated `pre_start` dates, `schedule_reports` duplicate `submitted` block (`17a-A6`), `recruitment_paused_at` blocking selection until reopen, `closed_by_assignment_id` selective reserve restoration (`22-A5`), `SECURITY DEFINER` caller/mode/ownership rejection, `UNIQUE(engagement_id)` claim lock, idempotent `operation_id` incl. `deposit_refunds`, concurrent `reject`/`no_payout`/`approve_*` `22-A3` lock, `payment_exception_dispositions` `X2-DB-05` RLS & completed proof immutability, and anti-double-payout triggers (`SC-001`, `SC-003`, `FR-019`) (depends on T003)

### Shared Backend Core

- [x] T006 [P] Implement exact integer VND math & half-up `1,000 VND` rounding module (`calculate_monthly_tuition_vnd` with PA4 per-session pricing and retained legacy hourly/slot-duration compatibility, `derive_tuition_per_session_vnd`, `round_final_vnd_to_thousand`, `calculate_brokerage_fee_vnd`, `calculate_insurance_refund_vnd`, `is_within_launch_window_ict`, `calculate_coverage_end_ict`) using `decimal.Decimal` and `ZoneInfo("Asia/Ho_Chi_Minh")` in `backend/services/money.py` (`FR-008`, `FR-009`, `FR-020`, `FR-021`, `SC-002`, `SC-004`)
- [x] T007 [P] Implement User-JWT PostgREST/RPC client in `backend/services/supabase_client.py` and strictly isolated `service_role` privileged helper (`SUPABASE_SERVICE_ROLE_KEY`, used only by webhook, deadline/email workers, provider reconciliation lookup, and signed-URL generation) in `backend/services/privileged_supabase.py` (`FR-033`, `SC-001`)
- [x] T008 [P] Extend `backend/dependencies/auth.py` with `VerifiedTutorAccount` (`is_tutor = true`, `active_role = 'tutor'`, verified status), `LearnerAccount` (`active_role = 'learner'`), and `AdminAccount` (`is_admin = true`) preserving `Cache-Control: private, no-store` and upstream `401`/`403` mapping (`FR-001`, `FR-027`, `FR-033`)
- [x] T009 [P] Define Pydantic v2 request/response schemas (`ScheduleReportCreate`, `ReopenRecruitmentRequest`, `PlanCommitRequest`, `ContinuePostpaidRequest`, `OpenQrRequest`, `InsuranceEstimateQuery`, `InsuranceClaimSubmit`, `SupportTicketCreate`, `SupportTicketSupplementRequest`, `ArbitrationDecisionRequest`, `DepositRefundReviewRequest`, `PaymentExceptionResolveRequest`, `ManualPayoutCompleteRequest`) and `UTC+7` validators in `backend/schemas/insurance.py` aligned with `contracts/openapi.json`
- [x] T010 Implement shared X5 transactional email service in `backend/services/notifications.py` inserting into `public.email_notifications` via `UNIQUE (source_event_type, source_event_id, recipient_id, template_key)`, supporting real `resend` / `smtp` adapters plus `disabled` log-only mode for dev/tests, and exposing idempotent retry (`attempt_count`, `last_error`) without re-running financial transitions (`FR-032`, `18-A13`, `22-A6`) (depends on T007, T009)
- [x] T011 Write unit test suite for money rounding (`612,500 -> 613,000`, `100,499 -> 100,000`, `100,500 -> 101,000`, negative clamp), 4-week tuition formulas for PA4 per-session pricing plus legacy hourly regression, launch window `01/12/2026–01/02/2027` (`UTC+7`) boundary, and 30-day `23:59:59+07:00` coverage boundaries in `backend/tests/test_money_and_policy.py` (depends on T006)

### Shared Frontend Shell, UI Primitives & Motion Foundation

- [x] T012 [P] Extend `frontend/src/app/globals.css` with restrained motion tokens (`--motion-micro: 160ms`, `--motion-panel: 240ms`, `--ease-standard: cubic-bezier(0.2, 0.8, 0.2, 1)`), reusable transition classes for buttons, plan cards, tabs, dropdown/weekday listbox, accordion, dialogs, step transitions, and detail panels while retaining `@media (prefers-reduced-motion: reduce)` collapse (`FR-038`, `SC-006`)
- [x] T013 [P] Create shared formatting and status-mapping utilities (`formatVnd`, `formatVnDate`, `formatVnDateTimeIct`, `previewRoundedThousandVnd`, `ENGAGEMENT_STATUS_UI`, `PAYMENT_STATUS_UI`, `DEPOSIT_STATUS_UI`, `TICKET_STATUS_UI`, `PAYOUT_STATUS_UI`, `EXCEPTION_DISPOSITION_UI`) in `frontend/src/lib/formatters.ts` and `frontend/src/lib/insuranceStatus.ts` (`FR-035`, `FR-008`, `FR-021`)
- [x] T014 [P] Create authenticated API client (`apiFetch` with Bearer JWT, session-generation abort/stale guard matching `accountMutation.ts`, `operation_id` support, and `401`/`403`/network-unknown classification) in `frontend/src/lib/apiClient.ts` (`FR-023`, `FR-036`)
- [x] T015 [P] Build shared UI primitives once in `frontend/src/components/ui/`: `Button.tsx` (preserving resting width/height via `.submit-action` grid cell during `Đang gửi…`/`Đang lưu…`), `Badge.tsx` (`14 px` semantic variants), `Card.tsx`, `FormField.tsx`, `ErrorSummary.tsx`, `Stepper.tsx`, `Accordion.tsx`, and `ToastHost.tsx` (`FR-034`, `FR-036`, `FR-037`, `FR-038`)
- [x] T016 Wire skip-link `<a className="skip" href="#main">`, `id="main" tabIndex={-1}`, and global `ToastProvider` / `ToastHost` into `frontend/src/app/layout.tsx` without duplicating header/footer/containers (`FR-034`, `FR-036`) (depends on T012, T015)

**Checkpoint**: Migration 10 passes PGlite audit (`rls_x2_audit.test.mjs`), `test_money_and_policy.py` passes, and shared frontend shell builds cleanly (`npm run build`).

---

## Phase 3: User Story 1 - Brokerage Fee Plans, SePay Payment & Contact Release (Priority: P1) 🎯 MVP

**Goal**: Enable verified Tutors in `Tutor Mode` to view transactions, inspect 4-week quotes, select Prepaid (30%/35%) or Pilot Postpaid (35% + verified payout account gate + separate 100,000 VND deposit), pay within 15-minute payment QR sessions reconciled through SePay, unlock Learner PII upon reconciliation, handle `UC-17b` continuation, reconcile webhooks/deadlines, and allow Learners to confirm reopening paused expired requests (`UC-16`).

**Independent Test**: Run `test_payments_and_webhooks.py` + end-to-end UI flow verifying quote calculation, verified payout account gate (`FR-018`) on both plan commit and deposit QR open, `23:59` QR 15-minute window, `10:14`/`10:16` delayed reconciliation, early 15m QR expiry inside active 24h `continuation_due_at`, `01/02/2027` (`UTC+7`) cutoff + grandfathered deposit, `initial_payment_open_due_at` reconcile-before-cancel + Learner-confirmed `UC-16` reopen (`FR-013`), and Learner/Learner-mode `403` isolation.

### Backend (`US1`)

- [x] T017 [P] [US1] Implement `PaymentProviderAdapter` supporting real `sepay` & `vietqr` webhook signature verification, QR generation, and transfer lookup APIs plus a production-blocked `sandbox` adapter for automated tests/local dev in `backend/services/payment_provider.py` (`FR-014`, `FR-015`)
- [x] T018 [US1] Implement reconcile-before-expire deadline sweep logic (`15m` QR session expiry after provider lookup, keeping `awaiting_postpaid_fee` open if `now() <= continuation_due_at`, `initial_payment_open_due_at` auto-cancel + `recruitment_paused_at` without auto-reopening per `FR-013`, checking active `trial_dispute`/`deposit` tickets before `18-A4` continuation forfeiture, `schedule_reports` overdue notice per `FR-007`, and `deposit_refunds.return_due_at` overdue flag per `18-A11c`) in `backend/services/deadline_sweep.py` (depends on T007, T010, T017)
- [x] T019 [US1] Implement transaction & plan endpoints (`GET /api/transactions`, `POST /api/transactions/from-application/{application_id}`, `GET /api/transactions/{engagement_id}` incl. short-lived `proof_signed_url` for completed refunds/payouts, `GET`/`POST /api/transactions/{engagement_id}/plans` passing `operation_id`, `POST /api/transactions/{engagement_id}/continue` passing `operation_id`) enforcing `VerifiedTutorAccount`, `FR-018` verified payout account gate, `18-A12` quote-change refresh, and `get_released_engagement_contact()` in `backend/routers/transactions.py` (depends on T006, T007, T008, T009, T010)
- [x] T020 [US1] Implement payment QR session & SePay webhook endpoints (`POST /api/payments/{engagement_id}/sessions` passing `operation_id` and re-verifying `FR-018` `verified` `tutor_payout_accounts` before creating `postpaid_deposit` QR, `GET /api/payments/sessions/{session_id}/status`, `POST /api/webhooks/payments/{provider}`) enforcing 15-minute `qr_created_at` expiry without reset, `bank_completed_at` vs `payment_reconciled_at` classification, `provider_transaction_id` idempotency, exception ledger states (`underpaid`, `overpaid`, `wrong_reference`, `late`, `duplicate`), and reserve closure (`closed_by_assignment_id`) + notifications only upon full fee settlement in `backend/routers/payments.py` (depends on T007, T010, T017, T018)
- [x] T021 [US1] Implement cron-authenticated internal job endpoints (`POST /api/internal/jobs/deadline-sweep`, `POST /api/internal/jobs/notifications-dispatch`) in `backend/routers/internal_jobs.py` and register `transactions`, `payments`, and `internal_jobs` routers in `backend/main.py` (depends on T010, T018, T019, T020)
- [x] T022 [US1] Write backend unit & contract tests in `backend/tests/test_payments_and_webhooks.py` using `MockTransport` and valid sample webhook payloads covering: `23:59` QR full 15m, `10:14`/`10:16` delayed reconciliation, early 15m QR expiry inside active 24h `continuation_due_at`, `01/02/2027` (`UTC+7`) cutoff & grandfathered Postpaid, `FR-013` non-cancellation while 15m QR/lookup active vs auto-cancel + `recruitment_paused_at`, `18-A4` blocked by active `trial_dispute`, `FR-018` `409` on BOTH plan commit AND `postpaid_deposit` QR open with unverified payout account, `operation_id` plan/continuation idempotency, `underpaid`/`overpaid`/`wrong_reference`/`late` exceptions, duplicate webhook idempotency (`18-A10d`), signed proof URL on detail, and notification retry isolation (`18-A13`) (depends on T019, T020, T021)

### Frontend (`US1`)

- [x] T023 [P] [US1] Implement `TransactionListView.tsx` and route `frontend/src/app/transactions/page.tsx` covering summary cards, pill tabs with micro-transition, search/status filters with filter-preserve & clear controls, pagination, and all `TX-01`–`TX-12` states (`loading`, `empty`, `no-results`, `error` retry, `SignInRequired`, `TX-11` mode switch prompt, `TX-12` unverified applicant notice, `TX-10` access denied) (`FR-034`–`FR-038`) (depends on T013, T014, T015, T019)
- [x] T024 [P] [US1] Implement `TransactionDetailView.tsx` and route `frontend/src/app/transactions/[engagementId]/page.tsx` displaying fee & separate `100.000 ₫` deposit panels, `bank_completed_at` vs `payment_reconciled_at` timestamps, locked/released Learner contact block, ledger history `Accordion`, payout status + short-lived `proof_signed_url` transfer proof preview for completed refunds, and failed-notification notice (`18-A13`) (`FR-011`, `FR-015`, `FR-016`, `FR-029`, `FR-036`) (depends on T013, T014, T015, T019, T020)
- [x] T025 [P] [US1] Implement `FeePlanSelector.tsx` and route `frontend/src/app/transactions/[engagementId]/plans/page.tsx` showing 4-week tuition breakdown, pilot vs post-pilot offers, `verified` payout account prerequisite banner (`FR-018` — linking to `/tutor/profile` only if implemented in workspace or showing in-place guidance without broken 404 links), `18-A12` quote-change refresh, `operation_id` retry, and plan selection animation (`FR-008`–`FR-010`, `FR-038`) (depends on T013, T014, T015, T019)
  - [x] Cover delayed and ambiguous plan submissions, duplicate clicks, session isolation, status checks, quote conflicts and expiry in component tests. Verify recovery in the browser with simulated responses and no live payments.
- [x] T026 [P] [US1] Implement `VietQrPaymentView.tsx` and route `frontend/src/app/transactions/[engagementId]/pay/page.tsx` displaying 15-minute server countdown, copy-reference toast (`Đã sao chép nội dung chuyển khoản; chưa xác nhận thanh toán`), status check (`Chưa xác định kết quả thanh toán` / `Chờ xác nhận thanh toán` without fake success animation), and expired-session guidance (`FR-014`, `FR-036`, `FR-038`) (depends on T013, T014, T015, T020)
- [x] T027 [P] [US1] Implement `ContinuationPanel.tsx` and route `frontend/src/app/transactions/[engagementId]/continue/page.tsx` with `UC-17b` confirmation `Dialog` (explicitly stating `100.000 ₫` deposit is not subtracted from `35%` fee and preserving `operation_id`) and `UC-17c` mandatory-reason refusal link to `/support/new?engagementId=[engagementId]&type=trial_dispute` (`FR-011`, `FR-012`) (depends on T013, T014, T015, T019)
- [x] T028 [P] [US1] Implement Learner paused-recruitment confirmation component `frontend/src/components/bookings/ReopenRecruitmentCard.tsx` allowing the Learner owner (`Learner Mode`) to explicitly confirm reopening recruitment (`UC-16`) via `POST /api/bookings/engagements/{id}/reopen` (`operation_id`, `learner_consent`) after an expired/cancelled engagement (`FR-013`, `FR-031`) (depends on T013, T014, T015, T018)

**Checkpoint**: User Story 1 backend tests (`test_payments_and_webhooks.py`) pass and all Tutor transaction/QR/plan/continuation + Learner reopen UIs compile cleanly.

---

## Phase 4: User Story 2 - Tutor Teaching Schedule & Postpaid First-Trial Reporting (Priority: P1)

**Goal**: Enable authorized Tutors in `Tutor Mode` after contact release to report weekly weekdays and start/end times (flexible classes only) and Postpaid first-trial timestamps (`UC-17a`), synchronize with `UC-11` (`tutor_schedule_overview`), and surface Learner-side notifications and Learner ticket entries on `/bookings` without in-app Learner confirmation clicks.

**Independent Test**: Run `test_schedule_reports.py` + UI test across all 4 matrix modes (`Prepaid Fixed`, `Prepaid Flexible`, `Postpaid Fixed`, `Postpaid Flexible`) and 2/3 sessions per week, verifying duplicate weekday disabling, keyboard listbox navigation (`ArrowDown`/`Up`/`Home`/`End`/`Enter`/`Escape`), duration check (`90m`), overdue `FR-007` warning without auto-cancellation, `17a-A6` single-submit lock, Learner ticket visibility on `/bookings`, and `UC-11` view visibility.

### Backend (`US2`)

- [x] T029 [US2] Implement `backend/routers/bookings.py` (`GET`/`POST /api/bookings/engagements/{engagement_id}/schedule-report`, `POST /api/bookings/engagements/{engagement_id}/reopen` with `ReopenRecruitmentRequest`, and `GET /api/bookings/overview` matching `contracts/openapi.json`, returning `tutor_schedule_overview` for Tutors or engagements, paused-reopen items, and participant `support_tickets` summaries for Learners) and mount in `backend/main.py`, enforcing `VerifiedTutorAccount`, weekday uniqueness matching `sessions_per_week`, `availability_slots` weekday membership, flexible weekly start/end times matching `session_duration_minutes`, Postpaid trial duration matching `session_duration_minutes`, `17a-A6` duplicate-report `409`, non-destructive `FR-007` overdue handling, and X5 Learner email notification without Learner confirmation click (`FR-001`–`FR-007`, `FR-032`) (depends on T007, T008, T009, T010)
- [x] T030 [US2] Write backend tests in `backend/tests/test_schedule_reports.py` covering all 4 plan×schedule combinations (`Prepaid Fixed` `Không áp dụng`, `Prepaid Flexible` weekdays and weekly start/end times, `Postpaid Fixed/Flexible` trial validation), duplicate weekday rejection, first-lesson weekday independent of the weekly schedule and trial duration mismatch, `FR-007` overdue report keeping engagement active, `17a-A6` post-submit edit lock (`409`), `Learner Mode` `403`, Learner `/bookings/overview` ticket/reopen data, and `tutor_schedule_overview` (`UC-11`) output (`FR-001`–`FR-007`) (depends on T029)

### Frontend (`US2`)

- [x] T031 [US2] Implement `ScheduleReportForm.tsx` and route `frontend/src/app/bookings/[engagementId]/schedule-report/page.tsx` with `720 px` form shell, `Prepaid Fixed` read-only `Không áp dụng` state, custom accessible weekday combobox/listbox (`Enter`/`Space`/`ArrowDown`/`ArrowUp`/`Home`/`End`/`Escape`, `Đã chọn ở buổi khác` disabling, smooth `160 ms` open/close respecting `prefers-reduced-motion`), flexible weekly start/end time inputs, Postpaid trial date/start/end validation, **Kiểm tra thông tin** review step preserving edits on **Chỉnh sửa**, and `Đang gửi…` duplicate-submit guard (`FR-002`–`FR-006`, `FR-036`–`FR-038`) (depends on T013, T014, T015, T029)
- [x] T032 [US2] Implement **Lịch học** overview page `frontend/src/app/bookings/page.tsx` displaying role-scoped classes from `GET /api/bookings/overview`, `Thông báo lịch học` entry for eligible Tutor classes, `ReopenRecruitmentCard` for paused Learner requests, Learner support ticket list + `/support/new?engagementId=...` entry (no `/transactions*` dependency), and `UC-11` read-only schedule summary without duplicating Tutor-module availability forms (`FR-001`, `FR-005`, `FR-013`, `FR-023`) (depends on T028, T029, T031)

**Checkpoint**: User Story 2 backend tests pass and all 4 `UC-17a` schedule-reporting modes + `/bookings` integration (incl. Learner ticket entries) work end-to-end.

---

## Phase 5: User Story 3 - 30-Day Class Insurance Eligibility & Refund Estimation (Priority: P2)

**Goal**: Enable Tutors to inspect 30-day insurance eligibility, declare Prepaid actual first-lesson date (with source schedule as non-authoritative hint only), confirm/adjust Postpaid actual first-lesson date if rescheduled, or select `19-A1` pre-start cancellation (`sessions_taught = 0`, no fabricated `official_start_date`), compute rounded preliminary estimates (`Chưa được duyệt`), and transition into a single prelinked insurance claim ticket (`UC-19`).

**Independent Test**: Run `UC-19` unit/contract tests and UI scenarios verifying `day 30 21:00` vs `day 31 00:00 (UTC+7)`, `612,500 -> 613,000 ₫`, Prepaid tutor-declared start date, Postpaid trial reference vs editable rescheduled actual date, `19-A1` pre-start `100%` estimate with `official_start_date = NULL`, `19-A3` deposit-only block, and `19-A4` existing-claim redirect.

### Backend (`US3`)

- [x] T033 [US3] Implement `UC-19` insurance endpoints in `backend/routers/transactions.py` (`GET /api/transactions/{engagement_id}/insurance`, `POST /api/transactions/{engagement_id}/insurance/estimate`, `POST /api/transactions/{engagement_id}/insurance/claim` invoking `submit_insurance_claim` RPC with `operation_id` and supporting both `in_coverage` and `pre_start` `19-A1` with `NULL` `official_start_date`) (`FR-019`–`FR-022`) (depends on T003, T006, T010, T019)
- [x] T034 [US3] Write `UC-19` unit & contract tests in `backend/tests/test_insurance_and_support.py` (Part 1: Prepaid declared start date vs non-authoritative hint, Postpaid `first_trial_start_at` reference & editable rescheduled date, `19-A1` `sessions_taught = 0` with `NULL` `official_start_date`, `19-A2` day-30/day-31 `UTC+7` cutoffs, `19-A3a` deposit-only rejection, `19-A4` duplicate claim `409` returning `existing_id`, `19-A5` `613,000 ₫` rounded estimate, `19-A6` separate deposit) (depends on T033)

### Frontend (`US3`)

- [x] T035 [US3] Implement `InsuranceEstimatorView.tsx` and route `frontend/src/app/transactions/[engagementId]/insurance/page.tsx` handling: Prepaid actual first-lesson date input (with source schedule displayed strictly as non-authoritative hint), Postpaid editable actual first-lesson date prefilled with `first_trial_start_at` reference notice for rescheduled lessons (`19-A5`), `19-A1` pre-start (`Chưa dạy buổi nào · Hủy trước buổi đầu`) mode, inline date/count validation, rounded `Ước tính hoàn phí · Chưa được duyệt` breakdown, existing-claim link (`19-A4`), handoff to `/support/new?engagementId=[engagementId]&type=insurance`, and smooth `160–240 ms` mode/panel transitions (`FR-019`–`FR-022`, `FR-036`–`FR-038`) (depends on T013, T014, T015, T033)

**Checkpoint**: `UC-19` backend & UI flows verified independently, including `19-A1` pre-start handling with zero fabricated dates and Postpaid rescheduled start dates.

---

## Phase 6: User Story 4 - Typed Support Tickets & Private Evidence (Priority: P2)

**Goal**: Enable Learner and Tutor engagement participants (via shared `/support/new` and `/support/tickets/[ticketId]`, exempt from Tutor-only `/transactions*` guards) to submit typed support/dispute/refusal/deposit tickets with optional or evidence-backed private attachments (`PDF`/`PNG`/`JPG <= 10 MB` under `insurance-evidence/{auth.uid()}/...`), preview/replace attachments safely, recover from lost responses via `operation_id` lookup (`21-A3`), and supplement `Cần bổ sung` tickets in place (`21-A4`).

**Independent Test**: Submit text-only `insurance` and `general` tickets as both Learner (from `/bookings` -> `/support/new`) and Tutor, validate `deposit` warning without evidence, test invalid file replacement retaining valid attachment (`21-A1c`), simulate lost response + `Kiểm tra trạng thái` opening original ticket (`21-A3b`), test in-place supplementation (`21-A4b`), and verify `resolved`/`closed` upload rejection + cross-user `403`.

### Backend (`US4`)

- [x] T036 [US4] Implement `backend/routers/support.py` (`POST /api/support/tickets` invoking `submit_support_ticket` RPC with `operation_id`, `GET /api/support/tickets/lookup?operation_id=`, `GET /api/support/tickets/{ticket_id}` issuing short-lived `120 s` signed URLs via `privileged_supabase.py` after verifying participant/Admin access, `POST /api/support/tickets/{ticket_id}/supplement` accepting `SupportTicketSupplementRequest` with `operation_id`) and register router in `backend/main.py` (`FR-023`–`FR-026`, `FR-032`, `FR-033`) (depends on T003, T007, T008, T009, T010)
- [x] T037 [US4] Extend `backend/tests/test_insurance_and_support.py` (Part 2: `UC-21` text-only `insurance`/`general` submission by both Learner & Tutor, `deposit` clarification state when missing evidence, `trial_dispute` freezing continuation default, `21-A3` `operation_id` deduplication & lookup, `21-A4` supplement with `operation_id` on `awaiting_evidence`, `closed`/`resolved` supplement rejection, `{auth.uid()}/...` storage namespace check, cross-user `403` & signed URL access denial) (depends on T036)

### Frontend (`US4`)

- [x] T038 [P] [US4] Implement `PrivateEvidenceUploader.tsx` in `frontend/src/components/support/PrivateEvidenceUploader.tsx` validating `PDF`/`PNG`/`JPG/JPEG` MIME + file signature + `1..10,485,760 bytes`, preserving last valid attachment if replacement fails or picker cancels (`21-A1c`), uploading via Supabase User-JWT to `insurance-evidence/{auth.uid()}/...`, and rendering accessible `Dialog` previews (`FR-025`, `FR-037`) (depends on T014, T015)
- [x] T039 [US4] Implement `TicketFormStepper.tsx`, canonical shared route `frontend/src/app/support/new/page.tsx` (accessible to both `Learner` in `learner` mode and `Verified Tutor` in `tutor` mode without `/transactions*` `TX-10`/`TX-11` false blocks), and redirect alias `frontend/src/app/transactions/[engagementId]/support/new/page.tsx`, covering 3-step `Stepper` (`Thông tin` → `Kiểm tra` → `Đã gửi`) with `240 ms` step transition, `UC-19` prelinked insurance submit, `UC-17c` refusal reason, `deposit` evidence guidance, inline + focusable `ErrorSummary`, discard confirmation `Dialog`, and `outcome-unknown` `Kiểm tra trạng thái` preserving `operation_id` (`FR-023`–`FR-026`, `FR-036`–`FR-038`) (depends on T033, T036, T038)
- [x] T040 [US4] Implement `TicketDetailView.tsx` and route `frontend/src/app/support/tickets/[ticketId]/page.tsx` showing status badge, next actor, private evidence viewer, and in-place supplementation entry (`operation_id` preserved) when `status === 'awaiting_evidence'` (`21-A4`) without creating duplicate claims (`FR-026`, `FR-036`) (depends on T036, T038, T039)

**Checkpoint**: User Story 4 backend tests & frontend ticket lifecycle (Learner + Tutor submit, recover unknown outcome, supplement) pass.

---

## Phase 7: User Story 5 - Admin Dispute Arbitration, Exception Handling & Manual Payouts (Priority: P2)

**Goal**: Enable Administrators (`is_admin = true` User-JWT) via **Tranh chấp và hoàn phí** & **Giao dịch (Quản trị)** to monitor obligations/sessions/ledger, filter unified queues (tickets + standalone payment exceptions + deposit refunds), inspect verification evidence and Learner contact logs, record immutable `arbitration_decisions` / `deposit_refunds` reviews / `payment_exception_dispositions` (`approve_insurance_refund`, `approve_deposit_refund`, `reverse_deposit_forfeiture`, `reject`, `no_payout`, `request_clarification`, `accept_late_reinstatement`, `approve_unapplied_payment_refund`), record manual outward transfers with `transfer_reference` + private proof (`insurance-evidence`) + Admin confirmation, and trigger `UC-16` reopening strictly upon recorded Learner consent.

**Independent Test**: Run `test_admin_disputes.py` and Admin UI walkthrough verifying queue filters/empty states (`22-Q1`/`22-Q2`), Admin `?view=transactions` monitor, Prepaid/Postpaid start-date verification, standalone `deposit_refunds` & `payment_ledger` exception resolution (`18-A6` late transfer vs `18-A10`), `awaiting_evidence` clarification, `0 ₫` `no_payout`, approval staying `Đã duyệt · Chờ chuyển tiền` (`approved`) until manual proof completion (`completed`), concurrent Admin `409` conflict (`22-A3` across `approve_*`, `reject`, `no_payout`), cross-path double-deposit-refund block (`22-R2`/`22-R3`), and Learner-consent gate for `UC-16` reopening (`22-A5`).

### Backend (`US5`)

- [x] T041 [US5] Implement `backend/routers/admin_disputes.py` (`GET /api/admin/transactions`, unified `GET /api/admin/disputes`, `GET /api/admin/disputes/{ticket_id}`, `POST /api/admin/disputes/{ticket_id}/decisions`, `GET /api/admin/deposit-refunds/{deposit_refund_id}`, `POST /api/admin/deposit-refunds/{deposit_refund_id}/review`, `GET /api/admin/payment-exceptions/{ledger_id}`, `POST /api/admin/payment-exceptions/{ledger_id}/resolve`, `POST /api/admin/payouts/{payout_kind}/{payout_id}/complete` for `payout` | `deposit_refund` | `payment_exception`) invoking Migration 10 `SECURITY DEFINER` RPCs with `operation_id` and register router in `backend/main.py` (`FR-027`–`FR-032`) (depends on T003, T006, T007, T008, T009, T010)
- [x] T042 [US5] Write Admin arbitration, exception & manual payout tests in `backend/tests/test_admin_disputes.py` covering: non-Admin `403`, `/api/admin/transactions` monitor pagination/filter, Prepaid declared start-date verification & Postpaid rescheduled trial verification, `19-A1` `100%` pre-start approval keeping `class_engagements.official_start_date` `NULL` & terminating `tuition_requests` cleanly when Learner declines reopening, `22-A1` clarification without rejecting photo-less insurance, `22-A2b` `0 ₫` `no_payout`, `22-A3` concurrent Admin conflict `409` across `approve_*`, `reject`, and `no_payout`, `22-A4` missing proof/reference completion rejection & `deposit_refunds` `operation_id` retry, `22-R2` forfeiture reversal & double-deposit-refund block, `22-A5` selective `closed_by_assignment_id` reopen blocked without Learner consent, and standalone `18-A6`/`18-A10` `payment_exception_dispositions` refund vs Learner-consented reinstatement (`FR-019`, `FR-027`–`FR-031`, `SC-003`, `SC-005`) (depends on T041)

### Frontend (`US5`)

- [x] Verify dispute and ledger search with delayed responses and fake timers, including Enter, reset, pagination, view changes and payout account refresh after review.
- [x] Verify that an ambiguous payout review blocks duplicate decisions after a filter change or same-tab remount, and that the recovery action reads rather than resubmits.
- [x] T043 [P] [US5] Implement `AdminDisputeQueue.tsx` and update `frontend/src/app/admin/page.tsx` to provide `?view=transactions` (`GET /api/admin/transactions`), `?view=disputes` (unified tickets + payment exceptions + deposit refunds), and an explicit sibling-module boundary placeholder on `?view=verification` (never claiming Tutor verification is built here), with category/status/search filters, horizontally scrollable table wrapper + mobile stacked cards, and `22-Q1`/`22-Q2`/`22-A7` states (`FR-027`, `FR-034`, `FR-036`, `FR-037`) (depends on T013, T014, T015, T041)
- [x] T044 [US5] Implement `AdminDisputeDetail.tsx`, `ManualPayoutModal.tsx`, and route `frontend/src/app/admin/disputes/[caseId]/page.tsx` (supporting `?kind=ticket|payment_exception|deposit_refund`, defaulting cleanly to `ticket`) featuring: authoritative timeline (`bank_completed_at` vs `payment_reconciled_at`), private evidence signed previews, Prepaid/Postpaid start-date & `sessions_taught` verification fields, separate participant-facing reason vs internal Admin notes, `Kiểm tra quyết định` review `Dialog`, `22-A3` conflict reload banner preserving unsent notes, standalone `deposit_refunds` / `payment_ledger` exception controls (`18-A6`, `18-A10`, `22-R2`), manual payout proof upload (`PrivateEvidenceUploader`) + `transfer_reference` + `operation_id` dialog (`approved` -> `completed` only after verified submission across `payout`/`deposit_refund`/`payment_exception`), `return_due_at` immutability on failed/overdue payouts, and explicit Learner-consented `UC-16` reopen action (`FR-027`–`FR-031`, `FR-036`–`FR-038`) (depends on T038, T041, T043)
- [x] T050 [US5] Wire UC-22 → UC-09.2 severe-violation suspension referral against merged Tutor-module Migration #16 (`20261205180000_tutor_suspension_management.sql`) and `POST`/`GET /api/tutors/admin/suspension-referrals`: surface latest `suspension_referral` in `GET /api/admin/disputes/{ticket_id}` (`backend/routers/admin_disputes.py`), add the Admin-only `22-A8` referral card & `/admin?view=verification&referralId=<id>` link in `AdminDisputeDetail.tsx`, and add backend/E2E tests verifying idempotency, `409`/`422` handling, reload persistence, and non-auto-suspension (`FR-031a`)

**Checkpoint**: All Admin arbitration, standalone exception/deposit review, and manual payout completion flows pass backend & UI verification.

---

## Phase 8: User Story 6 - Shared UI/UX, Motion Verification, Cross-Module Handoffs & Final QA (Priority: P3)

**Goal**: Verify every visual, responsive, accessibility, motion, and cross-module boundary requirement across all implemented screens, capture visual evidence, and run full `quickstart.md` verification.

- [x] T045 [P] [US6] Add frontend unit tests in `frontend/scripts/test-insurance-ui.test.mjs` validating `formatters.ts` (`612,500 -> 613,000`, `DD/MM/YYYY`, `HH:mm (UTC+7)`), `insuranceStatus.ts` mappings, and `apiClient.ts` session-switch/generation isolation + `operation_id` retention (`FR-008`, `FR-021`, `FR-035`, `FR-036`) (depends on T013, T014)
- [x] T046 [US6] Audit all Managing & Insurance components (`frontend/src/components/{bookings,transactions,support,admin}/**` and `frontend/src/app/**`) for: zero UC IDs (`UC-17a`..`UC-22`), zero raw API paths or developer/simulator text, consistent TutorBridge SVG logo + `Bridge Sans` (400/700) + design tokens, `1,200 px` / `720 px` containers, Learner unrestricted access on `/support/new`, and **no broken/404 `<Link>` targets to unbuilt peer-module routes** (guarding handoffs to `/requests`, `/applications`, `/tutor/profile`, `/admin?view=verification` cleanly when peer pages are absent) (`FR-034`, `FR-035`, `SC-006`) (depends on T023–T028, T031–T032, T035, T039–T040, T043–T044)
- [x] T047 [US6] Ensure `playwright` is installed from `frontend/package.json` and implement headless verification script in `frontend/scripts/verify-insurance-ui.mjs` asserting across feature screens (`/bookings`, `/bookings/[id]/schedule-report`, `/transactions*`, `/support/new`, `/support/tickets/[id]`, plus `/admin` fail-closed middleware redirect to `/`; `/admin?view=transactions|disputes` and `/admin/disputes/[caseId]` compiled cleanly via `next build` & `tsc` and require a real server-side Supabase admin cookie for live rendering) at `390 px`, `768 px`, `1,024 px`, `1,440 px`, and `200%` text zoom: `Bridge Sans` font loaded, zero horizontal page overflow, `>= 44 × 44 px` mobile hit targets, Learner ticket access without `TX-10`/`TX-11`, keyboard navigation (`ScheduleReportForm` weekday listbox), button width/height stability during actions, `prefers-reduced-motion: reduce` disabling motion, and capturing desktop/mobile PNG screenshots of key flows (`FR-034`–`FR-038`, `SC-006`, `SC-007`) (depends on T002, T046)

### Cross-Story Integration & Final QA Gate

- [x] T048 Audit cross-module integration contracts (`UC-16` selection → engagement creation, `recruitment_paused_at` pause, & `closed_by_assignment_id` Learner reopen handoff; `UC-11` `tutor_schedule_overview` consumption of single submitted `schedule_reports`; `tutor_payout_accounts` verified prerequisite on both plan & deposit QR; `X5` `email_notifications` deduplication) with explicit in-feature vs sibling-owner verification status recorded in `specs/004-bookings-insurance/quickstart.md` (`FR-005`, `FR-013`, `FR-017`, `FR-018`, `FR-031`, `FR-032`) (depends on T022, T030, T034, T037, T042)
- [x] T049 Run complete runnable verification suite (`$env:NODE_PATH="<pglite_node_modules>"; node --test supabase/tests/rls_x2_audit.test.mjs`, `python -m unittest discover -s backend/tests -v`, `cd frontend && npm run build`, `node --test frontend/scripts/test-insurance-ui.test.mjs`, and `node frontend/scripts/verify-insurance-ui.mjs`) and confirm `sandbox`/`disabled` adapters remain explicitly distinguished from unverified live SePay and Resend/SMTP credentials (`SC-001`–`SC-007`) (depends on T005, T045, T047, T048)

---

## Dependencies & Execution Order

### Phase Dependencies

1. **Setup (Phase 1 — `T001`–`T002`)**: Starts immediately.
2. **Foundational (Phase 2 — `T003`–`T016`)**: Depends on Phase 1. **BLOCKS all User Stories (`US1`–`US6`)**.
   - Within Phase 2: `T003` → `T004`, `T005`; `T006` → `T011`; `T007` + `T009` → `T010`; `T012` + `T015` → `T016`.
3. **User Story Phases (Phases 3–7)**: All depend on Phase 2 completion:
   - **US1 (`T017`–`T028`, P1 MVP)**: Core fee, SePay-reconciled payment QR, deposit, contact release, and deadline sweeps.
   - **US2 (`T029`–`T032`, P1)**: Schedule reporting (`UC-17a`) & `/bookings`; integrates with `US1` contact release (`contact_released_at`), `ReopenRecruitmentCard` (`T028`), and Learner ticket entries (`US4`). Backend `T029`–`T030` can run in parallel after Phase 2.
   - **US3 (`T033`–`T035`, P2)**: 30-day insurance (`UC-19`); builds on `transactions.py` (`T019`) and `T003` Migration 10.
   - **US4 (`T036`–`T040`, P2)**: Typed support tickets & private evidence (`UC-21`); `/support/new` serves both Learners (`US2`) and Tutors (`US1`/`US3`).
   - **US5 (`T041`–`T044`, P2)**: Admin transaction monitor, dispute arbitration, standalone exception/deposit review, and manual payouts (`UC-22`); builds on `US3`/`US4` claim & exception models and reuses `PrivateEvidenceUploader` (`T038`).
4. **Phase 8 (`US6` & Cross-Story QA — `T045`–`T049`, P3)**: `T045` runs after `T013`–`T014`; `T046`–`T049` run once `US1`–`US5` are complete.

### Parallel Opportunities

- **Phase 2**: `T006`, `T007`, `T008`, `T009`, `T012`, `T013`, `T014`, `T015` are independent files and can run concurrently while `T003`–`T005` executes.
- **US1**: Once `T018`–`T021` expose contracts, frontend views `T023`, `T024`, `T025`, `T026`, `T027`, `T028` can be authored in parallel.
- **US2 & US1**: Backend `T029`–`T030` (`bookings.py`) can be built in parallel with `US1` (`transactions.py`/`payments.py`).
- **US4**: `PrivateEvidenceUploader.tsx` (`T038`) can be built in parallel with `backend/routers/support.py` (`T036`).
- **US5**: Once `backend/routers/admin_disputes.py` (`T041`) exposes the Admin API, `AdminDisputeQueue.tsx` (`T043`) can be built in parallel with `test_admin_disputes.py` (`T042`).

### Suggested MVP Scope

- Complete **Phase 1 + Phase 2 + Phase 3 (`US1`) + Phase 4 (`US2`)**: delivers the complete P1 end-to-end journey (candidate selection → fee plan / verified payout check / SePay-reconciled 15-minute payment QR → contact release → `UC-17a` schedule reporting → Postpaid trial continuation), fully backed by Migration 10, PGlite RLS tests, and FastAPI contract tests.
- Incrementally deliver **Phase 5 (`US3`) → Phase 6 (`US4`) → Phase 7 (`US5`) → Phase 8 (`US6` & Cross-Story QA)** to complete 30-day insurance, typed dispute tickets, Admin manual payout/exception arbitration, and full responsive/motion verification.

---

## Traceability Matrix (`FR-*` / `SC-*` Coverage)

| Requirement / Outcome | Covered Tasks |
| :--- | :--- |
| `FR-001`–`FR-007` (`UC-17a` & `UC-11` handoff) | `T003`, `T005`, `T008`, `T018`, `T029`, `T030`, `T031`, `T032`, `T048` |
| `FR-008`–`FR-018` (`UC-18`, `UC-17b`, `UC-16` reopen, `FR-013`, `FR-018`) | `T003`, `T005`, `T006`, `T011`, `T017`–`T028`, `T048` |
| `FR-019`–`FR-022` (`UC-19` & `19-A1` pre-start) | `T003`, `T005`, `T006`, `T011`, `T033`, `T034`, `T035` |
| `FR-023`–`FR-026` (`UC-21` & `UC-17c` & evidence) | `T003`, `T014`, `T032`, `T036`, `T037`, `T038`, `T039`, `T040` |
| `FR-027`–`FR-031` (`UC-22` arbitration, exceptions & manual payouts) | `T003`, `T005`, `T008`, `T041`, `T042`, `T043`, `T044` |
| `FR-032`–`FR-033` (X5 emails & X2 RLS isolation) | `T001`, `T005`, `T007`, `T010`, `T021`, `T022`, `T049` |
| `FR-034`–`FR-038` (Shared UI/UX, states, responsive & motion) | `T012`–`T016`, `T023`–`T028`, `T031`–`T032`, `T035`, `T038`–`T040`, `T043`–`T047` |
| `SC-001`–`SC-007` (Verification gates) | `T005`, `T011`, `T022`, `T030`, `T034`, `T037`, `T042`, `T045`, `T047`, `T049` |
