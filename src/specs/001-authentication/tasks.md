# Tasks: Authentication Foundation (QH-03)

**Feature**: `001-authentication` | **Scope**: QH-03 Data Foundation, Backend Identity Contract & Frontend Auth/Session  
**Feature Directory**: `src/specs/001-authentication`  
**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển  
**References**: [spec.md](spec.md), [plan.md](plan.md), [data-model.md](data-model.md), [contracts/auth-me.json](contracts/auth-me.json), [contracts/README.md](contracts/README.md), [quickstart.md](quickstart.md)

---

## Execution Status & Verification Tiers

- **Tier 1 (Local Mock Unit Tests)**: **COMPLETED** (`src/backend/tests/test_auth.py` — 12/12 tests PASS via `httpx.MockTransport`, expanded in PA4 to cover profile mutations, `avatar_url` scheme validation, and CORS hardening).
- **Tier 2 (Embedded PostgreSQL / Local Replay)**: **COMPLETED** (`20261116090000_create_account_profiles.sql` verified via embedded PostgreSQL for DDL, triggers, check constraints, and RLS).
- **Tier 3 (Remote Supabase Dev)**: **COMPLETED** (Remote dry-run, Auth migration `20261116090000_create_account_profiles.sql` applied on `tutorbridge-pa3-dev`, and live two-account verification across T010-T018).
- **Phase 5 (Downstream Handover)**: **COMPLETED** (T019-T021 integration contracts and usage guides published in [contracts/README.md](contracts/README.md)).
- **Phase 6 (Frontend UI & Session Management)**: **IN PROGRESS** (QH-04 / QH-05 UI, SSR middleware, and local unit/alignment tests completed; formal live end-to-end cloud acceptance report for `T028` remains **PENDING**).

---

## Dependencies & Phase Execution Flow

```text
[Phase 1: Design Reconciliation (COMPLETED)]
         |
         +---------------------------------------+
         |                                       |
         v                                       v
[Phase 2: Local Mock Tests]             [Phase 3a: Local Replay Migration]
  (FastAPI Unit Tests PASS)               (Embedded PostgreSQL PASS)
         |                                       |
         +-------------------+-------------------+
                             |
                             v
              [Phase 3b: Email Auth Configuration]
              [Phase 3c: Google OAuth Configuration (Parallel)]
                             |
                             v
              [Phase 3d: Remote db push --dry-run (COMPLETED)]
                             |
                             v
              [Phase 3e: Apply Migrations to Supabase Dev (COMPLETED)]
                             |
                             v
              [Phase 4: Live Two-Account Dev Verification (COMPLETED)]
              (Email OTP, Cross-Account RLS, Role Flags, SC-007)
                             |
                             v
              [Phase 5: Downstream Contract Handover (COMPLETED)]
              (profiles.id, CurrentAccount, Authenticated)
                             |
                             v
              [Phase 6: Next.js UI & Session Management (QH-04 / QH-05)]
```

---

## Phase 1: Setup & Codebase Reconciliation (QH-03)

**Goal**: Reconcile all existing SQL migrations, database triggers, RLS policies, column grants, and backend auth helpers against the design specification to prevent drift or duplicate files.

- [x] T001 [P] Reconcile SQL migration `src/supabase/migrations/20261116090000_create_account_profiles.sql` (and subsequent shared migrations in `src/supabase/migrations/README.md`) with [data-model.md](data-model.md): confirm `public.profiles`, trigger `on_auth_user_created`, `provision_account_profile()`, check constraint `profiles_authorized_role`, column-level grants (`display_name`, `contact_phone`, `avatar_url`, `active_role`), RLS policies `profiles_read_self` / `profiles_update_self`, and view `public_tutor_identities`.
- [x] T002 [P] Reconcile backend auth dependency `src/backend/dependencies/auth.py`, router `src/backend/routers/auth.py`, and app entrypoint `src/backend/main.py` with [contracts/auth-me.json](contracts/auth-me.json) and [contracts/README.md](contracts/README.md): confirm `CurrentUser`, `CurrentAccount`, `Authenticated`, `email_confirmed_at` enforcement, and `Cache-Control: private, no-store`.
- [x] T003 [P] Reconcile automated test scenarios in `src/backend/tests/test_auth.py` with verification steps in [quickstart.md](quickstart.md).

---

## Phase 2: Local & Mock Testing (QH-03) - COMPLETED

**Goal**: Run isolated local unit tests using `httpx.MockTransport` to verify the auth contract, token error handling, email confirmation enforcement, and profile mapping.

- [x] T004 Execute backend unit tests (`python -m unittest discover -s src/backend/tests -p "test_auth.py" -v`).  
  *Evidence: Initial PA3 baseline passed 4/4 tests (`test_current_profile_and_no_token_in_output`, `test_missing_invalid_and_unconfirmed_sessions`, `test_missing_profile`, `test_mismatched_provider_profile_fails_closed`); expanded PA4 suite passes 12/12 tests including CORS and profile update hardening.*

---

## Phase 3: Supabase Dev Configuration, Replay & Dry-Run (QH-03)

**Goal**: Separate local/embedded migration replay, auth provider configuration, remote dry-run validation, and official dev deployment.

- [x] T005 [P] Replay SQL migrations on embedded PostgreSQL / local CLI (`supabase db reset --local`) to verify DDL syntax, triggers, constraints, and RLS policies.
- [x] T006 Configure Email Auth provider on Supabase Dev (`tutorbridge-pa3-dev`) per [quickstart.md](quickstart.md): enable Email provider and email confirmation, configure the "Confirm signup" template with `{{ .Token }}` for 6-digit OTP delivery, set token expiry to 3600s, and configure `src/backend/.env`.
- [ ] T007 [P] Configure and formally verify Google OAuth 2.0 on Google Cloud Console and Supabase Dashboard with Authorized JavaScript Origins and Supabase callback URI (Pending formal live acceptance report).
- [x] T008 Run remote dry-run (`supabase db push --dry-run`) against `tutorbridge-pa3-dev` to verify migration history compatibility before applying.
- [x] T009 Apply the Auth foundation migration `src/supabase/migrations/20261116090000_create_account_profiles.sql` to `tutorbridge-pa3-dev` (subsequent cross-module shared migrations are tracked separately in `src/supabase/migrations/README.md`).

---

## Phase 4: Live Dev Two-Account Verification (QH-03) - COMPLETED

**Goal**: Execute independent live verification on `tutorbridge-pa3-dev` using two representative accounts: **Account A** (Learner / Parent) and **Account B** (Tutor Applicant) across all 9 scenarios in [quickstart.md](quickstart.md).

- [x] T010 [US1] Verify Email signup & 6-digit OTP confirmation: create Accounts A and B via Supabase Auth and confirm activation succeeds only after valid OTP verification.
- [x] T011 [US1] Verify default profile provisioning: confirm trigger `on_auth_user_created` creates exactly one `public.profiles` row per account with `active_role = 'learner'`, `is_parent = true`, `is_tutor = false`, `is_admin = false`.
- [x] T012 [US2] Verify API identity gateway (`GET /api/auth/me` in `src/backend/routers/auth.py`):
  - Returns `401 Unauthorized` when missing a Bearer token or when `email_confirmed_at` is null.
  - Returns `200 OK` with profile payload and `Cache-Control: private, no-store` for a valid verified Bearer token.
- [x] T013 [US4] Verify cross-account RLS isolation:
  - Account A querying `GET /rest/v1/profiles?id=eq.<ID_B>` returns `[]` (`profiles_read_self`).
  - Account A attempting `PATCH /rest/v1/profiles?id=eq.<ID_B>` updates 0 rows (`profiles_update_self`); Account B's row remains unchanged.
- [x] T014 [US4] Verify privilege escalation prevention on role flags:
  - Separate `PATCH` attempts by Account A on `is_parent`, `is_tutor`, and `is_admin` are all rejected by column-level grants.
- [x] T015 [US3] Verify unauthorized Tutor Mode switch prevention: Account A attempting `PATCH active_role = 'tutor'` is rejected by `profiles_authorized_role`.
- [x] T016 [US3] Verify Tutor Mode activation upon approval and immediate revocation:
  - Admin grants `is_tutor = true` for Account B; Account B switches `active_role = 'tutor'` successfully.
  - Admin revokes tutor status (`is_tutor = false, active_role = 'learner'`); subsequent `PATCH active_role = 'tutor'` by Account B is rejected with HTTP `403`.
- [x] T017 [US4] Verify public tutor identity projection: `anon` querying `GET /rest/v1/public_tutor_identities` sees only `(id, display_name, avatar_url)` for verified tutors, hiding learners and all private contact fields.
- [x] T018 [US1, US5] Verify expired and reused token rejection (SC-007): all 4 scenarios (replayed signup OTP, replayed recovery link, expired unused signup OTP, expired unused recovery link) returned HTTP `403` (`error_code: otp_expired`) on `tutorbridge-pa3-dev`.

---

## Phase 5: Downstream Module Handover (QH-03) - COMPLETED

**Goal**: Hand over `public.profiles(id)` foreign key contract, `CurrentAccount`, and `Authenticated` dependencies to all downstream module owners per `src/README.md`.

- [x] T019 [P] Hand over `public.profiles(id)`, `CurrentAccount`, and `Authenticated` to **Nguyễn Trần Trọng Nhân** (Tutor Profile & Onboarding) per [contracts/README.md](contracts/README.md).
- [x] T020 [P] Hand over `public.profiles(id)`, `CurrentAccount`, and `Authenticated` to **Ức Nguyễn Anh Võ** (Tuition Requests & Marketplace) per [contracts/README.md](contracts/README.md).
- [x] T021 [P] Hand over `public.profiles(id)`, `CurrentAccount`, and `Authenticated` to **Nguyễn Thúy Hiền** (Bookings, Payments & 30-Day Insurance) per [contracts/README.md](contracts/README.md).

---

## Phase 6: Frontend UI & Session Management (QH-04 / QH-05 Scope)

**Goal**: Build all Next.js 15 authentication, account settings, and dual-role navigation screens, wire real Supabase Auth & FastAPI mutations, and verify SSR session management.

- [x] T022 [QH-04] Build authentication pages under `src/frontend/src/app/(auth)/`: `/register`, `/verify`, `/sign-in` (Email/Password + Google OAuth), `/forgot-password`, and `/reset-password`, using shared `PasswordInput` visibility toggles (`src/frontend/src/components/ui/PasswordInput.tsx`, verified by `PasswordInput.test.tsx`, with Microsoft Edge native reveal suppression) and stacked 2-tier Google OAuth layout with **Quên mật khẩu?** directly below the password input.
- [x] T023 [QH-04] Connect UI forms to live Supabase Auth (`signUp`, `verifyOtp`, `signInWithPassword`, `signInWithOAuth`, `resetPasswordForEmail`) with inline validation feedback.
- [x] T024 [QH-04] Build Dual-Role Mode Switcher (`Learner Mode <-> Tutor Mode`) in `src/frontend/src/components/navigation/Header.tsx` connected to `PATCH /api/account/role` (with safe RLS fallback on network error) and restricted-access dialog.
- [x] T025 [QH-04] Build Account Settings page (`src/frontend/src/app/account/settings/page.tsx`) with `display_name`, `contact_phone`, and avatar cropping/upload (`avatars` bucket, 10 MB PNG/JPEG).
- [x] T026 [QH-04] Wire safe sign-out (`signOut`) in the account menu to clear authenticated state, cookies, and redirect to the public landing page.
- [x] T026b [QH-05] Synchronize Supabase SDK session and `AuthContext` state; keep `syncCookies` strictly for unconfigured local demo mode only.
- [x] T027 [QH-05] Implement Next.js 15 SSR session cookies and route guards (`src/frontend/src/middleware.ts`, `src/frontend/src/lib/supabaseServer.ts`) enforcing `email_confirmed_at` and `is_admin`.
- [ ] T028 [QH-05] Execute formal live end-to-end Auth/session acceptance testing. The 8 cases in `docs/test/e2e_auth_session_report.md` (`test-e2e-auth.mjs`) are JavaScript simulations, and `docs/test/auth_ui_alignment_report.md` covers 10 local demo UI cases; live Google OAuth, real email delivery, and live session refresh/revocation are not yet certified by a committed acceptance report.

---

## Requirements Coverage Matrix

### Shared UI/UX Alignment Follow-Up

- [x] T029 Align AUTH-01 through AUTH-06 and the shared sign-in-required extension with the approved UI/UX guidelines.
- [x] T030 Align the Auth prototype, regenerate its screenshots, and validate document image references.
- [x] T031 Align the frontend header, account menu, typography, protected-action prompt, and safe authentication return flow with the updated contract.
- [x] T032 Verify changed browser flows, dialog keyboard behavior, and responsive layout; build the frontend and record results in `docs/test/auth_ui_alignment_report.md`.
- [x] T033 Incorporate Public Landing Portal (HOME-01) via live-data `HomeMarketplace.tsx`: balanced 2-button Hero with `SignInRequired` triggers, integrated quick-search bar routing to `/tutors`, and 2-tab live verified-tutor / open-class previews backed by `/api/tutors` & `/api/classes` (verified by `HomePage.test.tsx` 14/14 PASS).

| Specification Requirement (FR / SC) | Coverage | Related Task IDs | Current Status |
| :--- | :---: | :--- | :--- |
| **HOME-01**: Public Landing Portal & Role Navigation | Full | T030, T031, T033 | Live-data 2-tab Hero + quick-search + `SignInRequired`: PASS (`HomePage.test.tsx` 14/14 & build 27/27 routes) |
| **FR-001, FR-002, FR-003**: Registration & Email OTP | Full | T006, T010, T022, T023 | T006 & T010: PASS (Dev); T022, T023: PASS (UI Build) |
| **FR-004, FR-005**: Email & Google OAuth Sign-In | Full | T007, T011, T012, T022, T023 | T011 & T012: PASS (Dev); T007: Pending formal live report; T022, T023: PASS (UI Build) |
| **FR-006**: 1:1 Default Learner Profile | Full | T001, T004, T005, T011 | PASS (Dev baseline evidence retained) |
| **FR-007, FR-008, FR-009**: Dual-Role Mode Switching | Full | T001, T005, T015, T016, T024, T031, T032 | Bidirectional switch & unapproved block: PASS (local & Dev RLS) |
| **FR-010, FR-011**: Personal Profile & Data Isolation | Full | T001, T005, T013, T025, T032 | Crop/cancel UI & cross-account RLS: PASS (local & Dev) |
| **FR-012**: Prevent Self-Elevation (`is_parent`, `is_tutor`, `is_admin`) | Full | T001, T005, T014, T031 | PASS (Dev RLS & Column Grants; demo cookies unused in real config) |
| **FR-013, FR-014**: Password Recovery & Anti-Enumeration | Full | T018, T022, T023, T028 | T018: PASS (Dev); full browser/cloud acceptance pending T028 |
| **FR-015**: Safe Sign-Out | Full | T002, T026, T032 | UI & state cleanup: PASS (local); live token revocation pending T028 |
| **FR-016**: Public Tutor Identity View (`public_tutor_identities`) | Full | T001, T005, T017 | PASS (Dev baseline evidence retained; exposes `id, display_name, avatar_url`) |
| **FR-017**: Administrator Portal Redirect & `/admin/*` Guard | Full | T022, T027, T034, T035 | PASS (Implemented in `sign-in/page.tsx`, `middleware.ts`, `Header.tsx`, and `PrivateArea`) |
| **SC-001 through SC-006**: Security & Access Criteria | Full | T004, T010-T017 | PASS (Unit tests & Dev RLS) |
| **SC-007**: Reject Expired / Reused OTP & Recovery Tokens | Full | T018, T023 | T018: PASS (Dev 4/4 scenarios); T023: PASS (UI Build) |

---

## Phase 7: Convergence

- [x] T034 Update `src/frontend/src/middleware.ts` (query `profiles.is_admin` only for `/sign-in` and `/register`, keep `307 -> /` for unauthenticated `/admin/*` guests, and allow signed-in non-admin accounts into the shell) and `src/frontend/src/components/auth/PrivateArea.tsx` (render **Bạn không có quyền truy cập trang này** with a link home without rendering Admin children) per `FR-017` and `US2/AC8` (resolved)
- [x] T035 Add direct Vitest middleware coverage (`src/frontend/src/components/auth/__tests__/middleware.test.tsx`), expand `PrivateArea.test.tsx` (`isLoading`, guest `SignInRequired`, `profile === null` retry, zero child `useEffect` execution on non-admin), and align `src/frontend/scripts/test-e2e-auth.mjs` (`TC-08`) per `FR-017` and `Constitution VII` (resolved)
