# Tasks: Tuition Request, Tutor Search & Class Applications

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**Design:** [plan.md](plan.md) | **Requirements:** [spec.md](spec.md)

Prior request creation, public discovery, application tracking and candidate selection have local verification evidence under the former uniform-duration policy. Checked items denote only the stated local output/test, not approval, live acceptance or official Definition of Done. Edited-draft navigation has local Edge and component evidence; read-only engagement navigation and homepage correction are tracked below.

Constitution v1.1.0 alignment is source-verified (T001). Shared DB live verification T009 and live acceptance T049–T050 remain open; local completion markers never imply official DoD.

Dependencies listed inside descriptions refer to task IDs. Preserve the existing task numbering; new variable-lesson work is appended after T068 without renumbering existing tasks. Parallel markers indicate separate files with no dependency on incomplete implementation.

**Evidence boundary for the current decision:** T001/T031/T059–T068 retain their completed local outputs, including homepage/handoff/Trust Bar and config-byte restoration. Uniform-duration assertions or scalar-lock tests recorded in T004–T058, migration-13 probes, quickstart and demo evidence describe the old policy. They remain historical; they do not prove the per-lesson rule. T069–T077 are the new design/implementation/verification sequence. This first staged turn edits documents only.

## Phase 1: Global Governance Gate & Pre-Implementation Setup

**Purpose**: Resolve Constitution alignment (`T001`) before coding, and verify shared navigation & FastAPI CORS wiring.

- [X] T001 Source-verify alignment against Constitution v1.1.0 and merged Vision: one-day official schedules, external coordination, per-session new requests and Admin-approved applicant isolation. No governance edit; this resolution does not imply peer review, merge or all DoD gates passed.
- [X] T002 [P] Audit navigation links in `frontend/src/components/navigation/navigation.ts` to prepare updating guest/learner `Tìm gia sư` (`/?view=tutors#market` → `/tutors`) and guest/tutor `Bảng tin lớp` (`/?view=classes#market` → `/classes`) without breaking shared routes (Hiền's `/bookings` including downstream `UC-17a`, `/messages`, `/transactions`, `/admin`) or Tutor nav label (`Lịch dạy` → `/tutors/schedule`, Nhân's `UC-11`) *(audit done; `/tutors` & `/classes` nav switch completed in M2/M4)*
- [X] T003 [P] Add `"DELETE"` to CORS `allow_methods` (`["GET", "PATCH", "POST", "DELETE", "OPTIONS"]`) and verify shared router mounting points in `backend/main.py`

---

## Phase 2: Foundational Shared Validation, Error Handling, RLS Harness & DB-Gap Coordination

**Purpose**: Establish domain validation, public/private DTOs, an isolated RLS harness and explicit data-layer verification gaps before user-story execution.


- [X] T004 Create canonical Tuition domain enums and normalizers (14 exact DB `grade` values `'grade_1'`..`'grade_12'`, `'university'`, `'other'`; 7 `day_of_week` strings `'monday'`..`'sunday'`; `learning_mode` `'in_person' | 'online'`; subject & area/district alias normalization reconciling `"TP. Thủ Đức"` vs `"Thủ Đức"`) in `backend/schemas/tuition_common.py` and `frontend/src/lib/tuition/constants.ts`
- [X] T005 [P] Implement shared schedule & unit validators in `backend/services/tuition_validation.py` enforcing `sessions_per_week between 1 and 7`, `budget > 0`, explicit `price_unit = "session"` on new writes, positive `session_minutes between 1 and 1440` for BOTH `fixed` and `flexible`, strict equal `(end_time - start_time) == session_minutes` across every `fixed` slot (rejecting mismatched lengths with `422` without first-slot/average/default fallback), non-overlapping `HH:mm` minute-precision ranges, `in_person` public vs private address presence (`public_street`, `district`, `full_address`), and `4-week estimate = budget * sessions_per_week * 4` (`Q1: B`, `Q2: B`, `Q3: A`)
- [X] T006 [P] Implement shared Supabase PostgREST/RPC proxy helpers in `backend/services/supabase_proxy.py` reusing `dependencies/auth.py` and `app.state.supabase` (`httpx.AsyncClient` + forwarded Bearer JWT, zero `service_role`) with safe DB error mapping
- [X] T007 [P] Create frontend typed API client & shared Vietnamese display formatters (explicit `Học phí/buổi` `₫/buổi`, preserved read-only `₫/giờ` for legacy `'hour'`, `Thời lượng/buổi`, and explicit 4-week estimate disclaimer) in `frontend/src/lib/tuition/api.ts` and `frontend/src/lib/tuition/formatters.ts`
- [X] T008 Add direct PGlite RLS & SQL-invariant replay suite in `supabase/tests/tuition_rls_and_invariants.test.mjs` replaying all 12 ordered migrations (`20261116090000` through `20261201090000`) to verify: (a) X2 RLS hardening from `20261128090000` (`slots_read` & `applications_insert` enforcing `not needs_spec_review`, `get_released_engagement_contact` denying PII on `'cancelled'` engagements, `tuition_request_private_details.full_address` denied to non-owners, `tutor_applications.gender` isolated from public/Learners), (b) explicit `'session'` persistence bypassing SQL `'hour'` defaults via RPC, (c) `tuition_monthly_estimate` SQL equality with `budget * 4 * sessions_per_week`, and (d) explicit measurement of remaining DB-layer gaps (unequal `fixed` slot durations, `'hour'` defaults via direct PostgREST `GRANT INSERT`, and direct `class_applications` rate-unit mismatch bypassing FastAPI) *(executed locally in isolated `@electric-sql/pglite` env: `tuition_rls_and_invariants.test.mjs` `3/3` + `rls_x2_audit.test.mjs` `9/9` passed; old-12 baseline gaps are historical measurements; latest-migration evidence is separate under T064/T009)*
- [ ] T009 Depends on T074–T076. Validate per-lesson durations, exact flexible packing, truthful nullable summaries, legacy compatibility, coherent engagement/plan/report snapshots and shared live readiness. The old common-NOT-NULL probe is historical, not the objective. A forward migration for the new business rule is authorized; do not edit applied migrations or silently rewrite historical rows. Local and live completion remain unverified for this rule.


---

## Phase 3: User Story 2 — Create, Publish & Manage Owned Tuition Requests with Official Schedule (`UC-14`, Milestone M1 🎯 Core MVP Slice)

**Goal**: Signed-in Learners in `Người học` mode create and publish new `'session'` (`Học phí/buổi`) tuition requests via the 3-step in-memory wizard (`fixed` or `flexible`, `1..7` days/week, uniform `Thời lượng/buổi`), view owned requests across all 4 lifecycle states, and close eligible open requests (`FR-007`–`FR-012`, `FR-018`–`FR-019`, `SC-002`, `SC-003`).

**Independent Test**: Sign in as Learner (`Người học`), publish both a `1 day/week` `fixed` request and a multi-window `flexible` request with `price_unit = "session"` and uniform `session_minutes`, confirm `422` rejection on unequal `fixed` daily durations, verify `Outcome unknown` reconciliation via `GET /api/requests/by-publication/{publication_key}`, verify `OwnedTuitionRequest` includes `full_address` while `PublicClass*` excludes it, confirm in-memory draft reset on reload, confirm Landing `/` removes `Đặt học thử`, and run PGlite RLS verification.

### Tests for User Story 2

- [X] T010 [P] [US2] Add backend contract & unit tests (valid `1`-day/week `fixed` and `flexible`, `422` on unequal `fixed` slot durations, `422` on `price_unit != 'session'`, `422` on invalid `learning_mode`/`grade`/`day_of_week` or missing `in_person` `full_address`, `publication_key` / `Outcome unknown` reconciliation, closure with mandatory `closure_reason`) in `backend/tests/test_tuition_requests.py` *(10/10 mocked-transport contract tests + 12/12 `test_auth.py` tests passed; does not prove live Postgres persistence)*
- [X] T011 [P] [US2] Add frontend component tests for `/requests/new` 3-step in-memory draft preservation/discard, uniform `session_minutes` lock/validation, simultaneous `Học phí/buổi` + `Thời lượng/buổi` + estimate disclaimer rendering, `/requests` 4-status display (`available`, `in_trial`, `assigned`, `cancelled`), and single-`<main>` parity in `frontend/src/components/requests/__tests__/RequestWizard.test.tsx` *(passed in Vitest + RTL `RequestWizard.test.tsx` alongside 9/9 unit tests in `tuitionValidation.test.mts`, `tsc --noEmit`, and repo `verify-tuition-m1-m3.mjs` Edge E2E)*

### Implementation for User Story 2

- [X] T012 [P] [US2] Define Pydantic schemas `CreateTuitionRequestPayload` (`publication_key: UUID`, `title` len `5..200`, `subject` len `2..100`, `additional_subjects: list[str]`, 14-enum `grade`, `learning_mode: Literal["in_person", "online"]`, `public_street`, `district`, `public_area`, `full_address` len `<= 1000`, `schedule_type: Literal["fixed", "flexible"]`, `sessions_per_week: int` `1..7`, `session_minutes: int` `1..1440`, `budget > 0`, `price_unit: Literal["session"]`, `student_information`/`tutor_requirements`/`student_notes` len `<= 1000`, `schedule_slots` with `day_of_week` `'monday'..'sunday'`), `OwnedTuitionRequest` (owner-only `full_address`, `publication_key`, `closure_reason`, `closed_at`, legacy `PriceUnit` `'hour'|'session'`), and `CloseRequestPayload` (`closure_reason` min len `1`) in `backend/schemas/tuition_requests.py`
- [X] T013 [US2] Implement request service calling `publish_tuition_request` RPC (passing `'session'` explicitly so SQL `'hour'` default is never triggered), `publication_key` lookup reconciliation, owned request list (`tuition_requests` + `tuition_request_private_details` + `tuition_monthly_estimate` + application counts), and `close_tuition_request` RPC in `backend/services/tuition_requests.py` (depends on T005, T006, T012)
- [X] T014 [US2] Expose Learner endpoints (`POST /api/requests`, `GET /api/requests/mine`, `GET /api/requests/by-publication/{publication_key}`, `PATCH /api/requests/{request_id}/close`) in `backend/routers/tuition_requests.py` and mount in `backend/main.py`
- [X] T015 [US2] Depends on T013. Complete the three-step wizard in `frontend/src/components/requests/TuitionRequestWizard.tsx` and `frontend/src/app/requests/new/page.tsx`. Existing field validation, step memory, publish and form-cancel behavior have local test evidence; edited-draft header/logo/account and browser Back/Forward protection is locally verified under T051–T054, subject to the documented browser capability limits.
- [X] T016 [US2] Implement Step 1–3 request wizard (Step 1 class/public-vs-private address/`Học phí/buổi`/`additional_subjects`/`student_information`/`tutor_requirements`/`student_notes`; Step 2 `fixed`/`flexible` >= 1 day/week & uniform `Thời lượng/buổi` with zero trial availability fields; Step 3 review + 4-week estimate disclaimer + `Outcome unknown` `Kiểm tra trạng thái`) using strict React in-memory draft + discard dialog (`Dialog.tsx`) in `frontend/src/components/requests/TuitionRequestWizard.tsx` and route `frontend/src/app/requests/new/page.tsx` (wrapped by `SignInRequired.tsx` / `PrivateArea.tsx` Learner role guard, single `<main>`)
- [X] T017 [US2] Implement Learner request management list (`Yêu cầu học của tôi`, rendering `Học phí/buổi`, `Thời lượng/buổi`, read-only `₫/giờ` for legacy rows, distinct badges across `available`/`in_trial`/`assigned`/`cancelled`, empty state `Bạn chưa có yêu cầu học nào`, close modal with mandatory reason) in `frontend/src/components/requests/MyRequestsList.tsx` and route `frontend/src/app/requests/page.tsx`
- [X] T018 [US2] Depends on T008, T013. Run PGlite/SQL verification for `UC-14` in `supabase/tests/tuition_rls_and_invariants.test.mjs` proving `publish_tuition_request` writes `price_unit='session'` and `session_minutes`, private `full_address` is denied to non-owners, and `Outcome unknown` `publication_key` uniqueness returns the existing request without duplicates (note: latest unequal-fixed hardening is verified separately under T064; T009 still tracks null duration and live verification) *(executed locally against the historical baseline; latest-migration evidence is separate under T064/T009)*


---

## Phase 4: User Story 3 — Browse Public Class Board, Inspect Public Details & Apply as Verified Tutor (`UC-15` Part 1, Milestone M2)

**Goal**: Guests/users browse public open classes (`/classes`, `/classes/[id]`) strictly adhering to the PII-safe `PublicClassSummary`/`PublicClassDetail` contract (`additionalProperties: false` — omitting `full_address`, `user_id`, `publication_key`, phone, email), and verified Tutors in `Gia sư` mode submit at most one application per eligible class (`FR-013`, `FR-014`, `FR-018`, `FR-019`, `SC-004`).

**Independent Test**: View `/classes` and `/classes/[id]` as Guest, Learner, unverified Tutor, and verified Tutor (`Gia sư` mode); confirm zero private `full_address`/user_id/phone/email leakage while rendering all public context (`additional_subjects`, `student_information`, `tutor_requirements`, `student_notes`), simultaneous `Học phí/buổi` + `Thời lượng/buổi` (+ legacy `₫/giờ` un-converted), self/duplicate application rejection via `guard_tuition_application`, and `'session'` unit persistence on per-session requests.

### Tests for User Story 3

- [X] T019 [P] [US3] Add backend tests for `GET /api/classes`, `GET /api/classes/{request_id}`, and `POST /api/classes/{request_id}/apply` verifying zero PII fields in serialized public JSON (`full_address`, `user_id`, `publication_key` absent), `'session'` unit enforcement on per-session classes, `'hour'` unit preservation on legacy `'hour'` open classes (never auto-closed or converted), `422` rejection when `proposed_rate_unit` mismatches target class `price_unit`, and duplicate/self/unverified rejections in `backend/tests/test_classes_and_apply.py` *(mocked-transport contract tests passed; does not prove live Postgres persistence)*
- [X] T020 [P] [US3] Add frontend tests for `PublicClassBoard` and `PublicClassDetail` (public PII omission, full public detail rendering, simultaneous `Học phí/buổi` + `Thời lượng/buổi`, legacy `₫/giờ` un-converted badge, role/verification guard on `Ứng tuyển nhận lớp`) in `frontend/src/components/classes/__tests__/ClassBoard.test.tsx` *(passed in Vitest + RTL `ClassBoard.test.tsx` alongside `tuitionValidation.test.mts`, `tsc --noEmit`, and Edge browser E2E verification)*

### Implementation for User Story 3

- [X] T021 [P] [US3] Define Pydantic schemas `PublicClassSummary`, `PublicClassDetail` (`extra="forbid"`, public columns ONLY — excluding `full_address`, `user_id`, `publication_key`, phone, email; returning `price_unit`, `session_minutes`, `four_week_estimate_vnd`, `additional_subjects`, `student_information`, `tutor_requirements`, `student_notes`, `schedule_slots`), `PublicClassListResponse`, and `ApplyClassPayload` (`note` <= 1000, `proposed_rate`, `proposed_rate_unit: Literal["hour", "session"] | None`: validated against target class's stored `price_unit` — `'hour'` for legacy `'hour'` classes, `'session'` for `'session'` classes) in `backend/schemas/classes.py`
- [X] T022 [US3] Implement public class discovery & tutor apply service querying open `tuition_requests` (`status='available'`, `not needs_spec_review`, explicit public columns ONLY — never joining `tuition_request_private_details`, never auto-closing legacy `'hour'` requests) and inserting into `class_applications` via `guard_tuition_application` enforcing `proposed_rate_unit == target.price_unit` (`'session'` on new classes, `'hour'` on legacy `'hour'` classes; `422` on mismatch) in `backend/services/classes.py`
- [X] T023 [US3] Expose `GET /api/classes`, `GET /api/classes/{request_id}`, and `POST /api/classes/{request_id}/apply` in `backend/routers/classes.py` and mount in `backend/main.py`
- [X] T024 [US3] Build `/classes` board page (filters by `subject`, `grade`, `area`, `schedule_type`, direct budget filter respecting `'hour'` vs `'session'` separation, rendering `Học phí/buổi` + `Thời lượng/buổi` + 4-week estimate disclaimer, empty state `Chưa có lớp học nào`) in `frontend/src/components/classes/PublicClassBoard.tsx` and `frontend/src/app/classes/page.tsx`
- [X] T025 [US3] Depends on T024. Build `/classes/[id]` detail & apply confirmation modal (`Ứng tuyển nhận lớp` dialog stating applying does not assign class or trigger payment, displaying full public context & `₫/buổi`/`₫/giờ`, matching `proposed_rate_unit` strictly to the class's stored unit `'session'` or legacy `'hour'` without silent conversion, blocking duplicates/self-owned classes, and triggering shared `SignInRequired.tsx` for Guests with preserved `next=/classes/[id]`, `Đăng nhập`, `Tạo tài khoản`, `Quay lại`, `Escape`, and focus restoration) in `frontend/src/components/classes/PublicClassDetail.tsx` and `frontend/src/app/classes/[id]/page.tsx`
- [X] T026 [US3] Depends on T008, T022. Run PGlite/RLS verification in `supabase/tests/tuition_rls_and_invariants.test.mjs` proving unauthenticated & non-owner `SELECT` cannot reach `tuition_request_private_details`, `slots_read` & `applications_insert` enforce `not needs_spec_review` (`20261128090000`), `guard_tuition_application` rejects self-applications / unverified profiles / duplicate `(request_id, tutor_id)`, and API-originated `'session'` persists cleanly (old-baseline direct-insert gaps are measured separately from latest-migration checks) *(executed locally & passed in isolated `@electric-sql/pglite`; historical direct-write gaps are measured in the old-12 suite; latest hardening is checked in its dedicated suite)*


---

## Phase 5: User Story 4 — Manage My Applications & Withdraw Pending Applications (`UC-15` Part 2, Milestone M3A)

**Goal**: Verified Tutors in `Gia sư` mode track submitted applications with 6 mutually exclusive semantic badges (`>= 14 px`), withdraw `pending` applications safely, read externally recorded statuses (`trial_scheduled`, `assigned`), and offer the conditional read-only engagement handoff (`FR-015`, `FR-017`, `FR-019`, `SC-004`).

**Independent Test**: Sign in as verified Tutor (`Gia sư` mode) with applications in `pending`, `selected`, `closed_unselected`, `assigned`, and `withdrawn`; verify mutually exclusive status badges, confirm `pending` withdrawal triggers `withdraw_tuition_application` RPC + `application_withdrawn` event, and verify non-pending withdrawals fail cleanly.

### Tests for User Story 4

- [X] T027 [P] [US4] Add backend tests for `GET /api/applications/mine` (status mapping including external `trial_scheduled`/`assigned`/`closed_unselected` states) and `DELETE /api/applications/{application_id}` (`withdraw_tuition_application` RPC, rejecting non-pending withdrawal) in `backend/tests/test_tutor_applications.py` *(mocked-transport contract tests passed; does not prove live Postgres persistence)*
- [X] T028 [US4] Preserve mutually exclusive badges, legacy units and pending withdrawal confirmation in `frontend/src/components/applications/__tests__/MyApplications.test.tsx`; handoff regression coverage follows the revised FR-015 contract in T060.

### Implementation for User Story 4

- [X] T029 [P] [US4] Define `ClassApplicationSummary` (`id`, `request_id`, `tutor_id`, `tutor_profile_id`, `tutor_display_name`, `note`, `proposed_rate`, `proposed_rate_unit`, `status`, `applied_at`, `updated_at`, `selected_at`) and `WithdrawApplicationResponse` schemas in `backend/schemas/applications.py` preserving stored `proposed_rate_unit` (`'hour'|'session'`) faithfully
- [X] T030 [US4] Implement `GET /api/applications/mine` and `DELETE /api/applications/{application_id}` calling `withdraw_tuition_application` RPC in `backend/services/applications.py` and `backend/routers/applications.py` (using `"DELETE"` CORS from `T003`)
- [X] T031 [US4] Depends on T030, T060. Complete the read-only application handoff to `/transactions/{engagementId}` under the eligibility contract; preserve badges, withdrawal and class links. No external forms/APIs, contact unlock or engagement creation. Locally verified in T062–T064; this marker does not certify downstream workflow or official DoD completion.
- [X] T032 [US4] Depends on T008, T030. Verify directly in `supabase/tests/tuition_rls_and_invariants.test.mjs` that `withdraw_tuition_application` rejects non-owners and non-pending statuses under RLS and writes `application_withdrawn` to `tuition_request_events` *(executed locally & passed in isolated `@electric-sql/pglite` across all 8 migrations)*


---

## Phase 6: User Story 5 — Manage Candidate Applications Queue & Reserve Pool (`UC-16`, Milestone M3B)

**Goal**: Signed-in Learners (`Người học` mode) inspect applicant queues for owned requests, view public applicant profiles (preserving queue return context), select at most 1 eligible candidate via `select_tuition_candidate` (which returns `void` and writes `candidate_selected` outbox event while keeping reserve applicants `'pending'`), and view read-only states recorded externally by Hiền's `UC-17a`/`UC-18`/`UC-19` workflows (`in_trial`, `assigned`, `get_released_engagement_contact`, `recruitment_paused_at`) (`FR-016`, `FR-017`, `SC-005`).

**Independent Test**: Have two verified Tutors apply to a Learner's request; view `/requests/[id]/applications`, confirm selection of one candidate via modal, verify reserve applicant stays `pending`, simulate concurrent selection conflict and confirm stale rejection + queue refresh, and run PGlite RLS tests verifying `applications_one_active_candidate`, `candidate_selected` payload (`monthly_tuition`), and `get_released_engagement_contact` isolation.

### Tests for User Story 5

- [X] T033 [P] [US5] Add backend tests for `GET /api/requests/{request_id}/applications` (owner check + `tutor_profile_id` vs `tutor_id` distinction) and `POST /api/requests/{request_id}/select` (`select_tuition_candidate` void RPC, `409` concurrent conflict error, nullable `engagement_id`/`released_contact` prior to downstream `UC-18`) in `backend/tests/test_candidate_selection.py` *(mocked-transport contract tests passed; does not prove live Postgres persistence)*
- [X] T034 [P] [US5] Add frontend tests for `CandidateQueueView` (selection modal warning that selection keeps reserve waiting and does not assign/release unpaid contact/schedule trial, stale refresh banner, read-only `in_trial`/`assigned`/reopened recruitment display) in `frontend/src/components/requests/__tests__/CandidateQueue.test.tsx` *(passed in Vitest + RTL `CandidateQueue.test.tsx` alongside desktop/mobile Edge browser E2E verification)*

### Implementation for User Story 5

- [X] T035 [P] [US5] Define `CandidateSelectionPayload`, `CandidateSelectionResult` (`request_id`, `application_id`, `status: "selected"`, optional nullable `engagement_id` & `released_contact`), and applicant queue DTOs (distinct `tutor_id` account UUID and `tutor_profile_id` public profile UUID) in `backend/schemas/candidate_queue.py`
- [X] T036 [US5] Implement candidate queue lookup (joining only approved public tutor fields) and atomic candidate selection via `select_tuition_candidate` RPC + read-only lookup of any existing downstream `class_engagements` / `get_released_engagement_contact` in `backend/services/candidate_queue.py` and extend `backend/routers/tuition_requests.py` (`GET /api/requests/{request_id}/applications`, `POST /api/requests/{request_id}/select`)
- [X] T037 [US5] Depends on T036. Build `/requests/[id]/applications` page (`Hàng đợi ứng viên`, `Xem hồ sơ` preserving queue return query context, `Chọn gia sư` confirmation `Dialog.tsx`, concurrent conflict reload handling, read-only `in_trial`/`assigned`/reopened recruitment states, zero payment/contact-bypass actions) in `frontend/src/components/requests/CandidateQueueView.tsx` and `frontend/src/app/requests/[id]/applications/page.tsx`
- [X] T038 [US5] Depends on T008, T036. Verify directly in `supabase/tests/tuition_rls_and_invariants.test.mjs` under real RLS & unique index `applications_one_active_candidate` that concurrent `select_tuition_candidate` calls allow at most 1 `'selected'` candidate, preserve `'pending'` reserve rows, record `candidate_selected` (`tuition_unit`, `monthly_tuition`) in `tuition_request_events`, and enforce `20261128090000` `get_released_engagement_contact` denials on non-owners / unreleased / `'cancelled'` engagements *(executed locally & passed in isolated `@electric-sql/pglite` across all 8 migrations)*


---

## Phase 7: User Story 1 — Search Verified Tutors & View Public Profile (`UC-12`, `UC-13`, Milestone M4 — Non-Rate Scope Finalized `2026-12-02`)

**Goal**: Extend the existing public tutor discovery routes with non-rate filters, approved public gender, identity-safe routing, ten results/page and preserved URL/scroll context (FR-001–FR-006, SC-001). No pricing fields, fabricated reviews or private applicant data.


**Independent Test (M4 Non-Rate Parity)**: Verify `/tutors` and `/tutors/[id]` as Guest and Learner: search/filter across `q`, `subject` (with alias normalization), all 14 `grade_level` values (`other` isolated), `school` (`approved_institution`), `teaching_area`/`teaching_format` (with `"TP. Thủ Đức"`/`"Thủ Đức"` normalization), and `gender` (`approved_gender`); `<= 10` cards/page + URL/scroll preservation; `profile_id` routing + `/requests/[id]/applications` return context; honest `Chưa có đánh giá xác thực`; single `<main>`; and zero `Đặt học thử`, Tutor pricing, or private `tutor_applications` leaks.

### A. Public Discovery & Filter Tasks

- [X] T039 [US1] Reuse the existing tutor directory/detail pages and `backend/routers/tutor_profiles.py` without duplicate routes; preserve `/classes` discovery and the external `/tutors/schedule` calendar route. Shared interfaces are present; verification of the non-rate discovery behavior is tracked in T040–T045.
- [X] T040 [P] [US1] Depends on T039. Extend existing `GET /api/tutors` & `GET /api/tutors/{profile_id}` in `backend/routers/tutor_profiles.py`, `backend/schemas/tutor_profiles.py`, and `backend/services/tutor_profiles.py` (which already support `subject`, `grade_level`, `teaching_format`, `teaching_area`, `gender`, `q`) to add `school` filtering on `approved_institution`, Tuition `subject`/`teaching_area` alias normalization (`"TP. Thủ Đức"`/`"Thủ Đức"`), default `10`/page alignment, and optional/no-rate handling cleanly without touching missing `hourly_rate_vnd` or unapproved `session_rate_vnd`/`session_minutes`
- [X] T041 [P] [US1] Depends on T039. Fix nested `<main>` tags from the shared module in `frontend/src/app/tutors/page.tsx` and `frontend/src/app/tutors/[id]/page.tsx` per `shared-ui-ux-guidelines.md` §4 so root `frontend/src/app/layout.tsx` remains the sole `<main>` landmark
- [X] T042 [US1] Depends on T039, T040. Update `frontend/src/components/tutors/PublicTutorDirectory.tsx`, `frontend/src/components/tutors/PublicTutorDetail.tsx`, `frontend/src/components/navigation/navigation.ts`, `Header.tsx`, and `CandidateQueueView.tsx` to connect `Tìm gia sư` → `/tutors`, add missing prototype controls (`grade_level`, `teaching_area`, `school`, `10`/page pagination, URL query + scroll preservation on `← Quay lại kết quả`, `/requests/[id]/applications` return context, `Chưa có đánh giá xác thực` with zero fake stars, `Chưa cung cấp` when gender is unavailable/undisclosed, zero `Đặt học thử`, and general `Đăng yêu cầu học` CTA → `/requests/new` without fabricating or restoring Tutor pricing)
- [X] T043 [P] [US1] Depends on T040. Add backend & frontend unit/RTL tests in `backend/tests/test_tutor_profiles.py` and `frontend/src/components/tutors/__tests__/PublicTutorSearch.test.tsx` verifying 14-enum `grade_level`, `school`, alias normalization (`TP. Thủ Đức`), `gender`, URL state preservation, honest `Chưa có đánh giá xác thực`, zero fabricated prices, and zero private `tutor_applications` column leakage
- [X] T044 [US1] Depends on T008, T040. Extend direct PGlite/RLS verification in `supabase/tests/tuition_rls_and_invariants.test.mjs` proving anonymous/Learner queries against `public.public_tutors` return only verified public records (`is_public` & verified), allow reading `approved_gender`, and cannot query private `tutor_applications` (`hourly_rate_vnd` / `gender` / credentials) directly

### B. Gender Display & Excluded Tutor Pricing

- [X] T045 [US1] Verify public `approved_gender` and neutral labels for null/undisclosed values in `frontend/src/components/tutors/PublicTutorDirectory.tsx`, `PublicTutorDetail.tsx`, and the T043/T044 test files; never read private applicant gender.
- [X] T046 [US1] Record the exclusion of Tutor price filtering/sorting/display in `spec.md` and `contracts/frontend-routes-and-ui.md`. This checkbox closes a scope decision, not implementation of a price-filter feature. Tuition requests and class applications retain their own exact billing units.


---

## Phase 8: Cross-Cutting Quality & Decoupled Live Preview Acceptance (`[TEST-TUITION]`)

**Purpose**: Maintain local responsive/a11y evidence and separate live acceptance. Navigation regressions have local fixture evidence; live acceptance remains open.

- [X] T047 [P] Audit all owned routes (`/tutors`, `/tutors/[id]`, `/classes`, `/classes/[id]`, `/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`, and Landing `/` diff) for Vietnamese-only UI copy (`Học phí/buổi`, `Thời lượng/buổi`, `Ước tính 4 tuần`, zero UC/FR/API strings), real `Bridge Sans` weights (`400`/`700` only), `>= 14 px` key labels/actions/multi-step progress labels/status badges, `>= 44 × 44 px` mobile touch targets, active parent nav behavior (`Header.tsx`), and single `<main>` landmark *(verified via component tests, build, and local browser audit)*
- [X] T048 Depends on T054, T058. Refresh responsive, keyboard/focus and guarded-exit verification in `frontend/scripts/verify-tuition-m4.mjs` and `frontend/src/components/requests/__tests__/RequestWizard.test.tsx` at 390/768/1024/1440 px and 200% text. Verified locally: existing M4 responsive/keyboard audit, 21 component tests and 12 App Router/Header/history/publication regression groups; browser coverage is limited to installed Edge.
- [ ] T049 Depends on T009. Execute authenticated live UC-14→UC-15→UC-16 acceptance described in `quickstart.md`: learner posts fixed 60/90-minute and flexible variable-duration prefixed classes (plus equal-duration compatibility), two verified Tutors apply, one is selected, reserve stays pending, reload persists state, owner/privacy access is enforced. Use only the agreed test identities and isolated test data; live verification remains incomplete. Record fixed/flexible request completion time against SC-002 and the three-minute acceptance target.
- [ ] T050 [US1] Depends on T044, T049. Verify live non-rate `/tutors` and `/tutors/[id]` discovery, public fields and return context against `contracts/frontend-routes-and-ui.md` and the prototype/illustrations. Report the exact environment tested; local fixtures do not complete live acceptance.

---

## Phase 9: Edited-Draft Navigation & Integration Boundary Corrections

**Goal:** Complete FR-011/SC-007 protection for same-tab links and Back/Forward without duplicate history entries, retain FR-015 authorization boundaries, and preserve authorization/publication boundaries.

- [X] T051 [US2] Add failing regressions in `frontend/src/components/requests/__tests__/RequestWizard.test.tsx` for dirty header/logo/account/form links, cancel retaining URL/step/values, confirm navigating once, Escape/focus, pristine exits, internal steps and modified/new-tab/hash actions. Cover auth cleanup and publication in progress/outcome unknown without extra publish calls (FR-011, FR-018, SC-003, SC-007).
- [X] T052 [US2] Before production changes, prove the no-sentinel browser-history design in an isolated fixture in `frontend/scripts/probe-wizard-history.mjs`: installed Edge Navigation API entry metadata and cancelable traversal before Next handling, Back/Forward from a middle entry, unchanged history length and forward stack. Cover rapid repeat in the real App Router suite and missing metadata/failed recovery in components; genuinely noncancelable browser-UI recovery remains unverified (FR-011, SC-007).
- [X] T053 [US2] Depends on T051, T052. Implement one opt-in wizard-local coordinator in `frontend/src/lib/tuition/wizardLeaveGuard.ts` with the React adapter `useWizardLeaveGuard.ts`, and wire `frontend/src/components/requests/TuitionRequestWizard.tsx` to shared Dialog. Catch same-tab anchors and tested history traversals; use a pending href/history intent with one-shot bypass, listener cleanup and focus restoration. Do not redesign Header, add history sentinels, copy private draft into browser history/storage, or block auth revocation (FR-011, FR-018, SC-007).
- [X] T054 [US2] Depends on T053. Add `frontend/scripts/verify-wizard-navigation.mjs`, reusing the M1–M3 fixture, with actual App Router/Header desktop/mobile link and history cancel/confirm cases, including a preserved forward entry, no duplicate entry/loop, original wizard step/fields, rapid attempts, successful publish bypass and outcome reconciliation (FR-011, SC-003, SC-007).
- [X] T055 [US4] Retain engagement-ID-only and selected/pending boundary regressions in `frontend/src/components/applications/__tests__/MyApplications.test.tsx`: an ID without known eligible engagement status never permits navigation or payment/report actions. Extend coverage under T060.
- [X] T056 [P] Validate the documents under `src/specs/003-tuition-requests/` and `docs/analysis-and-design/tuition_request_search_specifications.md`: retain authorship, UC/FR/task IDs, functional module ownership, prototype/images, route/command links and verified limits; remove source-provenance metadata, branch/commit/PR narratives and account/deployment coordination. Keep unverified DB and live tasks incomplete; handoff completion requires its own regression evidence.
- [X] T057 Depends on T054, T055. Run unit/components/TypeScript and an isolated production build using `frontend/package.json`; validate links and diff hygiene. Preserve historical backend/RLS evidence, and rerun it only if API/data behavior changes. Do not mark live acceptance from these checks.
- [X] T058 [US2] Depends on T053. Verify native reload/close warnings where supported, Escape/focus, unmount/remount and sign-out/account/expiry cleanup using `frontend/scripts/verify-tuition-m4.mjs` and `frontend/src/components/requests/__tests__/RequestWizard.test.tsx`. Do not claim unsupported browser/mobile prompts; private state must be cleared on revocation (FR-011, FR-019, SC-006–SC-007).

## Dependencies & Execution Order

- T001 records verified source alignment only; official DoD still requires the separate review/merge and acceptance gates.
- Setup T002–T003 precedes shared validation/proxy/domain work T004–T008; shared DB verification T009 remains separate.
- US2 T010–T018 supports US3 T019–T026 and then US4 T027–T032 / US5 T033–T038. US1 T039–T045 extends existing Tutor interfaces independently of financial integration. T046 records an excluded capability.
- Historical correction order was T051 + T052 → T053 → T054/T058 → T057. T055 can run independently of the wizard fix in a separate test file; T056 can validate documents independently.
- T031 follows the narrow read-only navigation contract; T049–T050 remain open for live acceptance after data/environment prerequisites are verified.

### Requirement Coverage

| Requirement | Task IDs |
| --- | --- |
| FR-001–FR-006, SC-001 | T039–T046, T050 |
| FR-007–FR-010, SC-002 | T004–T005, T010–T014, T017–T018 |
| FR-011, SC-003, SC-007 | T010–T011, T015–T016, T051–T054, T058 |
| FR-012 | T013, T017–T018 |
| FR-013–FR-014, SC-004 | T019–T032 |
| FR-015 | T027–T031, T055, T060, T062 (read-only handoff) |
| FR-016–FR-017, SC-005 | T033–T038, T049 |
| FR-018–FR-019, SC-006 | T002–T003, T041–T042, T047–T048, T053–T054, T057–T058, T061, T063–T065 |

### Independent Test Criteria & Parallel Work

- US1: public non-rate filters/profile round-trip preserve URL/scroll and expose no private fields; T040 and T041 touch separate files.
- US2: step memory, explicit publish/reconciliation, and all guarded exits meet FR-011/SC-007; T051 and the isolated capability proof T052 can proceed separately before the implementation.
- US3: public list/detail field parity and verified application guards; API and component tests T019/T020 are separate.
- US4: exact exclusive states, pending withdrawal and the eligible read-only handoff; T027 and T028 are separate test layers, with T055 extending only the UI integration boundary.
- US5: one selected candidate, reserve retention and concurrent stale-state rejection; T033 and T034 are separate test layers.
- The focused corrective slice is US2 draft safety, followed by US4 boundary regressions. Preserve already tested feature behavior rather than rebuilding the feature.

## Phase 10: PA4 Baseline & Local Integration

Read-only handoff: `/transactions/{engagementId}` requires a selected/trial_scheduled/assigned application, a nonblank server ID and a known noncancelled server status (selected, awaiting_payment, trial_pending, awaiting_postpaid_fee, assigned, disputed). Missing/unknown/cancelled or pending/withdrawn/closed states grant no action. Destination guard and backend/RLS decide plan/payment/report eligibility; opening the link never mutates financial/schedule/contact/engagement state.

Homepage: replace fixtures with at most three public Tutor/class DTOs per preview, real detail routes, explicit API states and shared guest protected CTAs to `/tutor/profile` and `/requests/new`. Preserve safe legacy URLs without auto-submission, public browsing during auth loading, warm yellow/blue styling and shared components. Detailed contract: [frontend-routes-and-ui.md](contracts/frontend-routes-and-ui.md).

- [X] T059 Source-align feature documents with Constitution v1.1.0 and PA4 Tuition scope; retain IDs, attribution and live/DoD limits.
- [X] T060 [US4] Before code, add failing handoff regressions: eligible application/status combinations, missing ID/status, cancelled/unknown/stale states, no pay/report/mutation; retain withdrawal/badge coverage.
- [X] T061 [US1] Before code, add failing homepage regressions for bounded public API states, routes, guest CTAs, auth loading, safe legacy URLs and absence of synthetic people/reviews, Tutor pricing, onboarding and trial actions.
- [X] T062 [US4] Depends on T060. Implement only the conditional read-only transaction link; preserve other application behavior.
- [X] T063 [US1] Depends on T061. Replace homepage fixtures/demo forms with bounded public previews, real route links and shared guest sign-in prompt.
- [X] T064 Depends on T062, T063. Run targeted then complete checks: 29/29 targeted, 9/9 domain, 48/48 component, TypeScript, isolated build, 48/48 backend and 20/20 combined local DB/RLS passed; dedicated hardening rerun 7/7 passed with explicit null-duration gap assertions. Nine new Edge groups and existing M1–M3/M4 browser suites passed. Commands/evidence are in quickstart.md. No live acceptance claimed.
- [X] T065 Depends on T064. Align feature and relevant Tuition analysis documentation with final local evidence; keep T009 live verification and T049/T050 open.

- [X] T066 [US1] Add the Vision-required responsive, noninteractive four-commitment Trust Bar and inclusive applicant eligibility copy; add regression coverage and retain >=14px text without new workflows or live-service claims.
- [X] T067 Make the homepage Edge runner capture its two Next config files' original bytes before fixture startup and restore after awaited shutdown, including failures; preserve pre-existing local content and refuse to overwrite unrelated concurrent edits.
- [X] T068 Depends on T066, T067. Verify focused home 14/14 and lifecycle 3/3 tests, TypeScript, isolated `.next/pa4-trust-review-build` build and all nine Edge groups. Both Next config SHA-256 hashes matched before/after Edge automatically; build config bytes were also restored. Keep live/DoD gates open.

## Phase 11: Per-Lesson Scheduling (Implemented & Locally Verified)

Authoritative current behavior is defined in spec.md and data-model.md. Preserve one class session price, count-based four-week estimates, old hourly values/units, reserve retention, public/private boundaries and all completed local homepage/handoff/navigation work. Source model and shared governance/product files are read-only in this phase. No global non-null common duration or silent legacy backfill.

- [X] T069 Produce the design-only dependency audit, compatibility/data contract, exact packing/trial rules, forward migration/grants plan and new-policy test matrix in spec/plan/data-model/research/contracts and the Tuition analysis document. Preserve IDs/attribution and label old-policy evidence.
- [X] T070 Before implementation, add failing regressions (`backend/tests/test_variable_lesson_durations.py`, `frontend/src/components/requests/__tests__/RequestWizard.test.tsx`) for fixed 60/90 acceptance and one-price/count estimate; exact flexible packing including 90+90 into separated 120+60 rejection and 90,75,45,30,30,30 into 150+150 success; equal clients, scalar/list conflicts, truthful nulls, legacy hourly totals, report lesson-index/grid/overlap rules, stale duration-only commits and zero automatic financial actions. Preserve old replay suites as historical baselines.
- [X] T071 Depends on T070. Implement backend request/schema normalizers and exact packing in `backend/schemas/tuition_requests.py`, `services/tuition_validation.py` and Tuition list/detail/application/queue projections (`services/tuition_requests.py`, `classes.py`, `applications.py`, `candidate_queue.py`). Add typed vector fields and truthful scalar summaries; preserve explicit units, PII allowlists, publication reconciliation and hourly financial paths.
- [X] T072 Depends on T070/T071. Update Tuition constants/formatters/API, wizard and owned/public/application/queue/home duration displays (`MyRequestsList`, `PublicClassBoard`, `PublicClassDetail`, `MyApplicationsList`, `CandidateQueueView`, `HomeMarketplace`). Independently edit fixed ranges; flexible expected lessons remain distinct from windows. Remove fabricated common/default agreements; preserve Trust Bar, API states, handoff eligibility, leave/history/auth/publication protections and accessibility.
- [X] T073 Depends on T070/T071. Add only duration-contract compatibility to `backend/routers/transactions.py`, `routers/bookings.py`, `schemas/insurance.py`, `FeePlanSelector.tsx` and `ScheduleReportForm.tsx`. Carry complete nullable-summary terms, explicit expected-term commits, indexed actual ranges/trial duration and weekday-key adapter; preserve financial/auth/contact/deadline/report-lock gates and quarter-hour controls.
- [X] T074 Depends on T070–T073. Implement one new ordered forward migration (`supabase/migrations/20261204120000_support_variable_lesson_durations.sql`) with additive flexible vector/CE terms/trial index, truthful nullable CE scalar, canonical/packing helpers, deferred validation, parent-lock coherence, preserved RPC signatures and named duration-aware commit adapter (`commit_engagement_plan_with_terms`). Preserve grants/RLS/legacy rows, immutable obligations and policy math; no physical column drops or edits to applied migrations.
- [X] T075 Depends on T074. Run a dedicated latest-rule SQL suite (`supabase/tests/tuition_variable_lesson_durations.test.mjs`) on clean replay and baseline-before-upgrade legacy fixtures alongside existing PGlite suites: 22/22 passed (2/2 new Migration 14 rollback + variable/packing/snapshot/stale-term/reporting/grants, 6/6 Migration 13 baseline, 4/4 old-12 invariants, 8/8 X2 RLS).
- [X] T076 Depends on T071–T075. Run targeted then complete local verification: 96/96 backend unittest suite passed (including 14/14 `test_variable_lesson_durations.py`), 50/50 frontend Vitest suite passed (including variable fixed 60/90 and exact flexible packing), 3/3 home-integration lifecycle tests passed, `tsc --noEmit` 0 errors, and Next.js production build verified. Local fixtures only; no live Supabase writes.
- [X] T077 Depends on T075/T076. Align final feature task evidence and record exact new-policy results and limits. Leave shared live T009/T049/T050 open until actually verified. No official feature/peer-review/merge DoD claim.

Execution order: design T069 → regressions T070 → request/UI/API and minimum consumer adaptation T071–T073 → forward SQL T074 → replay/rollback T075 → local integration T076 → evidence T077. A staged design review is not evidence of implementation; this user-authorized turn stops after the design output.

New coverage: FR-009/FR-010/SC-002 → T070–T072/T074–T076; FR-013–FR-017/SC-004–SC-005 → T071–T076; FR-011/FR-018–FR-019/SC-003/SC-006–SC-007 → regression preservation T070/T072/T076. Existing IDs are retained.
