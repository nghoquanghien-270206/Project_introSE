# Implementation Plan: PA5 Wave 008 — Direct In-App Messaging (`UC-20`) & Verified Rating, Review & Featured Tutor (`UC-23`)

**Branch**: `feat/pa5-008-direct-messaging-and-ratings` | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `src/specs/008-pa5-direct-messaging-and-ratings/spec.md`, `research.md`, `data-model.md`, and `contracts/api-and-ui-contracts.md`.

---

## Summary

Deliver PA5 milestone **`T5-08`** (`UC-20 / CHAT-01` Direct In-App Messaging and `UC-23 / RATE-01` Verified Rating, Review & Featured Tutor) across all 4 tiers without introducing new runtime dependencies or mutating Migrations `#1`–`#22`:
1. **Database (Migration `#23`)**: Add `class_conversations`, `class_messages`, `tutor_reviews`, and `tutor_profiles` rating rollup columns; enforce participant-only chat RLS excluding Admins (`NFR-11`); attach atomic lifecycle trigger (`assigned` → open chat, `cancelled` → hard-delete chat + revoke review + recalculate reputation); expose `public_tutor_reviews` (with Unicode Vietnamese name masking) and refresh `public_tutors` (preserving all 23 existing columns from `#22`); implement locking `SECURITY DEFINER` RPCs (`send_class_message`, `submit_tutor_review`, `update_tutor_review`).
2. **Backend (FastAPI)**: Add `/api/messages` and `/api/reviews` routers/services/schemas, extend `enqueue_notification` with `in_app_only=True` for Notification Bell privacy (`PA5-CHAT-01`, `PA5-RATE-01`), hook `direct_message_unlocked` into `payments.py`, enrich `/api/bookings/overview`, and expose rating metrics + masked reviews on `/api/tutors` & `/api/tutors/{id}` with Featured-first ordering.
3. **Frontend (Next.js App Router)**: Activate `Tin nhắn` (`/messages`) strictly for Learner & Tutor in `navigation.ts`, implement `/messages` (2-column responsive workspace with Supabase Realtime + polling fallback and all 5 states from `prototype-direct-messaging.html`), implement `/bookings/[engagementId]/review` (all 7 states from `prototype-rating-and-review.html`), add contextual shortcuts on `/bookings` & `/transactions/[engagementId]`, and wire live ratings/badges/masked reviews into `PublicTutorDetail.tsx` and `PublicTutorDirectory.tsx`.
4. **Docs & Quality Gates**: Synchronize all PA5 docs (`x1`, `x2`, C4, `project_plan.md`, `direct_messaging_specifications.md`, `rating_and_review_specifications.md`, `shared-ui-ux-guidelines.md`, `tuition_request_search_specifications.md`, `*-pa5.md`), verify every automated test gate (PGlite `#1`–`#23`, Backend unittest, Frontend `tsc`/`eslint`/Vitest/Playwright multi-viewport + dev-overlay/`next build`), pass the Live Visual Review Gate, update Graphify, and run formal `/speckit-converge` to `0` findings.

---

## Technical Context

- **Language/Version**: TypeScript 5 / React 19 / Next.js 15.5 (Frontend), Python 3.11+ / FastAPI / Pydantic v2 (Backend), PostgreSQL 15+ / PL/pgSQL (Supabase + PGlite test harness).
- **Primary Dependencies**: Existing monorepo stack only (`next`, `react`, `lucide-react`, `@supabase/supabase-js`, `fastapi`, `httpx`, `pydantic`, `vitest`, `playwright`, `@electric-sql/pglite`). **Zero new packages required.**
- **Storage**: PostgreSQL relational tables + RLS (`class_conversations`, `class_messages`, `tutor_reviews`, `tutor_profiles`, `user_notifications`); strictly text-only messaging (no Storage buckets touched).
- **Testing**: PGlite replay & RLS audit (`src/supabase/tests/*.test.mjs`), Python `unittest` (`src/backend/tests/`), Frontend `tsc`, `eslint`, `test:unit`, Vitest (`test:components`), `scripts/*.test.mjs`, `test:prototype`, Playwright multi-role/multi-viewport & dev-overlay gates, `next build`.
- **Target Platform**: Responsive web (`390 px` mobile, `768 px` tablet, `1,024 px` / `1,280 px` laptop, `1,440 px` desktop, plus `200%` text zoom).
- **Constraints**: Forward-only Migration `#23` (Migrations `#1`–`#22` immutable); strict `NFR-11` Admin exclusion from private chats; zero private message text in emails; `>= 14 px` text floor; `>= 44 px` mobile touch targets; zero Spec Kit/PR/SHA leaks in official `docs/`.

---

## Constitution Check

*GATE: Verified against TutorBridge Constitution v1.1.0 before implementation.*

| Principle | Status | Verification |
| :--- | :---: | :--- |
| **I. Decoupled Multi-Tier Architecture** | PASS | Frontend calls FastAPI `/api/messages`, `/api/reviews`, `/api/tutors` (plus read-only Realtime subscription via user JWT); DB enforces RLS, FKs, triggers, and `SECURITY DEFINER` RPCs; zero service keys in frontend. |
| **II. RBAC & Dual-Role Context Isolation** | PASS | Learner vs Tutor mode isolated on `/messages` & `/bookings`; Guest & Admin blocked from `/messages` (`403` + hidden nav); Tutor self-rating and non-owner review mutations blocked at DB & API layers. |
| **III. Credential, PII & Secrets Protection** | PASS | Private chat logs invisible to Admins/outsiders (`NFR-11`) and hard-deleted on cancellation; zero message content in external emails; Learner names masked via `security_barrier` view (`public_tutor_reviews`) hiding `learner_id` & `engagement_id`. |
| **IV. Financial Consistency & Insurance** | PASS | Chat unlocks strictly after verified full fee settlement (`status = 'assigned'`); zero changes to fee, deposit, commission, or 30-day insurance accounting formulas. |
| **V. Deterministic Assignment & State Sync** | PASS | `send_class_message`, `submit_tutor_review`, and `update_tutor_review` lock parent `class_engagements` `FOR UPDATE`; `AFTER UPDATE` trigger deterministically unlocks chat on `assigned` and hard-deletes chat + revokes review on `cancelled`. |
| **VI. Bounded AI Assistance** | PASS | No AI mutations or LLM calls introduced; existing AI search assistant automatically benefits from live `rating_avg`/`is_featured_tutor` on `public_tutors` without schema breakage. |
| **VII. Test-Driven Verification & DoD** | PASS | Dedicated feature branch `feat/pa5-008-direct-messaging-and-ratings`, full PGlite/Backend/Frontend/Playwright suites, Live Visual Review Gate, synced English Markdown docs with `Author | Reviewer | Editor`, and formal `/speckit-converge`. |

---

## Project Structure

### Documentation (this feature)

```text
src/specs/008-pa5-direct-messaging-and-ratings/
├── spec.md                         # Feature specification (FR-001..FR-024, SC-001..SC-007)
├── research.md                     # Codebase audit & locked architectural decisions
├── data-model.md                   # Migration #23 schema, RLS, views, trigger, RPCs
├── contracts/
│   └── api-and-ui-contracts.md     # REST schemas, error maps, Notification Bell & UI contracts
├── quickstart.md                   # End-to-end verification commands & manual QA checklist
├── plan.md                         # This file
└── tasks.md                        # Phased dependency-ordered implementation checklist (T001..T044)
```

### Source Code & Official Docs Footprint

```text
src/supabase/
├── migrations/
│   ├── 20261212120000_add_direct_messaging_and_ratings.sql   [NEW: Migration #23]
│   └── README.md                                             [MODIFY: document #23]
└── tests/
    ├── pa5_migration_23.test.mjs                             [NEW: full UC-20 & UC-23 DB/RLS/RPC suite]
    └── rls_x2_audit.test.mjs                                 [MODIFY: extend X2 matrix to 30 tables & 4 security-barrier views + Admin chat deny]

src/backend/
├── main.py                                                   [MODIFY: register messages & reviews routers]
├── schemas/
│   ├── messages.py                                           [NEW: strict text-only messaging DTOs]
│   ├── reviews.py                                            [NEW: review lifecycle & public review DTOs]
│   └── tutor_profiles.py                                     [MODIFY: add rating_avg, rating_count, is_featured_tutor, reviews]
├── services/
│   ├── messages.py                                           [NEW: thread listing, history, RPC send, in-app bell]
│   ├── reviews.py                                            [NEW: state resolution, submit/edit RPC, name mask, in-app bell]
│   ├── notifications.py                                      [MODIFY: in_app_only flag + 4 UC-20/UC-23 templates]
│   └── tutor_profiles.py                                     [MODIFY: Featured-first ordering + public_tutor_reviews join]
├── routers/
│   ├── messages.py                                           [NEW: /api/messages/*]
│   ├── reviews.py                                            [NEW: /api/reviews/*]
│   ├── payments.py                                           [MODIFY: emit direct_message_unlocked bell on assigned]
│   └── bookings.py                                           [MODIFY: enrich overview with assigned_at, review_status, tutor_profile_id]
└── tests/
    ├── test_direct_messaging.py                              [NEW: UC-20 API, privacy, validation, idempotency tests]
    ├── test_tutor_reviews.py                                 [NEW: UC-23 API, 30d/7d windows, revocation, masking tests]
    └── test_notifications.py                                 [MODIFY: verify in_app_only skips email_notifications]

src/frontend/
├── src/
│   ├── lib/
│   │   ├── messages/
│   │   │   ├── types.ts                                      [NEW]
│   │   │   └── api.ts                                        [NEW]
│   │   ├── reviews/
│   │   │   ├── types.ts                                      [NEW]
│   │   │   └── api.ts                                        [NEW]
│   │   └── tutors/
│   │       └── types.ts                                      [MODIFY: rating_avg, rating_count, is_featured_tutor, reviews]
│   ├── components/
│   │   ├── navigation/
│   │   │   ├── navigation.ts                                 [MODIFY: unhide /messages for Learner & Tutor]
│   │   │   └── __tests__/Header.test.tsx                     [MODIFY: assert /messages visible for Learner/Tutor, hidden for Guest/Admin]
│   │   ├── messages/
│   │   │   ├── DirectMessagingWorkspace.tsx                  [NEW: UC-20 2-col workspace + Realtime/polling + 5 states]
│   │   │   └── __tests__/DirectMessaging.test.tsx            [NEW: Vitest suite for UC-20]
│   │   ├── reviews/
│   │   │   ├── TutorReviewWorkspace.tsx                      [NEW: UC-23 star form + 7 states + info sidebar]
│   │   │   └── __tests__/TutorReview.test.tsx                [NEW: Vitest suite for UC-23]
│   │   └── tutors/
│   │       ├── PublicTutorDetail.tsx                         [MODIFY: render rating summary, Featured badge & masked reviews]
│   │       ├── PublicTutorDirectory.tsx                      [MODIFY: render compact star rating & Featured badge on cards]
│   │       └── __tests__/PublicTutorSearch.test.tsx          [MODIFY: test ratings, Featured badge, masked reviews]
│   └── app/
│       ├── messages/page.tsx                                 [NEW: /messages route]
│       ├── bookings/page.tsx                                 [MODIFY: add Nhắn tin & Đánh giá gia sư shortcuts]
│       ├── bookings/[engagementId]/review/page.tsx           [NEW: /bookings/[engagementId]/review route]
│       └── transactions/[engagementId]/page.tsx              [MODIFY: add Nhắn tin shortcut for Tutor]
└── scripts/
    ├── verify-home-role-layout.mjs                           [MODIFY: align Header nav assertions (Learner 6 / Tutor 5)]
    ├── verify-pa5-dev-overlay.mjs                            [MODIFY: add /messages & /bookings/[id]/review routes]
    └── verify-messaging-and-reviews.mjs                      [NEW: Playwright E2E + multi-viewport + visual QA capture for UC-20 & UC-23]

docs/
├── management/
│   ├── project_plan.md                                       [MODIFY: update T5-08 status]
│   └── changes-project-plan-pa5.md                           [MODIFY]
└── analysis-and-design/
    ├── direct_messaging_specifications.md                    [MODIFY: remove "not included yet" placeholder; sync final contract]
    ├── changes-direct-messaging-specifications-pa5.md        [MODIFY]
    ├── rating_and_review_specifications.md                   [MODIFY: remove "not included yet" placeholder; sync final contract]
    ├── changes-rating-and-review-specifications-pa5.md       [MODIFY]
    ├── shared-ui-ux-guidelines.md                            [MODIFY: document activated /messages nav for Learner & Tutor]
    ├── change-shared-ui-ux-pa5.md                            [MODIFY]
    ├── tuition_request_search_specifications.md              [MODIFY: note live UC-23 integration & Featured-first homepage order]
    ├── changes-tuition-request-search-specifications-pa5.md  [MODIFY]
    └── architecture/
        ├── x1_shared_database_schema.md                      [MODIFY: 23 migrations, 30 public tables, 4 security-barrier views]
        ├── x2_rls_access_control_audit.md                    [MODIFY: UC-20 participant-only/Admin-deny & UC-23 RLS matrix]
        ├── architecture_system_context.md                    [MODIFY: 23 migrations]
        ├── architecture_container_and_component.md           [MODIFY: messages & reviews routers/services/pages]
        ├── architecture_deployment.md                        [MODIFY: 23 migrations & test suite counts]
        └── changes-architecture-x1-x2-pa5.md                 [MODIFY]
```

**Structure Decision**: Reuse the established TutorBridge monorepo layout (`src/supabase/`, `src/backend/`, `src/frontend/`, `docs/`), keeping all new modules cleanly separated by domain (`messages`, `reviews`) with zero circular dependencies.

---

## Amendment Delta (2026-12-11 — Migration `#24`, Shopee Chat Dock, Google Maps Ratings & Direct Registration)

- **Database (`src/supabase/migrations/20261213120000_add_direct_tutor_registration_flow.sql`, `pa5_migration_24.test.mjs`)**: Forward-only Migration `#24` (leaving `#1`–`#23` intact) adding `is_direct_booking` & `direct_booking_expires_at` (`+ 7 days`) on `tuition_requests`, private targeted-tutor/owner/Admin RLS on `tuition_requests` & `availability_slots`, application/admin-selection guards, and locking `accept_direct_tuition_request`, `decline_direct_tuition_request`, and `expire_direct_tuition_requests` RPCs.
- **Backend**: Optional auth context on `GET /api/classes` & `GET /api/classes/{id}` with targeted-Tutor top pinning, `POST /api/classes/{id}/direct-accept` & `/direct-decline`, single-recipient `direct_booking_invite` notifications, Admin queue exclusion (`is_direct_booking = false`), and automated 7-day expiry + 24h unpaid private closure in `deadline_sweep.py`, covered by `test_direct_tutor_registration.py`.
- **Frontend**: `FloatingChatDock.tsx` bottom-right Shopee-style drawer (`AI` pinned first for Guest/Learner, `UC-20` threads below, Tutor Mode without AI, Admin Support link `/support/new`, hidden for Admin), updated Header `navigation.ts` (`Learner 5` without `Tin nhắn`, `Tutor 5` with `Bảng tin lớp` & without `Tin nhắn`), `PublicTutorDetail.tsx` Google Maps ratings below `Đăng ký học với gia sư này` without the verification sidebar, and `/classes` + `/classes/[id]` direct registration `Xác nhận dạy` / `Từ chối dạy` UI.

---

## Amendment Batch 2 Delta (2026-12-12 — Migration `#25`, Request Form Refinement & Tuition QA Fixes)

- **Database (`src/supabase/migrations/20261213180000_allow_reapply_withdrawn_application.sql`, `pa5_migration_25.test.mjs`, `rls_x2_audit.test.mjs`)**: Forward-only Migration `#25` (leaving `#1`–`#24` untouched) extending `tuition_request_events` check (`'application_reapplied'`), gating `withdrawn -> pending` in `guard_tuition_application()` behind transaction-local GUC `app.tb_allow_application_reapply`, and adding `SECURITY DEFINER` RPC `reapply_tuition_application(...)` without loosening `UNIQUE (request_id, tutor_id)` or `applications_edit` RLS.
- **Backend (`services/tuition_validation.py`, `services/classes.py`, `tests/test_tuition_requests.py`, `tests/test_classes_and_apply.py`)**: Enforce mandatory non-empty `student_information` & `tutor_requirements` on request creation, enable `can_reapply` eligibility + atomic `reapply_tuition_application` invocation on `POST /api/classes/{id}/apply`.
- **Frontend (`TuitionRequestWizard.tsx`, `lib/tuition/{formatters,api,constants}.ts`, `MyRequestsList.tsx`, `MyApplicationsList.tsx`, `CandidateQueueView.tsx`, `AdminCandidateSelectionPortal.tsx`, `PublicClassBoard.tsx`, `PublicClassDetail.tsx` + Vitest & Playwright suites)**: Apply Decisions `1A / 2A / 3A` (clean `/requests/new` header without subtitle/yellow card, mandatory `studentInformation`/`tutorRequirements`, clean labels, removed `Khu vực`, `min={0} step={10000}`, `"Yêu cầu học của bạn đã được ghi nhận."` + hidden request codes on `/requests`), fix `AV-PA5-001`..`004` (uniform non-wrapping badges, `formatRecruitmentPauseReason()`, 10s Admin fingerprint polling + `Cập nhật danh sách` banner), deliver `OBS-01` **`Ứng tuyển lại`** UI, and implement `RV-01`..`03` (uncertain network recovery, `AbortController` race-safe Class Board filtering, URL + scroll state restoration).
- **Official PA5 Docs (`docs/`)**: Update `tuition_request_search_specifications.md`, `changes-tuition-request-search-specifications-pa5.md`, `architecture/{x1,x2,architecture_system_context,architecture_container_and_component,architecture_deployment,changes-architecture-x1-x2-pa5}.md`, and `docs/management/{project_plan,changes-project-plan-pa5}.md` cleanly (`0` Spec Kit/PR/SHA/branch leaks).

---

## Amendment Batch 3 Delta (2026-12-12 — City Field, Full Detailed Address Composition & Blue `Đang tuyển` Badge)

- **Database**: Zero schema changes (`Migrations #1`–`#25` untouched). Existing `public_area` stores `Thành phố`, and `tuition_request_private_details.full_address` stores the composed full detailed address for new writes while read projections enrich legacy short entries cleanly.
- **Backend (`tuition_validation.py`, `tuition_requests.py`, `candidate_queue.py`, `routers/transactions.py` + unit tests)**: Add deduplicating `compose_detailed_address()`, apply it on request creation and read-side hydration (`_hydrate_requests`, `_fetch_released_contact_if_any`, `get_transaction_detail`).
- **Frontend (`constants.ts`, `formatters.ts`, `TuitionRequestWizard.tsx`, `MyRequestsList.tsx`, `PublicClassDetail.tsx`, `AdminCandidateSelectionPortal.tsx` + Vitest/Playwright suites)**: Restore **`Thành phố *`** (`#req-city`, default `"TP. Hồ Chí Minh"`), display composed detailed addresses via `formatDetailedAddress()`, switch `TUITION_STATUS_META.available` (`Đang tuyển`) to blue `info` tone (`bg-[#ebf3ff] text-[#1d4ed8] border-[#bfd7ff]`) while preserving green `Đã giao lớp`, add `/requests?published=...` to `verify-pa5-dev-overlay.mjs`, and capture fresh visual QA screenshots.
- **Official PA5 Docs (`docs/`)**: Synchronize `tuition_request_search_specifications.md`, `changes-tuition-request-search-specifications-pa5.md`, `shared-ui-ux-guidelines.md`, `change-shared-ui-ux-pa5.md`, and `architecture_container_and_component.md` cleanly (`0` Spec Kit/PR/SHA/branch leaks).

---

## Complexity Tracking

No Constitution violations or architectural exceptions are required.
