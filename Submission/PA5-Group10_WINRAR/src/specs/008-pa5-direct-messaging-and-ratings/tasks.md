---
description: "Task list for PA5 Wave 008 — Direct In-App Messaging (UC-20) & Verified Rating, Review & Featured Tutor (UC-23)"
---

# Tasks: PA5 Wave 008 — Direct In-App Messaging (`UC-20`) & Verified Rating, Review & Featured Tutor (`UC-23`)

**Input**: Design documents from `src/specs/008-pa5-direct-messaging-and-ratings/`
**Prerequisites**: `spec.md`, `research.md`, `data-model.md`, `contracts/api-and-ui-contracts.md`, `plan.md`, `quickstart.md`

**Format**: `[ID] [P?] [Story?] Description`
- **[P]**: Can run in parallel (distinct files, no blocking dependency)
- **[Story]**: Maps directly to `US1`–`US5` from `spec.md`

---

## Phase 1: Setup & Database Foundation (Migration `#23`)

**Purpose**: Create forward-only Migration `#23` (`UC-20` + `UC-23` schema, RLS, views, triggers, RPCs) and verify full PGlite replay & `X2` security invariants before writing backend or frontend code.

- [X] T001 Create forward-only Migration `#23` in `src/supabase/migrations/20261212120000_add_direct_messaging_and_ratings.sql` implementing: `class_engagements_id_parties_unique`, `public.class_conversations`, `public.class_messages` (text-only `1..2,000` chars + idempotency key + conditional `supabase_realtime` publication), `public.tutor_profiles` (`rating_avg`, `rating_count`, `is_featured_tutor`), `public.tutor_reviews`, participant-only/Admin-deny RLS (`NFR-11`), `public.mask_reviewer_display_name()`, `public.recalculate_tutor_rating_stats()`, `trg_sync_messaging_and_rating_on_engagement_change` (`assigned` auto-unlock + `cancelled` hard-delete chat & revoke review) with idempotent backfill, `public.public_tutor_reviews` security-barrier view, refreshed 26-column `public.public_tutors` view (preserving `#22`'s 23 columns in order), and locking `SECURITY DEFINER` RPCs `send_class_message`, `submit_tutor_review`, and `update_tutor_review` (`FR-001`–`FR-008`)
- [X] T002 [P] Update `src/supabase/migrations/README.md` to append Migration `#23` (`20261212120000_add_direct_messaging_and_ratings.sql`) and update migration count from `22` to `23` (`FR-022`)
- [X] T003 Create comprehensive PGlite database test suite `src/supabase/tests/pa5_migration_23.test.mjs` covering: `#1`–`#23` replay order, auto-creation of `class_conversations` on `assigned` + backfill, text-only bounds (`1..2,000`), `client_message_id` idempotent replay, hard deletion of `class_conversations` & `class_messages` on `cancelled`, `disputed` read-only lock, Guest/outsider/Admin `0`-row RLS isolation (`NFR-11`), 30-day review submission & expiry boundary, 7-day review edit & lock boundary, cancellation revocation & atomic `rating_avg`/`rating_count`/`is_featured_tutor` (`>= 4.00` gain & drop) recalculation, Tutor self-rating rejection, Unicode Vietnamese name masking, and `public_tutor_reviews` PII omission (`SC-001`)
- [X] T004 Extend `src/supabase/tests/rls_x2_audit.test.mjs` to include `class_conversations`, `class_messages`, `tutor_reviews`, and `public_tutor_reviews` in the X2 role matrix (`30` public tables, `4` security-barrier views), explicitly asserting System Administrators receive `0` rows from `class_conversations` and `class_messages` (`FR-003`, `FR-005`, `SC-001`)
- [X] T005 Execute PGlite verification gate (`Set-Location src/supabase; node --test tests/*.test.mjs`) confirming `100%` pass across all 12 DB suites before proceeding to Backend (`SC-001`)

**Checkpoint**: Database foundation and X2 RLS matrix verified in PGlite.

---

## Phase 2: Foundational Backend Notifications & Shared Plumbing

**Purpose**: Extend shared notification privacy (`in_app_only`) and register shared hooks required by both `UC-20` and `UC-23`.

- [X] T006 Update `src/backend/services/notifications.py` to add `in_app_only: bool = False` to `enqueue_notification` (strictly skipping `email_notifications` when `True`) and add pure Vietnamese notification templates for `direct_message_unlocked`, `direct_message_received` (generic safe body containing zero private message text), `tutor_review_submitted`, and `tutor_review_updated` (`FR-012`)
- [X] T007 [P] Update `src/backend/routers/payments.py` (around full fee settlement `status = 'assigned'`) to emit non-blocking `direct_message_unlocked` (`in_app_only=True`) notifications for both Learner (`target_area="learner"`) and Tutor (`target_area="tutor"`) pointing to `/messages?thread={engagement_id}` (`FR-012`)
- [X] T008 [P] Update `src/backend/tests/test_notifications.py` to verify `in_app_only=True` inserts strictly into `user_notifications` with `0` inserts to `email_notifications`, and validates all 4 new `UC-20` / `UC-23` Vietnamese templates (`FR-012`, `SC-002`)

---

## Phase 3: User Stories 1 & 2 (`UC-20` — Direct In-App Messaging, Privacy & Hard Deletion) 🎯 MVP

**Goal**: Deliver complete full-stack text-only direct messaging (`/api/messages/*` + `/messages`) with strict participant-only privacy (`NFR-11`), real-time sync + polling fallback, idempotency, and hard deletion on cancellation.

**Independent Test**: Verified via `test_direct_messaging.py`, `DirectMessaging.test.tsx`, and `verify-messaging-and-reviews.mjs` across all 5 thread states and Admin `403` isolation.

### Backend (`US1`, `US2`)
- [X] T009 [P] [US1] Create Pydantic schemas in `src/backend/schemas/messages.py` (`MessageThreadSummary`, `MessageThreadListResponse`, `ClassMessageItem`, `MessageThreadDetailResponse`, `SendClassMessageRequest` with `extra="forbid"` and `body: str` + `client_message_id: UUID`, `SendClassMessageResponse`) (`FR-009`)
- [X] T010 [US1] [US2] Implement messaging service in `src/backend/services/messages.py` (strict Admin `403` guard, role-scoped `list_message_threads`, participant-guarded `get_message_thread_detail` returning `[]` messages when locked/cancelled, `send_message` invoking `send_class_message` RPC with Vietnamese `403`/`409`/`422` mapping and `in_app_only=True` counterpart bell notification) (`FR-009`, `FR-012`)
- [X] T011 [US1] [US2] Create FastAPI router `src/backend/routers/messages.py` (`GET /api/messages/threads`, `GET /api/messages/threads/{engagement_id}`, `POST /api/messages/threads/{engagement_id}`) and register it in `src/backend/main.py` (`FR-009`)
- [X] T012 [P] [US1] [US2] Create backend unit test suite `src/backend/tests/test_direct_messaging.py` testing: Learner/Tutor thread listing & role isolation, active text send (`1..2,000` chars), blank/over-length/attachment-key `422` rejection, `client_message_id` idempotent replay without duplicate bell notification, `locked_before_fee` / `locked_disputed` / `cancelled_deleted` `409` guards, Admin & outsider `403` rejection, and `0` email outbox writes (`SC-002`)

### Frontend (`US1`, `US2`)
- [X] T013 [P] [US1] Create frontend messaging types and API client in `src/frontend/src/lib/messages/types.ts` and `src/frontend/src/lib/messages/api.ts` (`listMessageThreads`, `getMessageThread`, `sendClassMessage`, `formatMessageClock24h`) (`FR-015`)
- [X] T014 [US1] [US2] Create `src/frontend/src/components/messages/DirectMessagingWorkspace.tsx` implementing `prototype-direct-messaging.html` inside the centered `1,200 px` shell: Admin privacy block (`0` API fetches), `?thread=` deep-link sync, responsive 2-col desktop / 1-col mobile layout, thread list with status badges & previews, chronological `role="log"` history with 24-hour local timestamps, text-only composer (`0 / 2.000`, zero file inputs, draft preservation on error, persistent retry `client_message_id`), all 5 states (`active`, `locked_before_fee`, `locked_disputed`, `cancelled_deleted`, `empty`), and Supabase Realtime `postgres_changes` + `5 s` visibility-aware polling fallback (`FR-015`, `FR-016`, `FR-021`)
- [X] T015 [US1] Create route `src/frontend/src/app/messages/page.tsx` wrapping `DirectMessagingWorkspace` inside `PrivateArea` (`FR-015`)
- [X] T016 [P] [US1] [US2] Create Vitest component test suite `src/frontend/src/components/messages/__tests__/DirectMessaging.test.tsx` verifying all 5 states, text-only validation (`1..2,000` chars, zero file inputs, draft retention), `client_message_id` retry reuse, `?thread=` deep-link selection, Admin privacy denial (`0` fetches), and live polling/update reconciliation (`SC-002`)

---

## Phase 4: User Stories 3 & 4 (`UC-23` — Verified Ratings, Reviews, Featured Tutor & Public Discovery) 🎯 MVP

**Goal**: Deliver full-stack verified rating lifecycle (`/api/reviews/*` + `/bookings/[engagementId]/review`) and live public tutor reputation integration (`UC-12` / `UC-13` / Homepage `★ Gia sư tiêu biểu`).

**Independent Test**: Verified via `test_tutor_reviews.py`, `TutorReview.test.tsx`, `PublicTutorSearch.test.tsx`, `HomePage.test.tsx`, and `verify-messaging-and-reviews.mjs`.

### Backend (`US3`, `US4`)
- [X] T017 [P] [US3] [US4] Create Pydantic schemas in `src/backend/schemas/reviews.py` (`EngagementReviewContextResponse`, `SubmitTutorReviewRequest`, `UpdateTutorReviewRequest`, `TutorReviewMutationResponse`, `PublicTutorReviewItem`) and extend `src/backend/schemas/tutor_profiles.py` (`PublicTutorSummary` adding `rating_avg`, `rating_count`, `is_featured_tutor`; detail model adding `reviews`) (`FR-010`, `FR-011`)
- [X] T018 [US3] Implement review service in `src/backend/services/reviews.py` (`mask_reviewer_display_name` preview helper matching SQL, `get_engagement_review_context` computing deterministic 7 states + 30d/7d deadlines, `submit_engagement_review`, `update_engagement_review` invoking RPCs with Vietnamese `403`/`409`/`422` mapping and `in_app_only=True` Tutor bell notifications) (`FR-010`, `FR-012`)
- [X] T019 [US3] Create FastAPI router `src/backend/routers/reviews.py` (`GET /api/reviews/engagements/{engagement_id}`, `POST /api/reviews/engagements/{engagement_id}`, `PATCH /api/reviews/{review_id}`) and register it in `src/backend/main.py` (`FR-010`)
- [X] T020 [US4] Update `src/backend/services/tutor_profiles.py` (`list_public_tutors`, `get_public_tutor_detail`) to select & return `rating_avg`, `rating_count`, `is_featured_tutor`, order listings by `is_featured_tutor.desc,rating_avg.desc.nullslast,rating_count.desc,verified_at.desc,profile_id.asc`, and load non-revoked masked reviews from `/rest/v1/public_tutor_reviews` on detail requests (`FR-011`)
- [X] T021 [P] [US3] [US4] Create backend unit test suite `src/backend/tests/test_tutor_reviews.py` verifying all 7 review states (`not_assigned`, `eligible`, `submitted_editable`, `locked_7d`, `revoked`, `expired_30d`, `locked_disputed`), missing-star & over-length `422` validation, Tutor self-rating/non-owner/Admin `403` rejection, in-app-only Tutor notifications, and `public_tutors` Featured-first ordering + `public_tutor_reviews` masked payload (zero `learner_id`/`engagement_id`) (`SC-003`, `SC-004`)

### Frontend (`US3`, `US4`)
- [X] T022 [P] [US3] Create frontend review types and API client in `src/frontend/src/lib/reviews/types.ts` and `src/frontend/src/lib/reviews/api.ts`, and extend `src/frontend/src/lib/tutors/types.ts` with `rating_avg`, `rating_count`, `is_featured_tutor`, and `PublicTutorReview` (`FR-017`, `FR-019`)
- [X] T023 [US3] Create `src/frontend/src/components/reviews/TutorReviewWorkspace.tsx` implementing `prototype-rating-and-review.html` inside the centered `1,200 px` shell: 2-column desktop layout (review workspace left + **Thông tin lớp học** summary card right), accessible 1–5 star buttons (`aria-pressed`, `>= 44 px` mobile touch targets), optional comment textarea (`<= 1,000` chars with counter), live partial-name-masking preview, validation alert retaining draft comment, submit/edit/cancel actions, link to public tutor profile, and all 7 status states (`FR-017`, `FR-021`)
- [X] T024 [US3] Create route `src/frontend/src/app/bookings/[engagementId]/review/page.tsx` wrapping `TutorReviewWorkspace` inside `PrivateArea` (`FR-017`)
- [X] T025 [US4] Update `src/frontend/src/components/tutors/PublicTutorDetail.tsx` to replace the static empty-reviews paragraph with the live rating summary panel (`X.X ★`, gold **`★ Gia sư nổi bật`** pill strictly when `is_featured_tutor === true`, review count) and chronological verified review cards showing `reviewer_masked_name`, star icons, comment, date, and `"Đã chỉnh sửa"` badge (keeping `"Chưa có đánh giá xác thực"` when `rating_count === 0`) (`FR-019`, `FR-021`)
- [X] T026 [US4] Update `src/frontend/src/components/tutors/PublicTutorDirectory.tsx` card footer to render compact `★ X.X (N đánh giá)` + **`Nổi bật`** badge when `rating_count >= 1` while keeping `"Chưa có đánh giá xác thực"` when `rating_count === 0` (`FR-020`, `FR-021`)
- [X] T027 [P] [US3] Create Vitest component test suite `src/frontend/src/components/reviews/__tests__/TutorReview.test.tsx` testing all 7 states, star selection & missing-star validation (preserving comment), 7-day edit flow, 7-day lock, cancellation revocation, and 30-day expiry (`SC-003`)
- [X] T028 [P] [US4] Update `src/frontend/src/components/tutors/__tests__/PublicTutorSearch.test.tsx` and `src/frontend/src/components/home/__tests__/HomePage.test.tsx` to verify live rating display, **`★ Gia sư nổi bật`** badge appearance/removal (`>= 4.00` vs `< 4.00`), masked Learner names (zero raw names), honest `"Chưa có đánh giá xác thực"` fallback, and Featured-first homepage `★ Gia sư tiêu biểu` ordering (still capped at 6 with zero `Xem tất cả` button) (`SC-004`)

---

## Phase 5: User Story 5 — Header Navigation Activation, Cross-Page Entry Shortcuts & E2E QA

**Goal**: Activate `/messages` in global Header navigation for Learner & Tutor, add contextual shortcuts on `/bookings` & `/transactions/[engagementId]`, and verify full end-to-end multi-role/multi-viewport browser quality.

- [X] T029 [US5] Update `src/backend/routers/bookings.py` (`get_bookings_overview`) to include `assigned_at`, `tutor_profile_id`, `has_review`, and `review_status` on returned engagement items (and update `src/backend/tests/test_pa5_bookings_support_disputes.py` if needed) (`FR-013`)
- [X] T030 [US5] Update `src/frontend/src/components/navigation/navigation.ts` to unhide `{ label: "Tin nhắn", href: "/messages" }` strictly for `learner` (6 items) and `tutor` (5 items) while keeping `/messages` hidden for `guest` (3 items) and `admin` (4 items) (`FR-014`)
- [X] T031 [US5] Update `src/frontend/src/app/bookings/page.tsx` and `src/frontend/src/app/transactions/[engagementId]/page.tsx` to add contextual **Nhắn tin** (`/messages?thread=<engagement_id>`) links for Learner & Tutor and Learner **Đánh giá gia sư / Xem đánh giá** (`/bookings/<engagement_id>/review`) links on assigned/cancelled classes (`FR-018`)
- [X] T032 [P] [US5] Update `src/frontend/src/components/navigation/__tests__/Header.test.tsx` and `src/frontend/scripts/verify-home-role-layout.mjs` to assert `Tin nhắn` (`/messages`) is visible for Learner (6 items) & Tutor (5 items) and strictly hidden for Guest (3 items) & Admin (4 items), with zero desktop overflow or mobile touch-target regression (`FR-014`, `SC-005`)
- [X] T033 [P] [US5] Update `src/frontend/scripts/verify-pa5-dev-overlay.mjs` to add `/messages` (Learner, Tutor, Admin privacy state) and `/bookings/[engagementId]/review` (Learner) routes to the zero-console-error / zero-dev-overlay gate (`FR-023`, `SC-005`)
- [X] T034 [US5] Create Playwright E2E + visual capture script `src/frontend/scripts/verify-messaging-and-reviews.mjs` covering `/messages` (active Learner/Tutor send + idempotency + live update, locked pre-fee, cancelled hard-deleted, validation error, Admin denied, mobile `390 px`), `/bookings/[engagementId]/review` (submit, validation, editable 7d, locked 7d, revoked, expired 30d), and `/tutors/[id]` (Featured badge + masked reviews) across `390`, `1,280 × 720`, and `1,440 × 900` + `200%` text zoom (`FR-023`, `FR-024`, `SC-002`–`SC-005`)

---

## Phase 6: PA5 Official Documentation & Architecture Synchronization

**Purpose**: Synchronize all official product, architecture, and management documents cleanly against PA4 baseline with `0` Spec Kit/PR/SHA/branch leaks.

- [X] T035 [P] Update `docs/analysis-and-design/direct_messaging_specifications.md` and `docs/analysis-and-design/changes-direct-messaging-specifications-pa5.md` to reflect implemented Migration `#23`, `/api/messages/*`, `/messages`, `disputed` read-only state, Realtime + polling fallback, and in-app-only Notification Bell integration (removing the old "not included in this documentation PR" disclaimer) (`FR-022`)
- [X] T036 [P] Update `docs/analysis-and-design/rating_and_review_specifications.md` and `docs/analysis-and-design/changes-rating-and-review-specifications-pa5.md` to reflect implemented Migration `#23`, `/api/reviews/*`, `/bookings/[engagementId]/review`, `UC-12`/`UC-13` public integration, and in-app-only Notification Bell integration (`FR-022`)
- [X] T037 [P] Update `docs/analysis-and-design/shared-ui-ux-guidelines.md`, `docs/analysis-and-design/change-shared-ui-ux-pa5.md`, `docs/analysis-and-design/tuition_request_search_specifications.md`, and `docs/analysis-and-design/changes-tuition-request-search-specifications-pa5.md` to document activated `/messages` Header nav (Learner 6 / Tutor 5, hidden for Guest & Admin), live `UC-23` rating/Featured display on `UC-12`/`UC-13`, and Featured-first homepage `★ Gia sư tiêu biểu` ordering (`FR-022`)
- [X] T038 [P] Update architecture docs (`docs/analysis-and-design/architecture/x1_shared_database_schema.md`, `x2_rls_access_control_audit.md`, `architecture_system_context.md`, `architecture_container_and_component.md`, `architecture_deployment.md`, `changes-architecture-x1-x2-pa5.md`) for Migration `#23`, `30` public tables, `4` security-barrier views (`public_tutor_reviews`), Admin chat exclusion RLS, and new backend/frontend components (`FR-022`)
- [X] T039 [P] Update `docs/management/project_plan.md` and `docs/management/changes-project-plan-pa5.md` to mark **`T5-08`** (`UC-20` & `UC-23`, Migration `#23`) as **Completed** (`FR-022`)

---

## Phase 7: Final Verification Gates, Live Visual Review Gate, Graphify & `/speckit-converge`

**Purpose**: Run every automated quality gate, inspect live rendered screenshots with eyes on pixels, refresh Graphify, and achieve formal `✅ Converged (0 findings)`.

- [X] T040 Run full DB & Backend test suites: `src/supabase` PGlite (`node --test tests/*.test.mjs`, all 12 suites) and `src/backend` Python `unittest` (`test_*.py`, `100%` pass) (`SC-001`–`SC-003`, `SC-006`)
- [X] T041 Run full Frontend static, unit, Vitest, script, prototype, and build gates (`npx tsc --noEmit --incremental false`, `npm run lint`, `npm run test:unit`, `npm run test:components`, `node --test scripts/*.test.mjs`, `npm run test:prototype`, `npm run build`) (`SC-006`)
- [X] T042 Run full Playwright browser suites (`verify-home-integration.mjs`, `verify-home-role-layout.mjs`, `verify-messaging-and-reviews.mjs`, `verify-pa5-dev-overlay.mjs`) and execute the **Live Visual Review Gate** directly inspecting captured screenshots of `/messages`, `/bookings/[id]/review`, `/tutors/[id]`, and `/` at `390 × 844`, `1,280 × 720`, and `1,440 × 900` (`FR-024`, `SC-005`, `SC-007`)
- [X] T043 Verify documentation hygiene (`0` Spec Kit/PR/SHA/branch leaks in `docs/`), verify SHA-256 parity between `docs/policies/learner-public-policy-catalogue.md` and `src/backend/data/learner-public-policy-catalogue.md`, and run `graphify update .` (`SC-007`)
- [X] T044 Execute strict formal `/speckit-converge` (read-only after all `T001`–`T044` are checked `[X]`, preserving `tasks.md` hash byte-for-byte) confirming **`✅ Converged (0 findings)`** across all 24 FRs, 7 SCs, 5 User Stories, and 7/7 Constitution principles (`SC-007`)

---

## Phase 8: Wave 008 Amendment — Shopee Floating Chat Dock, Header Revision, Google Maps Ratings & Direct Tutor Registration (`T045`–`T060`)

**Purpose**: Implement all stakeholder-confirmed review refinements cleanly via forward-only Migration `#24`, backend/frontend updates, full test/Playwright/Visual QA gates, PA5 doc sync, `graphify update .`, and final formal `/speckit-converge` (`0` findings).

- [X] T045 Create forward-only Migration `#24` (`src/supabase/migrations/20261213120000_add_direct_tutor_registration_flow.sql`) keeping `#1`–`#23` untouched: `tuition_requests.is_direct_booking` + `direct_booking_expires_at`, `is_targeted_direct_tutor()`, private `requests_read`/`slots_read` RLS, updated 4-arg `publish_tuition_request()`, `guard_tuition_application()` & `select_tuition_candidate()` direct-booking guards, and locking `accept_direct_tuition_request`, `decline_direct_tuition_request`, `expire_direct_tuition_requests` RPCs (`FR-028`)
- [X] T046 [P] Update `src/supabase/migrations/README.md` (`24` migrations) and create `src/supabase/tests/pa5_migration_24.test.mjs` covering private RLS (`0` rows for Guest & non-targeted users), atomic direct-accept (`selected` app + engagement), decline (`cancelled`), and 7-day auto-expiry (`FR-028`, `SC-008`)
- [X] T047 [P] Update `src/supabase/tests/rls_x2_audit.test.mjs` for 24 migrations and direct-booking private RLS isolation (`SC-008`)
- [X] T048 Execute full PGlite verification gate (`src/supabase`: `node --test tests/*.test.mjs`) confirming `13/13` files pass (`SC-008`)
- [X] T049 Update `src/backend/dependencies/auth.py` (`OptionalAuthenticated`), `src/backend/services/notifications.py` (5 pure Vietnamese direct-booking templates), `src/backend/routers/tuition_requests.py` (single targeted Tutor invite only on direct bookings), and `src/backend/services/candidate_queue.py` (exclude `is_direct_booking = true` from Admin queue) (`FR-029`)
- [X] T050 Update `src/backend/schemas/{classes.py,tuition_requests.py}`, `src/backend/services/classes.py`, `src/backend/routers/classes.py`, and `src/backend/services/deadline_sweep.py` to support optional-auth private class visibility + targeted-Tutor top pinning, `POST /api/classes/{id}/direct-accept` & `/direct-decline`, 7-day direct-booking expiry sweep, and 24h unpaid private cancellation without public reopen (`FR-029`)
- [X] T051 Add comprehensive backend test suite `src/backend/tests/test_direct_tutor_registration.py` and run `.\.venv\Scripts\python.exe -m unittest discover -s tests -p "test_*.py"` (`100%` pass) (`SC-010`)
- [X] T052 Update `src/frontend/src/components/navigation/navigation.ts` (Learner 5 items without `Tin nhắn`; Tutor 5 items adding `Bảng tin lớp` without `Tin nhắn`; Guest 3; Admin 4) and update `src/frontend/src/components/navigation/__tests__/Header.test.tsx` (`FR-025`, `SC-009`)
- [X] T053 Build Shopee-style `src/frontend/src/components/chat/FloatingChatDock.tsx` + `src/frontend/src/lib/chat/dockBus.ts`, mount in `src/frontend/src/app/layout.tsx`, integrate `openFloatingChatDock()` into `/bookings`, `/transactions/[engagementId]`, and `NotificationBell`, keep `/messages` intact, and add `src/frontend/src/components/chat/__tests__/FloatingChatDock.test.tsx` (`FR-026`, `SC-009`)
- [X] T054 Update `src/frontend/src/components/tutors/PublicTutorDetail.tsx` and `PublicTutorSearch.test.tsx`: delete `"Thông tin xác minh & quyền riêng tư"`, rename CTA to **`Đăng ký học với gia sư này`** above Ratings, and redesign Ratings below CTA in Google Maps summary + 5-bar star distribution + sort + full-width masked review cards layout (`FR-027`, `SC-009`)
- [X] T055 Update `/requests/new` (`TuitionRequestWizard.tsx`), `src/frontend/src/lib/tuition/{api.ts,constants.ts}`, `src/frontend/src/components/classes/{PublicClassBoard.tsx,PublicClassDetail.tsx}` (private top pin, **`Xác nhận dạy`** -> `/transactions/[engagementId]/plans`, **`Từ chối dạy`** confirmation modal + reason), and add/update Vitest component tests (`FR-030`, `SC-010`)
- [X] T056 Synchronize all affected official PA5 docs (`direct_messaging_specifications.md`, `rating_and_review_specifications.md`, `tuition_request_search_specifications.md`, `shared-ui-ux-guidelines.md`, `architecture/{x1,x2,system_context,container,deployment}`, `project_plan.md`, and `*-pa5.md`) with `0` Spec Kit/PR/SHA/branch leaks and SHA-256 policy catalogue parity (`FR-022`, `SC-007`)
- [X] T057 Update Playwright scripts (`verify-home-role-layout.mjs`, `verify-messaging-and-reviews.mjs`, `verify-pa5-dev-overlay.mjs`) for updated Header, Shopee Chat Dock, Google Maps Ratings UI, and Direct Registration E2E across `390 px`, `1,280 × 720`, `1,440 × 900` (`SC-009`, `SC-010`)
- [X] T058 Run full Frontend static, unit, Vitest, script, prototype, and `next build` gates (`100%` pass) (`SC-006`)
- [X] T059 Run full Playwright browser suites (`verify-home-integration.mjs`, `verify-home-role-layout.mjs`, `verify-messaging-and-reviews.mjs`, `verify-pa5-dev-overlay.mjs`) and execute Live Visual Review Gate opening fresh screenshots with `read_file` (`FR-024`)
- [X] T060 Run `graphify update .`, verify `0` doc hygiene leaks & policy SHA-256 match, mark `T045`–`T060` `[X]`, and execute formal read-only `/speckit-converge` confirming **`✅ Converged (0 findings)`** across `FR-001`–`FR-030` and `SC-001`–`SC-010` (`SC-007`)

---

## Phase 9: Wave 008 Amendment Batch 2 — Request Form Refinement, Tuition QA Fixes & Reapply Flow (`T061`–`T076`)

**Purpose**: Deliver all confirmed Batch 2 improvements (`1A`/`2A`/`3A` request form & `/requests` polish, `AV-PA5-001`..`004`, `OBS-01` via forward-only Migration `#25`, and `RV-01`..`03`) end to end, followed by full test/Playwright/Visual QA gates, PA5 doc sync, `graphify update .`, and formal `/speckit-converge` (`0` findings).

- [X] T061 Create forward-only Migration `#25` (`src/supabase/migrations/20261213180000_allow_reapply_withdrawn_application.sql`) leaving `#1`–`#24` untouched: extend `tuition_request_events` `CHECK` for `'application_reapplied'`, gate `withdrawn -> pending` in `guard_tuition_application()` behind `app.tb_allow_application_reapply`, and add `SECURITY DEFINER` RPC `reapply_tuition_application(...)` preserving `UNIQUE (request_id, tutor_id)` and `applications_edit` RLS (`FR-037`, `SC-011`)
- [X] T062 [P] Update `src/supabase/migrations/README.md` (`25` migrations) and create `src/supabase/tests/pa5_migration_25.test.mjs` testing `reapply_tuition_application()` (`withdrawn -> pending`, audit log preservation, blocked direct SQL `UPDATE`, unverified/suspended/paused/direct/closed rejections) (`FR-037`, `SC-011`)
- [X] T063 [P] Extend `src/supabase/tests/rls_x2_audit.test.mjs` for Migration `#25` (all `25` migrations, Test 16 verifying unchanged `applications_edit` RLS & RPC-gated reapply boundaries) (`SC-011`)
- [X] T064 Execute full PGlite suite (`src/supabase`: `node --test tests/*.test.mjs`) confirming `14/14` files pass (`SC-011`)
- [X] T065 Update `src/backend/services/tuition_validation.py` to enforce mandatory non-empty `student_information` and `tutor_requirements` on `CreateTuitionRequestPayload` while keeping `public_area` optional (`FR-032`, `SC-012`)
- [X] T066 Update `src/backend/services/classes.py` (`_evaluate_tutor_eligibility` `can_reapply` + `apply_to_class` RPC invocation) and update `src/backend/tests/{test_tuition_requests.py,test_classes_and_apply.py}` + run full Python `unittest` (`FR-032`, `FR-037`, `SC-012`)
- [X] T067 Update `src/frontend/src/lib/tuition/formatters.ts` (`validateStep1` mandatory `studentInformation` & `tutorRequirements`) and `src/frontend/src/lib/tuition/api.ts` (`applyToClass` throwing `TuitionOutcomeUnknownError` on network failure, `public_area: ""` default) (`FR-032`, `FR-038`)
- [X] T068 Update `src/frontend/src/components/requests/TuitionRequestWizard.tsx`: remove header subtitle & yellow `preferred-tutor-summary-card` (`Bỏ đề xuất`), update `<h1>` (`Đăng ký học với gia sư [Tên gia sư]`), mark `Thông tin người học` & `Yêu cầu gia sư` required (`*`), remove `(công khai)`/`(công khai, tùy chọn)` suffixes & `Khu vực` field, set `#req-budget` `min={0} step={10000}`, and update `RequestWizard.test.tsx` (`FR-031`, `FR-032`)
- [X] T069 Update `src/frontend/src/components/requests/MyRequestsList.tsx`: banner `"Yêu cầu học của bạn đã được ghi nhận."`, remove card-footer `Mã yêu cầu`, apply non-wrapping `min-w-0 flex-1` + `shrink-0` status badge alignment (`AV-PA5-001`), and route `recruitment_pause_reason` through `formatRecruitmentPauseReason()` (`AV-PA5-002`); update `MyApplicationsList.tsx` (`AV-PA5-003` top-right badge stability + `OBS-01` clear reapply guidance) (`FR-033`, `FR-034`, `FR-035`, `FR-037`)
- [X] T070 Update `src/frontend/src/components/requests/CandidateQueueView.tsx` & `src/frontend/src/components/admin/selections/AdminCandidateSelectionPortal.tsx` for 10s silent visibility/modal-safe polling with composite applicant+status+timestamp fingerprint detection and in-page **`Cập nhật danh sách`** banner (`AV-PA5-004`), plus Vitest unit tests in `CandidateQueue.test.tsx` (`FR-036`)
- [X] T071 Update `src/frontend/src/components/classes/PublicClassBoard.tsx` (`AbortController` + `requestSeqRef` race guard, URL query persistence, `returnTo`, and `sessionStorage` scroll restoration) and `src/frontend/src/components/classes/PublicClassDetail.tsx` (`OBS-01` **`Ứng tuyển lại`** flow, `RV-01` **`Kiểm tra trạng thái đơn`** & `409` sync, safe `returnTo` back navigation), plus update `ClassBoard.test.tsx` (`FR-037`, `FR-038`, `FR-039`)
- [X] T072 Run full Frontend verification gates (`npx tsc --noEmit --incremental false`, `npm run lint`, `npm run test:unit`, `npm run test:components`, `node --test scripts/*.test.mjs`, `npm run test:prototype`, `npm run build`) confirming `100%` pass (`SC-012`)
- [X] T073 Update Playwright E2E scripts (`verify-home-role-layout.mjs`, `verify-messaging-and-reviews.mjs` or `verify-pa5-dev-overlay.mjs`) covering cleaned `/requests/new` (`10000` step, required fields, no yellow card/**Khu vực**), `/requests` (no UUID/**Mã yêu cầu**, translated pause reason, uniform badges), `/applications` + `/classes/[id]` reapply flow, Admin live-update banner, and Class Board filter/return persistence (`SC-013`)
- [X] T074 Run all Playwright suites and execute **Live Visual Review Gate** opening fresh screenshots (`390 × 844`, `1,280 × 720`, `1,440 × 900`) via `read_file` (`FR-024`, `SC-013`)
- [X] T075 Synchronize official PA5 docs (`tuition_request_search_specifications.md`, `changes-tuition-request-search-specifications-pa5.md`, `architecture/{x1,x2,architecture_system_context,architecture_container_and_component,architecture_deployment,changes-architecture-x1-x2-pa5}.md`, `docs/management/{project_plan,changes-project-plan-pa5}.md`) with `0` Spec Kit/PR/SHA/branch leaks and unchanged policy SHA-256 parity (`FR-022`, `SC-013`)
- [X] T076 Run `graphify update .`, re-verify DB/Backend/Frontend checks, mark `T061`–`T076` `[X]`, and run formal read-only `/speckit-converge` confirming **`✅ Converged (0 findings)`** across `FR-001`–`FR-039` and `SC-001`–`SC-013` (`SC-013`)

---

## Phase 10: Wave 008 Amendment Batch 3 — City Field, Full Detailed Address Composition & `Đang tuyển` Blue Status Badge (`T077`–`T085`)

**Purpose**: Restore **`Thành phố *`** on `/requests/new`, compose deduplicated full detailed private addresses across creation and historical read paths, distinguish **`Đang tuyển`** in blue vs **`Đã giao lớp`** in green across all views, verify `/requests?published=...` dev-overlay cleanliness, and re-converge cleanly.

- [X] T077 Implement deduplicated `compose_detailed_address()` in `src/backend/services/tuition_validation.py` (`default "TP. Hồ Chí Minh"`, street/district/city alias deduplication) and wire into `validate_and_normalize_tuition_request`, `tuition_requests._hydrate_requests`, `candidate_queue._fetch_released_contact_if_any`, and `routers/transactions.py` (`get_transaction_detail`) so both new and historical short `full_address` records return complete detailed addresses (`FR-040`, `SC-014`)
- [X] T078 Update and expand Backend unit tests in `src/backend/tests/{test_tuition_requests.py,test_candidate_selection.py,test_payments_and_webhooks.py}` and run full Python `unittest` (`FR-040`, `SC-014`)
- [X] T079 [P] Update `src/frontend/src/lib/tuition/constants.ts` (`CITY_OPTIONS` & `TUITION_STATUS_META.available.tone = "info"`) and `src/frontend/src/lib/tuition/formatters.ts` (default `publicArea = "TP. Hồ Chí Minh"`, `validateStep1` required `publicArea`, and `formatDetailedAddress`) (`FR-040`, `FR-041`, `SC-014`, `SC-015`)
- [X] T080 Update `src/frontend/src/components/requests/{TuitionRequestWizard.tsx,MyRequestsList.tsx}`, `src/frontend/src/components/classes/PublicClassDetail.tsx`, and `src/frontend/src/components/admin/selections/AdminCandidateSelectionPortal.tsx` for **`Thành phố *`** (`#req-city`), composed detailed address display, and consistent blue `info` badge styling on **`Đang tuyển`** vs green `success` on **`Đã giao lớp`** (`FR-040`, `FR-041`, `SC-014`, `SC-015`)
- [X] T081 Update `src/frontend/src/lib/tuition/__tests__/tuitionValidation.test.mts` and `src/frontend/src/components/requests/__tests__/RequestWizard.test.tsx` (`Thành phố` required check, composed address formatting, blue `Đang tuyển` vs green `Đã giao lớp` badge rendering) and pass Frontend unit + Vitest + `tsc` + `lint` + `build` gates (`SC-014`, `SC-015`)
- [X] T082 Update Playwright scripts `verify-home-role-layout.mjs` (`#req-city`, legacy `"số 9"` full-address rendering, distinct blue `Đang tuyển` vs green `Đã giao lớp` badges) and `verify-pa5-dev-overlay.mjs` (add `/requests?published=...` check confirming `0` red `'N'` badges & `0` console errors) (`SC-015`)
- [X] T083 Execute all 4 Playwright suites (`verify-home-role-layout`, `verify-messaging-and-reviews`, `verify-home-integration`, `verify-pa5-dev-overlay`) and inspect fresh screenshots via `read_file` across desktop (`1,280 × 720`, `1,440 × 900`) and mobile (`390 × 844`) (`FR-024`, `SC-015`)
- [X] T084 Synchronize official PA5 docs (`tuition_request_search_specifications.md`, `changes-tuition-request-search-specifications-pa5.md`, `shared-ui-ux-guidelines.md`, `change-shared-ui-ux-pa5.md`, `architecture/architecture_container_and_component.md`) with `0` Spec Kit/PR/SHA/branch leaks and unchanged policy SHA-256 parity (`FR-022`, `SC-015`)
- [X] T085 Run `graphify update .`, re-verify DB/Backend/Frontend checks, mark `T077`–`T085` `[X]`, and execute formal read-only `/speckit-converge` confirming **`✅ Converged (0 findings)`** across `FR-001`–`FR-041` and `SC-001`–`SC-015` (`SC-015`)

---

## Dependencies & Execution Order

- **Phase 1 (`T001`–`T005`)** MUST complete first — Migration `#23` and PGlite/X2 RLS verification gate all backend & frontend work.
- **Phase 2 (`T006`–`T008`)** unblocks `in_app_only` Notification Bell calls for both `UC-20` and `UC-23`.
- **Phase 3 (`T009`–`T016`, `UC-20`)** and **Phase 4 (`T017`–`T028`, `UC-23`)** are independent after Phase 2 and can execute sequentially or in parallel by file boundary.
- **Phase 5 (`T029`–`T034`)** connects Header navigation, `/bookings` & `/transactions/[id]` shortcuts, and end-to-end Playwright QA after Phases 3 & 4.
- **Phase 6 (`T035`–`T039`)** synchronizes official PA5 docs in parallel.
- **Phase 7 (`T040`–`T044`)** executes all verification gates, Live Visual Review Gate, Graphify update, and formal `/speckit-converge`.

---

## Phase 11: Convergence

- [x] T086 Align pinned `Trợ lý AI TutorBridge` row in `src/frontend/src/components/chat/FloatingChatDock.tsx` (single-line title, no subtitle, `h-8 w-8` avatar, rotated muted **Đã ghim** pin, `md:grid-cols-[minmax(13.5rem,36%)_minmax(0,1fr)]` sidebar) and host guest `<SignInRequired>` outside the collapsible dock panel per `Wave 008 Floating Chat Dock contract` (resolved)
- [x] T087 Expand `src/frontend/src/components/chat/__tests__/FloatingChatDock.test.tsx` (`resetAssistantSessionForTests()` in `beforeEach`, single-line/no-subtitle/avatar/pin assertions, and guest **Mở kênh Hỗ trợ** modal test preserving `next=%2Fsupport%2Fnew`) per `Constitution VII` (resolved)
