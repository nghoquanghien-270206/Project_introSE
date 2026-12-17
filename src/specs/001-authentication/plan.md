# Implementation Plan: Authentication Foundation (QH-03)

**Date**: 2026-11-16 | **Spec**: [spec.md](spec.md)
**Author**: Nguyễn Hồ Quang Hiển | **Reviewer**: Ức Nguyễn Anh Võ | **Editor**: Nguyễn Hồ Quang Hiển  
**Input**: Feature specification from [specs/001-authentication/spec.md](spec.md) and Use Case QH-02 ([authentication_use_cases.md](../../../docs/analysis-and-design/authentication_use_cases.md)).

---

## Summary

The 20 November shared UI alignment (updated through the 4 December PA4 UI sync) follows the official [UI/UX contract](../../../docs/analysis-and-design/shared-ui-ux-guidelines.md). Migrate the existing Auth header and reusable dialogs, deliver the Public Landing Portal (Trang chủ) via `HomeMarketplace.tsx` with a balanced dual-action Hero, integrated quick-search bar, and 2-tab live verified-tutor / open-class previews, standardize password visibility controls (`PasswordInput`) and stacked Google OAuth layout on Auth screens, keep a single navigation configuration, load the bundled Bridge Sans faces, and validate local authentication return targets. Browser verification covers guest and authenticated headers, restricted Tutor actions, dialog focus, account editing, landing page hero/search/tab interaction, and the declared responsive breakpoints.

This plan establishes the core **data and identity foundation (QH-03)** for the TutorBridge platform using Supabase Auth (PostgreSQL/GoTrue), Python FastAPI, and Next.js 15:
- **Supabase PostgreSQL & Auth**: Owns credentials, user identities, email verification (Email OTP), and password recovery. A database trigger (`on_auth_user_created`) immediately provisions a single profile row in `public.profiles` for every new `auth.users` record, defaulting to `Learner Mode`. Existing development accounts are backfilled idempotently.
- **Access Control & Defense-in-Depth**: Row-Level Security (RLS) ensures users can only access their own profile row. Column-level grants restrict authenticated users to modifying only personal attributes (`display_name`, `contact_phone`, `avatar_url`) and authorized `active_role`. Regular users cannot modify authorization flags (`is_parent`, `is_tutor`, `is_admin`). Public tutor discovery queries the secure projection view `public_tutor_identities`.
- **FastAPI Shared Contract**: Implements `GET /api/auth/me` and reusable backend dependencies (`CurrentAccount` and `Authenticated`). Requests validate the caller's Bearer token with Supabase Auth, verify `email_confirmed_at`, and load the user's profile under RLS.
- **Scope Boundary**: Client UI screens and browser session lifecycle management (cookie/token refresh wiring in Next.js) are explicitly deferred to **QH-04 / QH-05**. In this turn, planning and design artifacts are produced without executing migrations on the remote Supabase database.

---

## Technical Context

- **Language/Version**: Python 3.12+ (Backend API), TypeScript 5+ / Node.js 20+ (Frontend Next.js 15), PostgreSQL 15+ (Supabase Database).
- **Primary Dependencies**:
  - Backend: `fastapi` (>= 0.115.0), `pydantic` (>= 2.9.0), `httpx` (>= 0.27.0), `python-dotenv` (>= 1.0.1).
  - Frontend: `next` (15.x), `react` (19.x), `tailwindcss`, `lucide-react`, shared CSS tokens (`globals.css`, `components/ui/`), `react-hook-form`, `zod`, `@supabase/ssr` (QH-04/QH-05).
  - Database: Supabase PostgreSQL, Supabase GoTrue Auth service.
- **Storage**: PostgreSQL relational tables (`auth.users`, `public.profiles`), Security Barrier Views (`public.public_tutor_identities`), and Supabase Object Storage (avatar images, `avatars` bucket, up to 10 MB PNG/JPEG).
- **Testing**: `unittest` with `httpx.MockTransport` for backend dependency contract isolation (`src/backend/tests/test_auth.py`), Vitest + React Testing Library for frontend UI components (`PasswordInput.test.tsx`, `HomePage.test.tsx`), and live two-account verification on the development Supabase instance.
- **Target Platform**: Containerized Linux server (FastAPI REST service), Vercel / Node runtime (Next.js 15 frontend), Supabase Managed Cloud.
- **Project Type**: Decoupled multi-tier web application (Next.js 15 frontend + FastAPI REST backend + Supabase PostgreSQL).
- **Constraints**:
  - Strict compliance with Constitution Principle I (Multi-Tier Decoupling) and Principle II (Role Isolation).
  - `Cache-Control: private, no-store` header on all authenticated identity endpoints.
  - No SMS gateway; email OTP is used strictly for email ownership confirmation during registration.
  - Street address is excluded from account profile management per prototype QH-02.

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Plan Alignment & Mitigation | Status |
| :--- | :--- | :--- | :---: |
| **Principle I: Decoupled Multi-Tier Architecture** | Strict logical separation: Next.js presentation, FastAPI business logic/auth validation, Supabase database. Frontend MUST NOT execute direct DB mutations or hold service-role keys. | FastAPI orchestrates identity validation via `CurrentAccount`. Frontend calls FastAPI endpoints or uses publishable keys under RLS. Database migrations are managed centrally in `supabase/migrations/`. | **PASS** |
| **Principle II: Role-Based Access Control & Dual-Role Context** | Five RBAC states (Guest, Learner, Unverified Tutor Applicant, Verified Tutor, Admin) plus `suspended` tutor enforcement. Dual-role switching within a single account. Unverified tutor applicants isolated from tutor marketplace. | `active_role` is enforced via database constraint `profiles_authorized_role`. Accounts default to `Learner Mode`. Selecting `Tutor Mode` requires `is_tutor = true`. Revocation or suspension sets `is_tutor = false` and `active_role = 'learner'` atomically. | **PASS** |
| **Principle III: Credential, PII & Secrets Protection** | Contact privacy enforced until matching conditions met. Zero secrets in version control. Verified email authentication via Google OAuth or automated Email OTP. | Contact phone and email are omitted from `public_tutor_identities`. Only `id`, `display_name`, and `avatar_url` are exposed for verified tutors. `.env.example` templates committed; secrets excluded via `.gitignore`. Token verification gates access on `email_confirmed_at`. | **PASS** |
| **Principle VII: Test-Driven Verification & DoD** | Automated testing, attribution metadata (`Author | Reviewer | Editor`), and Definition of Done conformance. | Complete unit test suites in `src/backend/tests/test_auth.py`, `PasswordInput.test.tsx`, and `HomePage.test.tsx`. Two-account verification plan in `quickstart.md`. Formal metadata present in all design artifacts. | **PASS** |

---

## Project Structure

### Documentation & Planning Artifacts (This Feature)

```text
src/specs/001-authentication/
├── spec.md              # Ratified Feature Specification
├── plan.md              # Technical Implementation Plan (This file)
├── research.md          # Phase 0: Architectural & Security Decisions
├── data-model.md        # Phase 1: Relational Schema, RLS & Role State Machine
├── quickstart.md        # Phase 1: Verification Guide & 2-Account Test Plan
├── contracts/           # Phase 1: Interface & Dependency Contracts
│   ├── README.md        # FastAPI Dependency Contract Guide (CurrentAccount)
│   └── auth-me.json     # OpenAPI 3.1 Specification for GET /api/auth/me
└── tasks.md             # Implementation Tasks Breakdown (Next Phase)
```

### Source Code Architecture

```text
src/
├── backend/
│   ├── .env.example             # Environment template
│   ├── dependencies/auth.py     # FastAPI dependencies: CurrentAccount, Authenticated, CurrentUser
│   ├── routers/auth.py          # Auth & account routes (GET /api/auth/me, profile & role mutations)
│   ├── main.py                  # FastAPI application entrypoint
│   ├── requirements.txt         # Python package dependencies
│   ├── tests/test_auth.py       # Unit test suite verifying token validation, profile mutations & CORS
│   └── README.md                # Backend development setup & module contract documentation
├── frontend/                    # (QH-04 / QH-05 Scope)
│   ├── .env.example
│   └── src/                     # Next.js 15 pages, HomeMarketplace, PasswordInput, AuthContext, middleware.ts
└── supabase/
    └── migrations/
        ├── README.md    # Migration guidelines and table ownership
        └── 20261116090000_create_account_profiles.sql  # Canonical account profile migration
```

---

## Detailed Technical Architecture (QH-03)

### 1. Database Schema & Profile Lifecycle (`public.profiles`)
- **Table Definition**:
  - `id uuid primary key references auth.users(id) on delete cascade`
  - `display_name text not null default '' check (char_length(display_name) <= 100)`
  - `contact_phone text not null default '' check (char_length(contact_phone) <= 32)`
  - `avatar_url text not null default '' check (char_length(avatar_url) <= 2048)`
  - `is_parent boolean not null default true check (is_parent)`
  - `is_tutor boolean not null default false`
  - `is_admin boolean not null default false`
  - `active_role text not null default 'learner'`
  - Constraint: `check (active_role = 'learner' or (active_role = 'tutor' and is_tutor))`
- **Provisioning Trigger**: Function `provision_account_profile()` executes `AFTER INSERT ON auth.users` with `ON CONFLICT (id) DO NOTHING`. This ensures every user identity created via Email OTP or Google OAuth immediately has an associated profile row in `Learner Mode`.
- **Pre-Existing Account Backfill**: An idempotent SQL statement backfills any pre-existing identities:
  ```sql
  INSERT INTO public.profiles (id) SELECT id FROM auth.users ON CONFLICT (id) DO NOTHING;
  ```
- **Access Gating**: Application-level access (`GET /api/auth/me`) is strictly granted only when `email_confirmed_at IS NOT NULL`. Unverified accounts receive 401 Unauthorized.

### 2. Role Semantics & Mode Switching Invariants
- `is_parent`: True for all accounts, providing universal learner/parent capabilities.
- `is_tutor`: Granted exclusively by administrator review of uploaded credentials.
- `is_admin`: Reserved for trusted system operations.
- `active_role`: Controls active UI workspace context. Switching to `'tutor'` without `is_tutor = true` is rejected by the database constraint.
- **Revocation Rule**: When an administrator revokes tutor status, the update must execute:
  ```sql
  UPDATE public.profiles SET is_tutor = false, active_role = 'learner' WHERE id = :user_id;
  ```
  This immediately drops the active context to `learner` in the same transaction.

### 3. Security Model: RLS & Column-Level Grants
- **Table Revocation**: `REVOKE ALL ON public.profiles FROM public, anon, authenticated;`
- **Read Access**: Authenticated users can only read their own profile row via RLS policy:
  ```sql
  CREATE POLICY profiles_read_self ON public.profiles
    FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
  ```
- **Column-Level Update Grant**:
  ```sql
  GRANT UPDATE (display_name, contact_phone, avatar_url, active_role)
    ON public.profiles TO authenticated;
  ```
  No update grant is issued for `is_parent`, `is_tutor`, or `is_admin`. Client requests attempting to alter authorization flags fail at the PostgreSQL parser level.
- **Owner Update RLS Policy**:
  ```sql
  CREATE POLICY profiles_update_self ON public.profiles
    FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id)
    WITH CHECK ((SELECT auth.uid()) = id);
  ```
- **Public Directory Projection**:
  `public.public_tutor_identities` (with `security_barrier = true`) exposes only `id` and `display_name` for verified tutors (`where is_tutor`), granting select to `anon, authenticated`.

### 4. FastAPI Identity Contract & Downstream Integration
- **Endpoint**: `GET /api/auth/me` returns `CurrentUser` with header `Cache-Control: private, no-store`.
- **Introspection Logic** (`get_auth_context`):
  1. Extracts Bearer token from `Authorization` header.
  2. Queries Supabase Auth `/auth/v1/user` with Bearer token.
  3. Validates `email` and `email_confirmed_at` are present (401 if missing or unconfirmed).
  4. Queries Supabase PostgREST `/rest/v1/profiles?id=eq.<user_id>` using the user's Bearer token.
  5. Enforces 1:1 match (409 if profile missing, 503 if ID mismatched).
  6. Returns `CurrentUser` model (and `AuthContext` for `Authenticated` dependency).
- **Downstream Module Usage**: All other modules (Tutor Profiles, Tuition Requests, Class Managing / Payments & 30-Day Insurance) import `CurrentAccount` and `Authenticated` (providing `access_token` for user-scoped Supabase client queries) from `dependencies.auth` to obtain the verified `account_id` and active role context, referencing `public.profiles(id)` as a foreign key.

### 5. Supabase Development Configuration & Testing Strategy
- **Testing Tiers & Evidence Tracking**:
  - **Tier 1 (Local Mock API)**: Automated contract unit tests in `src/backend/tests/test_auth.py` executed via Python 3.12 (`MockTransport`). **Status: 12/12 tests PASSED** (expanded in PA4 from the 4/4 baseline to cover profile mutations, `avatar_url` validation, and CORS hardening).
  - **Tier 2 (Local / Embedded PostgreSQL)**: Migration schema replay on local PostgreSQL / Supabase CLI (`supabase db reset --local`). **Status: PASSED**. Confirms SQL DDL syntax, trigger compilation, check constraints, and RLS policies on embedded DB.
  - **Tier 3 (Remote Cloud Dev)**: Dry-run check (`supabase db push --dry-run`), Auth migration application, and live two-account verification on `tutorbridge-pa3-dev`. **Status: COMPLETED** (T008–T018 verified; formal live browser/cloud acceptance report `T007`/`T028` tracked in `tasks.md`).
- **Configuration Checklist**:
  - Enable Email provider in Supabase Auth and configure template "Confirm signup" with `{{ .Token }}` for email OTP.
  - Configure Google OAuth credentials independently (runs in parallel, does not block Email OTP or RLS verification).
  - Enable refresh token rotation and set access token expiry to 3600 seconds.
- **Two-Account Verification Plan** (documented in [quickstart.md](quickstart.md)):
  - Account A (Learner) and Account B (Tutor Candidate).
  - Verify email OTP gating and automatic profile creation in `Learner Mode`.
  - Verify RLS cross-account isolation: Account A tests both reading (`GET`) and modifying (`PATCH display_name`) Account B's profile; verify with Account B's token that B's data remains unaltered.
  - Verify anti-self-promotion: Test attempting to mutate `is_parent`, `is_tutor`, and `is_admin` individually; verify each is denied by column grants.
  - Verify admin approval (`is_tutor = true`) and revocation (`is_tutor = false, active_role = 'learner'`) using separate administrative credentials.
  - Verify one-time and expired token rejection (SC-007) for both OTP and password reset links.
- **Existing Draft Reconciliation**:
  - The migration `src/supabase/migrations/20261116090000_create_account_profiles.sql` is ratified as the canonical Auth foundation migration (extended by shared PA4 migrations tracked in `src/supabase/migrations/README.md`).
  - The backend implementations `src/backend/dependencies/auth.py`, `src/backend/routers/auth.py`, `src/backend/main.py`, and `src/backend/tests/test_auth.py` are verified and tested.
  - No redundant migrations or duplicate backend files will be created.

---

## Phase Division: QH-03 vs QH-04/QH-05

```
+-----------------------------------------------------------------------------------+
|                        QH-03: Core Identity Foundation                            |
|                               (Current Phase)                                     |
+-----------------------------------------------------------------------------------+
|  * Supabase PostgreSQL Schema & Migrations (public.profiles, public_tutor_identities)
|  * Provisioning Trigger on auth.users & Idempotent Backfill Script                |
|  * Row-Level Security Policies (profiles_read_self, profiles_update_self)          |
|  * Column-Level Update Grants (preventing privilege self-promotion)               |
|  * FastAPI Reusable Dependency (CurrentAccount, Authenticated)                     |
|  * FastAPI GET /api/auth/me Endpoint & Contract Unit Tests (test_auth.py)          |
|  * Design Artifacts: plan.md, research.md, data-model.md, contracts/, quickstart.md
+-----------------------------------------------------------------------------------+
                                         |
                                         v
+-----------------------------------------------------------------------------------+
|               QH-04 / QH-05: Client UI & Browser Session Management               |
|                               (Follow-up Phases)                                  |
+-----------------------------------------------------------------------------------+
|  * Next.js 15 Client Auth Screens (/register, /sign-in, /verify, /forgot-password) |
|  * Mode Switch Header Toggle Component (Learner Mode <-> Tutor Mode)              |
|  * Downstream Modules Integration: Tutor Verification, Requests & Admin Console    |
|  * Account Settings Management Screen (Display Name, Contact Phone, Avatar Upload) |
|  * Browser Session Lifecycle (@supabase/ssr cookie handler, token refresh loop)    |
|  * Next.js Route Guards / SSR Middleware protecting /account/*                     |
+-----------------------------------------------------------------------------------+
```

---

### Protected Routes & SSR Middleware Contract (QH-05 Bridge)

Next.js middleware refreshes and validates the Supabase session (querying `profiles.is_admin` only for authenticated visitors on `/sign-in` and `/register`) and handles authenticated visitors to Auth pages. `PrivateArea` withholds client page contents and supplies the shared sign-in prompt and authorization notice. Backend authorization and database RLS remain independent enforcement boundaries; client presentation is not a replacement for them. Simulation cookies are accepted only in the isolated unconfigured local demo.

| Route Pattern | Required Authorization | Presentation / Navigation |
| :--- | :--- | :--- |
| `/account/settings` | Authenticated session and loaded profile | Withhold contents and open the sign-in-required dialog with a safe return destination; closing a direct-route prompt returns home |
| `/admin/*` | Authenticated Administrator (`is_admin = true`) | Middleware redirects unauthenticated requests (`307` -> `/`) without querying `profiles.is_admin`; signed-in non-admin accounts reach the shell where `PrivateArea` displays **Bạn không có quyền truy cập trang này** with a link to `/` and renders zero Admin components or fetches |
| Future private Tutor routes | Authenticated session + approved Tutor permission | Owning module must supply its guard and server authorization; the navigation label does not implement the route |
| `/sign-in`, `/register` | Guest | Authenticated users open a validated local `next`, or `/` (or `/admin` for `is_admin = true`) otherwise; Auth destinations are rejected as `next` |

---

## Complexity Tracking

> **Constitution Check**: No architectural violations detected. Design fully adheres to Principles I, II, III, and VII.

| Item | Architectural Need | Simpler Alternative Rejected Because |
| :--- | :--- | :--- |
| **Column-Level Grants + RLS** | Prevent client-side mutation of `is_tutor` and `is_admin`. | Application-only validation rejected because Supabase PostgREST endpoints would be vulnerable to direct tampering if granted table-level update rights. |
| **Database Provisioning Trigger** | Guarantee 1:1 profile creation across all auth providers (email OTP, Google OAuth). | Application-level creation rejected because it leaves orphaned user identities and creates race conditions with concurrent read requests. |
| **Public Tutor Identity View** | Expose verified tutor display names to the marketplace while hiding personal phone numbers and emails. | Dynamic API filtering rejected because direct Supabase client queries require database-level enforcement to guarantee PII protection. |
