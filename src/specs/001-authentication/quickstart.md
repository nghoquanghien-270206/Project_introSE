# Quickstart & Verification Guide: Authentication Foundation (QH-03)

**Feature**: `001-authentication` | **Scope**: QH-03 Verification  
**Author**: Nguyễn Hồ Quang Hiển | **Reviewer**: Ức Nguyễn Anh Võ | **Editor**: Nguyễn Hồ Quang Hiển  
**References**: `src/backend/tests/test_auth.py`, `src/supabase/migrations/20261116090000_create_account_profiles.sql`, `src/specs/001-authentication/spec.md`

---

## 1. Testing Tiers & Verification Status

| Tier | Environment & Tooling | Scope Verified | Status | Evidence |
| :--- | :--- | :--- | :---: | :--- |
| **Tier 1: Local Mock API** | Python 3.12, `httpx.MockTransport`, `unittest` (`src/backend/tests/test_auth.py`) | Bearer token parsing, email verification gate, 1:1 profile resolution, profile/role mutations, CORS hardening, fail-closed error handling. | **PASSED** | 12/12 tests passed (expanded in PA4 from the initial 4/4 baseline). No live network or database required. |
| **Tier 2: Local / Embedded DB** | Local / Embedded PostgreSQL, Supabase CLI (`supabase db reset --local`) | SQL DDL syntax, `profiles` schema, trigger `on_auth_user_created`, `profiles_authorized_role` check constraint, column grants, and RLS policies. | **PASSED** | Migration `20261116090000_create_account_profiles.sql` validated on embedded PostgreSQL. |
| **Tier 3: Remote Cloud Dev** | Remote Supabase Dev project (`tutorbridge-pa3-dev`), `supabase db push --dry-run`, live 2 accounts | Migration history diff, live Email OTP delivery, cross-account RLS isolation, anti-self-promotion, and mode switching. | **COMPLETED** | Verified across T008–T018 on `tutorbridge-pa3-dev` (formal live browser/cloud acceptance for T007/T028 tracked in `tasks.md`). |

---

## 2. Prerequisites & Setup

- **Python**: Version 3.12+ installed.
- **Dependencies**: Virtual environment initialized in `src/backend` with dependencies installed from `requirements.txt`:
  ```powershell
  cd D:\1-Project_introSE\src\backend
  python -m venv .venv
  .\.venv\Scripts\Activate.ps1
  pip install -r requirements.txt
  ```
- **Environment Configuration**: Copy `.env.example` to `.env` in `src/backend`:
  ```dotenv
  SUPABASE_URL=https://<your-project>.supabase.co
  SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-legacy-anon-key>
  FRONTEND_ORIGIN=http://localhost:3000
  ```

---

## 3. Tier 1: Automated Contract Verification (Unit Tests)

The backend contract includes mock-transport unit tests that verify token validation, email confirmation checks, profile matching, and error responses without hitting live network services.

### Execute Unit Tests:
Using `uv`:
```powershell
cd D:\1-Project_introSE\src
uv run --python 3.12 --with-requirements backend\requirements.txt python -m unittest discover -s backend\tests -p "test_auth.py" -v
```

Or using an active virtual environment with Python 3.12:
```powershell
cd D:\1-Project_introSE\src\backend
python -m unittest discover -s tests -p "test_auth.py" -v
```

### Test Results (PA4 Verified Run — Expanded from 4/4 PA3 Baseline):
```text
............
----------------------------------------------------------------------
Ran 12 tests in 0.378s

OK
```

#### Test Matrix (`src/backend/tests/test_auth.py` — 12/12 PASS):
| Test Method | Scenario Verified | Expected Result |
| :--- | :--- | :--- |
| `test_current_profile_and_no_token_in_output` | Valid bearer token for confirmed email on `GET /api/auth/me` | Status 200, matching profile JSON (with `email`), `Cache-Control: private, no-store`, no token in body. |
| `test_missing_invalid_and_unconfirmed_sessions` | Missing token, invalid/expired token, or `email_confirmed_at = null` | Status 401 Unauthorized across all unverified variants. |
| `test_missing_profile` | Valid auth user but profile row missing | Status 409 Conflict. |
| `test_mismatched_provider_profile_fails_closed` | Profile ID differs from authenticated token ID | Status 503 Service Unavailable (fails closed). |
| `test_update_active_role_rejected_when_not_tutor` | `PATCH /api/account/role` requesting `active_role = "tutor"` while `is_tutor = false` | Status 403 Forbidden; `active_role` remains `"learner"`. |
| `test_update_active_role_allowed_when_tutor` | `PATCH /api/account/role` requesting `active_role = "tutor"` while `is_tutor = true` | Status 200 OK; `active_role` updated to `"tutor"`. |
| `test_update_profile_fields` | `PATCH /api/account/profile` with valid `display_name`, `contact_phone`, and HTTPS `avatar_url` | Status 200 OK with persisted profile fields returned. |
| `test_update_profile_400_returns_safe_message_without_leaking_db_text` | Upstream 400 database constraint failure on `PATCH /api/account/profile` | Status 400 with sanitized `"Invalid profile update data."` and no leaked DB constraint name. |
| `test_update_profile_rejects_unsafe_avatar_url_schemes_and_maps_401_403` | Unsafe `avatar_url` schemes (`javascript:`, `data:`, `http://`) and upstream 403/401 responses | Status 422 for unsafe URL schemes; upstream 403 and 401 mapped accurately. |
| `test_parse_allowed_origins_supports_multiple_comma_separated_origins` | Default, blank, and comma-separated `FRONTEND_ORIGIN` values with trailing slashes/duplicates | Deduplicated, normalized origin list with trailing slashes stripped. |
| `test_parse_allowed_origins_rejects_wildcard_and_malformed_origins` | Wildcard (`*`, subdomain wildcards), missing/non-HTTP schemes, paths, queries, or credentials | Raises `ValueError` (fails fast on unsafe CORS configuration). |
| `test_cors_preflight_allows_configured_origin_and_rejects_unknown_origin` | `OPTIONS /api/account/profile` preflight from configured origin vs unknown external origin | Status 200 with allow-origin & allow-credentials headers for configured origin; Status 400 with no allow-origin header for unknown origin. |

---

## 4. Tier 2: Local / Embedded DB Migration Replay

Validate the migration script `src/supabase/migrations/20261116090000_create_account_profiles.sql` locally to ensure zero SQL syntax errors or constraint defects:
```powershell
# In project root with Supabase CLI
supabase db reset --local
```
- **Verification Criteria**:
  - `public.profiles` table and `public.public_tutor_identities` view are created cleanly.
  - Trigger function `provision_account_profile()` compiles with `search_path = ''`.
  - Check constraint `profiles_authorized_role` and column grants compile without syntax warnings.

---

## 5. Tier 3: Two-Account Verification on Supabase Development (Completed — T008–T018)

> [!NOTE]
> **Execution Status (Completed for T008–T018; T007 & T028 Remain Pending)**: Remote dry-run (`T008`), Auth foundation migration `20261116090000_create_account_profiles.sql` (`T009`), and Scenarios 1–9 below (`T010`–`T018`) were executed and verified on the development Supabase project (`tutorbridge-pa3-dev`). Formal live cloud acceptance for Google OAuth (`T007`) and formal live browser/cloud end-to-end session acceptance (`T028`) remain **Pending** in [tasks.md](tasks.md).

### Test Accounts Setup
- **Account A (Learner)**: `learner.test@tutorbridge.vn` (password-based user)
- **Account B (Tutor Candidate)**: `tutor.test@tutorbridge.vn` (password-based user)
*Note: Google OAuth testing runs independently and does not block Email OTP or RLS verification.*

---

### Step-by-Step Verification Scenarios

#### Scenario 1: Automatic Profile Provisioning & Default Learner Mode (US1)
1. Register Account A and Account B via Supabase Auth using email and password.
2. Inspect `public.profiles` for both user IDs.
3. **Verification**:
   - Exactly one profile row exists for each account (`id = auth.users.id`).
   - Default values are initialized: `is_parent = true`, `is_tutor = false`, `is_admin = false`, `active_role = 'learner'`.

#### Scenario 2: Email Verification Access Gate (US1, US2)
1. Before confirming email for Account A, send `GET /api/auth/me` with Account A's unconfirmed token.
2. Confirm email for Account A via Supabase Auth (or test OTP code).
3. Resend `GET /api/auth/me` with Account A's refreshed token.
4. **Verification**:
   - Unverified request returns HTTP 401 (`Sign in with a verified account.`).
   - Verified request returns HTTP 200 with Account A's profile details and `Cache-Control: private, no-store`.

#### Scenario 3: Individual Privilege Protection Checks (US4)
1. Using Account A's bearer token, test mutating each protected authorization flag individually:
   - **Test 3a (`is_parent`)**: Issue `PATCH /rest/v1/profiles?id=eq.<Account_A_UUID>` with `{"is_parent": false}`.
     - *Expected*: PostgreSQL rejects update (column grant missing for `is_parent` AND constraint `CHECK (is_parent)`).
   - **Test 3b (`is_tutor`)**: Issue `PATCH /rest/v1/profiles?id=eq.<Account_A_UUID>` with `{"is_tutor": true}`.
     - *Expected*: PostgreSQL rejects update (column grant missing for `is_tutor`).
   - **Test 3c (`is_admin`)**: Issue `PATCH /rest/v1/profiles?id=eq.<Account_A_UUID>` with `{"is_admin": true}`.
     - *Expected*: PostgreSQL rejects update (column grant missing for `is_admin`).
2. Re-query Account A's row using Account A's token:
   - Confirm `is_parent = true`, `is_tutor = false`, and `is_admin = false` remain completely unaltered.

#### Scenario 4: Unauthorized Mode Switch Prevention (US3)
1. Using Account A's bearer token, issue `PATCH /rest/v1/profiles?id=eq.<Account_A_UUID>` with payload:
   ```json
   {
     "active_role": "tutor"
   }
   ```
2. **Verification**:
   - Request fails with database constraint violation (`profiles_authorized_role`).
   - `active_role` remains `'learner'`.

#### Scenario 5: Cross-Account Read & Write Isolation via RLS (US4)
1. **Read Isolation Test**: Using Account A's bearer token, issue `GET /rest/v1/profiles?id=eq.<Account_B_UUID>`.
   - *Verification*: RLS policy `profiles_read_self` blocks the read. PostgREST returns an empty array `[]`.
2. **Write Isolation Test**: Using Account A's bearer token, attempt to modify a field that Account A is normally allowed to edit on its own profile, but target Account B:
   ```http
   PATCH /rest/v1/profiles?id=eq.<Account_B_UUID>
   Authorization: Bearer <Account_A_Token>
   Content-Type: application/json

   {
     "display_name": "Hacked by A"
   }
   ```
   - *Verification*: PostgREST returns 200/204 with 0 affected rows (or error).
3. **Data Integrity Check**: Query Account B using Account B's own token (or admin service role):
   - *Verification*: Account B's `display_name` remains intact and has NOT been modified by Account A.

#### Scenario 6: Admin Approval & Mode Switch Enablement (US3)
1. Using a dedicated administrative credential (Supabase service role key or Supabase Studio), simulate admin verification of Account B:
   ```sql
   UPDATE public.profiles SET is_tutor = true WHERE id = '<Account_B_UUID>';
   ```
2. Using Account B's bearer token, update active role:
   ```json
   {
     "active_role": "tutor"
   }
   ```
3. **Verification**:
   - Update succeeds.
   - Calling `GET /api/auth/me` with Account B's token returns `active_role = "tutor"` and `is_tutor = true`.

#### Scenario 7: Public Tutor Directory Privacy (US4)
1. As an unauthenticated client (`anon` key), query `GET /rest/v1/public_tutor_identities`.
2. **Verification**:
   - Response contains Account B (`id`, `display_name`, and `avatar_url` following Migration `20261123180000`).
   - Account A is omitted (not a verified tutor).
   - Account B's contact phone number and email are not exposed.

#### Scenario 8: Admin Revocation & Reversion to Learner Mode (US3)
1. Using admin credentials, simulate revocation of tutor verification for Account B:
   ```sql
   UPDATE public.profiles
   SET is_tutor = false, active_role = 'learner'
   WHERE id = '<Account_B_UUID>';
   ```
2. Call `GET /api/auth/me` with Account B's token:
   - *Verification*: `active_role` is `'learner'`.
3. Account B attempts to switch back to `active_role = 'tutor'`:
   - *Verification*: Fails database constraint `profiles_authorized_role`.

#### Scenario 9: One-Time & Expired Token Enforcement (SC-007, US1, US5)
1. **Expired / Reused OTP**: Attempt to submit an already-verified or expired registration OTP code.
   - *Verification*: Supabase Auth rejects verification with an invalid/expired code error.
2. **Expired / Reused Password Reset Link**: Request a password reset email, use the link once to reset the password, then attempt to re-open or submit the same link a second time.
   - *Verification*: System rejects the second attempt, indicating the link has expired or was already consumed.
