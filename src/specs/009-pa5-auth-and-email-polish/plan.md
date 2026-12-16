# Implementation Plan: PA5 Auth Error Localization & X5 Email Delivery Hardening

**Branch**: `feat/pa5-email-polish` | **Date**: 2026-12-16 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `src/specs/009-pa5-auth-and-email-polish/spec.md`

## Summary

Harden and polish TutorBridge's authentication error localization and X5 transactional email/notification delivery without introducing new database migrations:
1. **Frontend Auth (`authErrors.ts`, `AuthContext.tsx`, `register`, `verify`, `forgot-password`, `vitest.config.mts`)**: Enforce strict precedence error mapping (network/server/rate-limit/structured codes before substring fallbacks), add structured `existingAccount` & `retryable` flags to `AuthContext` results, catch Supabase silent zero-identity duplicate sign-up, fix `forgot-password` transient retry vs anti-enumeration neutral UX (UC-04 2a/2b), fix `verify` email priority/placeholder/double-click lock, and include `src/lib/**/__tests__/*.test.ts` in Vitest.
2. **Backend X5 Notifications (`notifications.py`, `class_match_notifications.py`, `tuition_requests.py`, `classes.py`, `reviews.py`, `internal_jobs.py`, `.env.example`)**: Eliminate duplicated dynamic details in minimalist left-aligned HTML emails, upgrade HTML markup for cross-client mobile/Outlook safety (`<head>`, viewport, `<td>` padding/borders, word wrapping, `<br>` newlines), add `ssl.create_default_context()` TLS validation + RFC 5322 `Date`/`Message-ID` + strict recipient validation + empty `EMAIL_FROM` fallback, refactor `notify_matching_tutors` into a 2-phase broadcast (all in-app + outbox rows first, then up to 10 confirmed email deliveries reusing `db_client` and skipping `disabled` mode), wire `is_background_sweep_disabled()` to all remaining single-recipient `deliver_now=False` routes (`candidate_selected`, `tuition_request_closed_tutor`, `direct_booking_accepted`, `direct_booking_declined`), fix `reviews.py` `tutor_review_updated` UUID generation (`uuid5`), harden `internal_jobs.py` `verify_cron_secret` with `VERCEL_ENV`, and enforce `_sanitize_relative_href()` + `quote()` across all dynamic notification routes.
3. **Official PA5 Documentation**: Update `docs/analysis-and-design/architecture/architecture_deployment.md` (and `.env.example`) cleanly with zero tool/Spec Kit/PR/branch/SHA leaks.

## Technical Context

**Language/Version**: TypeScript 5.6 (Next.js 15.5.29 / React 19), Python 3.12+ (FastAPI / httpx / smtplib)
**Primary Dependencies**: `@supabase/supabase-js`, `vitest`, `react-hook-form`, `zod`, `fastapi`, `httpx`, Python stdlib (`ssl`, `email.message`, `email.utils`, `html`, `uuid`)
**Storage**: Existing Supabase PostgreSQL schema (`27` immutable SQL migrations — **0 new migrations**)
**Testing**: Backend `unittest` (`src/backend/tests/test_*.py`), Frontend `npm run lint`, `npm run test:unit`, `npx vitest run` (all `src/components/**` + `src/lib/**`), `npm run build` (`next build`)
**Target Platform**: Vercel Serverless (`tutorbridge-web` & `tutorbridge-api`) + Supabase Cloud (`tutorbridge-pa3-dev`)
**Performance Goals**: Broadcast class-match notifications persist 100% of in-app alerts & outbox rows before any outbound SMTP/Resend network call, reuse `db_client` across status updates, and short-circuit immediately when `EMAIL_PROVIDER=disabled`.
**Constraints**: Zero database schema changes; zero regressions to DEC-02 learner/tutor fee isolation or NFR-11 chat privacy; zero raw English auth errors exposed to users; zero `"Spec Kit"`/PR/branch/SHA references inside official `docs/`.

## Constitution Check

*GATE: Must pass before Phase 0 research and re-check after Phase 1 design.*

| Principle | Compliance Check | Status |
|---|---|---|
| **I. Decoupled Multi-Tier Architecture** | Frontend handles UI state & Supabase Auth error display only; Backend handles X5 notification orchestration, SMTP/Resend transport, and cron verification; no service-role keys exposed to client. | PASS |
| **II. RBAC & Dual-Role Context Isolation** | Preserves `target_area` (`learner`/`tutor`/`account`) and DEC-02 isolation across all 28 notification templates; zero fee/deposit wording leaks to learners. | PASS |
| **III. Credential, PII & Secrets Protection** | Enforces SMTP TLS certificate & hostname validation (`ssl.create_default_context()`), rejects malformed multi-recipient/CRLF email addresses, hardens `verify_cron_secret` with `VERCEL_ENV`, preserves anti-enumeration on forgot-password/sign-in, keeps `.env` untracked and updates `.env.example` only. | PASS |
| **IV. Financial Consistency & Escrow** | No financial formula or ledger mutations; keeps payment receipt & payout notifications concise and linked to `/transactions`. | PASS |
| **V. Deterministic Assignment & Notification Sync** | Ensures time-sensitive assignment notifications (`candidate_selected`, `direct_booking_accepted/declined`, `direct_booking_invite`, `class_match_alert`) persist in-app alerts before outbound email attempts and trigger immediate delivery on Vercel Serverless. | PASS |
| **VI. Bounded AI Assistance** | No AI prompt/model changes. | PASS |
| **VII. Test-Driven Verification & Peer Review** | Fixes Vitest discovery gap (`vitest.config.mts`) so all new auth helper & page tests run automatically; expands backend unit tests for every review/QC finding; zero direct commits to `main`. | PASS |

## Project Structure

### Documentation (this feature)

```text
src/specs/009-pa5-auth-and-email-polish/
├── spec.md
├── plan.md
├── research.md
├── quickstart.md
├── checklists/
│   └── requirements.md
├── contracts/
│   └── auth-and-email-contracts.md
└── tasks.md
```

### Source Code Touch Points

```text
src/frontend/
├── vitest.config.mts
├── src/lib/authErrors.ts
├── src/lib/__tests__/authErrors.test.ts
├── src/context/AuthContext.tsx
├── src/app/(auth)/register/page.tsx
├── src/app/(auth)/verify/page.tsx
├── src/app/(auth)/forgot-password/page.tsx
└── src/components/auth/__tests__/AuthFlows.test.tsx  (new page-level tests for forgot-password, verify, register)

src/backend/
├── .env.example
├── routers/internal_jobs.py
├── routers/tuition_requests.py
├── services/classes.py
├── services/class_match_notifications.py
├── services/notifications.py
├── services/reviews.py
└── tests/
    ├── test_notifications.py
    ├── test_insurance_review_security.py
    └── test_tutor_reviews.py

docs/
└── analysis-and-design/architecture/architecture_deployment.md
```

## Phase Breakdown

- **Phase 1 — Frontend Auth Error & Flow Hardening (`US1`, `US4`)**: Refactor `authErrors.ts` with strict precedence + `isRetryableAuthError()`, update `AuthContext.tsx` (`existingAccount`, `retryable`, `identities: []` detection, clean `pendingEmail` lifecycle), update `forgot-password/page.tsx`, `register/page.tsx`, `verify/page.tsx` (fresh email priority, no production demo email, resend in-flight lock), update `vitest.config.mts`, add comprehensive unit & page tests.
- **Phase 2 — Backend X5 HTML & Security Hardening (`US2`, `US4`)**: De-duplicate HTML body vs `meta_block`, harden HTML layout (`<head>`, viewport, `<td>` padding/borders, wrapping, `<br>`), enforce `ssl.create_default_context()` on SMTP, add RFC 5322 `Date`/`Message-ID`, reject commas/CRLF in `recipient_email`, safe `EMAIL_FROM` fallback, `_sanitize_relative_href()` + `quote()` for all dynamic IDs, `uuid5` for `reviews.py` `tutor_review_updated`, and `VERCEL_ENV` fail-closed check in `internal_jobs.py`.
- **Phase 3 — Backend Serverless Two-Phase Immediate Delivery (`US3`)**: Pass `db_client` into `deliver_notification_row()`, short-circuit `EMAIL_PROVIDER=disabled` without wasted renders/PATCHes, refactor `notify_matching_tutors` into 2 phases (Phase 1 persist all in-app + email outbox rows; Phase 2 attempt immediate delivery for up to 10 newly queued confirmed email outbox records with bounded concurrency/reuse), and wire `is_background_sweep_disabled()` to `candidate_selected`, `tuition_request_closed_tutor`, `direct_booking_accepted`, and `direct_booking_declined`.
- **Phase 4 — Official Docs, Verification & Convergence (`US4`)**: Update `src/backend/.env.example` and `docs/analysis-and-design/architecture/architecture_deployment.md` cleanly, run full backend + frontend + build verification suites, and converge to zero findings.

## Complexity Tracking

No Constitution violations or new architectural tiers introduced.
