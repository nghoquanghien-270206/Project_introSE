# Tasks: PA5 Auth Error Localization & X5 Email Delivery Hardening

**Input**: Design documents from `src/specs/009-pa5-auth-and-email-polish/`
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `research.md`, `contracts/auth-and-email-contracts.md`, `quickstart.md`

**Tests**: Unit and component tests are explicitly required by FR-014 and SC-001..SC-004.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Maps task to User Story (`US1`, `US2`, `US3`, `US4`)
- Exact repository file paths included for every task

---

## Phase 1: Setup & Test Discovery Foundation

**Purpose**: Ensure frontend test runner discovers all auth utility and page test suites before implementing fixes.

- [X] T001 [US4] Add `"src/lib/**/__tests__/*.test.ts"` to `test.include` in `src/frontend/vitest.config.mts` so `npx vitest run` automatically executes auth error helper unit tests alongside component tests.

---

## Phase 2: User Story 1 — Accurate Vietnamese Auth Feedback & Safe Recovery Flows (Priority: P1) 🎯 MVP

**Goal**: Eliminate every auth error misclassification, raw English leak, ignored forgot-password failure, silent duplicate sign-up dead-end, and stale verification email target.

**Independent Test**: Run `npx vitest run src/lib/__tests__/authErrors.test.ts src/components/auth/__tests__/AuthFlows.test.tsx src/components/auth/__tests__/AuthContext.dedupe.test.tsx`.

### Implementation for User Story 1

- [X] T002 [US1] Refactor `src/frontend/src/lib/authErrors.ts` to enforce strict error precedence (network/timeout/5xx -> rate limit 429 -> exact GoTrue error codes -> bounded substring patterns -> neutral action fallback), add `isRetryableAuthError()`, remove unsafe bare `"otp"`/`"identit"`/`"tồn tại"` matches, handle `session_expired`/`invalid_jwt`/`refresh_token_*`/`status === 0`/`408`/`weak_password` (HIBP/policy), and prevent `user_not_found` enumeration on `sign_in` and `request_password_reset`.
- [X] T003 [US1] Update `src/frontend/src/context/AuthContext.tsx` to return structured `existingAccount?: boolean` from `signUp` (including detecting silent duplicate `data.user.identities.length === 0`), return structured `retryable?: boolean` from `requestPasswordReset`, initialize `pendingEmail` to `""` when `isSupabaseConfigured` is true, sync `sessionStorage["tb_pending_email"]` inside `setPendingEmail`, and only set `pendingEmail` on valid registration/unverified-login transitions.
- [X] T004 [P] [US1] Update `src/frontend/src/app/(auth)/forgot-password/page.tsx` to inspect `requestPasswordReset()` result: keep the form visible and display `serverError` when `!res.success && res.retryable` (UC-04 branch 2a), while keeping neutral anti-enumeration `setSubmitted(true)` for non-retryable outcomes (UC-04 branch 2b).
- [X] T005 [P] [US1] Update `src/frontend/src/app/(auth)/register/page.tsx` to branch existing-account banner cleanly on `res.existingAccount || isExistingAccountError(res.error)` without matching negated Vietnamese text, and clear stale `serverError`/`existingAccount` before starting Google OAuth.
- [X] T006 [P] [US1] Update `src/frontend/src/app/(auth)/verify/page.tsx` to resolve target email in priority order `searchParams.get("email")` -> fresh `pendingEmail` -> `sessionStorage["tb_pending_email"]` (with `"learner@example.test"` fallback restricted strictly to unconfigured local demo mode), and guard `"Gửi lại mã xác minh"` with an in-flight `resending` lock to prevent double-click 429 errors.

### Tests for User Story 1

- [X] T007 [P] [US1] Expand `src/frontend/src/lib/__tests__/authErrors.test.ts` to verify all precedence cases (`otp_disabled` / `"Signups not allowed for otp"`, invalid email containing `"otp"` e.g. `info@hotpot.vn`, `status: 500` with `"OTP"`, `session_expired`, `status: 0` `AuthRetryableFetchError`, `408` timeout, `identity_not_found`, `"không tồn tại"`, `weak_password` HIBP message, `isRetryableAuthError()`, and zero `user_not_found` enumeration on `sign_in`/`request_password_reset`).
- [X] T008 [P] [US1] Create `src/frontend/src/components/auth/__tests__/AuthFlows.test.tsx` testing: (a) `ForgotPasswordPage` retains form and displays Vietnamese retry error on `429`/`503` (`retryable: true`) while showing neutral confirmation on non-retryable missing email; (b) `RegisterPage` displays existing-account banner when `signUp` returns `{ success: false, existingAccount: true }`; (c) `VerifyPage` prioritizes fresh `pendingEmail` over stale `sessionStorage["tb_pending_email"]` and locks double-clicks on resend.

---

## Phase 3: User Story 2 — Clean Minimalist Left-Aligned HTML Emails Without Duplication (Priority: P1)

**Goal**: Render clean, cross-client-safe minimalist left-aligned HTML emails with single-occurrence dynamic details, strict TLS, RFC 5322 headers, and safe URL/recipient sanitization.

**Independent Test**: Run `.\.venv\Scripts\python.exe -m unittest tests.test_notifications -v` verifying single-occurrence dynamic metadata, cross-client HTML structure, XSS escaping, TLS context, RFC headers, and URL sanitization.

### Implementation for User Story 2

- [X] T009 [US2] Refactor `src/backend/services/notifications.py` (`_email_presentation_meta`, `render_html_body`, `_sanitize_relative_href`, `build_notification_content`) so HTML emails use concise intro copy that never duplicates dynamic values (`rejection_feedback`, `suspended_reason`, `action_time_label`, `decline_reason`, `weekly_slots`) already rendered in `meta_block`, include `<head>` UTF-8 + mobile viewport metadata, move borders/padding/backgrounds from `<table>`/`<div>` to mail-client-safe `<td>` cells, add `overflow-wrap:anywhere;word-break:break-word` and `\n` -> `<br>`, apply shared `_sanitize_relative_href()` blocking `//` and `/\`, and percent-encode `eng_id` and `prof_id` with `quote(..., safe="")`.
- [X] T010 [US2] Harden outbound email transport in `src/backend/services/notifications.py` (`resolve_confirmed_account_email`, `enqueue_notification`, `deliver_notification_row`): enforce `ssl.create_default_context()` on `smtplib.SMTP_SSL` and `smtp.starttls()`, add RFC 5322 `Date` and `Message-ID` headers, reject/abandon malformed recipient emails containing commas/semicolons/whitespace/CR/LF, fix blank `EMAIL_FROM` fallback, remove dead local `provider` variable in `enqueue_notification`, reuse optional `db_client` in `deliver_notification_row`, early-return without wasted renders or extra PATCHes when `EMAIL_PROVIDER == "disabled"`, and log warnings on non-2xx status PATCH responses.

---

## Phase 4: User Story 3 — Reliable Serverless Two-Phase Immediate Email Delivery (Priority: P1)

**Goal**: Ensure serverless mode (`DISABLE_BACKGROUND_SWEEP=true`) delivers time-sensitive transactional emails immediately without losing in-app notifications or wasting broadcast quota on in-app-only tutors.

**Independent Test**: Run `.\.venv\Scripts\python.exe -m unittest tests.test_notifications tests.test_direct_tutor_registration tests.test_tuition_requests -v`.

### Implementation for User Story 3

- [X] T011 [US3] Refactor `notify_matching_tutors` in `src/backend/services/class_match_notifications.py` into two phases: Phase 1 persists 100% of in-app bell and email outbox rows (`deliver_now=False`) via shared `db_client` and collects only newly created `email_notifications` rows (`recipient_email` present and `status == "pending"`); Phase 2 (only when `is_background_sweep_disabled()` and `EMAIL_PROVIDER != "disabled"`) delivers up to `IMMEDIATE_BROADCAST_DELIVERY_CAP` (10) collected email rows using bounded concurrency (`asyncio.Semaphore(5)`) and shared `db_client` so in-app-only tutors never consume email quota and slow SMTP never drops in-app alerts.
- [X] T012 [P] [US3] Wire `deliver_now=is_background_sweep_disabled()` into `candidate_selected` and `tuition_request_closed_tutor` in `src/backend/routers/tuition_requests.py`.
- [X] T013 [P] [US3] Wire `deliver_now=is_background_sweep_disabled()` into `direct_booking_accepted` and `direct_booking_declined` in `src/backend/services/classes.py`.

---

## Phase 5: User Story 4 — Security, Data Integrity & Operational Documentation (Priority: P2)

**Goal**: Fix PostgreSQL UUID bug on review updates, harden cron secret verification for Vercel Production, document serverless email configuration/cron dispatch cleanly, and verify all automated suites.

**Independent Test**: Run full backend `unittest` + frontend `lint`, `test:unit`, `vitest run`, `next build`.

### Implementation for User Story 4

- [X] T014 [P] [US4] Fix `tutor_review_updated` in `src/backend/services/reviews.py` to generate a deterministic valid UUID via `str(uuid5(NAMESPACE_URL, f"tutor_review_updated:{result['id']}:{result.get('updated_at', '')}"))` for `source_event_id`.
- [X] T015 [P] [US4] Harden `verify_cron_secret` in `src/backend/routers/internal_jobs.py` to fail closed (HTTP 503) whenever `APP_ENV in {"production", "staging"}` OR `VERCEL_ENV == "production"` and `CRON_SECRET` is missing or `"dev-cron-secret"`.
- [X] T016 [P] [US4] Document `DISABLE_BACKGROUND_SWEEP` in `src/backend/.env.example` and update `docs/analysis-and-design/architecture/architecture_deployment.md` to accurately reflect live X5 SMTP/Resend HTML delivery, serverless immediate delivery (`DISABLE_BACKGROUND_SWEEP=true`), and external cron dispatch via `POST /api/internal/jobs/notifications-dispatch` (strictly keeping official `docs/` free of tool names, PR numbers, branch names, or commit SHAs).

### Tests for User Stories 2, 3 & 4

- [X] T017 [P] [US2] Expand `src/backend/tests/test_notifications.py` to verify: (a) dynamic metadata (`decline_reason`, `rejection_feedback`, `suspended_reason`, `action_time_label`, `weekly_slots`) appears exactly once in rendered HTML while remaining complete in plain text and in-app bell; (b) cross-client HTML includes UTF-8/viewport metadata, `<br>` newlines, word wrapping, and safe URL sanitization/percent-encoding (`//`, `/\`, `eng_id`, `prof_id`); (c) SMTP enforces `ssl.create_default_context()` and emits RFC 5322 `Date`/`Message-ID` headers; (d) malformed comma/CRLF `recipient_email` is abandoned immediately; (e) `EMAIL_PROVIDER=disabled` early-returns without extra PATCH calls.
- [X] T018 [P] [US3] Expand `src/backend/tests/test_notifications.py` to verify two-phase `notify_matching_tutors`: (a) 10 matched tutors without confirmed email + 11th tutor with confirmed email produces 11 in-app alerts and 1 immediate email delivery; (b) 11 matched tutors all with confirmed email produces 11 in-app alerts, exactly 10 immediate deliveries, and 1 remaining `pending` record that transitions to `sent` after one `dispatch_pending_notifications()` cycle; (c) serverless immediate delivery flag on `candidate_selected`, `tuition_request_closed_tutor`, `direct_booking_accepted`, and `direct_booking_declined`.
- [X] T019 [P] [US4] Expand `src/backend/tests/test_tutor_reviews.py` and `src/backend/tests/test_insurance_review_security.py` to verify `tutor_review_updated` passes a valid `UUID` `source_event_id` and `verify_cron_secret` rejects `"dev-cron-secret"` when `VERCEL_ENV=production`.

---

## Phase 6: Final Verification & Convergence Gate

**Purpose**: Run every backend and frontend verification gate, confirm zero regressions, and run `/speckit-converge` until `0 findings`.

- [X] T020 Run full Backend `unittest` (`test_*.py`), Frontend `npm run lint`, `npm run test:unit`, `npx vitest run` (verifying `authErrors.test.ts` and `AuthFlows.test.tsx` execute and pass), Frontend `npx tsc --noEmit` check on all touched files, `npm run build`, and official `docs/` hygiene scan.
- [X] T021 Execute `/speckit-converge` against `spec.md`, `plan.md`, `tasks.md`, and `constitution.md` until `0 findings` (`✅ Converged`).

---

## Phase 7: Convergence — Peer Review Follow-Up Hardening

**Purpose**: Resolve all blocking and non-blocking findings from peer code review (docs hygiene, UTF-8 & preview cron secret hardening, 4xx GoTrue code precedence over network/rate-limit substring checks, `/verify` SSR hydration safety & same-tick ref lock, relative quickstart paths, and deployment schema counts).

- [X] T022 [P] [US4] Remove repo branch identifiers from `src/specs/009-pa5-auth-and-email-polish/{spec.md,plan.md,quickstart.md}`, replace Windows absolute paths in `quickstart.md` with relative `src/backend` / `src/frontend`, and sync migration/schema counts (`33` base tables, `5` views, `27` SQL migrations) in `docs/analysis-and-design/architecture/architecture_deployment.md`.
- [X] T023 [P] [US4] Update `verify_cron_secret` in `src/backend/routers/internal_jobs.py` to compare UTF-8 encoded bytes via `hmac.compare_digest` (returning HTTP 401 on non-ASCII inputs instead of HTTP 500) and fail closed (HTTP 503) for `VERCEL_ENV in {"production", "preview"}` and placeholder `"CHANGE_ME_CRON_SECRET"`; update `src/backend/.env.example` and add regression tests in `src/backend/tests/test_insurance_review_security.py`.
- [X] T024 [P] [US1] Tighten `isNetworkOrServerFailure` and `isRateLimitFailure` in `src/frontend/src/lib/authErrors.ts` so message-text transport/rate-limit heuristics never override explicit 4xx GoTrue error codes/statuses (e.g., `email_address_invalid` echoing `admin@network.vn`, `timeout@example.com`, `aborted@example.com`, or `rate-limit@example.com`), and expand `src/frontend/src/lib/__tests__/authErrors.test.ts`.
- [X] T025 [P] [US1] Make `src/frontend/src/app/(auth)/verify/page.tsx` hydration-safe by removing `sessionStorage` reads from `useState` initializer (keeping `sessionStorage` read/write inside `useEffect` wrapped in `try/catch`), adding a synchronous `useRef` guard in `handleResend` against same-tick double-clicks, and using `disabled:cursor-not-allowed` when disabled due to missing email vs `disabled:cursor-wait` when submitting; expand `src/frontend/src/components/auth/__tests__/AuthFlows.test.tsx`.
- [X] T026 Run full Backend `unittest`, Frontend `npm run lint`, `npm run test:unit`, `npx vitest run`, `npx tsc --noEmit` on touched files, `npm run build`, and recursive hygiene scan across both `src/specs/009-pa5-auth-and-email-polish/` and `docs/analysis-and-design/architecture/architecture_deployment.md`.
- [X] T027 Execute final read-only `/speckit-converge` check against `spec.md`, `plan.md`, `tasks.md`, `contracts/auth-and-email-contracts.md`, and `constitution.md` until `0 findings` (`✅ Converged`).

---

## Dependencies & Execution Order

- **Phase 1 (T001)** runs first so Vitest discovers all `src/lib/**/__tests__/*.test.ts` tests.
- **Phase 2 (T002–T008)** depends on T001; T004/T005/T006/T007/T008 can run in parallel after T002–T003.
- **Phase 3 (T009–T010)** and **Phase 4 (T011–T013)** can run in parallel with Phase 2; T011–T013 build on T010 (`db_client` forwarding & disabled early return).
- **Phase 5 (T014–T019)** tasks are mutually independent and run in parallel.
- **Phase 6 (T020–T021)** runs after T001–T019 complete.
