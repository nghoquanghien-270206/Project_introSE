# Tasks: Tuition Request, Tutor Search & Class Applications (`005-tuition-request-search`)

**Input**: Design documents in `src/specs/005-tuition-request-search/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/README.md](./contracts/README.md), [contracts/tuition-api.json](./contracts/tuition-api.json), [contracts/frontend-routes-and-ui.md](./contracts/frontend-routes-and-ui.md), [quickstart.md](./quickstart.md))  
**Global Feature Gate Status (`T001`)**: **`FAIL / BLOCKED ON GOVERNANCE ALIGNMENT`** — Constitution Principles II (`>= 2` days) & V (in-system trial slot selection/confirmation) remain unresolved with [constitution.md](../../.specify/memory/constitution.md) (`v1.0.0`). **Under Constitution authority, Gate `T001` blocks ALL official DoD clearance & merge to `main` (`T002`–`T050`)**.  
**Local Experimental Directive (`feat/pa4-tuition-vo-clean`, 2026-12-01)**: Per Anh Võ's explicit local experimental authorization on `feat/pa4-tuition-vo-clean` (Draft PR `#84`), Foundation (`T002`–`T008`), M1 (`UC-14`: `T010`–`T014`, `T016`–`T018`), M2 (`UC-15` Part 1: `T019`–`T026`), M3A (`T027`–`T032`), and M3B (`T033`–`T038`) — plus partial `T015` — have been implemented and verified locally (Tier 1 unit/Vitest RTL/mocked-contract + Edge browser E2E against local HTTP stub + Tier 2 isolated PGlite 12-migration RLS replay with deterministic X2 quote clock fix) without claiming team approval, patching `T009` DB gaps, running live shared-Supabase tests (`T049`–`T050`), or clearing `T001`.  
**Remote Sync Baseline (`git fetch origin`, 2026-12-01)**: `origin/main` = `77d486e` (PR #64 merged over PR #81 `82cef72` & PR #82 `2fc0bf6`) đã có sẵn trong `HEAD` qua merge commit `1a9c626` (kế tiếp `72fd798`): includes PR #69/#78 Insurance/Payments (`20261129110000`), PR #75 B1 stack, PR #76 Tutor rate removal spec, PR #77/#79/#82 (`Bảng tin lớp` → `/classes`, Tutor Mode `Lịch dạy` → `/tutors/schedule`, motion tokens), and newly landed PR #64/#68/#81 (Tutor onboarding/verification/schedule, `/tutors`, `/tutors/[id]`, `/tutor/ai-cv`, `routers/tutor_profiles.py`, `routers/tutor_cv.py`, plus migrations `20261129100000` [`approved_gender` on `public_tutors`], `20261130100000` [drops `hourly_rate_vnd` from `public_tutors`], `20261201090000` [`reserve_tutor_cv_generation`]). M3B `candidate_queue.py` was updated to drop `hourly_rate_vnd` from `public_tutors` select after `20261130100000`. `gh` CLI is unavailable locally, so GitHub Web PR review metadata is unverified beyond fetched git refs & user confirmation (`PR #84`).

## Task Dependency & Blockers Legend

- `[GLOBAL GATE: T001]` applies to **every** code/runtime task (`T002`–`T050`): no implementation PR or shared DB writes may start until Constitution alignment (`T001`) is approved by the team.
- `[INDEPENDENT]`: After `T001` passes, technically executable using only `origin/main` (`77d486e`) auth/UI/DB foundations (no external PR merge or new Tutor contract needed).
- `[DEPENDENT: ...]`: Requires earlier tasks in this plan, PR #68 ownership reconciliation, or agreed shared-DB test-hygiene approval.
- `[BLOCKED: ...]`: Externally blocked even after `T001` passes until Tutor/Product/DB owners confirm missing schema/product contracts (never synthesize data or build competing PR #68 routes).

---

## Phase 1: Global Governance Gate & Pre-Implementation Setup

**Purpose**: Resolve Constitution alignment (`T001`) before coding, and verify shared navigation & FastAPI CORS wiring.

- [ ] T001 [GLOBAL GATE] Submit & approve the Constitution amendment PR drafted in `plan.md` (Principles II, IV, V & Financial Policies §3) in `.specify/memory/constitution.md` (`>= 3/4` majority Scrum vote per Governance §2 + `>= 1` approving peer review comment per Principle VII before merging to `main`; distinguishes `feat/*` branch rules vs Quality Gate / DoD / merge without adding unstated conditions) — **UNRESOLVED; BLOCKS clearing Quality Gate / DoD / merge for `T002`–`T050`**
- [X] T002 [P] [INDEPENDENT] Audit navigation links in `frontend/src/components/navigation/navigation.ts` to prepare updating guest/learner `Tìm gia sư` (`/?view=tutors#market` → `/tutors`) and guest/tutor `Bảng tin lớp` (`/?view=classes#market` → `/classes`) without breaking shared routes (`/bookings` của Hiền gồm downstream `UC-17a`, `/messages`, `/transactions`, `/admin`) or Tutor nav label (`Lịch dạy` → `/tutors/schedule`, `UC-11` phần Nhân) *(audit done; `/tutors` & `/classes` nav switch completed in M2/M4)*
- [X] T003 [P] [INDEPENDENT] Add `"DELETE"` to CORS `allow_methods` (`["GET", "PATCH", "POST", "DELETE", "OPTIONS"]`) and verify shared router mounting points in `backend/main.py`

---

## Phase 2: Foundational Shared Validation, Error Handling, RLS Harness & DB-Gap Coordination

**Purpose**: Establish canonical domain vocabularies, strict `'session'` / uniform-duration validators, public/private DTO boundaries, real RLS test harnesses across all 8 ordered migrations, and DB-gap coordination before any User Story slice.

**⚠️ CRITICAL**: Blocked by `T001` for team merge/DoD. Under Anh Võ's local experimental directive, `T004`–`T007` are implemented and `T008` passes in isolated local PGlite across all 12 ordered migrations (`tuition_rls_and_invariants.test.mjs` `3/3` + `rls_x2_audit.test.mjs` `9/9`); `T009` (3 measured DB-layer gaps) remains open pending DB owner coordination.

- [X] T004 [INDEPENDENT] Create canonical Tuition domain enums and normalizers (14 exact DB `grade` values `'grade_1'`..`'grade_12'`, `'university'`, `'other'`; 7 `day_of_week` strings `'monday'`..`'sunday'`; `learning_mode` `'in_person' | 'online'`; subject & area/district alias normalization reconciling `"TP. Thủ Đức"` vs `"Thủ Đức"`) in `backend/schemas/tuition_common.py` and `frontend/src/lib/tuition/constants.ts`
- [X] T005 [P] [INDEPENDENT] Implement shared schedule & unit validators in `backend/services/tuition_validation.py` enforcing `sessions_per_week between 1 and 7`, `budget > 0`, explicit `price_unit = "session"` on new writes, positive `session_minutes between 1 and 1440` for BOTH `fixed` and `flexible`, strict equal `(end_time - start_time) == session_minutes` across every `fixed` slot (rejecting mismatched lengths with `422` without first-slot/average/default fallback), non-overlapping `HH:mm` minute-precision ranges, `in_person` public vs private address presence (`public_street`, `district`, `full_address`), and `4-week estimate = budget * sessions_per_week * 4` (`Q1: B`, `Q2: B`, `Q3: A`)
- [X] T006 [P] [INDEPENDENT] Implement shared Supabase PostgREST/RPC proxy helpers in `backend/services/supabase_proxy.py` reusing `dependencies/auth.py` and `app.state.supabase` (`httpx.AsyncClient` + forwarded Bearer JWT, zero `service_role`) with safe DB error mapping
- [X] T007 [P] [INDEPENDENT] Create frontend typed API client & shared Vietnamese display formatters (explicit `Học phí/buổi` `₫/buổi`, preserved read-only `₫/giờ` for legacy `'hour'`, `Thời lượng/buổi`, and explicit 4-week estimate disclaimer) in `frontend/src/lib/tuition/api.ts` and `frontend/src/lib/tuition/formatters.ts`
- [X] T008 [INDEPENDENT] Add direct PGlite RLS & SQL-invariant replay suite in `supabase/tests/tuition_rls_and_invariants.test.mjs` replaying all 12 ordered migrations (`20261116090000` through `20261201090000`) to verify: (a) X2 RLS hardening from `20261128090000` (`slots_read` & `applications_insert` enforcing `not needs_spec_review`, `get_released_engagement_contact` denying PII on `'cancelled'` engagements, `tuition_request_private_details.full_address` denied to non-owners, `tutor_applications.gender` isolated from public/Learners), (b) explicit `'session'` persistence bypassing SQL `'hour'` defaults via RPC, (c) `tuition_monthly_estimate` SQL equality with `budget * 4 * sessions_per_week`, and (d) explicit measurement of remaining DB-layer gaps (unequal `fixed` slot durations, `'hour'` defaults via direct PostgREST `GRANT INSERT`, and direct `class_applications` rate-unit mismatch bypassing FastAPI) *(executed locally in isolated `@electric-sql/pglite` env: `tuition_rls_and_invariants.test.mjs` `3/3` + `rls_x2_audit.test.mjs` `9/9` passed; DB gaps remain unpatched under `T009`)*
- [ ] T009 [DEPENDENT: T008] Coordinate additive DB hardening proposal with DB owner (`@nghoquanghien-270206`) for remaining unpatched SQL gaps identified in `T008` (`validate_tuition_schedule` equal `fixed` slot durations + `session_minutes IS NOT NULL`, `guard_tuition_application` rate-unit match, and direct `GRANT INSERT/UPDATE` hardening) — note: test detection in `T008` does NOT fix DB enforcement

**Checkpoint**: Governance Gate `T001` remains unresolved; Foundation validators/proxy/formatters (`T002`–`T007`) ready; Tier 2 isolated PGlite RLS suite (`T008`) executed & passing (`3/3` + `rls_x2_audit` `9/9`) across all 12 ordered migrations; 3 measured DB gaps remain open under `T009`.

---

## Phase 3: User Story 2 — Create, Publish & Manage Owned Tuition Requests with Official Schedule (`UC-14`, Milestone M1 🎯 Core MVP Slice)

**Goal**: Signed-in Learners in `Người học` mode create and publish new `'session'` (`Học phí/buổi`) tuition requests via the 3-step in-memory wizard (`fixed` or `flexible`, `1..7` days/week, uniform `Thời lượng/buổi`), view owned requests across all 4 lifecycle states, and close eligible open requests (`FR-007`–`FR-012`, `FR-018`–`FR-019`, `SC-002`, `SC-003`).

**Independent Test**: Sign in as Learner (`Người học`), publish both a `1 day/week` `fixed` request and a multi-window `flexible` request with `price_unit = "session"` and uniform `session_minutes`, confirm `422` rejection on unequal `fixed` daily durations, verify `Outcome unknown` reconciliation via `GET /api/requests/by-publication/{publication_key}`, verify `OwnedTuitionRequest` includes `full_address` while `PublicClass*` excludes it, confirm in-memory draft reset on reload, confirm Landing `/` removes `Đặt học thử`, and run PGlite RLS verification.

### Tests for User Story 2

- [X] T010 [P] [US2] [INDEPENDENT] Add backend contract & unit tests (valid `1`-day/week `fixed` and `flexible`, `422` on unequal `fixed` slot durations, `422` on `price_unit != 'session'`, `422` on invalid `learning_mode`/`grade`/`day_of_week` or missing `in_person` `full_address`, `publication_key` / `Outcome unknown` reconciliation, closure with mandatory `closure_reason`) in `backend/tests/test_tuition_requests.py` *(10/10 mocked-transport contract tests + 12/12 `test_auth.py` tests passed; does not prove live Postgres persistence)*
- [X] T011 [P] [US2] [INDEPENDENT] Add frontend component tests for `/requests/new` 3-step in-memory draft preservation/discard, uniform `session_minutes` lock/validation, simultaneous `Học phí/buổi` + `Thời lượng/buổi` + estimate disclaimer rendering, `/requests` 4-status display (`available`, `in_trial`, `assigned`, `cancelled`), and single-`<main>` parity in `frontend/src/components/requests/__tests__/RequestWizard.test.tsx` *(passed in Vitest + RTL `RequestWizard.test.tsx` alongside 9/9 unit tests in `tuitionValidation.test.mts`, `tsc --noEmit`, and repo `verify-tuition-m1-m3.mjs` Edge E2E)*

### Implementation for User Story 2

- [X] T012 [P] [US2] [INDEPENDENT] Define Pydantic schemas `CreateTuitionRequestPayload` (`publication_key: UUID`, `title` len `5..200`, `subject` len `2..100`, `additional_subjects: list[str]`, 14-enum `grade`, `learning_mode: Literal["in_person", "online"]`, `public_street`, `district`, `public_area`, `full_address` len `<= 1000`, `schedule_type: Literal["fixed", "flexible"]`, `sessions_per_week: int` `1..7`, `session_minutes: int` `1..1440`, `budget > 0`, `price_unit: Literal["session"]`, `student_information`/`tutor_requirements`/`student_notes` len `<= 1000`, `schedule_slots` with `day_of_week` `'monday'..'sunday'`), `OwnedTuitionRequest` (owner-only `full_address`, `publication_key`, `closure_reason`, `closed_at`, legacy `PriceUnit` `'hour'|'session'`), and `CloseRequestPayload` (`closure_reason` min len `1`) in `backend/schemas/tuition_requests.py`
- [X] T013 [US2] [INDEPENDENT] Implement request service calling `publish_tuition_request` RPC (passing `'session'` explicitly so SQL `'hour'` default is never triggered), `publication_key` lookup reconciliation, owned request list (`tuition_requests` + `tuition_request_private_details` + `tuition_monthly_estimate` + application counts), and `close_tuition_request` RPC in `backend/services/tuition_requests.py` (depends on T005, T006, T012)
- [X] T014 [US2] [INDEPENDENT] Expose Learner endpoints (`POST /api/requests`, `GET /api/requests/mine`, `GET /api/requests/by-publication/{publication_key}`, `PATCH /api/requests/{request_id}/close`) in `backend/routers/tuition_requests.py` and mount in `backend/main.py`
- [X] T015 [P] [US2] [INDEPENDENT] Update `frontend/src/components/navigation/navigation.ts` (`Tìm gia sư` → `/tutors`, `Bảng tin lớp` → `/classes`) and make minimal Landing cleanup in `frontend/src/app/page.tsx` connecting CTA links to Tuition routes while removing mock `Đặt học thử` modal/button without expanding to `UC-11` (Nhân's `/tutors/schedule`) or `UC-17a` (Hiền's `/bookings`) *(Landing `page.tsx` cleaned in M1, `Bảng tin lớp` → `/classes` enabled in M2, and `Tìm gia sư` → `/tutors` enabled in M4)*
- [X] T016 [US2] [INDEPENDENT] Implement Step 1–3 request wizard (Step 1 class/public-vs-private address/`Học phí/buổi`/`additional_subjects`/`student_information`/`tutor_requirements`/`student_notes`; Step 2 `fixed`/`flexible` >= 1 day/week & uniform `Thời lượng/buổi` with zero trial availability fields; Step 3 review + 4-week estimate disclaimer + `Outcome unknown` `Kiểm tra trạng thái`) using strict React in-memory draft + discard dialog (`Dialog.tsx`) in `frontend/src/components/requests/TuitionRequestWizard.tsx` and route `frontend/src/app/requests/new/page.tsx` (wrapped by `SignInRequired.tsx` / `PrivateArea.tsx` Learner role guard, single `<main>`)
- [X] T017 [US2] [INDEPENDENT] Implement Learner request management list (`Yêu cầu học của tôi`, rendering `Học phí/buổi`, `Thời lượng/buổi`, read-only `₫/giờ` for legacy rows, distinct badges across `available`/`in_trial`/`assigned`/`cancelled`, empty state `Bạn chưa có yêu cầu học nào`, close modal with mandatory reason) in `frontend/src/components/requests/MyRequestsList.tsx` and route `frontend/src/app/requests/page.tsx`
- [X] T018 [US2] [DEPENDENT: T008, T013] Run PGlite/SQL verification for `UC-14` in `supabase/tests/tuition_rls_and_invariants.test.mjs` proving `publish_tuition_request` writes `price_unit='session'` and `session_minutes`, private `full_address` is denied to non-owners, and `Outcome unknown` `publication_key` uniqueness returns the existing request without duplicates (note: direct PostgREST unequal-`fixed` protection awaits `T009`) *(executed locally & passed in isolated `@electric-sql/pglite` across all 8 migrations; unpatched DB-layer gaps explicitly tracked under `T009`)*

**Checkpoint (M1)**: `UC-14` web UI + FastAPI endpoints implemented and passing Tier 1 unit + Vitest RTL (`RequestWizard.test.tsx`) + mocked-contract tests, TypeScript check, interactive Edge browser verification (`verify-tuition-m1-m3.mjs`), and Tier 2 isolated PGlite RLS replay (`T008`, `T018`); live shared Supabase DB run (`T049`–`T050`) and `T009` DB hardening remain open.

---

## Phase 4: User Story 3 — Browse Public Class Board, Inspect Public Details & Apply as Verified Tutor (`UC-15` Part 1, Milestone M2)

**Goal**: Guests/users browse public open classes (`/classes`, `/classes/[id]`) strictly adhering to the PII-safe `PublicClassSummary`/`PublicClassDetail` contract (`additionalProperties: false` — omitting `full_address`, `user_id`, `publication_key`, phone, email), and verified Tutors in `Gia sư` mode submit at most one application per eligible class (`FR-013`, `FR-014`, `FR-018`, `FR-019`, `SC-004`).

**Independent Test**: View `/classes` and `/classes/[id]` as Guest, Learner, unverified Tutor, and verified Tutor (`Gia sư` mode); confirm zero private `full_address`/user_id/phone/email leakage while rendering all public context (`additional_subjects`, `student_information`, `tutor_requirements`, `student_notes`), simultaneous `Học phí/buổi` + `Thời lượng/buổi` (+ legacy `₫/giờ` un-converted), self/duplicate application rejection via `guard_tuition_application`, and `'session'` unit persistence on per-session requests.

### Tests for User Story 3

- [X] T019 [P] [US3] [INDEPENDENT] Add backend tests for `GET /api/classes`, `GET /api/classes/{request_id}`, and `POST /api/classes/{request_id}/apply` verifying zero PII fields in serialized public JSON (`full_address`, `user_id`, `publication_key` absent), `'session'` unit enforcement on per-session classes, `'hour'` unit preservation on legacy `'hour'` open classes (never auto-closed or converted), `422` rejection when `proposed_rate_unit` mismatches target class `price_unit`, and duplicate/self/unverified rejections in `backend/tests/test_classes_and_apply.py` *(mocked-transport contract tests passed; does not prove live Postgres persistence)*
- [X] T020 [P] [US3] [INDEPENDENT] Add frontend tests for `PublicClassBoard` and `PublicClassDetail` (public PII omission, full public detail rendering, simultaneous `Học phí/buổi` + `Thời lượng/buổi`, legacy `₫/giờ` un-converted badge, role/verification guard on `Ứng tuyển nhận lớp`) in `frontend/src/components/classes/__tests__/ClassBoard.test.tsx` *(passed in Vitest + RTL `ClassBoard.test.tsx` alongside `tuitionValidation.test.mts`, `tsc --noEmit`, and Edge browser E2E verification)*

### Implementation for User Story 3

- [X] T021 [P] [US3] [INDEPENDENT] Define Pydantic schemas `PublicClassSummary`, `PublicClassDetail` (`extra="forbid"`, public columns ONLY — excluding `full_address`, `user_id`, `publication_key`, phone, email; returning `price_unit`, `session_minutes`, `four_week_estimate_vnd`, `additional_subjects`, `student_information`, `tutor_requirements`, `student_notes`, `schedule_slots`), `PublicClassListResponse`, and `ApplyClassPayload` (`note` <= 1000, `proposed_rate`, `proposed_rate_unit: Literal["hour", "session"] | None`: validated against target class's stored `price_unit` — `'hour'` for legacy `'hour'` classes, `'session'` for `'session'` classes) in `backend/schemas/classes.py`
- [X] T022 [US3] [INDEPENDENT] Implement public class discovery & tutor apply service querying open `tuition_requests` (`status='available'`, `not needs_spec_review`, explicit public columns ONLY — never joining `tuition_request_private_details`, never auto-closing legacy `'hour'` requests) and inserting into `class_applications` via `guard_tuition_application` enforcing `proposed_rate_unit == target.price_unit` (`'session'` on new classes, `'hour'` on legacy `'hour'` classes; `422` on mismatch) in `backend/services/classes.py`
- [X] T023 [US3] [INDEPENDENT] Expose `GET /api/classes`, `GET /api/classes/{request_id}`, and `POST /api/classes/{request_id}/apply` in `backend/routers/classes.py` and mount in `backend/main.py`
- [X] T024 [US3] [INDEPENDENT] Build `/classes` board page (filters by `subject`, `grade`, `area`, `schedule_type`, direct budget filter respecting `'hour'` vs `'session'` separation, rendering `Học phí/buổi` + `Thời lượng/buổi` + 4-week estimate disclaimer, empty state `Chưa có lớp học nào`) in `frontend/src/components/classes/PublicClassBoard.tsx` and `frontend/src/app/classes/page.tsx`
- [X] T025 [US3] [DEPENDENT: T024] Build `/classes/[id]` detail & apply confirmation modal (`Ứng tuyển nhận lớp` dialog stating applying does not assign class or trigger payment, displaying full public context & `₫/buổi`/`₫/giờ`, matching `proposed_rate_unit` strictly to the class's stored unit `'session'` or legacy `'hour'` without silent conversion, blocking duplicates/self-owned classes, redirecting Guests via `SignInRequired.tsx`) in `frontend/src/components/classes/PublicClassDetail.tsx` and `frontend/src/app/classes/[id]/page.tsx`
- [X] T026 [US3] [DEPENDENT: T008, T022] Run PGlite/RLS verification in `supabase/tests/tuition_rls_and_invariants.test.mjs` proving unauthenticated & non-owner `SELECT` cannot reach `tuition_request_private_details`, `slots_read` & `applications_insert` enforce `not needs_spec_review` (`20261128090000`), `guard_tuition_application` rejects self-applications / unverified profiles / duplicate `(request_id, tutor_id)`, and API-originated `'session'` persists cleanly (while tracking unpatched direct-insert `'hour'` default under `T009`) *(executed locally & passed in isolated `@electric-sql/pglite`; direct SQL rate-unit & `'hour'` default gaps explicitly tracked under `T009`)*

**Checkpoint (M2)**: Class discovery (`/classes`, `/classes/[id]`) and verified Tutor apply pass Tier 1 unit + Vitest RTL (`ClassBoard.test.tsx`) + mocked-contract tests, interactive Edge browser verification, and Tier 2 isolated PGlite RLS replay (`T026`); live shared Supabase DB run (`T049`–`T050`) and `T009` remain open.

---

## Phase 5: User Story 4 — Manage My Applications & Withdraw Pending Applications (`UC-15` Part 2, Milestone M3A)

**Goal**: Verified Tutors in `Gia sư` mode track submitted applications with 6 mutually exclusive semantic badges (`>= 14 px`), withdraw `pending` applications safely, read externally recorded statuses (`trial_scheduled`, `assigned`), and render navigation handoffs toward Hiền's external `UC-17a` (`Thông báo lịch học`) / `UC-18` (`Thanh toán`) modules only when eligible per external module contracts — without implementing or modifying Hiền's `UC-17a` schedule-reporting forms/APIs (`FR-015`, `FR-017`, `FR-019`, `SC-004`).

**Independent Test**: Sign in as verified Tutor (`Gia sư` mode) with applications in `pending`, `selected`, `closed_unselected`, `assigned`, and `withdrawn`; verify mutually exclusive status badges, confirm `pending` withdrawal triggers `withdraw_tuition_application` RPC + `application_withdrawn` event, and verify non-pending withdrawals fail cleanly.

### Tests for User Story 4

- [X] T027 [P] [US4] [INDEPENDENT] Add backend tests for `GET /api/applications/mine` (status mapping including external `trial_scheduled`/`assigned`/`closed_unselected` states) and `DELETE /api/applications/{application_id}` (`withdraw_tuition_application` RPC, rejecting non-pending withdrawal) in `backend/tests/test_tutor_applications.py` *(mocked-transport contract tests passed; does not prove live Postgres persistence)*
- [X] T028 [P] [US4] [INDEPENDENT] Add frontend tests verifying badge exclusivity (`Đang chờ`, `Đã được chọn`, `Đã có gia sư nhận`, `Đã đóng`, `Đã rút đơn`, `Đã nhận lớp`), read-only external status display, conditional handoff entries toward Hiền's `UC-17a`/`UC-18` modules on `Đã được chọn` only, and withdraw confirmation modal (`Dialog.tsx`) in `frontend/src/components/applications/__tests__/MyApplications.test.tsx` *(passed in Vitest + RTL `MyApplications.test.tsx` alongside badge unit test, `tsc --noEmit`, and desktop/mobile Edge browser E2E)*

### Implementation for User Story 4

- [X] T029 [P] [US4] [INDEPENDENT] Define `ClassApplicationSummary` (`id`, `request_id`, `tutor_id`, `tutor_profile_id`, `tutor_display_name`, `note`, `proposed_rate`, `proposed_rate_unit`, `status`, `applied_at`, `updated_at`, `selected_at`) and `WithdrawApplicationResponse` schemas in `backend/schemas/applications.py` preserving stored `proposed_rate_unit` (`'hour'|'session'`) faithfully
- [X] T030 [US4] [INDEPENDENT] Implement `GET /api/applications/mine` and `DELETE /api/applications/{application_id}` calling `withdraw_tuition_application` RPC in `backend/services/applications.py` and `backend/routers/applications.py` (using `"DELETE"` CORS from `T003`)
- [X] T031 [US4] [DEPENDENT: T030] Build `/applications` page (`Ứng tuyển của tôi`, empty state `Bạn chưa gửi đơn ứng tuyển`, role guard requiring `Gia sư` mode, `>= 14 px` semantic badges, `Xem lớp học` link, read-only sync of external status fields, and conditional handoffs toward Hiền's `UC-17a` `Thông báo lịch học` / `UC-18` `Thanh toán` modules only when eligible per Hiền's contract — without creating or editing `UC-17a` forms/APIs) in `frontend/src/components/applications/MyApplicationsList.tsx` and `frontend/src/app/applications/page.tsx`
- [X] T032 [US4] [DEPENDENT: T008, T030] Verify directly in `supabase/tests/tuition_rls_and_invariants.test.mjs` that `withdraw_tuition_application` rejects non-owners and non-pending statuses under RLS and writes `application_withdrawn` to `tuition_request_events` *(executed locally & passed in isolated `@electric-sql/pglite` across all 8 migrations)*

**Checkpoint (M3A)**: Tutor application lifecycle (`apply` → `track` → `withdraw`) passes Tier 1 unit + Vitest RTL (`MyApplications.test.tsx`) + mocked-contract tests, interactive Edge browser verification, and Tier 2 isolated PGlite RLS replay (`T032`); live shared Supabase DB run (`T049`–`T050`) remains pending.

---

## Phase 6: User Story 5 — Manage Candidate Applications Queue & Reserve Pool (`UC-16`, Milestone M3B)

**Goal**: Signed-in Learners (`Người học` mode) inspect applicant queues for owned requests, view public applicant profiles (preserving queue return context), select at most 1 eligible candidate via `select_tuition_candidate` (which returns `void` and writes `candidate_selected` outbox event while keeping reserve applicants `'pending'`), and view read-only states recorded externally by Hiền's `UC-17a`/`UC-18`/`UC-19` workflows (`in_trial`, `assigned`, `get_released_engagement_contact`, `recruitment_paused_at`) (`FR-016`, `FR-017`, `SC-005`).

**Independent Test**: Have two verified Tutors apply to a Learner's request; view `/requests/[id]/applications`, confirm selection of one candidate via modal, verify reserve applicant stays `pending`, simulate concurrent selection conflict and confirm stale rejection + queue refresh, and run PGlite RLS tests verifying `applications_one_active_candidate`, `candidate_selected` payload (`monthly_tuition`), and `get_released_engagement_contact` isolation.

### Tests for User Story 5

- [X] T033 [P] [US5] [INDEPENDENT] Add backend tests for `GET /api/requests/{request_id}/applications` (owner check + `tutor_profile_id` vs `tutor_id` distinction) and `POST /api/requests/{request_id}/select` (`select_tuition_candidate` void RPC, `409` concurrent conflict error, nullable `engagement_id`/`released_contact` prior to downstream `UC-18`) in `backend/tests/test_candidate_selection.py` *(mocked-transport contract tests passed; does not prove live Postgres persistence)*
- [X] T034 [P] [US5] [INDEPENDENT] Add frontend tests for `CandidateQueueView` (selection modal warning that selection keeps reserve waiting and does not assign/release unpaid contact/schedule trial, stale refresh banner, read-only `in_trial`/`assigned`/reopened recruitment display) in `frontend/src/components/requests/__tests__/CandidateQueue.test.tsx` *(passed in Vitest + RTL `CandidateQueue.test.tsx` alongside desktop/mobile Edge browser E2E verification)*

### Implementation for User Story 5

- [X] T035 [P] [US5] [INDEPENDENT] Define `CandidateSelectionPayload`, `CandidateSelectionResult` (`request_id`, `application_id`, `status: "selected"`, optional nullable `engagement_id` & `released_contact`), and applicant queue DTOs (distinct `tutor_id` account UUID and `tutor_profile_id` public profile UUID) in `backend/schemas/candidate_queue.py`
- [X] T036 [US5] [INDEPENDENT] Implement candidate queue lookup (joining only approved public tutor fields) and atomic candidate selection via `select_tuition_candidate` RPC + read-only lookup of any existing downstream `class_engagements` / `get_released_engagement_contact` in `backend/services/candidate_queue.py` and extend `backend/routers/tuition_requests.py` (`GET /api/requests/{request_id}/applications`, `POST /api/requests/{request_id}/select`)
- [X] T037 [US5] [DEPENDENT: T036] Build `/requests/[id]/applications` page (`Hàng đợi ứng viên`, `Xem hồ sơ` preserving queue return query context, `Chọn gia sư` confirmation `Dialog.tsx`, concurrent conflict reload handling, read-only `in_trial`/`assigned`/reopened recruitment states, zero payment/contact-bypass actions) in `frontend/src/components/requests/CandidateQueueView.tsx` and `frontend/src/app/requests/[id]/applications/page.tsx`
- [X] T038 [US5] [DEPENDENT: T008, T036] Verify directly in `supabase/tests/tuition_rls_and_invariants.test.mjs` under real RLS & unique index `applications_one_active_candidate` that concurrent `select_tuition_candidate` calls allow at most 1 `'selected'` candidate, preserve `'pending'` reserve rows, record `candidate_selected` (`tuition_unit`, `monthly_tuition`) in `tuition_request_events`, and enforce `20261128090000` `get_released_engagement_contact` denials on non-owners / unreleased / `'cancelled'` engagements *(executed locally & passed in isolated `@electric-sql/pglite` across all 8 migrations)*

**Checkpoint (M3B / Core Market Loop Local Prototype)**: `UC-14` + `UC-15` + `UC-16` implemented locally and verified via Tier 1 unit + Vitest RTL (4 files, 6 tests) + mocked-contract tests (`31/31`), interactive Edge browser E2E against a local HTTP stub (`verify-tuition-m1-m3.mjs`), and Tier 2 isolated PGlite 8-migration RLS replay (`T008`, `T018`, `T026`, `T032`, `T038`); `T009` DB hardening, Tier 3 real Supabase DB E2E (`T049`–`T050`), `M4` (`UC-12`/`UC-13`), and Global Gate `T001` remain pending.

---

## Phase 7: User Story 1 — Search Verified Tutors & View Public Profile (`UC-12`, `UC-13`, Milestone M4 — Reconciled with PR #68 & External Blockers Isolated)

**Goal**: Expose verified public tutor search (`/tutors`) and profile detail (`/tutors/[id]`) building directly on PR #68's merged endpoints/files on `origin/main` (zero competing `/api/tutors` or `/tutors` implementations), honoring `profile_id` vs `account_id`, honest unrated review states, `approved_gender` (`20261129100000`), and strict isolation of blocked per-session Tutor rate filters (`F1` after `20261130100000` dropped `hourly_rate_vnd` from `public.public_tutors`) (`FR-001`–`FR-006`, `SC-001`).

**⚠️ PR #68 INHERITED ON `origin/main` (`1a9c626`) & TUTOR CONTRACT COORDINATION**: PR #68 (`20245a0`) has merged onto `origin/main` (`77d486e`) and is already contained in `HEAD` (`1a9c626`). Do NOT create competing Tutor search routers/pages — enhance the shared files directly (`backend/routers/tutor_profiles.py` [`GET /api/tutors`, `GET /api/tutors/{profile_id}`], `backend/schemas/tutor_profiles.py`, `backend/services/tutor_profiles.py`, `frontend/src/app/tutors/page.tsx`, `frontend/src/app/tutors/[id]/page.tsx`, `PublicTutorDirectory.tsx`, `PublicTutorDetail.tsx`, `frontend/src/lib/tutors/*`). Note that `origin/main` already includes `20261129100000` (exposing `public.public_tutors.approved_gender`) and `20261130100000` (dropping `hourly_rate_vnd` from `public.public_tutors` per PR #76). On `F1`, Anh Võ **keeps** `Học phí/buổi` kèm `Thời lượng/buổi` pending cross-module alignment; do NOT restore Tutor rate, re-label `hourly_rate_vnd`, or fabricate rates/reviews.

**Independent Test (Unblocked Shell / Prototype Parity)**: Using only the contracts already on `origin/main`, verify `/tutors` and `/tutors/[id]` as Guest and Learner: search/filter across `subject` (with alias normalization), all 14 `grade_level` values (`other` isolated), `school` (`approved_institution`), `teaching_area`/`teaching_format` (with `"TP. Thủ Đức"`/`"Thủ Đức"` normalization), and `gender` (`approved_gender`); `<= 10` cards/page + URL/scroll preservation; `profile_id` routing + `/requests/[id]/applications` return context; honest `Chưa có đánh giá xác thực`; single `<main>`; and zero `Đặt học thử`, fabricated prices, or private `tutor_applications` leaks.

### A. Inherited PR #68 Prototype & Filter Tasks (Executable with Existing `origin/main` Contracts; `T001` Still Governs Official Merge)

- [X] T039 [US1] [INHERITED VIA MERGE `1a9c626`] Inherit PR #68 merged onto `origin/main` (`77d486e` → `1a9c626`) so `/tutors`, `/tutors/[id]`, and `routers/tutor_profiles.py` use ONE shared codebase with zero competing routes while keeping `Bảng tin lớp` → `/classes` and `Lịch dạy` → `/tutors/schedule` *(non-rate prototype parity & tests remain under `T040`–`T045`)*
- [X] T040 [P] [US1] [DEPENDENT: T039] Extend existing `GET /api/tutors` & `GET /api/tutors/{profile_id}` in `backend/routers/tutor_profiles.py`, `backend/schemas/tutor_profiles.py`, and `backend/services/tutor_profiles.py` (which already support `subject`, `grade_level`, `teaching_format`, `teaching_area`, `gender`, `q`) to add `school` filtering on `approved_institution`, Tuition `subject`/`teaching_area` alias normalization (`"TP. Thủ Đức"`/`"Thủ Đức"`), default `10`/page alignment, and optional/no-rate handling cleanly without touching missing `hourly_rate_vnd` or unapproved `session_rate_vnd`/`session_minutes`
- [X] T041 [P] [US1] [DEPENDENT: T039] Fix nested `<main>` tags from PR #68 in `frontend/src/app/tutors/page.tsx` and `frontend/src/app/tutors/[id]/page.tsx` per `shared-ui-ux-guidelines.md` §4 so root `frontend/src/app/layout.tsx` remains the sole `<main>` landmark
- [X] T042 [US1] [DEPENDENT: T039, T040] Update `frontend/src/components/tutors/PublicTutorDirectory.tsx`, `frontend/src/components/tutors/PublicTutorDetail.tsx`, `frontend/src/components/navigation/navigation.ts`, `Header.tsx`, and `CandidateQueueView.tsx` to connect `Tìm gia sư` → `/tutors`, add missing prototype controls (`grade_level`, `teaching_area`, `school`, `10`/page pagination, URL query + scroll preservation on `← Quay lại kết quả`, `/requests/[id]/applications` return context, `Chưa có đánh giá xác thực` with zero fake stars, `Chưa cung cấp` when gender is unavailable/undisclosed, zero `Đặt học thử`, and general `Đăng yêu cầu học` CTA → `/requests/new` without fabricating or restoring Tutor pricing)
- [X] T043 [P] [US1] [DEPENDENT: T040] Add backend & frontend unit/RTL tests in `backend/tests/test_tutor_profiles.py` and `frontend/src/components/tutors/__tests__/PublicTutorSearch.test.tsx` verifying 14-enum `grade_level`, `school`, alias normalization (`TP. Thủ Đức`), `gender`, URL state preservation, honest `Chưa có đánh giá xác thực`, zero fabricated prices, and zero private `tutor_applications` column leakage
- [X] T044 [US1] [DEPENDENT: T008, T040] Extend direct PGlite/RLS verification in `supabase/tests/tuition_rls_and_invariants.test.mjs` proving anonymous/Learner queries against `public.public_tutors` return only verified public records (`is_public` & verified), allow reading `approved_gender`, and cannot query private `tutor_applications` (`hourly_rate_vnd` / `gender` / credentials) directly

### B. Unblocked Gender Polish vs Externally Blocked Rate Contract

- [X] T045 [US1] [CONTRACT UNBLOCKED — `20261129100000` merged on `origin/main` exposing `public.public_tutors.approved_gender`; already wired in `GET /api/tutors`, `PublicTutorDirectory.tsx` & `PublicTutorDetail.tsx`] Verify and align `prefer_not_to_say` / `null` `"Chưa cung cấp"` labeling and add regression coverage in `T043`/`T044`
- [ ] T046 [US1] [BLOCKED — `F1`: Anh Võ confirmed keeping `Học phí/buổi` + `Thời lượng/buổi`; awaiting cross-module contract confirmation & additive `public.public_tutors` schema migration from Nhân/DB owner after merged `PR #76` + `20261130100000` dropped `hourly_rate_vnd` from `public_tutors`] Connect direct `min_session_rate_vnd` / `max_session_rate_vnd` filter, `session_rate_asc` / `session_rate_desc` sorting, and simultaneous `Học phí/buổi` + `Thời lượng/buổi` card/detail display in `backend/services/tutor_profiles.py` and `frontend/src/components/tutors/PublicTutorDirectory.tsx` & `PublicTutorDetail.tsx` (strictly without `8 buổi/tháng` or hardcoded `150.000`/`250.000` tiers, and without synthesizing rates)

**Checkpoint (M4)**: Non-rate M4 scope (`T039`–`T045`) is implemented and verified locally (Unit/Vitest/PGlite 12-migration/Edge stub browser); `T046` (`F1` — Tutor `Học phí/buổi` + `Thời lượng/buổi`) remains strictly `BLOCKED` pending cross-module pricing contract resolution, and Tier 3 live Supabase checks (`T049`–`T050`) + Governance Gate (`T001`) remain open.

---

## Phase 8: Cross-Cutting Quality & Decoupled Live Supabase Verification (Tier 3)

**Purpose**: Verify full responsiveness, accessibility, Vietnamese copy compliance, and decoupled Tier 3 live Supabase persistence **only after** shared dev-Supabase testing protocol (`F5`) is agreed with DB owner/team.

- [ ] T047 [P] [INDEPENDENT] Audit all owned routes (`/tutors`, `/tutors/[id]`, `/classes`, `/classes/[id]`, `/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`, and Landing `/` diff) for Vietnamese-only copy (`Học phí/buổi`, `Thời lượng/buổi`, `Ước tính 4 tuần`, zero UC/FR/API strings), `>= 14 px` status badges, `>= 44 × 44 px` mobile touch targets, active parent nav behavior (`Header.tsx`), and single `<main>` landmark
- [ ] T048 [P] [INDEPENDENT] Verify responsive layout & focus/keyboard behavior (zero horizontal scroll at `390 px`, `768 px`, `1,024 px`, `1,440 px`, and `200%` text zoom; error summary links on Step 1–2; ESC/focus-trap on `Dialog.tsx`; guest redirect & `Gia sư`/`Người học` role switch isolation) across `frontend/src/app/` routes
- [ ] T049 [DEPENDENT: T018, T026, T032, T038 + Shared Dev Supabase Protocol Approval] Execute **Tier 3A live Supabase verification for `M1–M3` (`UC-14`–`UC-16`: scenarios `T1`–`T4`, `T6` excluding `/tutors`)** — **PREREQUISITE**: team & DB owner MUST first agree on approved test accounts, data isolation, and cleanup on shared dev Supabase (do NOT create unauthorized accounts or pollute shared dev rows; Mock/PGlite runs do NOT satisfy this task)
- [ ] T050 [DEPENDENT: T044, T049] Execute **Tier 3B live Supabase & visual parity verification for `M4` (`/tutors`, `/tutors/[id]`: scenario `T5` & DOM `<main>` parity)** against approved dev Supabase and compare screenshots with `docs/analysis-and-design/prototype_tuition_request_search.html` & `docs/analysis-and-design/shared-ui-ux-guidelines.md` (decoupled so `M1–M3` `T049` never blocks on PR #68)

---

## Dependencies & Execution Order

### Phase & Story Dependency Graph

```text
Phase 1: T001 [GLOBAL CONSTITUTION GATE — BLOCKS ALL IMPLEMENTATION T002–T050]
  └──> Phase 1 Setup (T002, T003)
         └──> Phase 2: Foundational + Direct RLS/Migration Harness & DB-Gap Coordination (T004–T009)
                ├──> Phase 3 / US2 (`UC-14` M1: T010–T018)  [INDEPENDENT after T001]
                │      ├──> Phase 4 / US3 (`UC-15` Board/Apply M2: T019–T026)
                │      │      ├──> Phase 5 / US4 (`UC-15` My Applications M3A: T027–T032)
                │      │      └──> Phase 6 / US5 (`UC-16` Candidate Queue M3B: T033–T038)
                │      └──> Phase 8 Tier 3A M1–M3 Live Check (T049) [requires shared-DB protocol; independent of M4/PR #68]
                └──> Phase 7 / US1 (`UC-12`/`UC-13` M4: T039–T046)
                       ├── T039–T045: [DONE locally via merge `1a9c626` + contract-backed M4 implementation & tests] (`T001` still governs official merge)
                       ├── T046 (`Học phí/buổi` + `Thời lượng/buổi`): [BLOCKED — `F1`: awaiting cross-module contract after `PR #76` + `20261130100000` removed `hourly_rate_vnd`]
                       └──> Phase 8 Tier 3B M4 Live Check (T050)
```

### Summary Metrics & Scope

- **Total tasks**: **50** (`T001`–`T050`):
  - Global Gate & Setup (`Phase 1`): `3` (`T001`–`T003`)
  - Foundational & RLS/DB-Gap Harness (`Phase 2`): `6` (`T004`–`T009`)
  - `US2` / `UC-14` (`Phase 3` — M1): `9` (`T010`–`T018`)
  - `US3` / `UC-15` Part 1 (`Phase 4` — M2): `8` (`T019`–`T026`)
  - `US4` / `UC-15` Part 2 (`Phase 5` — M3A): `6` (`T027`–`T032`)
  - `US5` / `UC-16` (`Phase 6` — M3B): `6` (`T033`–`T038`)
  - `US1` / `UC-12`/`UC-13` (`Phase 7` — M4): `8` (`T039`–`T046`, including `2` externally blocked `T045`–`T046`)
  - Cross-Cutting & Decoupled Tier 3 (`Phase 8`): `4` (`T047`–`T050`)
- Do **NOT** implement, edit source code (`backend/`, `frontend/`), modify `supabase/migrations/`, edit `.specify/memory/constitution.md`, create accounts or write test rows on shared dev Supabase, commit, push, or create a PR during this step.
