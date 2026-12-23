# Verification Quickstart: Tuition Request & Tutor Search (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

1. **Scope Hygiene on Shared Dev Supabase (`F5`)**:
   - Do **NOT** create new Auth test accounts or write synthetic/test Tuition rows onto the shared development Supabase project until the team & DB owner confirm the approved Tier 3 test-account & cleanup protocol.
   - Never treat Tier 1 mocked tests or Tier 2 PGlite tests as equivalent to live Supabase Auth/PostgREST verification.

---

## 1. Three-Tier Verification Matrix

| Tier | Scope & Mechanism | When to Run | Pass Criteria |
|---|---|---|---|
| **Tier 1: Mocked Unit & Component Tests** | Backend `unittest` with `httpx.MockTransport` for Supabase REST/RPC responses; Frontend component & Playwright/RTL tests with mocked FastAPI responses | Every milestone slice (offline-safe) | Validates schemas, `price_unit='session'` enforcement, unequal `fixed` duration rejection (`422`), unit non-conversion, and `Header`/layout single-`<main>` structure. **Does NOT prove real SQL/RLS.** |
| **Tier 2: Isolated PGlite / Local Postgres RLS Replay** | Replay the ordered shared migration set from `src/supabase/migrations/` in an isolated ephemeral DB | Before marking Backend milestones complete | Confirms `publish_tuition_request`, `validate_tuition_schedule`, `tuition_monthly_estimate`, `guard_tuition_application`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, and `20261128090000` RLS hardening (`slots_read`, `applications_insert`, `get_released_engagement_contact`). **The old-12 suite measures historical gaps; the dedicated migration-13 suite verifies hardening separately. Null fixed session_minutes remains a measured gap. No live Supabase claim.** |
| **Tier 3A: Live / Preview Acceptance (`M1–M3`: `UC-14`–`UC-16`)** | Run the agreed local/preview application against shared dev using approved test identities and prefixed test records; verify data-layer readiness first | After environment/data prerequisites are verified | Verifies end-to-end real Auth/PostgREST/RLS persistence, owner isolation, private data boundaries, and reserve retention using only `[TEST-TUITION]` data. **Mock/PGlite runs do NOT satisfy Tier 3.** |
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
   - Filter `/tutors` using `q`, `subject`, 14 `grade_level` choices (`other` distinct), `gender` (`approved_gender`), `school` (`approved_institution`), `teaching_area` (with `"TP. Thủ Đức"`/`"Thủ Đức"` normalization), and `teaching_format` (`in_person`/`online`), checking `12` cards per full page (four desktop rows of three) and URL/scroll preservation on `← Quay lại kết quả`.
   - Confirm Tutor cards and `/tutors/[id]` render zero pricing filters/fields (within the non-rate scope), show `"Chưa cung cấp"` when absent and `"Không muốn chia sẻ"` for `prefer_not_to_say`, and display `"Chưa có đánh giá xác thực"` instead of fabricated stars/reviews.
   - Confirm returning from `/requests/[id]/applications` preserves queue context and never renders nested `<main>`.

6. **T6 — Auth & Chrome Parity**:
   - Accessing `/requests/new`, `/requests`, `/requests/[id]/applications`, or `/applications` unauthenticated triggers `SignInRequired.tsx` / login redirect via `authReturn.ts`.
   - Accessing `/requests/[id]/applications` as another learner is denied by RLS.
   - Inspect DOM on `/`, `/tutors`, `/tutors/[id]`, `/classes`, and `/requests/new`: exactly one `<main>` element per page.

---

## 3. Reproducible Local Verification Commands (PowerShell from `src/`)

1. **Backend Unit & Mocked-Contract Tests (`M1–M3`)**:
   ```powershell
   & "backend\.venv\Scripts\python.exe" -m unittest backend/tests/test_auth.py backend/tests/test_tuition_requests.py backend/tests/test_classes_and_apply.py backend/tests/test_tutor_applications.py backend/tests/test_candidate_selection.py -v
   ```

2. **Frontend Domain Unit, React Component (Vitest + RTL) & TypeScript Checks**:
   ```powershell
   npm --prefix frontend run test:unit
   npm --prefix frontend run test:components
   frontend\node_modules\.bin\tsc.cmd --noEmit --incremental false -p frontend\tsconfig.json
   ```

3. **Tier 2 PGlite RLS & SQL-Invariant Replay (Isolated, Zero Dev-DB Writes)**:
   Use PGlite from an isolated temp directory (do NOT install globally, change project lockfiles or modify migrations). For an available cached dependency, use:
   ```powershell
   $pgliteDir = Join-Path $env:TEMP "tutorbridge-pglite"
   npm --prefix $pgliteDir install --offline --no-save --package-lock=false --ignore-scripts --no-audit --no-fund @electric-sql/pglite@0.3.14
   $env:NODE_PATH = Join-Path $pgliteDir "node_modules"
   node --test supabase/tests/tuition_db_rules_hardening.test.mjs
   node --test supabase/tests/tuition_rls_and_invariants.test.mjs
   node --test supabase/tests/rls_x2_audit.test.mjs
   ```

4. **Local Interactive Browser Verification (`M1–M3` & `M4`, Isolated Local HTTP Stub + FastAPI + Next Dev)**:
   ```powershell
   npm --prefix frontend run test:e2e
   npm --prefix frontend run test:e2e:m4
   ```

---

## 4. `[TEST-TUITION]` Live Acceptance Protocol

> **Live acceptance remains unverified.** Use the agreed running local/preview application and shared development project only with the provisioned test identities and the approved test-data naming/cleanup boundary. Do not create extra Auth accounts or delete shared data.
>
> One verified Learner and two verified Tutors have been provided; account validity has not yet been exercised in this acceptance run. Local migration-13 hardening has been replayed. Verify the shared data-layer readiness and authenticated flow independently before declaring T009 complete; nullable legacy read metadata is not permission for unequal slot durations. Every test class must use the agreed [TEST-TUITION] prefix. Record environment details with execution evidence rather than assuming local fixtures prove live behavior.

### End-to-End Acceptance Scenario (`UC-14` → `UC-15` → `UC-16` Scope Only)

1. **Learner Posts Class (`UC-14`):** Sign in with the provisioned Learner account (active `Người học` mode), open `/requests/new`, and submit a request titled `[TEST-TUITION] ...` with `price_unit = "session"`, uniform `session_minutes`, an official schedule (`fixed` or `flexible`), and a private `full_address`. Verify the request renders in `/requests` with full private details, while `/classes` and `/classes/[id]` expose zero `full_address`, `user_id`, or phone/email PII.
2. **Two Verified Tutors Apply (`UC-15`):** Sign in sequentially as **Tutor 1** and **Tutor 2** (active `Gia sư` mode), open the `[TEST-TUITION]` class on `/classes/[id]`, and submit valid applications matching unit `'session'`; verify both appear in each Tutor's `/applications` list with status `Đang chờ`.
3. **Learner Reviews Queue & Selects One Candidate (`UC-16`):** Return to the Learner session at `/requests/[id]/applications`, confirm ownership isolation (Guests and other users/Tutors are denied access; candidate profile links show public fields only), select **Tutor 1** (`selected`), and verify **Tutor 2** remains `Đang chờ` (`pending` reserve).
4. **Reload Persistence & Downstream Boundary Verification:** Hard-reload `/requests`, `/requests/[id]/applications` (Learner), and `/applications` (Tutor 1 & Tutor 2) to confirm database persistence and verify that neither private contact release nor official class assignment occurred prematurely. Schedule reporting (`UC-17a` `/bookings/*`) and payment checkout (`UC-18` `/transactions/*`) belong to Hiền's modules and remain excluded from this Tuition acceptance run.

## 5. Edited-Draft Regression Matrix (Local Fixture Evidence)

Use isolated local fixtures for the guard regression. Do not publish or write shared test data merely to test navigation.

1. Sign in as a fixture Learner; open /requests/new, edit a title and reach Step 2. Try each desktop/mobile header, logo, account-menu and form exit. Cancel/Escape must preserve the exact URL, step and values; confirm must reach the original destination once, and returning to the wizard must start empty.
2. Build a same-document history with entries before and after the wizard; return to the edited wizard. Exercise Back and Forward separately, cancel and confirm, and rapid repeated attempts. Confirm unchanged history length, preserved forward target, one dialog and no loop. The installed Edge proof validates pre-commit cancellation with usable entry metadata. Genuine noncancelable browser-UI recovery and other engines remain unverified; see research.md.
3. Check pristine exit, internal step Next/Back, Ctrl/Meta/middle/new-tab links, downloads and same-page anchors retain their normal behavior. Native reload/close/cross-document warnings are browser-dependent; do not claim guaranteed mobile prompts.
4. During a dialog simulate sign-out, account replacement, expiry and loss of Learner access: private draft, pending intent and listeners clear immediately. Auth revocation must not wait for confirmation.
5. Verify successful publish/reconciliation bypasses the prompt; during busy or unknown-result state, cancel preserves the operation reference and neither cancel nor confirm sends another publish or invents an outcome.
6. Offer one read-only “Xem kết nối lớp học” link to `/transactions/{engagementId}` only when the application is `selected`, `trial_scheduled` or `assigned`, has a nonblank server-returned engagement ID, and its server-returned engagement status is one of `selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`, `assigned`, `disputed`. Missing ID/status, `cancelled`, unknown status, or `pending`/`withdrawn`/`closed_unselected` applications receive no link. Application status or ID alone never establishes payment/report eligibility. Opening the link performs no financial, schedule, contact-release or engagement-creation mutation. The destination uses TutorAccessGuard and backend ownership/RLS and decides all available plan/payment/report actions.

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

Local results: history capability proof passed; 12 browser regression groups, 21 component tests and 9 validation tests passed; TypeScript and isolated production build passed. Existing M1–M3 publication/application flows and M4 responsive/keyboard checks also passed. No shared Supabase writes are used by these fixture checks. Missing Navigation API capability keeps the form editable with a role="status" warning and limited history protection; native warnings and genuine noncancelable recovery are not claimed universally supported.
## 6. PA4 Homepage and Handoff Regressions

1. Run the home/application component suites before complete checks. Confirm public API bounds (three per list), independent loading/empty/error/retry states, profile_id/class routes, guest destinations, auth-loading safety and safe legacy URLs. Never substitute fixtures in runtime UI.
2. Check all eligible application statuses against every known noncancelled engagement status; deny missing ID/status, unknown/cancelled engagements and pending/withdrawn/closed applications. Verify no direct payment/report controls, and no mutation from opening the link. The real destination guard and backend/RLS remain authoritative.
3. Run the local Edge suite below for four widths, 200% text, real shared Dialog Escape/focus, legacy apply URL safety, destination read navigation and cancelled-state denial. It blocks external page requests and reuses the existing local fixture; no real accounts or shared DB writes.

```powershell
npm --prefix frontend run test:components -- src/components/home/__tests__/HomePage.test.tsx src/components/applications/__tests__/MyApplications.test.tsx
$env:TUITION_PYTHON_EXE = 'backend/.venv/Scripts/python.exe'
npm --prefix frontend run test:home-integration
```

### Latest Local Evidence (2026-12-04)

- Before UI implementation, targeted regressions: 24 failed / 5 passed against the old behavior. After correction: 29/29 passed; complete frontend domain 9/9, components 48/48, TypeScript and isolated production build passed (`TUITION_NEXT_DIST_DIR=.next/pa4-integration-build`).
- Relevant backend authentication/Tuition/public Tutor unittest: 48/48 passed with mocked transports.
- Existing dedicated latest-migration hardening suite: 7/7 passed, including assertions recording nullable legacy fixed-duration metadata. Combined latest hardening + old-12 invariants + X2 audit: 20/20 passed locally. Old-12 success alone does not prove migration 13.
- Existing M1–M3 and M4 Edge suites also passed, preserving publication, applications, reserve retention, withdrawal and responsive/keyboard flows.
- New Edge homepage/handoff: nine groups passed; images/log under ignored `frontend/.next/home-integration-results`. Four widths and 200% text passed; mobile/desktop screenshots inspected locally.

Migration 13 (`20261202150000_harden_tuition_schedule_and_unit_rules.sql`) enforces equal fixed-slot durations, per-session defaults/publication fallback and application rate-unit parity while preserving legacy hourly records. API creation requires positive `session_minutes`; legacy read DTOs remain nullable. Local SQL replay does not establish shared Supabase state. T009 and T049–T050 remain open for live verification; this feature introduces no additional migration or cross-module adapter.

These results do not establish shared Supabase acceptance, review, merge, notification delivery or official feature DoD. T009, T049 and T050 remain open.

### Focused Trust Bar and Runner Review (2026-12-04)

- Trust Bar summarizes group-appropriate identity/credential checks, delivered-lesson-based 30-day insurance, two roles after Tutor approval, and Smart AI assistance. Static product commitments do not establish live AI uptime or payout verification. Other qualified applicants remain eligible to apply.
- `npm --prefix frontend run test:components -- src/components/home/__tests__/HomePage.test.tsx`: 14/14 passed (the new Trust Bar regression initially failed before implementation).
- `node --test frontend/scripts/test-home-integration-lifecycle.test.mjs`: 3/3 passed, covering exact original bytes/pre-existing edits, refusal to overwrite unrelated edits, and failed-test cleanup awaiting a fixture's late shutdown write/exit.
- TypeScript `--noEmit --incremental false` and isolated production build (`TUITION_NEXT_DIST_DIR=.next/pa4-trust-review-build`) passed. The build wrapper captured/restored only the two config files after build exit.
- `npm --prefix frontend run test:home-integration`: all nine Edge groups passed with the existing assertions retained and additional noninteractive Trust Bar, four-commitment and >=14px checks at 390/768/1024/1440px. The runner captures original config bytes before starting Next and restores after awaited fixture shutdown in finally; unrelated edits are preserved with an explicit conflict error.
- SHA-256 before and after Edge was identical for both files: `next-env.d.ts` = `85AE5AEE75F011967CF2D25CBC342F62D69314E9D925F7F4AA3456FC2CFFCCA6`; `tsconfig.json` = `83D292A6930A317EA31EF48E220097D2CA10C6C505F41D5954795ACEF48CA3B9`. No manual post-Edge cleanup was used.
- Focused logs: `%TEMP%/tuition-review-home.log`, `tuition-review-tsc.log`, `tuition-review-build.log`, `tuition-review-edge.log`, `tuition-review-config-hashes.log`. No unchanged backend/DB or legacy browser suite was rerun. T009, T049 and T050 remain open; no live or official DoD completion is claimed.

### Uniform Contract and Application Status Verification (2026-12-04)

- From `backend`: `python -m unittest discover -s tests -t .` — 82/82 passed.
- From `frontend`: `node node_modules/vitest/vitest.mjs run` — 56/56 passed, including all six existing-application statuses and the trial-status filter; `npm run test:unit` — 9/9 passed; lifecycle cleanup tests — 3/3 passed.
- PGlite replay of `rls_x2_audit.test.mjs`, `tuition_db_rules_hardening.test.mjs` and `tuition_rls_and_invariants.test.mjs` — 20/20 passed. Shared migrations and external payment/schedule runtime were unchanged.
- TypeScript `--noEmit --incremental false` and isolated production build (`TUITION_NEXT_DIST_DIR=.next/tuition-final-build`) passed (27/27 pages); invocation-scoped cleanup restored the original Next config bytes.
- All 68 task IDs resolve; 30 relative Markdown links/anchors resolve; the four application/viewer response schemas match the runtime models and JSON schema references resolve.
- Shared Supabase/live acceptance remains pending under T009, T049 and T050.

---

## 7. Public Class Card Restoration, DB Pagination & Worker Expiry Checklist

*(Verification checklist; no execution results are claimed prior to running the checks below.)*

1. **Auth-Gated Restore & Background Revalidation**:
   - Open `/` (Tutor Mode) or `/classes`, apply a filter or switch page, navigate to `/classes/[id]`, and return (and also test a browser reload): verify loading waits until auth session resolution settles, then `sessionStorage`-cached **public** class cards restore immediately for `{viewer, role, query}` (`filters`, `page`, `page_size`) while a background revalidation request updates stale cards without clobbering newer filters (`AbortController` + monotonic sequence guard).
   - Open `/requests` (Learner Mode) and `/applications` (Tutor Mode) and verify the 30-second in-memory cache (never persisted) refreshes in the background while mutating actions (**Đóng yêu cầu**, **Rút đơn ứng tuyển**, **Khởi tạo kết nối lớp học**) wait for fresh server data.
2. **Privacy & Cross-Account Isolation**:
   - Sign in as a Tutor receiving a live targeted `is_direct_booking = true` invitation, inspect `/` or `/classes`, then inspect cached browser storage and switch accounts or sign out: verify private direct invitations are never persisted in public card caches and Account B or Guest never sees Account A's cached board state.
3. **Mutation Invalidation & Scroll Preservation**:
   - Verify request creation/closure, application submit/withdraw/reapply, direct accept/decline, and candidate selection invalidate cached public board snapshots, and verify returning from `/classes/[id]` restores `sessionStorage` board scroll keyed by board location (`home`/`classes`, not viewer; cleared on viewer change).
4. **Backend DB Pagination & Worker Background Expiry**:
   - Confirm `GET /api/classes` preserves the exact query parameters and `PublicClassListResponse` payload (`items`, `total`, `page`, `page_size`) using database-level pagination, and verify expired direct bookings are swept asynchronously in the background when the maintenance worker is active.
5. **Prototype & Regression Commands (run from `src/`)**:

```powershell
npm --prefix frontend run test:prototype
npm --prefix frontend run test:components
$env:NODE_PATH = (Resolve-Path frontend/node_modules).Path
node --test supabase/tests/public_classes_rpc.test.mjs
backend\.venv\Scripts\python.exe -u -m unittest discover -s backend/tests -t backend -p "test_*.py" -v
```
