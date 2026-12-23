# Quickstart & End-to-End Verification Guide: PA5 Integration Stabilization (Wave 006)

**Feature Directory**: `specs/006-pa5-integration-stabilization`<br>
**Author**: Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Hồ Quang Hiển

---

## 1. Prerequisites & Environment Readiness

1. **Working Directory**: Repository workspace directory `src/`.
2. **Backend Environment (`src/backend/.env` based on `.env.example`)**:
   - `SUPABASE_URL` and `SUPABASE_ANON_KEY`: Required for User-JWT + RLS routes.
   - `SUPABASE_SERVICE_ROLE_KEY`: Required for QR session creation, webhook reconciliation, private-evidence signed URLs, and AI CV PNG Storage writes. *(Note: Wave 006 verifies both configured mode AND graceful degradation when `SUPABASE_SERVICE_ROLE_KEY` is blank so committed mutations and detail reads never crash.)*
   - `PAYMENT_PROVIDER_MODE`: Set to `sandbox` for local/staging UI simulation testing (Clarified Q4), or `sepay` with `SEPAY_API_KEY` / `SEPAY_WEBHOOK_SECRET` for live transfer verification.
   - `GEMINI_API_KEY`: Optional `GEMINI_MODEL` may remain unset (`UC-25` defaults cleanly to `gemini-3.6-flash` and `UC-24` defaults to `gemini-3.5-flash-lite`).
3. **Frontend Environment (`src/frontend/.env.local`)**:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000`.

---

## 2. Step 1 — Forward-Only Migration #17 Verification (`PGlite` & Live Supabase)

See [data-model.md](data-model.md) for the complete Migration #17 object inventory (`src/supabase/migrations/20261206120000_pa5_integration_stabilization.sql`).

### 2.1. Local Isolated Replay (`Migrations 1..17` via `@electric-sql/pglite`)

Install `@electric-sql/pglite` as a dev dependency (or point `NODE_PATH` to a local install) and execute the Supabase SQL/RLS test suites from `src/`:

```powershell
npm --prefix frontend install --save-dev @electric-sql/pglite
$env:NODE_PATH = (Resolve-Path "frontend/node_modules").Path
node --test supabase/tests/*.test.mjs
```

**Expected Outcome**:
- All `17` migrations (`20261116090000` through `20261206120000`) replay cleanly from scratch with `0` SQL errors and `0` modifications to Migrations `1`–`16`.
- Automated assertions confirm:
  - `select_tuition_candidate` atomically inserts `class_engagements` (`status = 'selected'`).
  - `tutor_payout_accounts` enforces at most one `is_active = true` row per Tutor, archives replaced/removed rows safely, and allows both `verified` and `suspended` Tutors (`UC-09.2`) to manage payout accounts for prior-engagement refunds while blocking unverified learners (`rls_x2_audit.test.mjs` + `pa5_migration_17.test.mjs`).
  - `schedule_reports` permits authenticated Tutor `INSERT` including `status`.
  - `record_arbitration_decision` promotes `pre_start -> in_coverage` when `sessions_taught > 0`, updates `accept_late_reinstatement` obligations/applications, updates existing `deposit_refunds` on `reverse_deposit_forfeiture`, and persists clarification prompts/internal notes.
  - `reopen_engagement_recruitment` (`22-A5`) reopens `'cancelled'` requests with `learner_consent = true`, and `resolve_payment_exception` clears `recruitment_paused_at`.
  - `supplement_support_ticket` persists `ticket_supplements` idempotently and transitions `awaiting_evidence -> under_review`.
  - `email_notifications` accepts `body_context`, `next_retry_at`, and `'abandoned'` status, and `complete_manual_disbursement` returns `tutor_id`, `amount_vnd`, and `transfer_reference`.

### 2.2. Live Supabase Execution

Apply `20261206120000_pa5_integration_stabilization.sql` via Supabase CLI (`supabase db push`) or the Supabase SQL Editor on the target staging project, then verify `public.get_payment_pilot_clock()` and `\d public.ticket_supplements`.

---

## 3. Step 2 — Backend Automated Unit & Contract Suite

Run the full FastAPI `unittest` suite from `src/`:

```powershell
backend\.venv\Scripts\python.exe -u -m unittest discover -s backend/tests -t backend -p "test_*.py" -v
```

**Expected Outcome**:
- `100% PASS` across all `112` existing tests plus new Wave 006 suites covering:
  - Non-blocking `enqueue_notification` & `create_signed_evidence_url` when `SUPABASE_SERVICE_ROLE_KEY` is missing.
  - Live SePay reconciliation (`Asia/Ho_Chi_Minh` naive timestamps, narrative `TB[A-F0-9]{14}` extraction, `Decimal("100000.00")`, ignoring `transferType == "out"`, `{"success": true}` response, and `duplicate` exception preserving `assigned` status) + non-production `sandbox-simulate` scenarios (`timely`, `late`, `underpaid`, `duplicate`) blocked in production/live mode.
  - `UC-17a` schedule report insert without `"status"` + multi-slot-same-day flexible window validation + `/bookings` `recruitment_paused_at` & role/ownership scoping.
  - `FR-018` `/api/tutors/me/payout-accounts` (`VerifiedTutorProfileAccount` allowing `verified` and `suspended` Tutors while rejecting unverified learners with `403`) & `/api/admin/payout-accounts` review routes.
  - `POST /api/support/tickets/{id}/supplement` persistence & `409` `existing_id` conflict payloads.
  - `UC-09.2` suspended tutor & Admin reviewer display-name lookup from `public.profiles`.
  - `UC-11` `"flexible"` & `prepaid_fixed` recurring slot projection.
  - `UC-25` default `gemini-3.6-flash` fallback, formatted phone/CCCD scrubbing, and `0.25` temperature validation; `UC-24` spoof-resistant bounded rate limiter, `max_output_tokens = 768`, PostgREST filter pushdowns, and `UC-16` policy sync.

---

## 4. Step 3 — Frontend Lint, Typecheck, Component Tests & Build

Run all non-interactive frontend quality gates from `src/frontend` (see [ui-contracts.md](contracts/ui-contracts.md)):

```powershell
npm --prefix frontend run lint
npx --prefix frontend tsc --noEmit --incremental false
npm --prefix frontend run test:unit
npm --prefix frontend run test:components
npm --prefix frontend run build
```

**Expected Outcome**:
- `npm run lint` exits `0` with **zero interactive setup prompts**.
- `tsc --noEmit` and `npm run build` pass cleanly across all routes.
- Vitest component & contract suites pass for `AdminDisputeDetail`, `InsuranceEstimatorView`, `VietQrPaymentView`, `FeePlanSelector`, `TicketFormStepper`, `ScheduleReportForm`, and `MyApplicationsList` (including valid HTML hierarchy assertions: zero `<div>`/`<p>` inside `<label>` or `<button>`, zero nested `<main>`).

---

## 5. Step 4 — Live Dev-Overlay & End-to-End Browser Smoke Check (`Playwright`)

Start Backend (`uvicorn main:app --reload --port 8000`) and Frontend (`npm --prefix frontend run dev` / `next dev --turbo`), then execute the Playwright dev-overlay and E2E verification probe:

1. **Zero Red `'N'` Badge & Zero `404` Nav Probe**:
   - Visit `/`, `/tutors`, `/classes`, `/requests`, `/bookings`, `/applications`, `/tutors/schedule`, `/transactions`, `/support/new`, `/account/settings`, `/verification-status`, and `/admin`.
   - Confirm `0` Next.js error-overlay badges (`nextjs-portal`), `0` `console.error` emissions, `200 OK` on `/favicon.ico` / `/icon.svg`, and absence of `/messages` in Learner and Tutor headers.
2. **End-to-End Wave 006 User Journeys**:
   - **US1 (`UC-16 -> UC-18` + `FR-018`)**: Select a verified Tutor in `/admin?view=selections` → verify immediate appearance in `/applications` (**Xem kết nối lớp học**) and `/transactions` → register payout account in `/account/settings` → approve in `/admin?view=transactions` (**Tài khoản nhận hoàn của gia sư**) → verify **Trả sau 35% · Cọc 100.000 ₫** unlocks.
   - **US2 (`UC-18` VietQR & Sandbox Simulator)**: Open QR → verify countdown & bank name → trigger **Mô phỏng thanh toán đúng hạn (Sandbox)** → refresh page and confirm paid receipt view (no `409` error).
   - **US3 (`UC-17a` & `UC-11`)**: Submit schedule report (including multi-slot flexible schedule) → verify **Lịch dạy** (`/tutors/schedule`) renders both `flexible` and `prepaid_fixed` classes.
   - **US4 & US5 (`UC-19`, `UC-21`, `UC-22`)**: Submit Prepaid 30-day insurance claim with `declared_start_date` and live estimate → request clarification in `/admin?view=disputes` → submit participant supplement on `/support/tickets/{id}` (verify text persists & status returns to `under_review`) → approve refund / test `pre_start -> in_coverage` promotion / complete manual disbursement / verify `22-A5` Learner reopen on `/bookings` disappears once reopened.
