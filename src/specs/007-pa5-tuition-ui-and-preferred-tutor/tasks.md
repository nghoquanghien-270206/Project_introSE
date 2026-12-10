# Tasks: PA5 Role-Tailored Tuition UI/UX & Preferred Tutor Nomination (Wave 007)

**Date**: 2026-12-10 | **Input**: Design documents from `src/specs/007-pa5-tuition-ui-and-preferred-tutor/`  
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/api-contracts.md](contracts/api-contracts.md), [contracts/ui-contracts.md](contracts/ui-contracts.md), [quickstart.md](quickstart.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Tests**: Automated DB (PGlite), Backend (`unittest`), Frontend (Vitest + unit + scripts), and multi-viewport Playwright verification tests are MANDATORY per Constitution Principle VII and `spec.md` (`SC-001`–`SC-008`).

**Organization**: Tasks are organized by foundational prerequisites first, then by User Story (`US1`–`US6` in priority order) so every story is independently testable, followed by synchronized documentation, prototypes, screenshots, changelogs, and final verification gates.

## Format: `[ID] [P?] [Story?] Description with exact file path`

- **[P]**: Can run in parallel (distinct files, no dependency on incomplete tasks).
- **[Story]**: Maps user-story tasks to `spec.md` (`[US1]`–`[US6]`). Setup, Foundational, and Polish phases intentionally omit story labels.

---

## Phase 1: Setup (Baseline & Branch Verification)

**Purpose**: Verify clean feature branch alignment with Wave 006 baseline (`Migrations #1–#20`) and zero pre-existing regressions before introducing Wave 007 changes.

- [X] T001 Verify feature branch follows `project-requirements/git-naming-conventions.md`, Migrations `#1`–`#20` in `src/supabase/migrations/` remain unmodified, and baseline test tooling runs cleanly per `src/specs/007-pa5-tuition-ui-and-preferred-tutor/quickstart.md`

---

## Phase 2: Foundational (Forward-Only Migration `#21` & Shared Contracts)

**Purpose**: Establish the forward-only database schema, trigger guards, RPC extension, shared DTO models, and SQL-to-Vietnamese error mappings required before story implementation.

**⚠️ CRITICAL**: No user story touching preferred tutor data (`US2`) or shared DTO types can start until Phase 2 completes.

- [X] T002 Create forward-only Migration `#21` in `src/supabase/migrations/20261210120000_add_preferred_tutor_nomination.sql`: add `preferred_tutor_profile_id uuid null references public.tutor_profiles(id) on delete set null` on `public.tuition_requests`, create partial index `tuition_requests_preferred_tutor_idx` (`where preferred_tutor_profile_id is not null`), create `SECURITY DEFINER` trigger function `public.guard_tuition_request_preferred_tutor()` enforcing verified (`verification_status = 'verified'`), public (`is_public = true`), non-self (`account_id <> user_id`), and post-publication immutability for authenticated updates, and update 4-parameter `public.publish_tuition_request(uuid, jsonb, jsonb, text)` to extract and persist optional `p_details->>'preferred_tutor_profile_id'` without modifying Migrations `#1`–`#20` (`FR-021`)
- [X] T003 [P] Update `src/supabase/migrations/README.md` to document the 21-migration execution order including Migration `#21` (`20261210120000_add_preferred_tutor_nomination.sql`) while keeping `T5-08` reserved at Migration `#22` (`FR-021`, `SC-008`)
- [X] T004 [P] Add PGlite regression suite in `src/supabase/tests/pa5_migration_21.test.mjs` replaying Migrations `1`–`21` and verifying: valid verified public tutor nomination, rejection of self-nomination (`Cannot prefer your own tutor profile`), rejection of unverified/suspended/non-public/missing tutor (`Preferred tutor must be a verified public tutor`), post-publication immutability on direct `UPDATE`, `ON DELETE SET NULL` safety, and idempotent `publish_tuition_request` replay (`FR-021`, `SC-006`)
- [X] T005 Update `src/supabase/tests/rls_x2_audit.test.mjs` (`MIGRATION_FILES`) to replay all 21 migrations and assert `X2` access-control invariants on `preferred_tutor_profile_id` immutability and non-self / verified-public guards (`FR-021`, `SC-006`)
- [X] T006 [P] Add `PreferredTutorSummary` (`profile_id: UUID`, `display_name: str`, `avatar_url: str = ""`) and optional B7 fields (`preferred_tutor_profile_id`, `preferred_tutor`, `is_preferred_tutor`) with `ConfigDict(extra="forbid")` across `src/backend/schemas/tuition_requests.py`, `src/backend/schemas/candidate_queue.py`, and `src/backend/schemas/classes.py` (`FR-021`, `FR-023`, `FR-024`)
- [X] T007 [P] Add Vietnamese SQL-to-HTTP error mappings in `src/backend/services/supabase_proxy.py` (`SUPABASE_ERROR_MAP`) for `"cannot prefer your own tutor profile"` (`422`), `"preferred tutor must be a verified public tutor"` (`422`), and `"preferred tutor selection is immutable"` (`409`) (`FR-021`, `FR-025`)
- [X] T008 [P] Add TypeScript `PreferredTutorSummary` interface and optional B7 fields (`preferred_tutor_profile_id`, `preferred_tutor`, `is_preferred_tutor`) in `src/frontend/src/lib/tuition/constants.ts` matching `contracts/api-contracts.md` (`FR-020`, `FR-023`, `FR-024`)

**Checkpoint**: Migration `#21` replays cleanly in PGlite (`10/10` suites) and shared backend/frontend DTOs are ready.

---

## Phase 3: User Story 1 - Role-Tailored Homepage, 30/70 Embedded Tutor Discovery & Admin Landing Preservation (Priority: P1) 🎯 MVP

**Goal**: Deliver the simultaneous 30/70 Guest/Learner homepage with embedded full Tutor Directory, Trust Bar copy alignment, Admin banner-only homepage without public fetches, and session-loading gate (`B1`).

**Independent Test**: Load `/` as Guest, Learner, and Admin at `390`, `768`, `1,024`, and `1,440 px`; filter/paginate in the embedded right column keeping URL at `/?subject=...&page=...`; open `/tutors/[id]` and return with filters, page, and scroll restored; verify Admin triggers `0` discovery fetches and stays on `/`.

- [X] T009 [P] [US1] Extend `src/frontend/src/components/tutors/PublicTutorDirectory.tsx` with `embedded?: boolean` mode: sync query params on `/` (`/?subject=...&page=...`) when embedded without redirecting to `/tutors`, omit duplicate `<h1>` and **Đăng yêu cầu học** CTA, support independent desktop scroll container with `tabIndex={0}` and accessible region label, persist/restore container scroll position in `sessionStorage`, pass safe `returnTo` query parameter to `/tutors/[id]` links, and preserve Inter `>= 14 px` / `16 px` mobile inputs / `3 px` focus rings (`FR-002`, `FR-003`, `FR-004`, `FR-025`, `P6`)
- [X] T010 [P] [US1] Update `resolveBackTarget` in `src/frontend/src/components/tutors/PublicTutorDetail.tsx` to safely accept homepage `returnTo` targets starting with `/` (including `/?...` and `/#...`, blocking `//` and external protocols) with label **Quay lại trang chủ** while preserving `from=admin-selections`, `from=applications`, and `/tutors` return behavior (`FR-004`, `SC-001`)
- [X] T011 [US1] Refactor Guest, Learner, Admin, and session-loading branches in `src/frontend/src/components/home/HomeMarketplace.tsx`: gate role-specific rendering behind `isLoading` placeholder; remove banner quick-search form, `"01 / Khám phá TutorBridge"`, `"Kết nối học tập"`, and extra `"Tìm gia sư"` link beside Featured Tutors; preserve 4-card **Trust Bar** for Guest/Learner updating item 4 copy to remove `"lịch học thử"`; render desktop 30/70 simultaneous grid (left `lg:col-span-4` independent Featured Tutors capped at 6 with `tabIndex={0}` independent scroll + right `lg:col-span-8` `<PublicTutorDirectory embedded />`) stacking vertically on mobile; keep Admin on `/` showing banner only while skipping all public tutor/class API fetches (`FR-001`, `FR-002`, `FR-003`, `FR-004`, `FR-005`, `FR-006`, `FR-025`, `P6`, `P7`)
- [X] T012 [P] [US1] Update `src/frontend/src/components/home/__tests__/HomePage.test.tsx` to verify session-loading gate, Guest/Learner 30/70 simultaneous layout, removal of redundant headings/banner search, Trust Bar preserved with zero `"học thử"` text, embedded filter URL updates & pagination, and Admin banner-only view with `0` public tutor/class fetch calls (`SC-001`, `SC-003`, `SC-007`)
- [X] T013 [P] [US1] Update `src/frontend/src/components/tutors/__tests__/PublicTutorSearch.test.tsx` to verify returning from `/tutors/[id]` to `/?subject=...&page=...#tutor-search` preserves homepage return link and rejects unsafe `//` `returnTo` values (`SC-001`)

**Checkpoint**: User Story 1 (`B1`) passes Vitest independently for Guest, Learner, and Admin homepage flows.

---

## Phase 4: User Story 2 - Preferred Tutor Nomination & Direct Application Invitation (Priority: P1)

**Goal**: Deliver full-stack Level-2 Preferred Tutor Nomination (`B7`): Backend API validation, hydration, private `viewer-state` flag, and deduplicated dual-channel invitation (`preferred_tutor_invite`), plus Frontend CTA, prefilled wizard, request/queue badges, and private invitation banner.

**Independent Test**: Run full nomination flow from `/tutors/[id]` → `/requests/new?preferredTutorProfileId=...` → `POST /api/requests` → verify single `preferred_tutor_invite` (no duplicate `class_match_alert`), private banner on `/classes/[id]` strictly for nominated tutor, and **Người học đề xuất** badges in Learner requests and Admin `UC-16` selection views; verify self-nomination and unverified/suspended nominations fail cleanly.

### Backend Implementation & Tests for US2

- [X] T014 [P] [US2] Add `preferred_tutor_invite` Vietnamese template (19th template, `target_area="tutor"`, `action_href="/classes/{id}"`, zero Learner PII) in `src/backend/services/notifications.py` (`FR-022`, `SC-006`)
- [X] T015 [P] [US2] Update `src/backend/services/class_match_notifications.py` to add `notify_preferred_tutor(...)` and optional `exclude_account_ids: set[str] | None = None` parameter on `notify_matching_tutors(...)` so the nominated verified public non-self tutor receives exactly one `preferred_tutor_invite` and is excluded from duplicate `class_match_alert`, while other matching verified public tutors still receive `class_match_alert` (`FR-022`, `SC-006`, `P8`)
- [X] T016 [US2] Update `src/backend/services/tuition_requests.py` (`REQUEST_SELECT`, `_hydrate_owned_requests`, `publish_tuition_request`) and `src/backend/routers/tuition_requests.py` (`_dispatch_class_match_alerts`) to forward `preferred_tutor_profile_id` to `publish_tuition_request` RPC, hydrate `preferred_tutor` summaries in batch (with post-suspension non-PII fallback), and trigger fault-isolated preferred-tutor invitation + deduplicated class-match alerts in `BackgroundTasks` (`FR-021`, `FR-022`, `FR-024`)
- [X] T017 [P] [US2] Update `src/backend/services/candidate_queue.py` (`list_admin_tuition_requests`, `get_request_candidate_queue`) to hydrate `preferred_tutor_profile_id` and `preferred_tutor` (with Admin non-PII fallback if later suspended) and compute `is_preferred_tutor` on each `CandidateQueueApplicant`, while keeping `select_candidate_for_request` Administrator-only (`FR-024`, `SC-006`)
- [X] T018 [P] [US2] Update `src/backend/services/classes.py` (`_evaluate_tutor_eligibility`) to select `preferred_tutor_profile_id` internally and set `ClassViewerState.is_preferred_tutor = True` strictly when the authenticated non-owner caller holds the matching verified `tutor_profiles.id` (even while in Learner Mode), keeping `PUBLIC_CLASS_SELECT`, `PublicClassSummary`, and `PublicClassDetail` completely free of nomination fields (`FR-023`, `SC-006`)
- [X] T019 [P] [US2] Add backend unit/contract regression tests across `src/backend/tests/test_tuition_requests.py`, `src/backend/tests/test_classes_and_apply.py`, `src/backend/tests/test_candidate_selection.py`, and `src/backend/tests/test_notifications.py` covering valid/self/unverified/suspended nomination, post-suspension hydration fallback, single `preferred_tutor_invite` deduplication vs `class_match_alert`, fault-isolated notification errors, private `viewer-state.is_preferred_tutor` isolation, and Admin queue/applicant `is_preferred_tutor` flags (`FR-021`–`FR-024`, `SC-006`, `P8`)

### Frontend Implementation & Tests for US2

- [X] T020 [US2] Add **Đăng yêu cầu học cùng gia sư này** CTA + concise Admin-selection guidance in `src/frontend/src/components/tutors/PublicTutorDetail.tsx`: hide for `isAdmin`, `from=admin-selections`, and own profile (`currentUserId && tutor.account_id === currentUserId`); Guest opens `<SignInRequired />` preserving `next="/requests/new?preferredTutorProfileId=..."`; Learner navigates directly; Tutor Mode offers clean one-step switch to Learner Mode before navigating (`FR-019`, `FR-025`, `SC-006`)
- [X] T021 [US2] Add preferred tutor query handling (`preferredTutorProfileId`), removable summary card (**Bỏ đề xuất**), self-nomination/unavailable graceful warnings, compatible untouched-field prefill (subject, grade, learning mode), Step 3 review display, and `preferred_tutor_profile_id` payload submission in `src/frontend/src/components/requests/TuitionRequestWizard.tsx` (`FR-020`, `FR-021`, `FR-025`)
- [X] T022 [P] [US2] Render preferred tutor public summary (`Gia sư đề xuất: ...`) on nominated request cards in `src/frontend/src/components/requests/MyRequestsList.tsx` (`FR-024`)
- [X] T023 [P] [US2] Render the private invitation banner (`Bạn được người học đề xuất cho lớp này`) strictly when `viewerState?.is_preferred_tutor === true` in `src/frontend/src/components/classes/PublicClassDetail.tsx` without exposing nomination data to Guests or other tutors (`FR-023`, `SC-006`)
- [X] T024 [P] [US2] Render **Người học đề xuất** preferred tutor summary on open request cards in `src/frontend/src/components/admin/selections/AdminCandidateSelectionPortal.tsx` and on both the header summary and matching `applicant.is_preferred_tutor` rows in `src/frontend/src/components/requests/CandidateQueueView.tsx` using accessible icon + text badge styling (`FR-024`, `FR-025`, `SC-006`)
- [X] T025 [P] [US2] Add frontend component tests for `B7` across `src/frontend/src/components/tutors/__tests__/PublicTutorSearch.test.tsx`, `src/frontend/src/components/requests/__tests__/RequestWizard.test.tsx`, `src/frontend/src/components/classes/__tests__/ClassBoard.test.tsx`, and `src/frontend/src/components/requests/__tests__/CandidateQueue.test.tsx` (`SC-006`)

**Checkpoint**: Full-stack `B7` Preferred Tutor Nomination passes all DB, Backend, and Frontend tests while preserving Admin-only `UC-16` and `class_match_alert`.

---

## Phase 5: User Story 3 - Predictable Role-Switch Navigation & Preserved Shared Header Contracts (Priority: P1)

**Goal**: Consolidate role navigation menus (preserving hidden `/messages`), route all successful manual header mode switches to `/` with duplicate-click & stale-response guards, and preserve `NotificationBell` cross-mode deep links and server-authoritative Tutor permission checks (`B2`).

**Independent Test**: Execute `Header.test.tsx` and `NotificationBell.test.tsx` covering every role nav menu, manual mode switch to `/`, rapid double-click blocking, error/restricted stay-in-place behavior, late response after sign-out/account change, Admin logo to `/`, server-checked newly approved & suspended Tutor states, and cross-mode Notification Bell click routing directly to `item.action_href`.

- [X] T026 [P] [US3] Update role navigation menus in `src/frontend/src/components/navigation/navigation.ts`: Guest (`Trang chủ /`, `Bảng tin lớp /classes`), Learner (`Yêu cầu học của tôi /requests`, `Lịch học /bookings`), Tutor (`Trang chủ /`, `Ứng tuyển của tôi /applications`, `Lịch dạy /tutors/schedule`, `Giao dịch /transactions`), Admin unchanged, keeping `/messages` strictly hidden across all roles (`FR-007`, `P1`)
- [X] T027 [US3] Update `src/frontend/src/components/navigation/Header.tsx`: add monotonic `switchSeqRef`, active `sessionKeyRef`, and `mountedRef` guards inside `chooseMode` so duplicate clicks are blocked and stale async results never navigate; on successful manual switch always call `router.push("/")`; keep Admin logo linking to `/`; strictly preserve `handleSelectNotification` cross-mode deep-link routing (`router.push(safeHref)`), `!isSupabaseConfigured` server-first guard for newly approved tutors, and `getVerificationStatus()` suspended-tutor restriction dialog (`FR-007`, `FR-008`, `FR-009`, `P1`, `P2`, `P3`)
- [X] T028 [P] [US3] Create `src/frontend/src/components/navigation/__tests__/Header.test.tsx` covering role navigation labels (zero `/messages`), manual mode switch to `/`, duplicate-click locking, error & suspended/unverified restriction handling, stale-response cancellation on account change/unmount, Admin logo routing to `/`, newly approved Tutor server-check, and cross-mode `NotificationBell` item click preserving exact `action_href` navigation (`SC-002`, `SC-007`, `P1`, `P2`, `P3`)

**Checkpoint**: User Story 3 (`B2`) passes `Header.test.tsx` and `NotificationBell.test.tsx` with zero regressions.

---

## Phase 6: User Story 4 - Tutor Homepage Class Board & Calendar-Month Estimated Income (Priority: P2)

**Goal**: Embed the full `PublicClassBoard` on the Tutor homepage (removing **Đăng yêu cầu học**), deliver `monthlyIncome.ts` calendar-month estimated income on both `/` (Tutor Mode) and `/classes`, fix duplicate duration unit text, and route Tutor back links to `/#market` while preserving `MyApplicationsList` engagement recovery (`B3`).

**Independent Test**: Verify `tuitionValidation.test.mts` covers exact weekday counting (`12/2026` = 9 sessions, `02/2027` = 8 sessions, leap year `02/2028`), legacy hourly slots, and flexible undetermined states; verify Tutor homepage renders full `PublicClassBoard` with month selector and zero **Đăng yêu cầu học** button; verify `/classes`, `/classes/[id]`, and `/applications` back links and engagement recovery.

- [X] T029 [P] [US4] Create `src/frontend/src/lib/tuition/monthlyIncome.ts` implementing `getCurrentVietnamMonth` (`Asia/Ho_Chi_Minh`), `countWeekdayOccurrencesInMonth` (UTC calendar date iteration), and `calculateMonthlyIncomeEstimate` supporting fixed per-session classes, legacy fixed hourly classes (`(endMin - startMin) / 60 * budget` without unit conversion), and flexible/incomplete/invalid schedules returning `"undetermined"` (`Chưa xác định`) (`FR-012`, `FR-013`, `SC-004`)
- [X] T030 [US4] Update `src/frontend/src/components/classes/PublicClassBoard.tsx` and `src/frontend/src/app/classes/page.tsx`: add `embedded?: boolean` and `showMonthlyIncome?: boolean` (enabled on `/classes` and Tutor `/`); remove **Đăng yêu cầu học** CTA; add accessible **Tháng dự kiến** month selector defaulting to Vietnam current month (`min-h-[44px]`, `16 px` mobile); replace 4-week estimate display on class cards with **Lương tháng MM/YYYY dự kiến** (session count + pre-fee non-binding disclaimer, or **Chưa xác định** for flexible/incomplete schedules) and render duration once without duplicate `/ buổi` (`FR-010`, `FR-012`, `FR-013`, `FR-025`, `SC-004`)
- [X] T031 [US4] Update Tutor Mode branch in `src/frontend/src/components/home/HomeMarketplace.tsx` to render Tutor hero banner (**Tìm lớp phù hợp / Đồng hành cùng người học**, links to `#market` and `/tutor/profile`) followed by embedded `<PublicClassBoard embedded showMonthlyIncome />` inside `#market`, skipping `listPublicTutors` fetches in Tutor Mode (`FR-010`, `FR-012`)
- [X] T032 [P] [US4] Update Tutor-mode links back to the class board in `src/frontend/src/components/applications/MyApplicationsList.tsx` to point to `/#market` while keeping missing-engagement recovery (`POST /api/transactions/from-application/{id}`) and per-application error feedback strictly intact (`FR-011`, `P4`)
- [X] T033 [P] [US4] Add unit and component tests for `B3` in `src/frontend/src/lib/tuition/__tests__/tuitionValidation.test.mts`, `src/frontend/src/components/home/__tests__/HomePage.test.tsx`, `src/frontend/src/components/classes/__tests__/ClassBoard.test.tsx`, and `src/frontend/src/components/applications/__tests__/MyApplications.test.tsx` (`SC-004`, `SC-007`, `P4`)

**Checkpoint**: User Story 4 (`B3`) passes all monthly-income unit tests and Tutor homepage / Class Board / My Applications component tests.

---

## Phase 7: User Story 5 - 15-Minute Bidirectional Schedule Time Selection & Same-Day Validation (Priority: P2)

**Goal**: Switch `TimePicker24h` to 15-minute increments (`00/15/30/45`) with `minMinutes`/`maxMinutes` disabled bounds and empty state, implement bidirectional fixed-schedule calculation with local per-day anchor preservation, and eliminate silent `23:59` truncation (`B4`).

**Independent Test**: Verify `tuitionValidation.test.mts` and `RequestWizard.test.tsx` validate `00/15/30/45` options, non-15-minute durations (`75`/`100` min), forward (`18:30`+90 → `20:00`) and backward (`20:15`−90 → `18:45`) calculation, disabled midnight-overflow choices (`23:30`+90), per-day anchor preservation when changing duration, and clearing + blocking Step 2 on overflow without adding anchor fields to the API payload.

- [X] T034 [P] [US5] Update `src/frontend/src/lib/tuition/formatters.ts`: remove `"23:59"` clamping from `addMinutesToHhmm` (return `""` when `start + duration > 1439`), add `subtractMinutesFromHhmm(endHhmm, durationMinutes)` (return `""` when `end - duration < 0`), add `computeSameDayTimeBounds(durationMinutes)` (`[0, 1439 - duration]` and `[duration, 1439]`), and ensure `validateStep2` surfaces clear Vietnamese errors when a required endpoint is blank or invalid (`FR-015`, `FR-016`, `SC-005`)
- [X] T035 [P] [US5] Update `src/frontend/src/components/requests/TimePicker24h.tsx`: set `BASE_MINUTES = ["00", "15", "30", "45"]` (retaining arbitrary derived minute if present in `value`), add `minMinutes?: number`, `maxMinutes?: number`, and `placeholder?: string` props, disable out-of-range hour and minute options, display unselected placeholder cleanly when `value === ""`, and upgrade control/label typography to `>= 14 px` with high-contrast `:focus-visible` ring (`FR-014`, `FR-016`, `FR-025`, `P6`)
- [X] T036 [US5] Update fixed-schedule slot editing in `src/frontend/src/components/requests/TuitionRequestWizard.tsx`: add local-only `fixedSlotAnchors` (`"start" | "end"`) and `fixedSlotOverflowErrors` state; pass same-day `minMinutes`/`maxMinutes` bounds to start and end `TimePicker24h` pickers; support bidirectional start↔end auto-calculation; recalculate from each weekday's last-edited anchor on `sessionMinutes` change, clearing the derived endpoint and blocking Step 2 with inline Vietnamese `role="alert"` feedback on overflow; verify `CreateTuitionRequestPayload` stays schema-identical (`FR-014`, `FR-015`, `FR-016`, `SC-005`)
- [X] T037 [P] [US5] Add unit and component tests for `B4` in `src/frontend/src/lib/tuition/__tests__/tuitionValidation.test.mts` and `src/frontend/src/components/requests/__tests__/RequestWizard.test.tsx` (`SC-005`)

**Checkpoint**: User Story 5 (`B4`) passes all same-day boundary unit tests and bidirectional wizard component tests.

---

## Phase 8: User Story 6 - Deduplicated Class Detail Schedule & Streamlined Learner Request Filtering (Priority: P3)

**Goal**: Remove the duplicated schedule summary line on `PublicClassDetail` with distinct Fixed vs Flexible headings and Tutor `/#market` return link (preserving simplified apply modal), and remove the **Đang học thử** filter tab on `MyRequestsList` while labeling legacy `in_trial` items **Chờ cập nhật trạng thái** under **Tất cả** (`B5` + `B6`).

**Independent Test**: Verify `ClassBoard.test.tsx` confirms zero duplicated inline schedule string, exact **Lịch học cố định** / **Giờ rảnh của người học** headings, Tutor `/#market` back link, and preserved `proposed_rate: null` apply modal; verify `RequestWizard.test.tsx` confirms 4 filter tabs on `MyRequestsList` and legacy `in_trial` rendering under **Tất cả**.

- [X] T038 [P] [US6] Update `src/frontend/src/components/classes/PublicClassDetail.tsx`: remove duplicated `formatScheduleSummary(detail.schedule_slots)` line above slot tiles, set section heading to **Lịch học cố định** (`fixed`) vs **Giờ rảnh của người học** (`flexible`), route back link to `/#market` in Tutor Mode (keeping `/classes` otherwise), and preserve simplified apply modal (`proposed_rate: null`, `DEFAULT_APPLY_NOTE`, suspended-tutor alerts) (`FR-011`, `FR-017`, `P5`)
- [X] T039 [P] [US6] Update `src/frontend/src/components/requests/MyRequestsList.tsx`: reduce `FILTER_TABS` to 4 tabs (**Tất cả**, **Đang tuyển**, **Đã giao lớp**, **Đã đóng**), removing **Đang học thử**, and render legacy `status === "in_trial"` records under **Tất cả** with badge label **Chờ cập nhật trạng thái** without mutating stored data (`FR-018`)
- [X] T040 [P] [US6] Update `src/frontend/src/components/classes/__tests__/ClassBoard.test.tsx` and `src/frontend/src/components/requests/__tests__/RequestWizard.test.tsx` to cover B5 schedule deduplication/headings/Tutor back link/preserved apply modal and B6 4-tab filter + legacy `in_trial` badge (`FR-017`, `FR-018`, `P5`, `SC-007`)

**Checkpoint**: All 6 User Stories (`US1`–`US6`, clusters `B1`–`B7`) are implemented and independently verified.

---

## Phase 9: Polish, Documentation, Prototypes, Screenshots, Changelogs & Full Verification Gates

**Purpose**: Synchronize all official product specs, policy catalogues, architecture docs, HTML prototypes, PNG captures, PA5 changelogs (vs `Submission/PA4-Group10_WINRAR/`), multi-viewport browser QA scripts, full test gates, and Graphify knowledge graph.

- [X] T041 [P] Update both synchronized policy catalogues `docs/policies/learner-public-policy-catalogue.md` and `src/backend/data/learner-public-policy-catalogue.md` (byte-for-byte identical SHA-256) to document Level-2 preferred tutor nomination & invitation alongside Administrator-only candidate selection (`UC-16`) (`FR-025`, `SC-008`)
- [X] T042 [P] Update `docs/analysis-and-design/use_case_model.md` (`UC-13`, `UC-14`, `UC-15`, `UC-16` for preferred tutor nomination & invitation) and record PA4-to-PA5 delta against `Submission/PA4-Group10_WINRAR/` in `docs/analysis-and-design/changes-use-case-model-pa5.md` (`SC-008`)
- [X] T043 [P] Update `docs/analysis-and-design/tuition_request_search_specifications.md` (rewrite §6.4 for 30/70 homepage, auth-resolution gate, Tutor Class Board, Admin banner, Trust Bar without trial wording; add B3–B7 specifications while preserving `class_match_alert`) and record PA4-to-PA5 delta in `docs/analysis-and-design/changes-tuition-request-search-specifications-pa5.md` (`SC-008`, `P8`)
- [X] T044 [P] Update `docs/analysis-and-design/shared-ui-ux-guidelines.md` (sync role navigation tables for Guest/Learner/Tutor/Admin with hidden Messaging and manual role-switch landing on `/` while preserving In-App Notification Bell deep-link contract) and update `docs/analysis-and-design/change-shared-ui-ux-pa5.md` (`PA5-UI-05` + Wave 007 additions) (`SC-008`, `P1`, `P2`)
- [X] T045 [P] Update architecture & project plan documents for Migration `#21` and Wave 007 (`docs/analysis-and-design/architecture/architecture_system_context.md`, `architecture_container_and_component.md`, `architecture_deployment.md`, `x1_shared_database_schema.md`, `x2_rls_access_control_audit.md`, `docs/management/project_plan.md` keeping `T5-08` at Migration `#22`) and record PA4-to-PA5 deltas in `docs/analysis-and-design/architecture/changes-architecture-x1-x2-pa5.md` and `docs/management/changes-project-plan-pa5.md` (`SC-008`)
- [X] T046 Update `docs/analysis-and-design/prototype_tuition_request_search.html` and `docs/analysis-and-design/prototype-shared-ui-ux.html` to reflect B1–B7 screens and header navigation, then recapture all affected PNG screenshots in `docs/images/tuition_request_search/` and `docs/images/shared-ui-ux/` verifying zero broken markdown image links (`SC-008`)
- [X] T047 [P] Update `src/frontend/scripts/verify-home-integration.mjs` for the 30/70 non-tabbed homepage and create `src/frontend/scripts/verify-home-role-layout.mjs` to test desktop (`1,440 px`, `1,024 px`), tablet (`768 px`), mobile (`390 px`), and `200%` text zoom for Guest/Learner 30/70 + independent scroll + filter/return restore, Tutor Class Board + monthly income, Admin banner-only homepage, manual role switch vs Notification Bell deep link, and B7 nomination CTA (`FR-025`, `SC-001`–`SC-008`)
- [X] T048 Run all mandatory verification gates in `src/specs/007-pa5-tuition-ui-and-preferred-tutor/quickstart.md`: PGlite (`node --test supabase/tests/*.test.mjs`, 10 suites / 21 migrations), Backend `unittest`, Frontend (`tsc`, `eslint`, Vitest `test:components`, `test:unit`, `scripts/*.test.mjs`, `next build`), multi-viewport browser QA scripts, official doc hygiene check (zero commit SHAs, PR numbers, branch names, or Spec Kit changelog entries in `docs/`), and update Graphify (`graphify update .`) (`SC-001`–`SC-008`)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — starts immediately.
- **Phase 2 (Foundational — Migration `#21` & Shared DTOs)**: Depends on Phase 1; BLOCKS `US2` (`Phase 4`) and shared DTO consumers.
- **Phase 3 (`US1` — P1 Homepage 30/70 & Admin)**: Depends on Phase 1 (`T001`). Can proceed immediately after Phase 2.
- **Phase 4 (`US2` — P1 Preferred Tutor B7)**: Depends on Phase 2 (`T002`–`T008`) and touches `PublicTutorDetail.tsx` after `T010`.
- **Phase 5 (`US3` — P1 Header & Role Switch)**: Independent of `US1`/`US2` code files; can run in parallel with `US2` Backend (`T014`–`T019`).
- **Phase 6 (`US4` — P2 Tutor Homepage & Monthly Income)**: Touches `HomeMarketplace.tsx` after `T011`; `monthlyIncome.ts` (`T029`) and `MyApplicationsList.tsx` (`T032`) can run in parallel.
- **Phase 7 (`US5` — P2 15-Min Bidirectional Time Picker)**: Touches `TuitionRequestWizard.tsx` after `T021`; `formatters.ts` (`T034`) and `TimePicker24h.tsx` (`T035`) can run in parallel.
- **Phase 8 (`US6` — P3 Class Detail Schedule & My Requests Tabs)**: Touches `PublicClassDetail.tsx` after `T023` and `MyRequestsList.tsx` after `T022`.
- **Phase 9 (Polish, Docs, Prototypes & Verification Gates)**: Depends on all code phases (`Phases 1–8`) completing cleanly.

### Parallel Opportunities

- **Foundational (Phase 2)**: `T003`, `T004`, `T006`, `T007`, `T008` operate on separate files and can run in parallel once `T002` defines the SQL contract.
- **Backend US2 (Phase 4)**: `T014`, `T015`, `T017`, `T018` operate on separate backend service files in parallel.
- **Frontend US2 (Phase 4)**: `T022`, `T023`, `T024` operate on separate frontend view files in parallel.
- **Documentation Sync (Phase 9)**: `T041`, `T042`, `T043`, `T044`, `T045`, `T047` target distinct markdown/script files and can run in parallel before `T046` recapture and `T048` final gates.

### Implementation Strategy

1. **MVP Core (`Phases 1–5`)**: Migration `#21` + Role-Tailored 30/70 Homepage (`US1`) + Full-Stack Preferred Tutor Nomination (`US2`) + Consolidated Role-Switch Header preserving Notification Bell (`US3`).
2. **High-Value UX Completions (`Phases 6–8`)**: Tutor Homepage Class Board & Calendar-Month Income (`US4`) → 15-Minute Bidirectional Same-Day Time Picker (`US5`) → Deduplicated Class Detail Schedule & 4-Tab My Requests (`US6`).
3. **Final Synchronization & Hardening (`Phase 9`)**: Policy catalogues, official specs, architecture C4/`X1`/`X2`, project plan, HTML prototypes + PNG recaptures, PA4→PA5 changelogs, full automated + multi-viewport browser QA gates, and Graphify refresh.


---

## Phase 10: Convergence

- [X] T049 Remove `whitespace-nowrap` overflow risk on the B7 CTA button in `src/frontend/src/components/tutors/PublicTutorDetail.tsx`, upgrade mobile `<textarea>` controls in `src/frontend/src/components/requests/MyRequestsList.tsx` (`#close-reason-input`) and `src/frontend/src/components/classes/PublicClassDetail.tsx` (`#apply-note`) to `text-base md:text-sm` (`16 px` mobile), enforce `min-h-[44px]` touch targets on interactive buttons in `src/frontend/src/components/classes/PublicClassBoard.tsx` and the `PublicClassDetail.tsx` apply modal, and upgrade remaining `text-xs` labels in `src/frontend/src/components/applications/MyApplicationsList.tsx` and `src/frontend/src/components/requests/CandidateQueueView.tsx` to `text-sm` (`>= 14 px`) per FR-025 (partial)
- [X] T050 Preserve Admin `applicant.is_preferred_tutor` resolution in `src/backend/services/candidate_queue.py` (`get_request_candidate_queue`) via `tutor_profiles` fallback when a previously nominated applicant is later suspended or hidden from `public_tutors`, and preserve `?returnTo=%2Frequests` round-trip navigation from nominated tutor links in `src/frontend/src/components/requests/MyRequestsList.tsx` and `src/frontend/src/components/tutors/PublicTutorDetail.tsx` (`resolveBackTarget`) with backend/frontend regression tests per FR-024 (partial)
- [X] T051 Extend `src/frontend/scripts/verify-home-role-layout.mjs` to execute multi-viewport (`390`/`768`/`1024`/`1440 px` + `200%` text zoom) layout assertions directly on `/tutors/[id]` and `/requests` (verifying B6 4 tabs and B7 CTA/badge zero overflow), and add a component test in `src/frontend/src/components/classes/__tests__/ClassBoard.test.tsx` verifying a nominated verified tutor in Learner Mode sees both the private invitation banner and the switch-to-Tutor-mode CTA per SC-008 (partial)
- [X] T052 Add `mountedRef` and active-account session continuity guards to `handleConfirmSwitchAndRequest` in `src/frontend/src/components/tutors/PublicTutorDetail.tsx` so late `switchMode("learner")` responses after unmount or account change cannot trigger stale navigation per FR-019 (partial)


---

## Phase 11: Convergence

- [X] T053 Upgrade remaining sub-`44 px` interactive controls to `min-h-[44px]` across `src/frontend/src/components/requests/TimePicker24h.tsx` (hour buttons `L202`, minute buttons `L236`, and confirmation button `L256`), `src/frontend/src/components/tutors/PublicTutorDirectory.tsx` (remove `sm:min-h-[36px]` downscale on active filter chips `L530` and reset button `L540`), and `src/frontend/src/components/requests/CandidateQueueView.tsx` (add `min-h-[44px]` to back-navigation links `L219` and `L253`) per FR-025 (partial)
- [X] T054 Synchronize residual stale migration and test-suite counts in official architecture documents: update `20 Migrations` / `#1`–`#20` / `9 PGlite suites` to `21 Migrations` / `#1`–`#21` / `10 PGlite suites` in `docs/analysis-and-design/architecture/architecture_system_context.md` (`L364`, `L415`, `L438`, `L480`, `L537`, `L580`), update `10 frontend Vitest suites` / `9 PGlite` / `all 20 migrations` to `11 frontend Vitest suites` / `10 PGlite` / `all 21 migrations` (`#1`–`#21`) in `docs/analysis-and-design/architecture/architecture_container_and_component.md` (`L431`, `L612`, `L731`), and update the PGlite replay summary (`7 migrations ... 20261128090000` -> `21 migrations ... 20261210120000`) in `docs/analysis-and-design/architecture/x2_rls_access_control_audit.md` (`L26`) per SC-008 (partial)


---

## Phase 12: PR #141 Review Refinements (`R1`–`R9`)

- [X] T055 Create forward-only Migration `#22` (`src/supabase/migrations/20261211120000_add_tutor_card_avatar_and_code.sql`) adding `tutor_avatar_url` on `tutor_applications` & `tutor_profiles`, sequential unique `tutor_code` (`100001+`) on `tutor_profiles` with deterministic backfill, approval sync trigger, updated `submit_tutor_application` & `save_tutor_profile_changes` RPCs, and refreshed `public.public_tutors` view; update `src/supabase/migrations/README.md` (22 migrations, `T5-08` reserved at `#23`), cap `pa5_migration_21.test.mjs`, add `src/supabase/tests/pa5_migration_22.test.mjs`, and extend `src/supabase/tests/rls_x2_audit.test.mjs` to 22 migrations (`FR-029`, `SC-009`)
- [X] T056 [P] Pass explicit PostgREST `on_conflict` query params in `src/backend/services/notifications.py` (`user_notifications` & `email_notifications`: `on_conflict=source_event_type,source_event_id,recipient_id,template_key`) and `src/backend/routers/payments.py` (`deposit_refunds`: `on_conflict=deposit_ledger_id`), and add regression tests in `src/backend/tests/test_notifications.py` and `src/backend/tests/test_payments_and_webhooks.py` (`FR-032`, `SC-009`)
- [X] T057 [P] Extend `src/backend/schemas/tutor_profiles.py` and `src/backend/services/tutor_profiles.py` to validate/forward `tutor_avatar_url` (https/localhost, <= 2048 chars), expose `tutor_code` and `tutor_avatar_url` across `ApplicationRecord`, `TutorProfileRecord`, `PublicTutorSummary`, and `MyTutorProfileResponse`, allow `q` search to match `tutor_code`, and add backend unit tests in `src/backend/tests/test_tutor_applications.py` and `src/backend/tests/test_tutor_profiles.py` (`FR-029`, `FR-030`)
- [X] T058 [P] Upgrade `src/frontend/src/components/ui/AvatarCropModal.tsx` with `aspectRatio?: "1:1" | "3:4"` (`360×480` rectangular 3:4 crop frame preserving existing `1:1` circular crop) and create `src/frontend/src/lib/tutors/avatarUpload.ts` for validated `avatars` bucket uploads (`FR-029`)
- [X] T059 Update `src/frontend/src/components/tutors/TutorRegistrationWizard.tsx`, `src/frontend/src/lib/tutors/types.ts`, `src/frontend/src/components/tutors/TutorProfileWorkspace.tsx`, and `src/frontend/src/components/tutors/AdminVerificationPortal.tsx` to require uploading & auto-cropping a `3:4` tutor portrait card photo during registration, display `3:4` portrait & `tutor_code` in Admin `UC-09` review and Tutor workspace, and let verified Tutors update `tutor_avatar_url` immediately (`FR-029`, `FR-030`)
- [X] T060 [P] Expand global shell (`src/frontend/src/app/layout.tsx`, `src/frontend/src/app/globals.css`) and primary page containers (`PublicClassBoard`, `PublicClassDetail`, `MyApplicationsList`, `MyRequestsList`, `CandidateQueueView`, `AdminCandidateSelectionPortal`, `AdminDisputeDetail`, `TutorProfileWorkspace`, `PublicTutorDetail`, `TutorRegistrationWizard`, `TutorScheduleCalendar`, `VerificationStatusView`, `TuitionRequestWizard`, `account/settings/page.tsx`) to fluid full-width layouts with balanced horizontal padding and wider responsive grids (`FR-026`, `SC-009`)
- [X] T061 [P] Update `src/frontend/src/components/navigation/navigation.ts` (Learner menu: `Trang chủ`, `Bảng tin lớp`, `Yêu cầu học của tôi`, `Lịch học`; `/messages` stays hidden), update `src/frontend/src/components/navigation/Header.tsx` to hide `Hồ sơ gia sư` inside desktop Account dropdown & mobile compact menu when `mode === "learner"` (visible strictly in Tutor Mode), and update `src/frontend/src/components/navigation/__tests__/Header.test.tsx` (`FR-027`, `FR-028`)
- [X] T062 Update `src/frontend/src/components/home/HomeMarketplace.tsx` and `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`: render `Gia sư tiêu biểu` as a clean avatar-only `3:4` portrait strip, remove inner fixed-height scroll containers so Tutor Discovery scrolls naturally across the full page (preserving `/?...` URL sync & `window.scrollY` restore), and add Guest/Learner homepage tab switcher (**Tìm gia sư** default / **Bảng tin lớp** embedding `PublicClassBoard`) while keeping Admin banner-only (`0` public fetches) and Tutor full-width Class Board (`FR-027`, `SC-009`)
- [X] T063 Redesign `src/frontend/src/components/tutors/PublicTutorDetail.tsx` into the structured **THÔNG TIN GIA SƯ** card layout (blue header bar, left `3:4` portrait + verified badge, right `Mã số` & existing verified tutor metadata, middle stacked sections, centered bottom B7 CTA preserving all role guards, race guards, and `returnTo`) (`FR-030`, `SC-009`)
- [X] T064 [P] Update `src/frontend/src/lib/tuition/monthlyIncome.ts` and `src/frontend/src/components/classes/PublicClassBoard.tsx` to compute monthly estimated income for flexible-schedule classes via the 4-week equivalent (`sessions_per_week × 4`), showing flexible session count & disclaimer (`FR-031`, `SC-009`)
- [X] T065 Update unit, component, and multi-viewport Playwright tests (`tuitionValidation.test.mts`, `HomePage.test.tsx`, `PublicTutorSearch.test.tsx`, `ClassBoard.test.tsx`, `verify-home-integration.mjs`, `verify-home-role-layout.mjs`) covering `R1`–`R9` across `390/768/1024/1440 px` + `200%` text zoom (`SC-009`)
- [X] T066 Synchronize official documentation (`use_case_model.md`, `tuition_request_search_specifications.md`, `shared-ui-ux-guidelines.md`, C4 + `x1` + `x2`, `project_plan.md` reserving `T5-08` at Migration `#23`, both `learner-public-policy-catalogue.md` files, PA5 changelogs), update both HTML prototypes & recapture PNGs (`docs/images/shared-ui-ux/`, `docs/images/tuition_request_search/`), run all DB/BE/FE/Playwright gates, run `/speckit-converge` to `0` findings, and refresh Graphify (`SC-008`, `SC-009`)


---

## Phase 13: Global Compact UI, 2×3 Featured Sidebar & Scannable Cards (`D1`–`D6`)

- [X] T067 Tighten global Desktop Compact / Mobile Touch-Safe density tokens and Header chrome in `src/frontend/src/app/globals.css`, `src/frontend/src/app/layout.tsx`, and `src/frontend/src/components/navigation/Header.tsx` (desktop `.header-row` `<= 60 px`, compact desktop `.shared-button` / `.mode-switch` / inputs `36–38 px` while strictly preserving `44 × 44 px` touch targets and `16 px` inputs on `< 768 px` mobile) (`FR-033`, `SC-010`)
- [X] T068 Redesign `src/frontend/src/components/home/HomeMarketplace.tsx`: remove narrow internal `max-w-xl` / `max-w-2xl` / `lg:max-w-[960px]` clamps, tighten Loading/Admin/Tutor/Guest-Learner Hero banners (`h1` `28–34 px`, slim padding so `"Đồng hành cùng người học"` and subtitle never orphan-wrap on `1,280 px` / `1,440 px` and discovery begins above the fold on `1,280 × 720`), tighten Trust Bar, and move **`★ Gia sư tiêu biểu`** into a sticky left desktop sidebar (`lg:grid-cols-[248px_minmax(0,1fr)]`, blue header bar, tight `2×3` grid of 6 `3:4` avatar-only portraits, and compact `Xem tất cả →` footer button; mobile `3×2` stack) beside the page-scrolling **Tìm gia sư / Bảng tin lớp** tabs (`FR-033`, `FR-034`, `SC-010`)
- [X] T069 [P] Redesign `src/frontend/src/components/classes/PublicClassBoard.tsx` into high-density scannable Class Cards: slim 1-line blue header bar (`MS: REQ-XXXXXX` | status & schedule-type), inline `Nhãn: Giá trị` rows with icons merging monthly income + per-session/hourly rate on one line, optional clamped `Yêu cầu` omitting empty placeholder lines and repeated per-card privacy footers, single shared monthly-income disclaimer banner beside/under the top `Tháng dự kiến` selector, and balanced `4×2` desktop filter layout placing `Đặt lại bộ lọc` in the 8th slot (`FR-035`, `SC-010`)
- [X] T070 [P] Redesign `src/frontend/src/components/tutors/PublicTutorDirectory.tsx` into compact scannable Tutor Cards (`52 px` `3:4` portrait + `Tên gia sư` / `Mã số` / clamped `Trường`, 4 concise inline rows `Hiện là · Giới tính · Đã xác minh`, `Môn dạy`, `Nhận dạy`, `Khu vực`, omitting long `bio` paragraphs from list cards, compact `Xem hồ sơ →` footer), and remove the narrow `max-w-xl` CTA note clamp in `src/frontend/src/components/tutors/PublicTutorDetail.tsx` (`FR-033`, `FR-035`, `SC-010`)
- [X] T071 [P] Apply Desktop Compact density (`py-4 sm:py-5`, `p-4`, `space-y-4`, `h1` `22–24 px`, desktop `38 px` controls) and 2-column desktop card grids (`lg:grid-cols-2`) to long list screens: `src/frontend/src/components/requests/MyRequestsList.tsx` (also removing `max-w-md` empty-state clamp), `src/frontend/src/components/applications/MyApplicationsList.tsx`, `src/frontend/src/components/admin/selections/AdminCandidateSelectionPortal.tsx`, `src/frontend/src/app/bookings/page.tsx`, and `src/frontend/src/components/transactions/TransactionListView.tsx` (`FR-033`, `FR-036`, `SC-010`)
- [X] T072 [P] Apply consistent Desktop Compact density and balanced multi-column desktop structure across remaining detail, form, and admin screens: `PublicClassDetail.tsx`, `CandidateQueueView.tsx`, `TuitionRequestWizard.tsx`, `TutorRegistrationWizard.tsx`, `TutorProfileWorkspace.tsx`, `TutorScheduleCalendar.tsx`, `VerificationStatusView.tsx`, `AdminVerificationPortal.tsx` (removing `max-w-[560px]` action clamps), `AdminDisputeDetail.tsx`, `src/frontend/src/app/account/settings/page.tsx`, `src/frontend/src/app/tutor/ai-cv/page.tsx` (removing `max-w-3xl` banner clamp), and `bookings/*` / `transactions/*` / `support/*` pages (`FR-033`, `FR-036`, `SC-010`)
- [X] T073 Update Vitest suites (`HomePage.test.tsx`, `Header.test.tsx`, `ClassBoard.test.tsx`, `PublicTutorSearch.test.tsx`, `RequestWizard.test.tsx`, `MyApplications.test.tsx`) and upgrade `src/frontend/scripts/verify-home-role-layout.mjs` & `src/frontend/scripts/verify-home-integration.mjs` to assert: (a) single-line unbroken Tutor Hero accent phrase & subtitle at `1,280 × 720` and `1,440 × 900`, (b) desktop header height `<= 64 px` & mobile touch targets `>= 44 px`, (c) sticky `2×3` Featured Tutors sidebar, (d) compact Class/Tutor card structure with single board disclaimer, and (e) save live screenshots of all primary screens at `1,280 × 720` and `1,440 × 900` (`SC-010`)
- [X] T074 Execute the **Live Visual Review Gate**: run the upgraded Playwright screenshot capture across Guest/Learner/Tutor/Admin Homepage, Class Board, Tutor Directory, Tutor Detail, My Requests, and Admin at `1,280 × 720` and `1,440 × 900`, inspect every captured screenshot directly via `read_file` to verify crisp typography, zero orphan wrapping, balanced proportions, and visual polish, fixing any visual flaw immediately (`SC-010`)
- [X] T075 Synchronize official UI/UX & Tuition documentation (`docs/analysis-and-design/shared-ui-ux-guidelines.md`, `change-shared-ui-ux-pa5.md`, `tuition_request_search_specifications.md`, `changes-tuition-request-search-specifications-pa5.md`), update both HTML prototypes (`docs/analysis-and-design/shared-ui/shared.css`, `shared.js`, `capture-and-check.cjs`, `prototype_tuition_request_search.html`, `verify-pa4-prototype.mjs`) to reflect Desktop Compact density, `2×3` Featured sidebar, and compact blue-header cards, and recapture PNGs in `docs/images/shared-ui-ux/` and `docs/images/tuition_request_search/` (`SC-008`, `SC-010`)
- [X] T076 Run full verification gates (`tsc --noEmit`, `npm run lint`, `test:unit`, `test:components`, `scripts/*.test.mjs`, `verify-home-role-layout.mjs`, `verify-home-integration.mjs`, `verify-pa5-dev-overlay.mjs`, `capture-and-check.cjs`, `test:prototype`, `npm run build`, doc hygiene & broken-image checks, plus Graphify refresh) and execute strict `/speckit-converge` confirming `0` findings (`SC-008`, `SC-010`)


---

## Phase 14: Convergence

- [X] T077 Tighten remaining legacy outer spacing (`py-8`/`py-10`/`space-y-6`/`p-8`) and oversized `h1` (`text-[28px]` -> `text-xl sm:text-2xl`) across secondary Admin, Bookings, Transactions, and Support routes (`src/frontend/src/app/admin/page.tsx`, `src/frontend/src/app/bookings/page.tsx`, `src/frontend/src/components/admin/disputes/AdminDisputeQueue.tsx`, `src/frontend/src/components/admin/disputes/AdminDisputeDetail.tsx`, `src/frontend/src/components/admin/selections/AdminCandidateSelectionPortal.tsx`, `src/frontend/src/components/bookings/ScheduleReportForm.tsx`, `src/frontend/src/components/transactions/{TransactionListView.tsx,TransactionDetailView.tsx,FeePlanSelector.tsx,ContinuationPanel.tsx,InsuranceEstimatorView.tsx,VietQrPaymentView.tsx,TutorAccessGuard.tsx}`, `src/frontend/src/components/support/{TicketDetailView.tsx,TicketFormStepper.tsx}`) to the unified Desktop Compact rhythm (`py-4 sm:py-5`, `space-y-4`, `p-4`) per FR-036 (partial)
- [X] T078 Upgrade remaining sub-`14 px` (`text-xs`, `text-[12px]`, `text-[13px]`) labels, badges, and metadata to `text-sm` (`>= 14 px`) across Wave 007 modified pages (`src/frontend/src/app/tutor/ai-cv/page.tsx` lines 335–503, `src/frontend/src/components/tutors/{TutorProfileWorkspace.tsx,AdminVerificationPortal.tsx,TutorScheduleCalendar.tsx,VerificationStatusView.tsx,TutorRegistrationWizard.tsx,CredentialUploader.tsx,UncertainOutcomeBanner.tsx}`, `src/frontend/src/components/admin/disputes/{AdminDisputeDetail.tsx,AdminDisputeQueue.tsx}`, `src/frontend/src/components/support/{TicketDetailView.tsx,PrivateEvidenceUploader.tsx}`, `src/frontend/src/components/bookings/ScheduleReportForm.tsx`, and `src/frontend/src/components/transactions/InsuranceEstimatorView.tsx`) per FR-025 (partial)
- [X] T079 Restore `min-height: 44px` mobile touch target (`< 768 px`) on `.notification-read-all` in `src/frontend/src/app/globals.css` (`L218`) and tighten it to `min-height: 36px` strictly inside `@media(min-width:768px)` per FR-033 (partial)
