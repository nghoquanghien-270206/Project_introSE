# Implementation Plan: Managing, Fee Settlement & 30-Day Class Insurance

**Baseline**: `main` (`specs/004-bookings-insurance`) | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)<br>
**Author**: Nguyễn Thúy Hiền | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Thúy Hiền<br>
**Input**: Feature specification from [specs/004-bookings-insurance/spec.md](spec.md)

---

## Summary

Implement the complete backend, database extension, and frontend experience for TutorBridge's **Managing & 30-Day Class Insurance** subsystem (`UC-17`, `UC-17a`, `UC-17b`, `UC-17c`, `UC-18`, `UC-19`, `UC-21`, `UC-22`, transaction lists/details, Admin payment monitoring/exception handling, audit history, and shared transactional notifications) on top of the verified X1/X2 database foundation (`20261116090000`–`20261128090000`) and shared Auth/UI shell.

Key technical pillars:
1. **Strict Multi-Tier & Privilege Isolation**: User/Admin endpoints execute under Supabase User-JWT + PostgreSQL RLS (`CurrentAccount` / `Authenticated`); multi-table/stateful actions execute via atomic `SECURITY DEFINER` RPCs (`FOR UPDATE` locking + UUID `operation_id` idempotency across tickets, claims, arbitrations, payouts, deposit refunds, and payment exceptions); `SUPABASE_SERVICE_ROLE_KEY` is strictly isolated to inbound payment webhooks, deadline-sweep/notification workers, provider lookup, and authorized private-storage signed-URL mediation (including Tutor access to Admin payout `proof_storage_path`).
2. **Deterministic Financial & Time-Window Engine**: Exact `Decimal` calculation in `bigint` VND (using per-session tuition and one uniform session duration for current PA4 requests) with half-up rounding to `1,000 VND` on final payable/refundable amounts, dated launch policy (`01/12/2026–31/01/2027` `UTC+7`), separate `100,000 VND` Postpaid deposit (requiring a `verified` `tutor_payout_accounts` record on both plan commit and `postpaid_deposit` QR generation), 15-minute payment QR sessions reconciled through SePay separated from 24-hour opening/continuation deadlines, reconcile-before-expire sweeps, and manual Admin payout completion requiring `transfer_reference` + private `insurance-evidence` proof.
3. **Additive Schema Extension (Migration 10)**: Resolves the `19-A1` pre-start insurance schema gap (`official_start_date` / `coverage_end_at` nullable when `claim_kind = 'pre_start'` and `sessions_taught = 0`), enforces single submitted `schedule_reports` (`17a-A6`), adds `payment_exception_dispositions` for standalone `18-A6`/`18-A10` Admin review, adds `recruitment_paused_at` (`FR-013`) and `closed_by_assignment_id` (`22-A5`) for safe Learner-consented reopening (`UC-16`), and seals `22-A3` concurrent Admin locks across all outcomes (`reject` / `no_payout` included).
4. **Shared UI/UX & Accessible Motion**: Reuses `Header`, `PrivateArea`, `SignInRequired`, `Dialog`, `Alert`, `Bridge Sans` (400/700), and shared tokens in `globals.css`; isolates shared participant support entry at `/support/new` cleanly away from `/transactions*` Tutor-only guards; adds missing shared primitives once in `components/ui/`; implements all Vietnamese screens, interactive states, keyboard listbox navigation, and `120–200 ms` / `180–300 ms` CSS transitions honoring `prefers-reduced-motion: reduce`.
5. **Cross-Module `UC-22 (22-A8) -> UC-09.2` Suspension Referral Handoff (`FR-031a`, `T050`)**: Integrates `UC-22` ticket arbitration with deployed Tutor-module Migration #16 (`src/supabase/migrations/20261205180000_tutor_suspension_management.sql`, `public.tutor_suspension_referrals`) and sibling endpoints `POST`/`GET /api/tutors/admin/suspension-referrals`; `GET /api/admin/disputes/{ticket_id}` surfaces `suspension_referral` read-only under Admin User-JWT RLS (`AdminVerificationPortal` remains the sole suspension/reinstatement decision owner); bidirectional Admin deep-links (`/admin?view=verification&referralId=<id>` ↔ `/admin/disputes/<source_ticket_id>?kind=ticket`) keep financial arbitration strictly separated from automatic suspension.

---

## Technical Context

- **Language/Version**: Python 3.12+ (FastAPI Backend), TypeScript 5.6 / Node.js 20+ (Next.js 15 Frontend), PostgreSQL 15+ (Supabase).
- **Primary Dependencies**:
  - *Backend*: `fastapi>=0.115,<1`, `httpx>=0.28,<1`, `python-dotenv>=1,<2`, `uvicorn>=0.34,<1`, Python stdlib `decimal`, `hmac`, `hashlib`, `zoneinfo` (`Asia/Ho_Chi_Minh`). Optional provider SDKs are avoided where lightweight `httpx` REST calls suffice (SePay inbound reconciliation, VietQR QR display, and Resend/SMTP via `smtplib`/`httpx`).
  - *Frontend*: `next@^15.0.3`, `react@^19.0.0`, `tailwindcss@^3.4.15`, `lucide-react@^0.460.0`, `zod@^3.23.8`, `react-hook-form@^7.53.2`, `@hookform/resolvers@^3.9.1`, `@supabase/ssr@^0.5.2`, `@supabase/supabase-js@^2.46.1`, `clsx`, `tailwind-merge`, plus `playwright` (`devDependencies`) for headless browser QA (`T047`). No third-party animation library required (pure CSS transitions/keyframes in `globals.css`).
- **Storage**: Supabase PostgreSQL (11 baseline Insurance tables + `payment_exception_dispositions` + `email_notifications`, `tutor_schedule_overview`, `get_released_engagement_contact()`), Supabase Private Object Storage bucket `insurance-evidence` (`public = false`, `10 MB`, `PDF`/`PNG`/`JPG`).
- **Testing**:
  - Backend: `python -m unittest discover -s backend/tests -v` using `httpx.MockTransport`
  - Database/RLS: `NODE_PATH=<pglite_node_modules> node --test supabase/tests/rls_x2_audit.test.mjs` (extended with Migration 10 tests on `@electric-sql/pglite`)
  - Frontend: `npm run build` + `node --test frontend/scripts/test-insurance-ui.test.mjs` + Playwright headless browser verification (`frontend/scripts/verify-insurance-ui.mjs` at `390/768/1,024/1,440 px`, `200%` zoom, keyboard, `prefers-reduced-motion`).
- **Target Platform**: Two Vercel staging projects (`tutorbridge-web` for Next.js 15 and `tutorbridge-api` for FastAPI), Supabase Managed Cloud.
- **Project Type**: Decoupled multi-tier web application (`backend/` + `frontend/` + `supabase/`).
- **Performance & Timing Goals**: Page/API reads `< 2s`; webhook reconciliation idempotent and `< 1s`; email notifications dispatched within `1 minute` (`NFR-07`); UI controls respond in `120–200 ms` and dialogs/content transitions in `180–300 ms` without blocking input.
- **Constraints**:
  - Zero AI scope in this feature (`UC-24`/`UC-25` stay in separate AI branch).
  - Zero secrets in Git; all env vars via `.env.example` placeholders.
  - No outbound automated bank-transfer API integration (all refunds/deposit returns are manual Admin transfers with private proof).
  - Coordinated minimal additive columns on `tuition_requests` / `class_applications` solely for `UC-16` pause/restore handoffs (`FR-013`, `22-A5`), without touching peer UI routes or AI tables.
- **Scale/Scope**: 12 Insurance tables + 1 shared email table, ~25 FastAPI endpoints (including Admin exception/transaction endpoints, webhook, and 2 internal job endpoints), ~12 Next.js routes across Tutor, Learner, and Admin views.

---

## Constitution Check

*GATE: Checked before Phase 0 and re-evaluated after Phase 1 & post-analysis consistency fixes (`data-model.md`, `contracts/`).*

| Principle | Constitution Requirement | Plan Alignment & Verification | Status |
| :--- | :--- | :--- | :---: |
| **I. Decoupled Multi-Tier Architecture** | Next.js presentation only; FastAPI business logic/webhooks/notifications; Supabase PostgreSQL + Storage with RLS; no client service keys. | Frontend calls FastAPI REST endpoints (and Supabase Auth/Storage under User-JWT for direct own-prefix file upload). FastAPI delegates business persistence to RLS + atomic RPCs; `service_role` isolated strictly to webhook/worker/lookup/signed-URL helper. | **PASS** |
| **II. Role-Based Access Control & Dual-Role Isolation** | 3 roles (`Learner`, `Tutor`, `Admin`); strict `Learner Mode` vs `Tutor Mode` isolation; unverified applicants blocked. | Every endpoint & route checks `is_tutor`, `active_role`, `verification_status`, or `is_admin`. Learners and `Learner Mode` Tutors get `TX-10`/`TX-11` on `/transactions*`, while shared `/support/new` & `/support/tickets/[id]` accept both engagement participants (`learner_id` / `tutor_id`). | **PASS** |
| **III. Credential, PII & Secrets Protection** | Contact privacy until fee/deposit verified; private bucket `public = false`; zero secrets in Git; email notifications. | `get_released_engagement_contact()` hides phone/address until `contact_released_at` and cuts off on `cancelled`. `insurance-evidence` uses `{auth.uid()}/...` + short-lived signed URLs (`120 s`). Env templates use placeholders only. | **PASS** |
| **IV. Financial Consistency & 30-Day Insurance** | Zero learner fees; 30%/35% plans; 4-week formula; 30-day pro-rata refund; immutable ledger. | Exact `Decimal` + half-up `1,000 VND` rounding; immutable `payment_ledger` keyed by `provider_transaction_id`; policy snapshots; separate `100,000 VND` deposit; anti-double-payout triggers; immutable `payment_exception_dispositions` on `completed`. *(See Alignment Note 1 below.)* | **PASS (with documented alignment)** |
| **V. Deterministic Booking & Schedule Consistency** | Concurrency safety, reserve `Pending` queue, shared calendar sync, notifications. | `FOR UPDATE` locking on selection/commit/reopen/decision; reserves remain `Pending` (`closed_by_assignment_id` tracked cleanly for `22-A5`); `recruitment_paused_at` blocks selection until Learner confirms; `schedule_reports` enforces single `submitted` row & feeds `UC-11` (`tutor_schedule_overview`). *(See Alignment Note 2 below.)* | **PASS (with documented alignment)** |
| **VI. Bounded AI Assistance** | AI restricted to Gemini via FastAPI. | Out of scope for Managing & Insurance; AI branches untouched. | **PASS** |
| **VII. Test-Driven Verification & DoD** | Automated tests, branch PR review, `Author \| Reviewer \| Editor`, no direct commits to `main`. | Maintained on feature `004-bookings-insurance` via reviewed PRs to `main`; automated backend, PGlite RLS, and frontend/Playwright verification suites defined in `quickstart.md` and `tasks.md`. | **PASS** |

### Documented Governance Alignments (Carried from `spec.md` §Contradictions Resolved)

1. **Manual Outbound Disbursement & Dated Pilot Window (Principle IV)**: Per PA4 team decisions (`pa4_insurance_schema_proposal.md`, `x1_shared_database_schema.md`, `b3_cloud_and_third_party_services.md`), all outbound refunds (`deposit_refunds`, `payouts`, `payment_exception_dispositions`) are executed manually by Admin and require `transfer_reference` + private `insurance-evidence` proof rather than automated bank payout integration; commission eligibility enforces the `01/12/2026–31/01/2027` (`UTC+7`) pilot with `100,000 VND` Postpaid deposit and `35%` Prepaid post-pilot.
2. **Schedule Reporting Without In-App Trial Booking Wizard (Principle II & V)**: Per `insurance-specifications.md` and `pa4_insurance_schema_proposal.md`, Tutor and Learner coordinate directly after contact release; `UC-17a` records Tutor-reported weekly weekdays and agreed start/end times for flexible classes (plus Postpaid first-trial timestamps) without a Learner in-app confirmation step.

---

## Project Structure

### Documentation (this feature)

```text
specs/004-bookings-insurance/
├── spec.md                              # Clarified specification
├── plan.md                              # This implementation plan
├── research.md                          # Phase 0 architectural & gap decisions
├── data-model.md                        # Existing X1/X2 baseline + Migration 10 + state machine
├── quickstart.md                        # Validation scenarios & runnable test commands
├── checklists/
│   └── requirements.md                  # Spec quality checklist
└── contracts/
    ├── README.md                        # Shared contract, idempotency & cross-module rules
    ├── openapi.json                     # OpenAPI 3.1 REST & webhook specification
    └── ui-routes-and-states.md          # Screen, role, state & motion contract
```

### Source Code (repository root: `src/`)

```text
supabase/
├── migrations/
│   ├── ... (Migrations 1–9 in the shared order)
│   └── 20261129110000_extend_insurance_for_prestart_and_rpcs.sql   [IMPLEMENTED: Migration 10]
└── tests/
    └── rls_x2_audit.test.mjs                                       [EXTEND: Migration 10 & pre-start tests]

backend/
├── .env.example                         [EXTEND: PAYMENT_*, EMAIL_*, CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY]
├── main.py                              [EXTEND: mount bookings/transactions/payments/support/admin routers]
├── requirements.txt                     [KEEP / optional minor addition only if needed]
├── dependencies/
│   └── auth.py                          [REUSE: Authenticated, CurrentAccount; ADD: VerifiedTutorAccount, LearnerAccount, AdminAccount]
├── schemas/
│   ├── auth.py                          [REUSE]
│   └── insurance.py                     [IMPLEMENTED: Pydantic v2 models matching contracts/openapi.json]
├── services/
│   ├── money.py                         [IMPLEMENTED: Decimal VND arithmetic, legacy hourly compatibility, fee & insurance rounding]
│   ├── supabase_client.py               [IMPLEMENTED: User-JWT PostgREST/RPC helper]
│   ├── privileged_supabase.py           [IMPLEMENTED: Isolated service_role client for webhooks/workers/signed-URLs only]
│   ├── payment_provider.py              [IMPLEMENTED: SePay reconciliation, VietQR QR presentation, sandbox, and webhook signature check]
│   ├── notifications.py                 [IMPLEMENTED: X5 email_notifications deduplication & Resend/SMTP/disabled sender]
│   └── deadline_sweep.py                [IMPLEMENTED: Reconcile-before-expire 15m/24h/overdue sweep logic]
├── routers/
│   ├── auth.py                          [REUSE]
│   ├── bookings.py                      [IMPLEMENTED: UC-17a schedule report, bookings/overview, UC-16 Learner reopen handoff]
│   ├── transactions.py                  [IMPLEMENTED: UC-18 list/detail/plans/continuation & UC-19 insurance]
│   ├── payments.py                      [IMPLEMENTED: QR session creation, status lookup & inbound webhook]
│   ├── support.py                       [IMPLEMENTED: UC-21 typed tickets, lookup & supplementation]
│   ├── admin_disputes.py                [IMPLEMENTED: UC-22 Admin queue, transaction monitor, arbitration, exception/deposit review & manual payout completion]
│   └── internal_jobs.py                 [IMPLEMENTED: Cron-secret endpoints for deadline sweep & X5 email dispatch]
└── tests/
    ├── test_auth.py                     [REUSE]
    ├── test_money_and_policy.py         [IMPLEMENTED: rounding, PA4 per-session math, legacy hourly coverage, pilot cutoffs, 30-day boundaries]
    ├── test_schedule_reports.py         [IMPLEMENTED: UC-17a 4-mode matrix, weekday validation, single-report lock]
    ├── test_payments_and_webhooks.py    [IMPLEMENTED: 15m/24h, delayed reconciliation, duplicate/late/underpaid webhooks, expiry sweep]
    ├── test_insurance_and_support.py    [IMPLEMENTED: 19-A1 pre-start, 19-A4 duplicate, 21-A3 lookup, evidence rules]
    └── test_admin_disputes.py           [IMPLEMENTED: UC-22 immutable decisions, concurrent Admin conflict, exception/deposit review, manual proof & double-payout block]

frontend/
├── .env.example                         [REUSE]
├── package.json                         [EXTEND: add playwright devDependency for headless QA]
├── src/
│   ├── app/
│   │   ├── globals.css                  [EXTEND: --motion-micro, --motion-panel, tab/dialog/panel animations]
│   │   ├── layout.tsx                   [EXTEND: skip-link + id="main" + global ToastHost]
│   │   ├── bookings/
│   │   │   ├── page.tsx                 [IMPLEMENTED: "Lịch học" entry / UC-11 & UC-17a links / paused reopen / Learner tickets]
│   │   │   └── [engagementId]/schedule-report/page.tsx   [IMPLEMENTED: UC-17a "Thông báo lịch học" schedule report]
│   │   ├── transactions/
│   │   │   ├── page.tsx                 [IMPLEMENTED: "Giao dịch" transaction list]
│   │   │   └── [engagementId]/
│   │   │       ├── page.tsx             [IMPLEMENTED: "Chi tiết giao dịch" + released contact + ledger history + signed payout proof]
│   │   │       ├── plans/page.tsx       [IMPLEMENTED: "Phương án phí nhận lớp" brokerage fee plans]
│   │   │       ├── pay/page.tsx         [IMPLEMENTED: QR & 15-minute countdown]
│   │   │       ├── continue/page.tsx    [IMPLEMENTED: UC-17b/c continuation & refusal]
│   │   │       ├── insurance/page.tsx   [IMPLEMENTED: UC-19 "Bảo hiểm lớp học" insurance claim]
│   │   │       └── support/new/page.tsx [IMPLEMENTED: Redirect alias to /support/new?engagementId=...&type=...]
│   │   ├── support/
│   │   │   ├── new/page.tsx             [IMPLEMENTED: UC-21 "Gửi yêu cầu hỗ trợ" (shared Learner & Tutor entry)]
│   │   │   └── tickets/[ticketId]/page.tsx               [IMPLEMENTED: UC-21 "Chi tiết & bổ sung yêu cầu" ticket detail]
│   │   └── admin/
│   │       ├── page.tsx                 [EXTEND: shared Admin tabs (?view=disputes, ?view=transactions, guarded peer ?view=verification)]
│   │       └── disputes/[caseId]/page.tsx                [IMPLEMENTED: UC-22 "Hồ sơ thẩm định" (ticket | payment_exception | deposit_refund) & manual refund payout]
│   ├── components/
│   │   ├── auth/                        [REUSE: PrivateArea, SignInRequired, AuthShell]
│   │   ├── navigation/                  [REUSE: Header, navigation.ts]
│   │   ├── ui/
│   │   │   ├── Alert.tsx, Dialog.tsx    [REUSE]
│   │   │   ├── Button.tsx, Badge.tsx, Card.tsx, FormField.tsx, ErrorSummary.tsx, Stepper.tsx, Accordion.tsx, ToastHost.tsx [IMPLEMENTED: shared primitives]
│   │   ├── bookings/
│   │   │   ├── ScheduleReportForm.tsx   [IMPLEMENTED: UC-17a form + accessible weekday listbox]
│   │   │   └── ReopenRecruitmentCard.tsx[IMPLEMENTED: Learner paused-class reopen action]
│   │   ├── transactions/
│   │   │   ├── TransactionListView.tsx, TransactionDetailView.tsx, FeePlanSelector.tsx, VietQrPaymentView.tsx, ContinuationPanel.tsx, InsuranceEstimatorView.tsx [IMPLEMENTED]
│   │   ├── support/
│   │   │   └── TicketFormStepper.tsx, TicketDetailView.tsx, PrivateEvidenceUploader.tsx [IMPLEMENTED]
│   │   └── admin/disputes/
│   │       └── AdminDisputeQueue.tsx, AdminDisputeDetail.tsx, ManualPayoutModal.tsx [IMPLEMENTED]
│   └── lib/
│       ├── apiClient.ts                 [IMPLEMENTED: Bearer-JWT fetch + operation_id + session-generation guard]
│       ├── formatters.ts                [IMPLEMENTED: DD/MM/YYYY, HH:mm (UTC+7), X.XXX ₫, VND rounding preview]
│       └── insuranceStatus.ts           [IMPLEMENTED: DB enum -> Vietnamese badge label & variant map]
```

**Structure Decision**: Retain the existing 3-tier `backend/` + `frontend/` + `supabase/` repository structure established in `specs/001-authentication`. Place canonical shared ticket creation at `/support/new` so Learners are never blocked by `/transactions*` Tutor-only isolation while keeping `/transactions/[engagementId]/support/new` as a seamless redirect.

---

## Detailed Design Highlights

### 1. Environment Variables (Placeholders Only — Zero Secrets)

Add to `src/backend/.env.example`:
- `SUPABASE_SERVICE_ROLE_KEY=` *(Isolated strictly for payment webhooks, deadline/email workers, provider reconciliation lookup, and authorized private-evidence signed URLs; never used in User/Admin CRUD endpoints.)*
- `PAYMENT_PROVIDER_MODE=sandbox` *(Use `sepay` for the agreed live inbound-payment integration; `sandbox` is for local/test. The adapter also contains a `vietqr` mode, but that is not the selected production provider.)*
- `PAYMENT_WEBHOOK_SECRET=CHANGE_ME_WEBHOOK_SECRET`
- `SEPAY_API_BASE_URL=https://my.sepay.vn/userapi`
- `SEPAY_API_TOKEN=`
- `VIETQR_BANK_BIN=` / `VIETQR_ACCOUNT_NO=` / `VIETQR_ACCOUNT_NAME=`
- `EMAIL_PROVIDER=disabled` *(Values: `resend`, `smtp`, `disabled`)*
- `EMAIL_FROM=no-reply@tutorbridge.example`
- `RESEND_API_KEY=` *(or `SMTP_HOST=`, `SMTP_PORT=587`, `SMTP_USER=`, `SMTP_PASSWORD=`)*
- `CRON_SECRET=CHANGE_ME_CRON_SECRET`

### 2. Integration & Missing Production Credentials Disclosure

- **Payment Webhook & Provider Lookup (SePay)**: `backend/services/payment_provider.py` and `backend/routers/payments.py` implement SePay inbound reconciliation and QR presentation using the bank-account/VietQR image format. The adapter also retains `vietqr` and local `sandbox` modes; sandbox is blocked when `APP_ENV=production`. Until merchant credentials (`SEPAY_API_TOKEN`, `PAYMENT_WEBHOOK_SECRET`, bank account details) are provisioned in deployment env, automated tests verify reconciliation logic against `MockTransport` / `sandbox` without claiming live bank integration is deployed.
- **Email Delivery (`X5`)**: `email_notifications` and `backend/services/notifications.py` provide deduplicated outbox, Resend/SMTP adapters, failed-delivery logging and retry. `EMAIL_PROVIDER=disabled` records pending notifications without sending; live delivery still needs staging provider configuration and event-level verification.

### 3. Verification Matrix Mapped to Acceptance Criteria

| Test Layer | Tooling & Scope | Acceptance Criteria Covered |
| :--- | :--- | :--- |
| **PostgreSQL RLS & Triggers** | `NODE_PATH=<pglite_node_modules> node --test supabase/tests/rls_x2_audit.test.mjs` (PGlite ordered migration replay through Migration 10) | `SC-001` (PII cutoff on cancel, Tutor-only financial tables incl. `payment_exception_dispositions`, Admin User-JWT), `SC-003` (double payout/decision blocks, `22-A3` `reject`/`no_payout` lock, `17a-A6` single submitted schedule report, `closed_by_assignment_id` & `recruitment_paused_at`), `FR-019` (`pre_start` vs `in_coverage` CHECK constraints). |
| **Backend Unit & Contract** | `python -m unittest discover -s backend/tests -v` (`MockTransport`) | `SC-002` (PA4 per-session four-week math plus legacy hourly regression, `612,500 -> 613,000`, separate 100k deposit), `SC-004` (`23:59` QR 15m, delayed webhook `10:14`/`10:16`, early 15m expiry inside 24h continuation window, `01/02/2027` UTC+7 cutoff, 30-day `23:59` boundary, `FR-013` reconcile-before-cancel), `SC-005` (manual proof completion across `payout`, `deposit_refund`, `payment_exception`), `FR-018` (verified payout account gate on plan & QR open), `FR-019` (`19-A1` & rescheduled trial). |
| **Frontend & Responsive/Motion QA** | `npm run build` + `node --test frontend/scripts/test-insurance-ui.test.mjs` + Playwright headless (`verify-insurance-ui.mjs` at `390/768/1,024/1,440 px`, `200%` zoom) | `SC-006` (Bridge Sans, tokens, zero horizontal overflow, keyboard listbox/dialog focus, `prefers-reduced-motion: reduce`, non-blocking transitions, zero UC IDs/dev notes), `SC-007` (happy path + validation + `outcome-unknown` status lookup + Learner `/support/new` access + Admin exception & manual payout flow). |

---

## Complexity Tracking

No unjustified Constitution violations. Two documented alignment notes (manual Admin disbursement vs. automated bank transfer; schedule reporting without in-app trial booking wizard) carry forward ratified PA4 team decisions from `spec.md`.
