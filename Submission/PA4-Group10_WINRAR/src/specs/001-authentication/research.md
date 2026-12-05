# Technical Research: Authentication Foundation (QH-03)

**Feature**: `001-authentication` | **Scope**: QH-03 Data Foundation & Backend Contract  
**Author**: Nguyễn Hồ Quang Hiển | **Reviewer**: Ức Nguyễn Anh Võ | **Editor**: Nguyễn Hồ Quang Hiển  
**References**: `specs/001-authentication/spec.md`, Use Case QH-02 (`docs/analysis-and-design/authentication_use_cases.md`), `src/.specify/memory/constitution.md`

---

## 1. Scope Boundary: QH-03 vs QH-04 / QH-05

| Dimension | QH-03 (Current Phase Scope) | QH-04 / QH-05 (Deferred Phase Scope) |
| :--- | :--- | :--- |
| **Domain** | Data Model, Database Security (RLS & Grants), FastAPI Auth Contract | Frontend Presentation, UI Screens, Next.js Browser Session Lifecycle |
| **Deliverables** | SQL Migration (`20261116090000_create_account_profiles.sql`), FastAPI dependency (`auth.py`), `/api/auth/me` (`main.py`), Unit tests (`test_auth.py`), Design artifacts | Next.js 15 auth pages (`/register`, `/sign-in`, `/verify`, `/forgot-password`, `/reset-password`), Header Mode Switch toggle component, Account Edit screen, cookie/session refresh token rotation middleware |
| **Supabase Role** | PostgreSQL Schema, Row-Level Security, Database Triggers, Column Grants, Public Projection Views | Supabase Auth Client SDK (`@supabase/ssr` / `@supabase/supabase-js`), Email OTP verification UI integration, OAuth redirect handler |
| **Action Rule** | Design, planning, and local unit test contracts established. **No migrations executed on remote Supabase dev during this turn.** | Execution of full-stack browser-to-backend integration with active Supabase project instances. |

---

## 2. Technical Decisions & Analysis

### Decision 1: Authentication Engine & Identity Management
- **Decision**: Adopt Supabase Auth (GoTrue) as the identity provider managing credentials, password hashes, email verification tokens (OTP), and Google OAuth sessions.
- **Rationale**:
  - Eliminates the need to maintain custom credential hashing, salt storage, and password reset token infrastructure.
  - Out-of-the-box support for both Email OTP verification and Google OAuth identity linking as required by Constitution Principle III.
  - Emits standards-compliant JWT access tokens compatible with FastAPI Bearer authentication.
- **Alternatives Considered**:
  - *Custom JWT implementation in FastAPI*: Rejected. Introduces substantial security liability, manual token revocation complexity, and violates Principle I (Separation of Concerns).

---

### Decision 2: Profile Row Provisioning Timing & Access Gating
- **Decision**: Provision the profile row via a PostgreSQL trigger (`on_auth_user_created`) executing `AFTER INSERT ON auth.users`, with idempotent conflict handling (`ON CONFLICT (id) DO NOTHING`). Application-level access (`GET /api/auth/me`), however, is strictly gated upon `email_confirmed_at IS NOT NULL`.
- **Rationale**:
  - **Zero Orphaned Identities**: When Supabase Auth inserts an identity into `auth.users` (whether through email registration or Google OAuth), the profile row is immediately provisioned with default columns (`is_parent = true`, `is_tutor = false`, `is_admin = false`, `active_role = 'learner'`).
  - **Race-Condition Safety**: Creating the row at the database tier avoids distributed race conditions between backend registration handlers and subsequent read requests.
  - **Idempotent Pre-existing User Handling**: A migration backfill query (`INSERT INTO public.profiles (id) SELECT id FROM auth.users ON CONFLICT (id) DO NOTHING;`) ensures existing development users receive profile records safely without duplicate key violations.
  - **Access Gate Enforcement**: Even though the row exists in `public.profiles`, the FastAPI dependency inspects `ProviderUser.email_confirmed_at`. If null, the request immediately terminates with HTTP 401 Unauthorized, satisfying Spec requirement FR-003 and QH-02 rules.
- **Alternatives Considered**:
  - *Lazy profile creation on first login in FastAPI*: Rejected. Leaves orphaned `auth.users` without profiles, complicates foreign key relations from other modules, and requires privileged database write access from backend endpoints.
  - *Profile creation in Next.js frontend*: Strongly rejected. Directly violates Constitution Principle I (Frontend MUST NOT execute direct DB mutations).

---

### Decision 3: Privilege Protection & Anti-Self-Promotion
- **Decision**: Implement a defense-in-depth model combining **PostgreSQL Column-Level Grants** and **Row-Level Security (RLS)**.
- **Rationale**:
  - Table-level `REVOKE ALL ON public.profiles FROM public, anon, authenticated;` strips default access.
  - Column grant restricts authenticated users:  
    `GRANT UPDATE (display_name, contact_phone, avatar_url, active_role) ON public.profiles TO authenticated;`
  - Columns `is_parent`, `is_tutor`, and `is_admin` have **NO update grants** for the `authenticated` role. Any client query (whether through Supabase PostgREST or direct API) attempting to write to these columns is rejected at the PostgreSQL parser level with a permission error.
  - RLS policies `profiles_read_self` and `profiles_update_self` restrict operations strictly to `(select auth.uid()) = id`, completely blocking horizontal access to other users' profiles.
- **Alternatives Considered**:
  - *Application-only validation in FastAPI*: Rejected. Any direct access to Supabase via client publishable keys could bypass backend-only checks if RLS/grants are not enforced at the database layer.

---

### Decision 4: Role Semantics, Mode Invariants & Revocation Handling
- **Decision**: Maintain single-account identity while isolating context using the `active_role` field and a strict database check constraint.
- **Data Attributes**:
  - `is_parent` (boolean NOT NULL DEFAULT true CHECK (is_parent)): Baseline permission granted to every account. Every user can act as a learner/parent.
  - `is_tutor` (boolean NOT NULL DEFAULT false): Verified tutor credential flag. Can only be set to `true` by an administrative backend process upon document approval.
  - `is_admin` (boolean NOT NULL DEFAULT false): System administrator flag.
  - `active_role` (text NOT NULL DEFAULT 'learner'): Active workspace context.
- **Database Constraint**:
  ```sql
  CONSTRAINT profiles_authorized_role CHECK (
    active_role = 'learner' or (active_role = 'tutor' and is_tutor)
  )
  ```
- **Mode Switching Rules**:
  - Newly created accounts start with `active_role = 'learner'`.
  - A user with `is_tutor = false` attempting to set `active_role = 'tutor'` violates `profiles_authorized_role` and PostgreSQL aborts the transaction.
  - When an administrator revokes tutor status, the operation must execute:
    ```sql
    UPDATE public.profiles
    SET is_tutor = false, active_role = 'learner'
    WHERE id = <target_user_id>;
    ```
    Updating both fields simultaneously preserves the check constraint and immediately drops the user's active context back to `learner`.

---

### Decision 5: Public Tutor Discovery Projection
- **Decision**: Create a dedicated PostgreSQL View `public.public_tutor_identities` configured with `security_barrier = true` and `security_invoker = false`.
- **Rationale**:
  - Exposes only `id` and `display_name` from `public.profiles` for accounts where `is_tutor = true`.
  - Withholds private contact phone numbers, emails, and home addresses from public learners and unauthenticated visitors, complying with Constitution Principle III.
  - Grants read access to `anon, authenticated`.

---

### Decision 6: Token Verification & FastAPI Integration Contract
- **Decision**: Use a shared FastAPI dependency `CurrentAccount` that validates the Bearer access token directly against Supabase Auth (`/auth/v1/user`), then queries `/rest/v1/profiles` using the verified user's access token to enforce RLS.
- **Rationale**:
  - Guarantees token validity and real-time revocation checking without requiring symmetric shared secret synchronization.
  - Enforces database RLS during the profile fetch: FastAPI queries Supabase using the caller's Bearer token, not a service-role key.
  - Fails closed:
    - 401 Unauthorized: Missing token, invalid signature, expired session, or `email_confirmed_at IS NULL`.
    - 409 Conflict: Identity exists in `auth.users` but profile row missing.
    - 503 Service Unavailable: Network failure or user ID mismatch between token and profile row.
  - Header: Sets `Cache-Control: private, no-store` to prevent caching of sensitive user identities across shared proxies.

---

### Decision 7: Reconciliation with Existing Draft Assets
- **Decision**: Validate and standardize on the pre-existing draft assets in the repository:
  1. Migration: `src/supabase/migrations/20261116090000_create_account_profiles.sql` perfectly matches all design requirements.
  2. Backend: `src/backend/dependencies/auth.py`, `src/backend/routers/auth.py`, `src/backend/main.py`, and `src/backend/tests/test_auth.py` implement the exact `CurrentAccount` contract and pass unit tests.
  3. No duplicate migration files or conflicting scripts will be generated.
