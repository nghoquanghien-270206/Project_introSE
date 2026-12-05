# Quickstart & Validation Guide: Managing, Fee Settlement & 30-Day Class Insurance

**Feature Directory**: `specs/004-bookings-insurance`<br>
**Author**: Nguyễn Thúy Hiền | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Thúy Hiền<br>
**Date**: 2026-11-29<br>
**Prerequisites**: Completed `specs/001-authentication` foundation and the complete ordered migration chain listed in `src/supabase/migrations/README.md` (the Insurance extension is Migration 10); confirm the staging ledger separately.

---

## 1. Local Setup (No Secrets Committed)

1. **Database**: Apply every required migration in the official timestamp order from `src/supabase/migrations/README.md` to a fresh local/dev database. Check the hosted staging migration ledger separately before deploying updated backend code.
2. **PGlite Test Tooling** *(matching `x2_rls_access_control_audit.md`)*:
   ```powershell
   npm install --prefix C:\tmp\tb-pglite @electric-sql/pglite
   $env:NODE_PATH = "C:\tmp\tb-pglite\node_modules"
   ```
3. **Backend (`src/backend/`)**:
   - Copy `.env.example` to `.env` and populate `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `PAYMENT_PROVIDER_MODE=sandbox` (for local verification; `sepay` + `PAYMENT_WEBHOOK_SECRET` for live inbound payment verification; use `sandbox` for staging until SePay credentials and webhook delivery are verified), `EMAIL_PROVIDER=disabled` (or `resend`/`smtp`), and `CRON_SECRET`.
   - Install & run: `uvicorn main:app --reload --port 8000`
4. **Frontend (`src/frontend/`)**:
   - Copy `.env.example` to `.env.local` (`NEXT_PUBLIC_API_BASE_URL=http://localhost:8000`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
   - Install dependencies (including `playwright` devDependency for headless QA): `npm install` (and `npx playwright install chromium` once if Playwright browsers are not cached).
   - Run: `npm run dev`

---

## 2. Verification Scenarios

### Scenario A — Database & RLS Audit (PGlite Full-Chain Replay)
- **Command**:
  ```powershell
  $env:NODE_PATH = "C:\tmp\tb-pglite\node_modules"
  node --test supabase/tests/rls_x2_audit.test.mjs
  ```
- **Verifies**:
  - Learners and `Learner Mode` Tutors see `0` rows in `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `payouts`, and `payment_exception_dispositions`.
  - `get_released_engagement_contact()` returns PII only after `contact_released_at` and immediately returns `0` rows when `status = 'cancelled'`.
  - `schedule_reports` blocks inserting a second active `submitted` report (`17a-A6`).
  - `insurance_claims` permits `claim_kind = 'pre_start'` (`sessions_taught = 0`, `official_start_date IS NULL`, `coverage_end_at IS NULL`) while blocking fabricated dates on `pre_start` or missing dates on `in_coverage`.
  - `recruitment_paused_at` blocks `select_tuition_candidate()` and new applications until Learner invokes `reopen_engagement_recruitment()`; post-assignment `22-A5` reopening restores only `closed_by_assignment_id` reserves.
  - Concurrent Admin `reject`/`no_payout`/`approve_*` locks (`22-A3`), cross-path double deposit refund (`deposit_refunds` vs `payouts`), and post-`completed` mutation on `deposit_refunds`, `payouts`, and `payment_exception_dispositions` raise errors.

### Scenario B — Backend Business Logic & Webhook Contract Suite
- **Command**: `python -m unittest discover -s backend/tests -t backend -v` (the explicit top-level avoids collision with the legacy `backend/test_auth.py` shim).
- **Verifies**:
  - **Math & Rounding**: `400,000/session × 2 sessions/week × 4 = 3,200,000 ₫`; retained hourly/unequal-slot tests cover legacy records only; `612,500 -> 613,000 ₫`; `100,499 -> 100,000 ₫`; `100,500 -> 101,000 ₫`.
  - **Deadlines**: QR opened at `23:59` of 24h window gets full 15m; bank completion at `10:14` reconciled at `10:16` succeeds on time; `initial_payment_open_due_at` sweep does NOT cancel while a 15m QR session or pending lookup is active, and cancels + pauses (`recruitment_paused_at`) without auto-reopening once confirmed unpaid; early 15m QR expiry inside active 24h `continuation_due_at` keeps `awaiting_postpaid_fee` open; active `trial_dispute` ticket blocks `18-A4` forfeiture.
  - **Verified Payout Gate (`FR-018`)**: Both Postpaid plan commit (`POST /plans`) and `postpaid_deposit` QR generation (`POST /sessions`) without a `verified` `tutor_payout_accounts` row return `409`.
  - **Idempotency & Admin Exceptions**: Duplicate webhook (`provider_transaction_id`), duplicate `operation_id` across plans/continuation/tickets/supplements/decisions/manual payouts (`payout`, `deposit_refund`, `payment_exception`), concurrent Admin `reject`/`no_payout` conflict (`22-A3`), and standalone `payment_ledger` exception disposition (`18-A6`, `18-A10`) behave deterministically.

### Scenario C — Frontend Build, Accessibility, Responsive & Motion Checks
- **Commands**:
  - `cd frontend && npm run build`
  - `node --test frontend/scripts/test-insurance-ui.test.mjs`
  - `node frontend/scripts/verify-insurance-ui.mjs`
- **Participant screens checked with mocked browser HTTP responses** (at `390 px`, `768 px`, `1,024 px`, `1,440 px`, and `200%` text zoom; Admin pages are build/type checked only, plus an unauthenticated redirect test):
  - `/bookings`, `/bookings/[id]/schedule-report`, `/transactions`, `/transactions/[id]` (including signed `proof_signed_url` view), `/transactions/[id]/plans`, `/transactions/[id]/pay`, `/transactions/[id]/continue`, `/transactions/[id]/insurance` (including Postpaid rescheduled date & `19-A1`), `/support/new` (accessible for both Learner & Tutor without `/transactions*` block), `/support/tickets/[id]`, `/admin?view=transactions`, `/admin?view=disputes`, and `/admin/disputes/[caseId]?kind=ticket|payment_exception|deposit_refund`.
- **Verifies**:
  - `Bridge Sans` font load, no horizontal overflow or developer labels, main button/link hit targets at least 44px in both dimensions. Existing Header prefetch 404s for `/requests`, `/applications`, `/messages` are excluded explicitly; this is not evidence that sibling navigation works.
  - Keyboard weekday listbox opening/selection/focus, submit button dimensions while the POST is held pending, and computed reduced-motion durations. Dialog focus trap and live Admin actions are not covered by this browser script.

### Scenario D — Cross-Module Handoff Audit (Owned In-Feature vs. Sibling Modules)
- **In-feature testable now**:
  - Selection → `ensure_engagement_for_application` → plan/QR/deposit/fee → `class_applications.status = 'assigned'` + reserve `closed_unselected` closure (`closed_by_assignment_id`).
  - `schedule_reports` persistence → `public.tutor_schedule_overview` (`UC-11` contract output verified via PGlite & API).
  - Learner `POST /api/bookings/engagements/{id}/reopen` & Admin `22-A5` consent reopening → `reopen_engagement_recruitment` → `tuition_requests.status = 'available'` & reserve restoration.
  - X5 `email_notifications` deduplicated row insertion & independent retry without repeating financial operations.
- **Cross-module navigation checks** (confirm the current `main` routes and access guards before a staging demo):
  - `UC-16` Administrator candidate-selection UI (`/admin?view=selections`, `/requests`, `/applications`),
  - Tutor Payout Account verification UI (`/tutor/profile`),
  - Admin Tutor Verification tab (`/admin?view=verification`, including `UC-09.2` referral deep-link `/admin?view=verification&referralId=<id>`).

---

## 3. Historical Local Verification Record (2026-11-29)

- **Historical PGlite RLS/migration test (`node --test supabase/tests/rls_x2_audit.test.mjs`)**: 9/9 passed (`fail: 0`).
- **Backend FastAPI + Money + Webhooks + Arbitration Suite (`python -u -m unittest ... -v`)**: 29/29 passed (`OK`) using `PAYMENT_PROVIDER_MODE=sandbox`, `EMAIL_PROVIDER=disabled`, and mocked Supabase HTTP transport (`MockTransport`). Live SePay webhook/reconciliation and Resend/SMTP delivery require separate staging credential and event checks; passing mocked tests does not prove a live send or transfer.
- **Frontend Build & Type Check (`npm --prefix frontend run build`)**: Compiled cleanly (`exit code 0`), covering all new routes (`/bookings`, `/bookings/[engagementId]/schedule-report`, `/transactions`, `/transactions/[engagementId]`, `/transactions/[engagementId]/plans`, `/transactions/[engagementId]/pay`, `/transactions/[engagementId]/continue`, `/transactions/[engagementId]/insurance`, `/support/new`, `/support/tickets/[ticketId]`, `/admin`, `/admin/disputes/[caseId]`).
- **Frontend Utility Unit Tests (`node --test frontend/scripts/test-insurance-ui.test.mjs`)**: 4/4 passed (`fail: 0`).
- **Headless Playwright UI Verification (`node frontend/scripts/verify-insurance-ui.mjs`)**: Passed (`exit code 0`) with mocked browser API/Supabase routes across `390 px`, `768 px`, `1,024 px`, `1,440 px`, `200%` text zoom, `prefers-reduced-motion: reduce`, `ScheduleReportForm` keyboard combobox navigation, `InsuranceEstimatorView` `1,000 VND` calculation, and `/admin` fail-closed middleware redirect (`-> /`). Header `<Link>` prefetches to unbuilt sibling routes (`/requests`, `/applications`, `/messages`) remain isolated to sibling feature branches and are explicitly filtered in QA logs.


## 4. Final Local QA Follow-up — 2026-11-29 (T047–T049)

All commands below run from `src/` unless noted. No shared Supabase changes, real transfers, commits or pushes were performed.

| Task | Evidence and scope | Result |
| --- | --- | --- |
| T047 | Browser-mocked participant UI: all 12 route/role cases at 390/768/1024/1440px, plus 200% root text size on every case; loaded Bridge Sans; no horizontal overflow; 44px control bounds; computed reduced motion; keyboard selection; held-pending plan POST button dimensions; Admin denial redirect only | PASS |
| T048 | Historical local migration replay: selection/engagement, pause and consent reopen, selective reserve restoration; single submitted report and its weekdays visible in tutor_schedule_overview; duplicate X5 outbox key rejected. API MockTransport verifies both verified-account gates. Source audit traces notifications to the outbox and retry worker; no financial RPC is called by notification delivery | PASS within feature-owned contracts |
| T049 | PGlite 9/9; backend 29/29; utility 4/4; Next production build/type check exit 0; extended Playwright exit 0 | PASS for runnable local suite |

Correct backend discovery command: `python -m unittest discover -s backend/tests -t backend -v`. Without `-t backend`, the legacy `backend/test_auth.py` shim collides with the test module during discovery.

PGlite dependency was reused from the existing Antigravity scratch installation via NODE_PATH; the C:\tmp example above is an installation example, not an existing dependency on every machine. Set NODE_PATH to your installed `@electric-sql/pglite` parent node_modules directory.

Screenshots for this run: `C:\Users\ASUS\.codex\visualizations\2026\11\12\01a1d07e-ac34-7510-b660-e4dae2ab40b1\insurance-final-qa` (16 PNGs). Override with `QA_SCREENSHOT_DIR`; the script defaults to ignored `frontend/.qa-screenshots`. Optional `QA_PORT` defaults to 3107.

Issues corrected during verification:
- Status badges and payment/reference controls could overflow at 390px with 200% text. Badges and button labels now wrap; copy-reference row wraps and buttons retain 44px minimum targets.
- Weekday listbox did not receive focus when opened, so ArrowDown/Enter operated on the trigger. Opening now focuses the listbox; selection returns focus to the trigger.
- Browser fixture pilot end corrected to 31 January 2027. QA now actually holds a plan submission pending to compare button dimensions, checks computed reduced motion and fonts, and covers Learner support routes.

Remaining integration acceptance (does not mean local mocks proved these):
- Authenticated Admin happy paths, decision/manual-payout dialogs, actual private evidence signed URLs require a real server-side test Admin session on an isolated integration environment. Only build/type checks and unauthenticated fail-closed redirect were verified here.
- Sibling owner pages `/requests`, `/applications`, `/messages`, payout account UI and Tutor verification tab require branch integration. Existing shared Header prefetches for the first three still return 404 and are explicitly filtered by the browser QA script; feature checks do not certify those links.
- Real SePay reconciliation/webhook delivery and Resend/SMTP delivery need provisioned staging credentials and explicit integration tests. Browser HTTP routes and backend MockTransport are test doubles; sandbox/disabled adapters are not live provider proof. No production keys were inspected or printed.
- Full cross-module end-to-end acceptance and production deployment remain subsequent work.


## Historical PR #69 review snapshot — 2026-11-30

This snapshot replaces the old Insurance HTTP handlers with the current transactions/bookings/support/admin implementation. The three unapplied legacy/retirement SQL files have been removed. PGlite replays the nine SQL files in this branch and asserts obsolete RPC signatures do not exist. Coordinate Migration 9 from PR #68 before the Insurance extension (Migration 10).

The Insurance form now contains taught-session count (including the first paid lesson), actual stop date and direct claim submission; the backend derives money and validates source data. The first lesson is reported independently of weekly weekdays. Schedule clock selectors use 24-hour HH:mm options every 15 minutes and omit visible timezone suffixes; persisted timestamps remain timezone-aware. The rounded input appearance is a local variation for peer review against shared UI guidelines.

Verified for this snapshot: 31 backend tests, 9 SQL/RLS tests and 4 frontend utility tests passed. External provider credentials and authenticated full Admin walkthroughs remain integration acceptance work. UI preview routes are development-only. AI/CV changes and B1 documentation are excluded from this PR update.

Production Next.js build/type checks passed for this snapshot (2026-11-30).
