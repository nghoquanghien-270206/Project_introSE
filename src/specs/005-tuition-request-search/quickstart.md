# Verification Quickstart: Tuition Request & Tutor Search (`005-tuition-request-search`)

3. **Scope Hygiene on Shared Dev Supabase (`F5`)**:
   - Do **NOT** create new Auth test accounts or write synthetic/test Tuition rows onto the shared development Supabase project until the team & DB owner confirm the approved Tier 3 test-account & cleanup protocol.
   - Never treat Tier 1 mocked tests or Tier 2 PGlite tests as equivalent to live Supabase Auth/PostgREST verification.

---

## 1. Three-Tier Verification Matrix

| Tier | Scope & Mechanism | When to Run | Pass Criteria |
|---|---|---|---|
| **Tier 1: Mocked Unit & Component Tests** | Backend `pytest` with `httpx.MockTransport` for Supabase REST/RPC responses; Frontend component & Playwright/RTL tests with mocked FastAPI responses | Every milestone slice (offline-safe) | Validates schemas, `price_unit='session'` enforcement, equal `fixed` duration rejection (`422`), unit non-conversion, and `Header`/layout single-`<main>` structure. **Does NOT prove real SQL/RLS.** |
| **Tier 2: Isolated PGlite / Local Postgres RLS Replay** | Replay ordered migrations from `src/supabase/migrations/` (`20261116090000` through `20261129090000`, plus PR #68 `20261129100000` in separate branch test if verifying merged gender flow) in isolated ephemeral DB | Before marking Backend milestones complete | Confirms `publish_tuition_request`, `validate_tuition_schedule`, `tuition_monthly_estimate`, `guard_tuition_application`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, and `20261128090000` RLS hardening (`slots_read`, `applications_insert`, `get_released_engagement_contact`). **Tests detect SQL gaps (unequal fixed durations / `'hour'` default on direct PostgREST inserts); tests do NOT fix unpatched DB constraints.** |
| **Tier 3A: Live Supabase Integration (`M1–M3`: `UC-14`–`UC-16`)** | Run Next.js + FastAPI against shared dev/staging Supabase ONLY **after team & DB owner agree on test accounts, isolation, and cleanup protocol**; verify `T1`–`T4`, `T6` (excluding PR #68 `/tutors`) | Pre-PR for `M1–M3` (independent of PR #68 / `M4`) | End-to-end real Auth/PostgREST/RLS persistence without creating unauthorized shared-DB test accounts or polluting shared dev rows. **Mock/PGlite runs MUST NOT substitute for Tier 3.** |
| **Tier 3B: Live Supabase & Visual Parity (`M4`: `UC-12`–`UC-13`)** | Verify `/tutors` & `/tutors/[id]` against agreed dev Supabase + visual comparison with `prototype_tuition_request_search.html` & `shared-ui-ux-guidelines.md` | Only after PR #68 reconciliation & agreed shared-DB protocol | Single `<main>`, `profile_id` routing, honest `₫/giờ` / unrated / neutral fallbacks verified in DOM without fabricated data. |

---

## 2. Core Functional Verification Scenarios

1. **T1 — `UC-14` Fixed Schedule (1 day/week, Uniform Duration, Estimate Label)**:
   - Create request via 3-step `/requests/new` wizard with `schedule_mode = "fixed"`, `sessions_per_week = 1`, `session_minutes = 90`, `budget = 200000` (`Học phí/buổi`), 1 fixed slot of `90` minutes.
   - Verify draft survives Next/Back across steps 1–3 purely in React memory (zero backend draft requests; reload resets form cleanly).
   - Verify payload explicitly sends `price_unit = "session"` and stored DB row does NOT fall back to `'hour'`.
   - Verify UI renders `200.000 ₫/buổi`, `90 phút/buổi`, and `800.000 ₫` explicitly labeled **“Ước tính 4 tuần (không phải hóa đơn tháng thực tế)”**.

2. **T2 — `UC-14` Reject Unequal Fixed Slot Durations (`Q1: B`)**:
   - Attempt `POST /api/requests` with `schedule_mode = "fixed"`, `sessions_per_week = 2`, `session_minutes = 90`, slot 1 = `60` min and slot 2 = `90` min (or mismatched durations).
   - Verify API returns `422` without mutating or substituting first-session, average, or default durations.

3. **T3 — `UC-14` Flexible Schedule (Differing Start Windows, No Window-Count Billing)**:
   - Create request with `schedule_mode = "flexible"`, `sessions_per_week = 2`, `session_minutes = 90`, `budget = 180000`, and `4` selectable availability time windows across the week.
   - Verify `four_week_estimate_vnd = 180000 * 2 * 4 = 1440000` (uses `sessions_per_week = 2`, NEVER `4` availability windows).
   - Verify zero learner trial-availability inputs and zero trial-slot booking actions appear anywhere in the wizard or created detail view.

4. **T4 — `UC-15` & `UC-16` Apply, Select & Legacy `'hour'` Preservation (`Q3: A` & Confirmed `F6`)**:
   - Seed (in isolated test harness) one legacy Tuition Request with `price_unit = "hour"` (`status = "available"`) and one new request with `price_unit = "session"`.
   - Verify `/classes` and `/requests` show legacy item strictly with `₫/giờ` (NOT converted or auto-closed) and new item strictly with `Học phí/buổi` (`₫/buổi`).
   - Tutor applies to `'session'` request with `proposed_rate_unit = "session"`, applies to legacy `'hour'` request with `proposed_rate_unit = "hour"` (`₫/giờ`), and verifies cross-unit `proposed_rate_unit` mismatch returns `422`; Learner reviews applicant and selects candidate (`select_tuition_candidate`).

5. **T5 — `UC-12` & `UC-13` Public Tutor Search Unit & Dependency Honesty (`F1` Kept, Pending Cross-Module Contract)**:
   - Filter `/tutors` with `min_session_rate_vnd = 180000`, `max_session_rate_vnd = 280000` (direct `Học phí/buổi` inputs, no `8 buổi/tháng`, no hardcoded preset brackets); once `session_rate_vnd` + `session_minutes` are exposed by the coordinated `public_tutors` contract, verify cards and detail views display both `Học phí/buổi` and `Thời lượng/buổi`.
   - Verify a tutor profile that has `hourly_rate_vnd = 200000` and `session_rate_vnd = null` **is excluded** from the filtered results and renders honestly as `200.000 ₫/giờ` when unfiltered (never relabeled or converted).
   - Verify tutor detail (`/tutors/[id]`) resolves by `profile_id` (distinct from `account_id`), shows neutral state when `approved_gender` is missing/null (unless PR #68 Migration #9 is active), and displays an honest empty/unrated notice instead of fabricated stars/reviews.

6. **T6 — Auth & Chrome Parity**:
   - Accessing `/requests/new`, `/requests`, `/requests/[id]/applications`, or `/applications` unauthenticated triggers `SignInRequired.tsx` / login redirect via `authReturn.ts`.
   - Accessing `/requests/[id]/applications` as another learner is denied by RLS.
   - Inspect DOM on `/`, `/tutors`, `/tutors/[id]`, `/classes`, and `/requests/new`: exactly one `<main>` element per page.

---

## 3. Reproducible Local Verification Commands (PowerShell from `src/`)

1. **Backend Unit & Mocked-Contract Tests (`M1–M3`)**:
   ```powershell
   & "D:\Hk1(3)\IntroSE\Project_introSE\src\backend\.venv\Scripts\python.exe" -m unittest backend/tests/test_auth.py backend/tests/test_tuition_requests.py backend/tests/test_classes_and_apply.py backend/tests/test_tutor_applications.py backend/tests/test_candidate_selection.py -v
   ```

2. **Frontend Domain Unit, React Component (Vitest + RTL) & TypeScript Checks**:
   ```powershell
   npm --prefix frontend run test:unit
   npm --prefix frontend run test:components
   frontend\node_modules\.bin\tsc.cmd --noEmit --incremental false -p frontend\tsconfig.json
   ```

3. **Tier 2 PGlite RLS & SQL-Invariant Replay (Isolated, Zero Dev-DB Writes)**:
   Install `@electric-sql/pglite` once in an isolated directory (do NOT install globally or modify `supabase/migrations/`):
   ```powershell
   $pgliteDir = Join-Path $env:TEMP "tutorbridge-pglite"
   npm --prefix $pgliteDir install --no-audit --no-fund @electric-sql/pglite
   $env:NODE_PATH = Join-Path $pgliteDir "node_modules"
   node --test supabase/tests/tuition_rls_and_invariants.test.mjs
   node --test supabase/tests/rls_x2_audit.test.mjs
   ```

4. **Local Interactive Browser Verification (`M1–M3`, Isolated Local HTTP Stub + FastAPI + Next Dev)**:
   ```powershell
   npm --prefix frontend run test:e2e
   ```
