# Verification Quickstart: Tuition Request & Tutor Search (`003-tuition-requests`)

1. **Scope Hygiene on Shared Dev Supabase (`F5`)**:
   - Do **NOT** create new Auth test accounts or write synthetic/test Tuition rows onto the shared development Supabase project until the team & DB owner confirm the approved Tier 3 test-account & cleanup protocol.
   - Never treat Tier 1 mocked tests or Tier 2 PGlite tests as equivalent to live Supabase Auth/PostgREST verification.

---

## 1. Three-Tier Verification Matrix

| Tier | Scope & Mechanism | When to Run | Pass Criteria |
|---|---|---|---|
| **Tier 1: Mocked Unit & Component Tests** | Backend `unittest` with `httpx.MockTransport` for Supabase REST/RPC responses; Frontend component & Playwright/RTL tests with mocked FastAPI responses | Every milestone slice (offline-safe) | Validates schemas, `price_unit='session'` enforcement, equal `fixed` duration rejection (`422`), unit non-conversion, and `Header`/layout single-`<main>` structure. **Does NOT prove real SQL/RLS.** |
| **Tier 2: Isolated PGlite / Local Postgres RLS Replay** | Replay the ordered shared migration set from `src/supabase/migrations/` in an isolated ephemeral DB | Before marking Backend milestones complete | Confirms `publish_tuition_request`, `validate_tuition_schedule`, `tuition_monthly_estimate`, `guard_tuition_application`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, and `20261128090000` RLS hardening (`slots_read`, `applications_insert`, `get_released_engagement_contact`). **Tests detect SQL gaps (unequal fixed durations / `'hour'` default on direct PostgREST inserts); tests do NOT fix unpatched DB constraints.** |
| **Tier 3A: Live / Preview Acceptance (`M1–M3`: `UC-14`–`UC-16`)** | Run the agreed local/preview application against shared dev using approved test identities and prefixed test records; verify data-layer readiness first | After environment/data prerequisites are verified | Verifies end-to-end real Auth/PostgREST/RLS persistence, owner isolation, private data boundaries, and reserve retention using only `[TEST-PR84]` data. **Mock/PGlite runs do NOT satisfy Tier 3.** |
| **Tier 3B: Live / Preview Verification (`M4`: `UC-12`–`UC-13` non-rate)** | Verify `/tutors` & `/tutors/[id]` against preview staging + visual comparison with `prototype_tuition_request_search.html` & `shared-ui-ux-guidelines.md` | On the agreed running application | Single `<main>`, `profile_id` routing, normalized filters (`q`, `subject`, `grade_level`, `gender`, `school`, `teaching_area`, `teaching_format`), honest `Chưa có đánh giá xác thực`, and zero Tutor pricing. |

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

5. **T5 — `UC-12` & `UC-13` Non-Rate Public Tutor Search (`2026-12-02` Scope Closure Replacing `F1`)**:
   - Filter `/tutors` using `q`, `subject`, 14 `grade_level` choices (`other` distinct), `gender` (`approved_gender`), `school` (`approved_institution`), `teaching_area` (with `"TP. Thủ Đức"`/`"Thủ Đức"` normalization), and `teaching_format` (`in_person`/`online`), checking `10` cards/page pagination and URL/scroll preservation on `← Quay lại kết quả`.
   - Confirm Tutor cards and `/tutors/[id]` render zero pricing filters/fields (within the non-rate scope), show `"Chưa cung cấp"` when undisclosed, and display `"Chưa có đánh giá xác thực"` instead of fabricated stars/reviews.
   - Confirm returning from `/requests/[id]/applications` preserves queue context and never renders nested `<main>`.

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

4. **Local Interactive Browser Verification (`M1–M3` & `M4`, Isolated Local HTTP Stub + FastAPI + Next Dev)**:
   ```powershell
   npm --prefix frontend run test:e2e
   npm --prefix frontend run test:e2e:m4
   ```

---

## 4. `[TEST-PR84]` Live Acceptance Protocol

> **Live acceptance remains unverified.** Use the agreed running local/preview application and shared development project only with the provisioned test identities and the approved test-data naming/cleanup boundary. Do not create extra Auth accounts or delete shared data.
>
> One verified Learner and two verified Tutors have been provided; account validity has not yet been exercised in this acceptance run. A data-layer update has been reported applied; verify direct duration/default/unit enforcement before declaring T009 complete. Every test class must use the agreed [TEST-PR84] prefix. Record environment details with execution evidence rather than assuming local fixtures prove live behavior.

### End-to-End Acceptance Scenario (`UC-14` → `UC-15` → `UC-16` Scope Only)

1. **Learner Posts Class (`UC-14`):** Sign in with the provisioned Learner account (active `Người học` mode), open `/requests/new`, and submit a request titled `[TEST-PR84] ...` with `price_unit = "session"`, uniform `session_minutes`, an official schedule (`fixed` or `flexible`), and a private `full_address`. Verify the request renders in `/requests` with full private details, while `/classes` and `/classes/[id]` expose zero `full_address`, `user_id`, or phone/email PII.
2. **Two Verified Tutors Apply (`UC-15`):** Sign in sequentially as **Tutor 1** and **Tutor 2** (active `Gia sư` mode), open the `[TEST-PR84]` class on `/classes/[id]`, and submit valid applications matching unit `'session'`; verify both appear in each Tutor's `/applications` list with status `Đang chờ`.
3. **Learner Reviews Queue & Selects One Candidate (`UC-16`):** Return to the Learner session at `/requests/[id]/applications`, confirm ownership isolation (Guests and other users/Tutors are denied access; candidate profile links show public fields only), select **Tutor 1** (`selected`), and verify **Tutor 2** remains `Đang chờ` (`pending` reserve).
4. **Reload Persistence & Downstream Boundary Verification:** Hard-reload `/requests`, `/requests/[id]/applications` (Learner), and `/applications` (Tutor 1 & Tutor 2) to confirm database persistence and verify that neither private contact release nor official class assignment occurred prematurely. Schedule reporting (`UC-17a` `/bookings/*`) and payment checkout (`UC-18` `/transactions/*`) belong to Hiền's modules and remain excluded from this Tuition acceptance run.

## 5. Edited-Draft Regression Matrix (Local Fixture Evidence)

Use isolated local fixtures for the guard regression. Do not publish or write shared test data merely to test navigation.

1. Sign in as a fixture Learner; open /requests/new, edit a title and reach Step 2. Try each desktop/mobile header, logo, account-menu and form exit. Cancel/Escape must preserve the exact URL, step and values; confirm must reach the original destination once, and returning to the wizard must start empty.
2. Build a same-document history with entries before and after the wizard; return to the edited wizard. Exercise Back and Forward separately, cancel and confirm, and rapid repeated attempts. Confirm unchanged history length, preserved forward target, one dialog and no loop. The installed Edge proof validates pre-commit cancellation with usable entry metadata. Genuine noncancelable browser-UI recovery and other engines remain unverified; see research.md.
3. Check pristine exit, internal step Next/Back, Ctrl/Meta/middle/new-tab links, downloads and same-page anchors retain their normal behavior. Native reload/close/cross-document warnings are browser-dependent; do not claim guaranteed mobile prompts.
4. During a dialog simulate sign-out, account replacement, expiry and loss of Learner access: private draft, pending intent and listeners clear immediately. Auth revocation must not wait for confirmation.
5. Verify successful publish/reconciliation bypasses the prompt; during busy or unknown-result state, cancel preserves the operation reference and neither cancel nor confirm sends another publish or invents an outcome.
6. Selected My Applications with and without engagement_id must keep both schedule/payment placeholders disabled with a clear not-yet-integrated explanation; pending applications must not offer those actions. This check does not close T031 integration.

Run existing validation and component scripts plus TypeScript and an isolated build per frontend/package.json after implementation. The navigation suite reuses the M1–M3 fixture and complements the existing M4 audit. Prototype captures are illustration evidence only.

Local commands from `src/frontend`:

```powershell
npm run test:history-proof
npm run test:wizard-navigation
npm run test:unit
npm run test:components
npx tsc --noEmit
$env:TUITION_NEXT_DIST_DIR = '.next/wizard-build'
npm run build
```

Local results: history capability proof passed; 12 browser regression groups, 21 component tests and 9 validation tests passed; TypeScript and isolated production build passed. Existing M1–M3 publication/application flows and M4 responsive/keyboard checks also passed. No shared Supabase writes are used by these fixture checks. Missing Navigation API capability keeps the editable form unavailable; native warnings and genuine noncancelable recovery are not claimed universally supported.