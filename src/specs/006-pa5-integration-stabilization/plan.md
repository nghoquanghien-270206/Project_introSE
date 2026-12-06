# Implementation Plan: PA5 Integration Stabilization & Cross-Module Bug Remediation (Wave 006)

**Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)<br>
**Author**: Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Hồ Quang Hiển<br>
**Input**: Feature specification from [specs/006-pa5-integration-stabilization/spec.md](spec.md) and the PA5 cross-module integration review baseline

---

## Summary

Stabilize TutorBridge's end-to-end cross-module runtime ahead of the PA5 live evaluation and staging verification by remediating all P0/P1/P2 integration defects across **Candidate Selection → Transactions (`UC-16` → `UC-18`)**, **Tutor Payout Account Readiness (`FR-018`)**, **Live SePay / VietQR Reconciliation & Non-Production Sandbox Simulation (`UC-18`)**, **Schedule Reporting & Tutor Teaching Calendar (`UC-17a`, `UC-11`)**, **30-Day Class Insurance, Support Tickets & Ticket Supplementation (`UC-19`, `UC-21`)**, **Admin Dispute Arbitration & Deferred Reopening (`UC-22`, `22-A5`)**, **Suspended Tutor Admin Visibility (`UC-09.2`)**, **AI Guardrails & UX (`UC-24`, `UC-25`)**, **Next.js 15 Dev-Overlay Stability & UI Hygiene**, and **Automated Lint, Component, Contract & Migration #17 Regression Coverage** (including forward-compatible `email_notifications` schema columns for Wave 007).

---

## Technical Context

**Language/Version**: Python 3.11+ (FastAPI Backend), TypeScript 5.6 / Node.js 20+ (Next.js 15.5.29 / React 19 Frontend), PostgreSQL 15+ (Supabase Managed Cloud & `@electric-sql/pglite` test harness)

**Primary Dependencies**:
- *Backend*: `fastapi`, `httpx`, `pydantic` v2, `python-dotenv`, `uvicorn`, Python stdlib `decimal.Decimal`, `re`, `hmac`, `hashlib`, `zoneinfo.ZoneInfo("Asia/Ho_Chi_Minh")` (zero new runtime PyPI dependencies required)
- *Frontend*: `next@15.5.29`, `react@19`, `tailwindcss`, `lucide-react`, `zod`, `react-hook-form`, `@hookform/resolvers`, `@supabase/ssr`, `@supabase/supabase-js`; *Dev/Test*: `eslint` / `eslint-config-next`, `vitest`, `@testing-library/react`, `playwright`, `@electric-sql/pglite`

**Storage**: Supabase PostgreSQL (24 existing X1/X2 tables + new `public.ticket_supplements` table and additive columns/indexes/RPCs in forward-only Migration #17 `20261206120000_pa5_integration_stabilization.sql`; Migrations `1`–`16` strictly untouched) + Supabase Private Storage buckets (`tutor-credentials`, `insurance-evidence`) and public `avatars` bucket

**Testing**:
- *Database / RLS*: `node --test supabase/tests/*.test.mjs` with `@electric-sql/pglite` replaying Migrations `1`–`17`
- *Backend*: `python -m unittest discover -s backend/tests -t backend -p "test_*.py" -v` (`112` existing + new Wave 006 unit/contract suites)
- *Frontend*: `npm run lint` (non-interactive ESLint), `npx tsc --noEmit --incremental false`, `npm run test:unit`, `npm run test:components` (Vitest suites for 7 Insurance/Managing components), `npm run build`, and live Playwright dev-overlay probe against `next dev --turbo`

**Target Platform**: Dual Vercel staging projects (`tutorbridge-web` + `tutorbridge-api`) + Supabase Cloud + local Windows/macOS/Linux developer environments

**Project Type**: Decoupled multi-tier web application (`src/supabase/` + `src/backend/` + `src/frontend/` + `docs/policies/`)

**Performance Goals**: Page & API reads `< 2s` (`NFR-03`, `NFR-04`); SePay webhook & status reconciliation `< 1s` (`{"success": true}`); AI Search `< 5s` & AI CV `< 15s` (`NFR-06`); 4 new composite PostgreSQL indexes eliminating sequential scans on high-traffic application/ticket/session lookups

**Constraints**:
- **Forward-Only Migration Rule**: Never modify historical Migrations `1`–`16` under `src/supabase/migrations/`; consolidate all Wave 006 fixes + Wave 007 outbox schema readiness into Migration #17 (`20261206120000_pa5_integration_stabilization.sql`).
- **Privilege & Side-Effect Isolation**: User/Admin mutations execute via User-JWT + RLS / `SECURITY DEFINER` RPCs; missing `SUPABASE_SERVICE_ROLE_KEY` must degrade optional side effects (`enqueue_notification`, `create_signed_evidence_url`) gracefully with logged warnings rather than throwing post-commit `503`s.
- **Non-Production Sandbox Boundary**: Payment simulation (`timely`, `late`, `underpaid`, `duplicate`) is server-blocked (`404`/`403`) and UI-hidden whenever `APP_ENV == "production"`, `VERCEL_ENV == "production"`, or `PAYMENT_PROVIDER_MODE != "sandbox"`.
- **Wave Boundaries**: Live `X5` email delivery activation and external Cron scheduling belong to Wave 007; `UC-20` (`/messages`) and `UC-23` are excluded from Wave 006.

**Scale/Scope**: 1 forward-only SQL migration (#17), ~16 backend router/service/schema modules, ~23 frontend components/pages/utilities, 1 synced policy catalogue, and comprehensive SQL + Backend + Vitest + Playwright regression suites

---

## Constitution Check

*GATE: Verified before Phase 0 research and re-confirmed after Phase 1 design (`research.md`, `data-model.md`, `contracts/`, `quickstart.md`).*

| Principle | Constitution Requirement | Wave 006 Plan Compliance | Status |
| :--- | :--- | :--- | :---: |
| **I. Decoupled Multi-Tier Architecture** | Strict Frontend / Backend / Data+RLS / server-only AI separation; zero client service keys. | Frontend communicates strictly via FastAPI REST contracts (`apiClient.ts`); FastAPI enforces validation and invokes PostgreSQL RLS / `SECURITY DEFINER` RPCs; `service_role` remains strictly server-isolated and fault-tolerant. | **PASS** |
| **II. RBAC & Dual-Role Context Isolation** | Strict isolation across `Guest`, `Learner Mode`, `Tutor Mode`, `Applicant`, `Admin`; suspended tutor lockout. | Fixes cross-role/admin leakage on `/bookings` and `/transactions`; hides Tutor-only ticket categories in `Learner Mode`; adds `VerifiedTutorProfileAccount` (`tutor_profiles.verification_status in ('verified', 'suspended')`, independent of `active_role` and `profiles.is_tutor`) strictly for `/account/settings` payout-account management & `X2` refund continuity while rejecting unverified learners (`403`) and keeping suspended tutors blocked from Postpaid selection on new classes; distinguishes suspended-tutor lockouts. | **PASS** |
| **III. Credential, PII & Secrets Protection** | Private storage (`public = false`) via short-lived signed URLs; contact privacy/revocation; zero secrets in Git. | Fault-isolates `create_signed_evidence_url`; revokes/unlocks contacts deterministically across `accept_late_reinstatement` & cancellations; scrubs `+84`/formatted phones & 12-digit CCCDs before Gemini/PNG in `UC-25`; protects Admin `internal_note` from participant reads. | **PASS** |
| **IV. Financial Consistency & Class Insurance** | Exact Vision fee/pilot/insurance formulas; immutable `payment_ledger`; separated routine deposit vs arbitrated refunds. | Single PostgreSQL ICT clock for `[2026-12-01, 2027-02-01)` pilot quotes/commits; `Decimal` SePay parsing + `UTC+7` timestamp normalization; duplicate-safe `assigned` protection; unblocked Prepaid `UC-19` estimator + `pre_start -> in_coverage` arbitration promotion; end-to-end `FR-018` payout accounts. | **PASS** |
| **V. Deterministic Assignment & Schedule Sync** | Atomic contention-safe selection/assignment; reserve `Pending` preservation; `UC-17a`/`UC-11` schedule sync. | `select_tuition_candidate` atomically creates `class_engagements`; `deadline_sweep` syncs `closed_unselected` and skips `prepaid_fixed` reminders; `22-A5` reopen & `reinstate_with_learner_consent` synchronize `tuition_requests` & `class_applications`; `UC-11` projects `flexible` & `prepaid_fixed` lessons. | **PASS** |
| **VI. Bounded AI Assistance** | Server-only Gemini calls; schema-validated outputs; human override; graceful degradation. | `UC-25` defaults `gemini-3.6-flash` + `0.25` temperature; `UC-24` updates `UC-16` policy catalogue, hardens spoof-resistant rate limiting, raises synthesis budget to `768` tokens, pushes PostgREST filters, and fixes widget Enter/area/retry/support UX. | **PASS** |
| **VII. Test-Driven Verification & DoD** | Automated tests for BE/FE/DB, PR review workflow, `Author | Reviewer | Editor` metadata, clean English Markdown. | Adds non-interactive ESLint, 7 Vitest Insurance UI component suites, backend unit/contract tests, PGlite Migration `1`–`17` replay verification, and Playwright zero-red-`'N'` check; all artifacts carry attribution metadata. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/006-pa5-integration-stabilization/
├── spec.md                      # Clarified Wave 006 specification (US1–US8, FR-001–FR-025)
├── plan.md                      # This implementation plan
├── research.md                  # Phase 0 architectural decisions & rationales (R1–R7)
├── data-model.md                # Phase 1 Migration #17 schema, RLS, indexes & RPC specifications
├── quickstart.md                # Phase 1 runnable DB, Backend, Frontend & Playwright verification guide
├── checklists/
│   └── requirements.md          # Validated 16/16 Spec Quality Checklist
└── contracts/
    ├── api-contracts.md         # FastAPI REST, Auth dependency, Sandbox & SePay webhook contracts
    └── ui-contracts.md          # Next.js 15 route, DTO, HTML hierarchy & Vietnamese UI contracts
```

### Source Code & Exact File Targets (workspace root: `src/`, plus `../docs/policies/`)

```text
../docs/policies/
└── learner-public-policy-catalogue.md           [MODIFY: sync UC-16 Admin-only candidate selection with backend copy]

supabase/
├── migrations/
│   ├── ... (Migrations 1–16: STRICTLY UNMODIFIED)
│   ├── 20261206120000_pa5_integration_stabilization.sql [NEW: Migration #17 — atomic select_tuition_candidate -> class_engagements, tutor_payout_accounts active/review columns + RPCs, schedule_reports status GRANT, guard_insurance_claim_pre_decision & record_arbitration_decision fixes, 22-A5 reopen & resolve_payment_exception fixes, ticket_supplements table + RLS + supplement_support_ticket RPC, Wave 007 email_notifications columns/constraint & complete_manual_disbursement tutor_id return, get_payment_pilot_clock RPC, tutor_credentials RLS & dismiss_tutor_suspension_referral dedup fix, 4 composite indexes]
│   └── README.md                                [MODIFY: register Migration #17 in canonical execution order]
└── tests/
    ├── rls_x2_audit.test.mjs                    [MODIFY: add Migration #17 to MIGRATION_FILES; verify 6-role matrix across 27 tables incl. ticket_supplements, column-level SELECT on arbitration_decisions/deposit_refunds, and suspended-tutor payout-account continuity]
    └── pa5_migration_17.test.mjs                [NEW: PGlite replay & RPC assertions for Migration #17]

backend/
├── main.py                                      [MODIFY: mount new tutor/admin payout-account routes if in dedicated router]
├── data/
│   └── learner-public-policy-catalogue.md       [MODIFY L43: state Admin selects candidates in UC-16 while Learners track read-only]
├── dependencies/
│   └── auth.py                                  [MODIFY: add VerifiedTutorProfileAccount querying tutor_profiles directly for verification_status in ('verified', 'suspended') independent of active_role/is_tutor for /account/settings payout accounts]
├── schemas/
│   └── insurance.py                             [MODIFY L35-40: relax weekly_weekdays uniqueness when weekly_slots provided; add PayoutAccountUpsertRequest, PayoutAccountReviewRequest, SandboxSimulateRequest]
├── routers/
│   ├── bookings.py                              [MODIFY L63-75, L95-97, L234, L241-246, L298: omit explicit "status": "submitted"; strip "(17a-A6)" code; allow non-overlapping multi-slot flexible schedules fitting posted windows; require recruitment_paused_at IS NOT NULL for paused_reopen_items; scope schedule_reports & support_tickets to owned engagement_ids / active role]
│   ├── transactions.py                          [MODIFY L104-121, L178, L191-193, L584-588: scope obligations/deposit_refunds/payouts in GET /api/transactions to caller's engagement_ids/decision_ids; fix type=refund filter; include existing_id in 409 JSON body on duplicate insurance claim; align GET /plans with get_payment_pilot_clock() & is_active=true payout accounts]
│   ├── payments.py                              [MODIFY L50-63, L90-98, L177, L251-289, L369-371: strip "FR-018:" tag & filter is_active=true; clean POSTPAID_DEPOSIT_VND import; validate {provider}=="sepay"; reuse session only if open & unexpired; return {"success": True, ...} on webhook; preserve paid/assigned state on duplicate exception; ADD POST /api/payments/sessions/{session_id}/sandbox-simulate (timely/late/underpaid/duplicate, blocked in prod or mode!="sandbox")]
│   ├── support.py                               [MODIFY L141-186: persist supplement via supplement_support_ticket RPC with operation_id dedup & awaiting_evidence -> under_review; return supplements array on GET /api/support/tickets/{id}]
│   ├── admin_disputes.py                        [MODIFY: forward internal_note & admin_contact_record to record_arbitration_decision and internal_note to review_deposit_refund; return supplements on GET /api/admin/disputes/{id}; ADD GET /api/admin/payout-accounts & POST /api/admin/payout-accounts/{id}/review]
│   ├── payout_accounts.py                       [NEW (or in routers/tutors.py): GET / POST / DELETE /api/tutors/me/payout-accounts under VerifiedTutorProfileAccount]
│   ├── tutor_cv.py                              [MODIFY: clean Vietnamese 503 guidance when SUPABASE_SERVICE_ROLE_KEY is missing]
│   └── ai_assistant.py                          [MODIFY L38-40: harden AssistantRateLimiter against spoofed X-Forwarded-For + prune expired buckets]
├── services/
│   ├── privileged_supabase.py                   [MODIFY L22-26, L51-79: fault-isolate create_signed_evidence_url with try/except warning + None return]
│   ├── notifications.py                         [MODIFY L55-107: fault-isolate enqueue_notification with try/except warning + None return]
│   ├── payment_provider.py                      [MODIFY L85, L93, L99-105, L125, L196: attach ZoneInfo("Asia/Ho_Chi_Minh") to naive transactionDate; regex-extract TB[A-F0-9]{14}; ignore transferType != "in"; parse amounts via Decimal; add Vietnam bank BIN dictionary; clean up VIETQR_API_BASE_URL]
│   ├── deadline_sweep.py                        [MODIFY L111-161, L233-253, L255-281: set expired candidate class_applications to closed_unselected; exclude prepaid + fixed from schedule_report_overdue]
│   ├── tutor_profiles.py                        [MODIFY L621-650: read display names from public.profiles for Admin callers so suspended tutors & non-tutor admins retain names]
│   ├── tutor_schedule.py                        [MODIFY L152, L187-208, L244-289: replace "arrange_later" with "flexible"; project prepaid_fixed recurring lessons from request_availability_slots; handle null official_start_date cleanly]
│   ├── gemini_cv.py                             [MODIFY L33-40: add DEFAULT_GEMINI_CV_MODEL = "gemini-3.6-flash" fallback; lower temperature to 0.25]
│   ├── tutor_cv.py                              [MODIFY L33-40: reuse VN_PHONE_RE, EMAIL_RE, CCCD_12_RE from ai_guardrails.py in _strip_pii(); normalize whitespace & skip boilerplate "Chưa khai báo kinh nghiệm giảng dạy." curation]
│   ├── ai_assistant.py                          [MODIFY: bump policy synthesis max_output_tokens to 768 + strip markdown fences]
│   ├── ai_guardrails.py                         [REUSE / VERIFY shared PII regexes & synthesis output verifier]
│   └── mcp_assistant_tools.py                   [MODIFY L190-207: push PostgREST filters for approved_applicant_group / subject / grade instead of blind 5,000-row scan]
└── tests/
    └── test_*.py                                [EXTEND / ADD unit & contract suites for all Wave 006 backend fixes]

frontend/
├── package.json                                 [MODIFY: ensure non-interactive eslint & @electric-sql/pglite devDependencies]
├── .eslintrc.json                               [NEW (or eslint.config.mjs): non-interactive Next.js ESLint configuration]
└── src/
    ├── app/
    │   ├── icon.svg                             [NEW: valid TutorBridge site icon eliminating /favicon.ico 404]
    │   ├── globals.css                          [MODIFY: define --surface-muted: var(--soft);]
    │   ├── admin/page.tsx                       [MODIFY L22: replace nested <main> with <div>]
    │   ├── tutors/schedule/page.tsx             [MODIFY L9: replace nested <main> with <div>]
    │   ├── account/settings/page.tsx            [MODIFY: add FR-018 single-active Tutor Payout Bank Account management card for both profile.is_tutor === true and suspended Tutors via getVerificationStatus() with contextual refund note]
    │   ├── support/new/page.tsx                 [MODIFY: support engagement_id/category query aliases & safe finite number parsing]
    │   └── tutor/ai-cv/page.tsx                 [MODIFY L95-103, L136-163, L235: fix stale savedCvs.length closure, remove fake "Nguyễn Minh Anh" badge when unconfigured, distinguish suspended tutor status]
    ├── context/
    │   └── AuthContext.tsx                      [MODIFY L507, L594, L627, L631, L639: remove raw console.error calls on handled errors]
    ├── lib/
    │   ├── apiClient.ts                         [MODIFY L156-162: preserve outcome_unknown for write timeouts/5xx while surfacing clear server/503 detail on GET failures + extract existing_id on 409]
    │   └── insuranceStatus.ts                   [MODIFY: map all payment_exception_dispositions statuses]
    └── components/
        ├── navigation/
        │   ├── navigation.ts                    [MODIFY L4-5: remove /messages from learner & tutor nav until UC-20]
        │   └── Header.tsx                       [MODIFY L102-104, L182: highlight default /admin tab when view omitted; distinguish suspended-tutor restriction notice]
        ├── ui/
        │   ├── Accordion.tsx                    [MODIFY L24-35: replace <div> inside <button> with <span>]
        │   └── Dialog.tsx                       [MODIFY L25-39: add client-mounted / typeof document guard for createPortal]
        ├── applications/
        │   └── MyApplicationsList.tsx           [MODIFY L59-65, L357-365: add fallback button calling POST /api/transactions/from-application/{id} when selected has no engagement_id]
        ├── transactions/
        │   ├── FeePlanSelector.tsx              [MODIFY L216-250: fix invalid HTML nesting (no <div>/<p> inside <label>)]
        │   ├── VietQrPaymentView.tsx            [MODIFY: clean paid receipt on mount/refresh, initial secondsLeft without 00:00 flash, 5s auto-poll, "Tạo mã QR mới" with fresh operation_id, non-prod sandbox simulation controls]
        │   ├── InsuranceEstimatorView.tsx       [MODIFY: add declared_start_date when sessions > 0, live POST /insurance/estimate preview, reason textarea, optional PrivateEvidenceUploader, skip stop_date when sessions === 0]
        │   ├── TransactionListView.tsx          [MODIFY L254: update stale pre-UC-16 copy]
        │   └── TutorAccessGuard.tsx             [MODIFY L31: link to /verification-status]
        ├── bookings/
        │   ├── ScheduleReportForm.tsx           [MODIFY: support non-overlapping multi-slot flexible schedules when available weekdays < sessions_per_week; slot.day_of_week fallback L504; back-links L431 & L515 -> /tutors/schedule]
        │   └── ReopenRecruitmentCard.tsx        [MODIFY L84: update stale pre-UC-16 copy]
        ├── support/
        │   ├── TicketFormStepper.tsx            [MODIFY: hide Tutor-only categories in Learner Mode; navigate directly to /transactions/{id}/insurance when Tutor selects "Hoàn phí bảo hiểm 30 ngày"; engagement dropdown loaded from /api/bookings/overview]
        │   └── TicketDetailView.tsx             [MODIFY: render persisted ticket supplements chronologically]
        ├── admin/disputes/
        │   ├── AdminDisputeQueue.tsx            [MODIFY L200-231, L275, L320-321: remove dead verification stub tab & invalid schedule_change filter; map payment_exception statuses; ADD Tutor Payout Account verification sub-tab/panel inside Giao dịch (/admin?view=transactions)]
        │   ├── AdminDisputeDetail.tsx           [MODIFY L58-64, L100-105, L179-182, L338, L411, L471, L675-679, L809: exact backend action enums + learner_reopen_consent / learner_reinstatement_consent checkboxes, approved_refund_vnd: 0 fallback, canonical DTO fields, remove duplicate submit-action]
        │   └── ManualPayoutModal.tsx            [MODIFY L114: remove duplicate submit-action class]
        ├── tutors/
        │   └── TutorScheduleCalendar.tsx        [MODIFY L43: recognize "flexible" + legacy "arrange_later"]
        ├── classes/
        │   └── PublicClassDetail.tsx            [MODIFY L478, L543: suspended-tutor messaging & UC-16 Admin-selection copy]
        ├── ai/
        │   └── TutorSearchAssistantWidget.tsx   [MODIFY L158, L313-327, L393: guard Enter while sending, show "Bỏ lọc khu vực" when area_ambiguous, clean input on Retry, safe Guest/Learner support handoff]
        └── __tests__/                           [NEW / EXTEND Vitest suites for AdminDisputeDetail, InsuranceEstimatorView, VietQrPaymentView, FeePlanSelector, TicketFormStepper, ScheduleReportForm, MyApplicationsList]
```

**Structure Decision**: Retains the existing decoupled three-directory workspace layout under `src/` (`supabase/`, `backend/`, `frontend/`) plus shared policy documentation under `../docs/policies/`, introducing only one forward-only SQL migration (#17), one focused payout-account router module (or sub-router), one site icon asset, non-interactive ESLint configuration, and automated regression test files.

---

## Implementation Workstreams (for `/speckit-tasks`)

1. **Workstream 1 — Database Foundation (Migration #17 & PGlite Verification)**: Author `20261206120000_pa5_integration_stabilization.sql`, update `src/supabase/migrations/README.md`, and verify full `1`–`17` replay + RPC/RLS edge cases in `@electric-sql/pglite`.
2. **Workstream 2 — Backend Resilience, Financial/SePay, Payout Accounts & Support/Arbitration**: Fault-isolate `privileged_supabase.py` & `notifications.py`; harden `payments.py`, `payment_provider.py`, `transactions.py`, `bookings.py`, `support.py`, `admin_disputes.py`, `deadline_sweep.py`, and `payout_accounts.py` + backend unit/contract tests.
3. **Workstream 3 — Backend Cross-Module Tutor & AI Hardening (`UC-09.2`, `UC-11`, `UC-24`, `UC-25`)**: Update `tutor_profiles.py`, `tutor_schedule.py`, `gemini_cv.py`, `tutor_cv.py`, `ai_assistant.py`, `mcp_assistant_tools.py`, and synced `learner-public-policy-catalogue.md` + backend AI/schedule/suspension tests.
4. **Workstream 4 — Frontend Dev-Overlay Hygiene, Insurance/Admin Contracts & Cross-Module UI**: Configure ESLint; eliminate all red `'N'` triggers & `/messages` `404`; update `apiClient.ts`, `MyApplicationsList`, `/account/settings` + `/admin?view=transactions` payout-account UI, `VietQrPaymentView`, `InsuranceEstimatorView`, `TicketFormStepper`, `TicketDetailView`, `AdminDisputeDetail`, `ScheduleReportForm`, `TutorScheduleCalendar`, `TutorSearchAssistantWidget`, `ai-cv/page.tsx`, and shared copy/tokens.
5. **Workstream 5 — Vitest Insurance Component Suites & Live Playwright Zero-Overlay Verification**: Add Vitest component/contract tests across all 7 Managing/Insurance components and run full lint + typecheck + unit/component + PGlite + build + live Playwright `next dev --turbo` verification per [quickstart.md](quickstart.md).

---

## Complexity Tracking

No Constitution violations or architectural exceptions exist in Wave 006. Every change reinforces existing X1/X2 database boundaries, User-JWT RLS isolation, deterministic financial accounting, and bounded server-side AI guardrails.
