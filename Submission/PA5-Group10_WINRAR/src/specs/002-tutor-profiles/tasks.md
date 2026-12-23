---
description: "Dependency-ordered implementation task list for feature 002-tutor-profiles (UC-07..UC-11)"
---

# Tasks: Tutor Onboarding, Academic Verification & Read-Only Schedule

**Feature**: `002-tutor-profiles` | **Scope**: `UC-07`, `UC-07.1`, `UC-08`, `UC-09`, `UC-09.1`, `UC-10`, `UC-11` ONLY (explicitly excludes `AI-02`, `tutor_payout_accounts`, Auth `UC-01`–`UC-06`, Tuition marketplace mutations, and Insurance/UC-17 reporting)  
**Feature Directory**: `specs/002-tutor-profiles`  
**Author**: Nguyễn Trần Trọng Nhân · **Reviewer**: Nguyễn Thúy Hiền · **Editor**: Nguyễn Trần Trọng Nhân  
**Input**: Design documents from `/specs/002-tutor-profiles/`  
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/README.md](contracts/README.md), [contracts/tutor-api.yaml](contracts/tutor-api.yaml), [quickstart.md](quickstart.md)

**Tests**: Automated backend contract/unit tests (`pytest`), frontend TypeScript compilation (`tsc --noEmit --incremental false`), pure TS unit tests, and quickstart E2E checks are explicitly requested and included across story phases and Phase 8.

**Hard Ownership & Boundary Constraints (NON-NEGOTIABLE)**:
- **DO NOT modify** any of the 6 merged X1 migrations (`20261116090000`–`20261126092000`), `src/backend/routers/auth.py`, `src/backend/dependencies/auth.py`, `src/frontend/src/components/navigation/Header.tsx`, `src/frontend/src/components/navigation/navigation.ts`, `src/frontend/src/app/layout.tsx`, `src/frontend/src/context/AuthContext.tsx`, `src/frontend/src/middleware.ts`, `src/frontend/src/components/auth/PrivateArea.tsx`, or `src/frontend/src/app/bookings/`.
- **Zero `SUPABASE_SERVICE_ROLE_KEY`**: Backend uses caller JWT + publishable/anon key under RLS only.
- **CORS-safe HTTP verbs only**: All `/api/tutors/*` endpoints use strictly `GET`, `POST`, and `PATCH`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`[US1]`..`[US5]`; omitted for Setup, Foundational, and Polish phases)
- Every task includes exact repository-relative file path(s) under `src/`

---

## Phase 1: Setup — Database & Storage Additive Migration

**Purpose**: Add the two documented X2 pending-credential owner policies and three `SECURITY INVOKER` ACID RPCs on top of the merged X1 schema without modifying any existing X1 migration file.

- [X] T001 Create additive SQL migration `src/supabase/migrations/20261127090000_tutor_workflow_helpers_and_x2_policies.sql` implementing: (a) `GRANT UPDATE (is_active) ON public.tutor_credentials TO authenticated` with RLS policy `tutor_credentials_owner_deactivate_pending` restricting owner updates strictly to `is_active = false` while parent `tutor_applications` or `tutor_profile_revisions` has `status = 'pending'`; (b) tightened Storage `DELETE` policy `"Tutors delete own pending credentials"` on `storage.objects` for `bucket_id = 'tutor-credentials'` restricted strictly to `{uid}/staging/%` or paths belonging to an owned `tutor_credentials` row that is inactive (`is_active = false`) or linked to a `pending` parent application/revision (protecting approved/rejected historical evidence); (c) three `SECURITY INVOKER` (`set search_path = ''`) ACID RPCs granted to `authenticated`: `public.submit_tutor_application(p_payload jsonb, p_credentials jsonb)` (idempotent on `(account_id, client_submission_id)`, atomically inserts `tutor_applications` + active `tutor_credentials`), `public.save_tutor_profile_changes(p_immediate jsonb, p_revision jsonb, p_credentials jsonb)` (atomically updates `tutor_profiles` immediate fields `is_public`, `hourly_rate_vnd`, `teaching_formats`, `teaching_areas`, `draft_teaching_areas`, `last_immediate_save_op_id` and/or upserts the single `pending` `tutor_profile_revisions` row preserving existing pending revisions when `p_revision is null` and coalescing any omitted `proposed_*` field from existing pending revision → `tutor_profiles.approved_*` so single-field reviewed edits never fail `NOT NULL` or erase unchanged proposals), and `public.supplement_tutor_revision_credentials(p_revision_id uuid, p_upload_operation_id uuid, p_credentials jsonb)` (idempotent on `upload_operation_id`, inserts credentials onto owner's `pending` revision and touches `tutor_profile_revisions.updated_at` so `trg_tutor_profile_revision_bump_version` increments `review_version`).
- [X] T002 Verify SQL syntax, idempotency, RLS enforcement, and replay compatibility of `src/supabase/migrations/20261127090000_tutor_workflow_helpers_and_x2_policies.sql` on top of the 6 merged X1 migrations (confirming zero edits to `20261116090000`–`20261126092000` and documenting SQL verification steps in `src/supabase/migrations/README.md` only if needed without altering X1 history).
- [X] T003 [P] Add `python-multipart>=0.0.12,<1` for FastAPI `multipart/form-data` credential uploads in `src/backend/requirements.txt`.

**Checkpoint**: Additive migration verified and backend upload dependency declared.

---

## Phase 2: Foundational — Backend Core Contracts & Shared Frontend Tutor Primitives

**Purpose**: Core schemas, backend services, router shell, typed API client, recovery helper, and shared UI primitives that block all 5 user stories.

**⚠️ CRITICAL**: Complete this phase before implementing vertical User Story phases.

- [X] T004 Create Pydantic v2 request/response models, enums, and Vietnamese validation helpers in `src/backend/schemas/tutor_profiles.py` enforcing exact `data-model.md` constraints: `ApplicantGroup` (`student | professional`), `GenderOption` (`male | female | other | prefer_not_to_say | null`), `TeachingFormat` (`online | in_person`, non-empty; `in_person` requires non-empty `teaching_areas`; `online`-only forces `teaching_areas == []`), `GradeLevel` (`grade_1..grade_12 | university | other`, non-empty), `CredentialCategory` (`cccd_front`, `cccd_back`, `student_card`, `enrollment_cert`, `transcript`, `academic_material`, `degree_cert`, `employment_proof`, `experience_proof`, `new_subject_proof`), `strengths` default `""`, conditional professional experience (`experience_workplace` and `experience_period` required non-blank when `applicant_group == 'professional' and has_experience is True`), `mime_type` in `('application/pdf', 'image/png', 'image/jpeg')`, `file_size_bytes` in `1..10485760`, `storage_path` prefix check, and structured error envelope `{code, message, field_errors}`.
- [X] T005 [P] Implement private credential validation, magic-byte inspection (`%PDF-`, PNG header, JPEG SOI/EOI), size check (`1..10485760` bytes), SHA-256 checksum, Supabase Storage upload (`{account_id}/staging/{upload_operation_id}/{category}/{uuid}.{ext}`), server-side object copy for rejected-application resubmission (`{account_id}/resubmit/...`), short-lived signed URL issuance (120 s TTL), and pending credential deactivation (`is_active = false`) using caller JWT under RLS in `src/backend/services/tutor_credentials.py`.
- [X] T006 [P] Implement shared PostgREST/RPC orchestration helpers, role/ownership guard helpers (`require_verified_tutor`, `require_tutor_mode`, `require_admin`), mandatory category completeness validator per `applicant_group` & `has_experience`, and uncertain-outcome operation lookup (`GET /api/tutors/operations/{operation_id}` across `client_submission_id`, `last_immediate_save_op_id`, `last_operation_id`, `upload_operation_id`, `decision_operation_id`) in `src/backend/services/tutor_profiles.py`.
- [X] T007 [P] Create FastAPI router skeleton with `APIRouter(prefix="/api/tutors", tags=["Tutor Profiles & Schedule"])`, shared `Cache-Control: private, no-store` response helper, and shared endpoints `POST /api/tutors/credentials/upload`, `POST /api/tutors/credentials/{credential_id}/signed-url`, `PATCH /api/tutors/credentials/{credential_id}/deactivate`, and `GET /api/tutors/operations/{operation_id}` in `src/backend/routers/tutor_profiles.py`.
- [X] T008 Mount `tutor_profiles_router` via a minimal 2-line addition (`from routers.tutor_profiles import router as tutor_profiles_router` and `app.include_router(tutor_profiles_router)`) in `src/backend/main.py` without modifying CORS, lifespan, or `auth_router`.
- [X] T009 [P] Create frontend TypeScript domain types, enum label maps (Vietnamese labels for applicant groups, `Chưa cung cấp` gender fallback, `grade_1..grade_12`/`university`/`other`, `Online`/`Trực tiếp`, credential categories, `₫/giờ` currency formatter), and Zod step validation schemas in `src/frontend/src/lib/tutors/types.ts`.
- [X] T010 [P] Create typed `/api/tutors/*` HTTP client attaching Supabase session Bearer token, parsing structured `{code, message, field_errors}` error envelopes, and distinguishing confirmed failures from uncertain network/5xx outcomes in `src/frontend/src/lib/tutors/api.ts`.
- [X] T011 [P] Create `sessionStorage` operation recovery helper (`operation_id` + non-secret draft persistence keyed by `account_id` and flow type, with automatic purge on sign-out or account change) in `src/frontend/src/lib/tutors/recovery.ts`.
- [X] T012 [P] Create shared Tutor UI primitives adhering to `docs/analysis-and-design/shared-ui-ux-guidelines.md` (Bridge Sans 400/700, 14 px semantic badges, ≥ 4.5:1 contrast, ≥ 44 × 44 px mobile hit targets, accessible dialogs with focus trap & Escape restore, zero UC IDs) plus scoped CSS micro-animations & shimmer skeletons (`src/frontend/src/components/tutors/tutor-motion.css`, `prefers-reduced-motion` safe): `src/frontend/src/components/tutors/StatusBadge.tsx` (`Chờ xét duyệt`, `Đã xác minh`, `Bị từ chối` never `Cần bổ sung`, `Chưa gửi hồ sơ`, `Đang chờ duyệt`, `Bản cập nhật bị từ chối`), `src/frontend/src/components/tutors/CredentialPreviewDialog.tsx`, `src/frontend/src/components/tutors/UnsavedChangesDialog.tsx` (`Tiếp tục chỉnh sửa` / `Bỏ thay đổi`), and `src/frontend/src/components/tutors/UncertainOutcomeBanner.tsx` (`Chưa xác định được kết quả gửi` + `Kiểm tra trạng thái`).
- [X] T013 [P] Create grouped credential upload/replace/remove/preview component `src/frontend/src/components/tutors/CredentialUploader.tsx` enforcing client-side pre-checks (PDF/PNG/JPEG, ≤ 10 MB, multiple files per category), preserving the last valid attachment when a replacement fails or file picker is cancelled, and opening an in-app accessible `TutorPolicyDialog` modal (`src/frontend/src/components/tutors/TutorPolicyDialog.tsx`) presenting the Vietnamese submission rules from `docs/policies/tutor-application-policy.md` so the policy link never 404s.

**Checkpoint**: Foundation complete — vertical User Story slices (`US1`–`US5`) can now be built and verified independently.

---

## Phase 3: User Story 1 — Five-Step Tutor Application & Categorized Credential Submission (Priority: P1) 🎯 MVP

**Goal**: Enable any signed-in user to complete the exact 5-step registration (`UC-07` / `UC-07.1`) for `student` or `professional` groups, validate and upload categorized private documents, review files directly beneath each category, submit atomically into `pending` state, edit/resubmit after rejection, and safely reconcile uncertain submission outcomes.

**Independent Test**: Sign in as a non-tutor user, test guest interception at `/tutors/register`, complete all 5 steps for both applicant groups (including professional with/without declared experience and Online-only draft area retention), verify invalid file handling preserves prior files, submit, reload page to verify persistence, and confirm duplicate pending submission returns `409` while uncertain outcome reconciles via `/api/tutors/operations/{operation_id}`.

### Backend Implementation for User Story 1

- [X] T014 [US1] Implement `submit_tutor_application` service logic in `src/backend/services/tutor_profiles.py`: validate all 5 steps (no GPA/age/student-ID threshold), validate `teaching_formats`/`teaching_areas` consistency (`online`-only clears areas; `in_person` requires non-empty areas), validate group-specific mandatory credential categories (`cccd_front` + `cccd_back` for all; `student_card | enrollment_cert` AND `transcript | academic_material` for `student`; `degree_cert | employment_proof` plus conditional `experience_proof` when `has_experience` for `professional`), copy retained files on rejected resubmission to fresh unique paths, generate unique `application_code`, call `submit_tutor_application` ACID RPC, and map duplicate pending constraint to `409 ALREADY_PENDING`.
- [X] T015 [US1] Add `POST /api/tutors/applications` endpoint (with `Cache-Control: private, no-store` and `201`/`409`/`422` contract responses) in `src/backend/routers/tutor_profiles.py`.

### Frontend Implementation for User Story 1

- [X] T016 [US1] Build exact 5-step onboarding & resubmission wizard in `src/frontend/src/components/tutors/TutorRegistrationWizard.tsx`: Step 1 (private CCCD `declared_full_name`, optional `gender` displaying `Chưa cung cấp` when empty, read-only account `display_name` from `useAuth()`, phone, email, `applicant_group`, institution, academic/professional details); Step 2 (subjects, `grade_1..grade_12`/`university`/`other`, `Online`/`Trực tiếp` formats with Online-only disabling areas & retaining draft areas, desired rate in `₫/giờ`); Step 3 (bio, teaching methods, optional strengths); Step 4 (grouped `CredentialUploader` per group + conditional professional experience workplace/period/summary/evidence); Step 5 (complete review with files directly underneath each category, declared experience + files paired with return-to-Step-4 action, preview dialog, submit button showing `Đang gửi…`); handle `1a` already pending, `1b`/`1e` already approved redirect/revision continuation, rejected prefill with feedback banner, `2b` `UnsavedChangesDialog`, `3c` `UncertainOutcomeBanner`, and sign-out draft purge.
- [X] T017 [US1] Create `/tutors/register` page `src/frontend/src/app/tutors/register/page.tsx` wrapped in shared `PrivateArea` (withholding restricted form during session loading and delegating guests to `SignInRequired` with `next=/tutors/register`, never auto-submitting after return).

**Checkpoint**: User Story 1 (`UC-07` / `UC-07.1`) is independently functional and testable end-to-end (MVP slice).

---

## Phase 4: User Story 2 — Applicant Verification Status Tracking (Priority: P1)

**Goal**: Provide signed-in applicants and verified tutors a transparent, owner-scoped **Trạng thái xác minh** view (`UC-08`) strictly separating **Xác minh hiện tại** from **Yêu cầu cập nhật**, using exact semantic badges (`Chờ xét duyệt`, `Đã xác minh`, `Bị từ chối` — never `Cần bổ sung`), and offering read-only submission receipts with private document previews.

**Independent Test**: Open `/verification-status` across all states (no application, initial pending, initial approved, initial rejected with feedback, approved + pending update, approved + rejected update, load error) and verify receipt snapshots exclude unsaved drafts while another user receives `403`/`404`.

### Backend Implementation for User Story 2

- [X] T018 [US2] Implement `get_verification_status` service logic in `src/backend/services/tutor_profiles.py` returning separated `current_verification` (latest initial `tutor_applications` status, audit reviewer/timestamp, feedback, active credentials, and live `tutor_profiles` verification status) and `update_revision` (latest `tutor_profile_revisions` status, `submitted_rate_snapshot_vnd`, proposed fields, audit timestamp, feedback, and revision credentials) scoped strictly to `context.user.id`.
- [X] T019 [US2] Add `GET /api/tutors/verification-status` endpoint (`Cache-Control: private, no-store`) in `src/backend/routers/tutor_profiles.py`.

### Frontend Implementation for User Story 2

- [X] T020 [US2] Build `src/frontend/src/components/tutors/VerificationStatusView.tsx` implementing loading state, error + `Thử lại` (never showing sample data), `Chưa gửi hồ sơ` CTA to `/tutors/register`, initial pending card identifying Admin as next actor, rejected card showing `Bị từ chối` + `rejection_feedback` + resubmit CTA, verified card offering Tutor Mode / `/tutor/profile` access, separated **Xác minh hiện tại** vs **Yêu cầu cập nhật** (`Đang chờ duyệt` / `Bản cập nhật bị từ chối` / approved update) sections, and **Xem hồ sơ đã gửi / Xem hồ sơ cập nhật** read-only receipt drawer/view with `CredentialPreviewDialog` clearly distinguished from effective public profile.
- [X] T021 [US2] Create thin Header-linked route wrapper `src/frontend/src/app/verification-status/page.tsx` guarded by `PrivateArea` rendering `VerificationStatusView`.

**Checkpoint**: User Story 2 (`UC-08`) is independently functional and directly wired to the existing Header link `/verification-status`.

---

## Phase 5: User Story 3 — Administrator Verification Queue, Credential Audit & Rejection with Feedback (Priority: P1)

**Goal**: Provide System Administrators (`is_admin = true`) an RBAC-protected `/admin?view=verification` portal (`UC-09`, `UC-09.1`) separating pending initial applications and pending profile revisions, displaying private identity + short-lived signed credential previews + side-by-side revision diffs, and executing atomic approvals/rejections with mandatory feedback, optimistic concurrency (`review_version`), and idempotency (`decision_operation_id`).

**Independent Test**: Verify non-admin access shows `Bạn không có quyền truy cập trang này`; as Admin, inspect queue filters & empty state (`Không có hồ sơ chờ duyệt`), preview private documents with per-document retry, verify blank rejection feedback is blocked inline, reject with feedback, approve initial application (verifying `profiles.is_tutor = true` and `public_tutors` publication), approve revision (verifying later immediate tuition/format/area updates are preserved), and confirm stale `review_version` returns `409`.

### Backend Implementation for User Story 3

- [X] T022 [US3] Implement Admin queue, detail, revision diff, and RPC decision methods in `src/backend/services/tutor_profiles.py`: enforce `context.user.is_admin`, query separated `tutor_applications` and `tutor_profile_revisions` queues with status/kind filters, assemble side-by-side approved-vs-proposed revision comparison + active credentials, invoke merged X1 `SECURITY DEFINER` RPCs (`approve_tutor_application`, `reject_tutor_application`, `approve_tutor_profile_revision`, `reject_tutor_profile_revision`) with `review_version` + `decision_operation_id`, enforce non-blank `rejection_feedback` (`422` when blank), and map version/state exceptions to `409 REVIEW_VERSION_CONFLICT` / `ALREADY_DECIDED`.
- [X] T023 [US3] Add Admin endpoints `GET /api/tutors/admin/queue`, `GET /api/tutors/admin/applications/{application_id}`, `POST /api/tutors/admin/applications/{application_id}/approve`, `POST /api/tutors/admin/applications/{application_id}/reject`, `GET /api/tutors/admin/revisions/{revision_id}`, `POST /api/tutors/admin/revisions/{revision_id}/approve`, and `POST /api/tutors/admin/revisions/{revision_id}/reject` (`Cache-Control: private, no-store`) in `src/backend/routers/tutor_profiles.py`.

### Frontend Implementation for User Story 3

- [X] T024 [US3] Build `src/frontend/src/components/tutors/AdminVerificationPortal.tsx`: separated Initial Applications & Profile Revisions queues with status/type filters and `Không có hồ sơ chờ duyệt` empty state; detail view displaying private CCCD identity, optional gender (`Chưa cung cấp` when blank), teaching info, categorized credentials with `CredentialPreviewDialog` and per-document error/`Thử lại`; side-by-side approved-vs-proposed diff table for revisions; approval confirmation dialog; rejection dialog enforcing mandatory **Phản hồi cho gia sư** inline validation; `409` stale-version conflict reload banner; and `UncertainOutcomeBanner` reconciliation for lost decision responses.
- [X] T025 [US3] Wire `AdminVerificationPortal` into the existing shell `src/frontend/src/app/admin/page.tsx` reading `?view=` (`verification` default renders `AdminVerificationPortal`; `transactions` and `disputes` keep clean placeholder shells for teammates), wrapping with `<PrivateArea action="vào trang quản trị" next="/admin">` (without `admin` prop so `PrivateArea.tsx` stays untouched) and checking `isAdmin` locally to render exact UC-09 1c copy `Bạn không có quyền truy cập trang này` with a link to an accessible page and zero restricted data leaked.

**Checkpoint**: User Story 3 (`UC-09` / `UC-09.1`) completes the full P1 onboarding → review → verification loop.

---

## Phase 6: User Story 4 — Verified Tutor Teaching Profile Management & Public Discovery (Priority: P2)

**Goal**: Enable Verified Tutors in Tutor Mode (`UC-10`) to view and edit their teaching profile under the authoritative two-tier publication model (immediate `teaching_formats`, `teaching_areas` + single pending revision for reviewed fields + private `new_subject_proof` supplementation + shared pending revision with credential replacement + read-only account name linking to `/account/settings` without avatar/name editing + pre-wired **Tạo CV bằng AI** entry button and **Xem lịch dạy** link), while exposing public verified tutor directory & detail pages backed strictly by `public.public_tutors`.

**Independent Test**: Execute immediate-only, reviewed-only, and mixed saves; verify `/tutors` & `/tutors/[id]` reflect immediate format/area updates immediately (with zero desired hourly rate fields) while keeping approved subjects/bio/methods/strengths until Admin approval; verify reopening editor shows `Bạn đang chỉnh tiếp bản chờ duyệt`, supplementing `new_subject_proof` increments `review_version`, follow-up immediate-only save preserves the pending revision, **Tạo CV bằng AI** opens the integration-pending dialog cleanly, and public endpoints leak zero private identity or credentials.

### Backend Implementation for User Story 4

- [X] T026 [US4] Implement public discovery (`list_public_tutors` with subject/grade/format/area/gender/search filters and `get_public_tutor_detail` querying exclusively `public.public_tutors`) and verified tutor profile services (`get_my_tutor_profile`, `save_tutor_profile_changes` invoking the ACID RPC with mixed-save detection & immediate-only preservation of pending revisions, and `supplement_revision_credentials` invoking `supplement_tutor_revision_credentials` RPC) in `src/backend/services/tutor_profiles.py`.
- [X] T027 [US4] Add endpoints `GET /api/tutors`, `GET /api/tutors/me/profile`, `POST /api/tutors/me/profile/save` (requires `is_tutor` + `active_role == 'tutor'`), `POST /api/tutors/me/revisions/current/credentials` (`Cache-Control: private, no-store`), and register `GET /api/tutors/{profile_id}` (`Cache-Control: public, max-age=30`) strictly **last** in `src/backend/routers/tutor_profiles.py` so it never shadows static routes (`/verification-status`, `/me/*`, `/admin/*`, `/operations/*`).

### Frontend Implementation for User Story 4

- [X] T028 [P] [US4] Build `src/frontend/src/components/tutors/TutorProfileWorkspace.tsx`: for non-verified users displays status/onboarding CTA to `/verification-status` & `/tutors/register`; for verified tutors displays saved effective profile (with `Chưa kê khai kinh nghiệm giảng dạy` when `approved_has_experience == false`, read-only account `display_name` + link to `/account/settings`, zero avatar/name editor, **Xem lịch dạy** link to `/tutors/schedule`, and pre-wired **Tạo CV bằng AI** entry button opening a placeholder dialog); edit mode loads latest effective immediate fields (`teaching_formats`, `teaching_areas`/`draft_teaching_areas`, `is_public`) + latest pending reviewed fields with **Bạn đang chỉnh tiếp bản chờ duyệt** banner; pre-save review summary shows all changed fields (`Không áp dụng` area when Online-only); mixed-save displays clear Vietnamese confirmation without UC IDs; supports `new_subject_proof` supplementation, credential replacement continuation on the same pending revision, `UnsavedChangesDialog`, and `UncertainOutcomeBanner`.
- [X] T029 [P] [US4] Build public discovery components `src/frontend/src/components/tutors/PublicTutorDirectory.tsx` (filterable verified tutor grid with `#214aa5` shared card accents, approved group/gender badges, empty/error states, zero desired hourly rate) and `src/frontend/src/components/tutors/PublicTutorDetail.tsx` (approved public profile details only, showing `Chưa kê khai kinh nghiệm giảng dạy` when none declared and zero private identity/credentials).
- [X] T030 [US4] Create public pages `src/frontend/src/app/tutors/page.tsx` and `src/frontend/src/app/tutors/[id]/page.tsx`, plus thin Header-linked route wrapper `src/frontend/src/app/tutor/profile/page.tsx` (`PrivateArea` rendering `TutorProfileWorkspace`).

**Checkpoint**: User Story 4 (`UC-10`) is independently functional across verified tutor management and public discovery.

---

## Phase 7: User Story 5 — Read-Only Verified Tutor Schedule & Availability Comparison (Priority: P2)

**Goal**: Provide Verified Tutors in Tutor Mode a strictly read-only **Lịch dạy** calendar (`UC-11`) in `Asia/Ho_Chi_Minh` (UTC+7) backed by `public.tutor_schedule_overview`, with Week/List views on desktop, date-grouped List view on mobile, monitoring-window filter (`Đang được theo dõi` / `Đã kết thúc theo dõi`), **Đối chiếu giờ rảnh** dashed availability overlays, deterministic minute-level overlap splitting, cancelled-lesson non-blocking, and non-clickable entries (zero booking/reporting forms or private tutor availability editor).

**Independent Test**: Open `/tutors/schedule` as a Verified Tutor in Tutor Mode with seeded trial, official, overlapping, cancelled, ended-monitoring, and unresolved-availability records; verify minute-level split (`18:00–21:00` vs `19:00–20:00`), adjacent endpoint non-conflict, cancelled non-blocking, stored commission plan/rate display without recalculation, non-clickability of entries, empty/loading/error states, and `403` denial for non-tutors or Learner Mode.

### Backend Implementation for User Story 5

- [X] T031 [US5] Implement pure UTC+7 (`ZoneInfo("Asia/Ho_Chi_Minh")`) schedule projection and minute-level interval overlap engine in `src/backend/services/tutor_schedule.py`: query `public.tutor_schedule_overview` under caller JWT; compute class-specific 30-day monitoring window `[official_start_date, official_start_date + 29 days]` (`monitoring` vs `ended`) without projecting recurring sessions past the monitoring end date; project trial lessons (`first_trial_start_at`/`first_trial_end_at`) and weekly official slots (`weekly_slots`); identify unresolved classes (`engagement_status != 'cancelled'`, `schedule_report_id is null`, non-empty `request_availability_slots`); compute exact `[start_min, end_min)` overlap splits (`max(a1,b1) < min(a2,b2)`), excluding `cancelled` lessons from blocking intervals while detecting both availability-vs-lesson and recorded-lesson-vs-lesson overlaps.
- [X] T032 [US5] Add `GET /api/tutors/me/schedule` endpoint (requires `is_tutor` + `active_role == 'tutor'`, `Cache-Control: private, no-store`, query params `week_start`, `monitoring_filter`, `compare_engagement_id`) in `src/backend/routers/tutor_profiles.py`.

### Frontend Implementation for User Story 5

- [X] T033 [P] [US5] Implement mirrored pure TypeScript UTC+7 minute-level overlap splitter in `src/frontend/src/lib/tutors/scheduleOverlap.ts` for instant client-side toggling of the **Đối chiếu giờ rảnh** dropdown without redundant network fetches.
- [X] T034 [US5] Build read-only `src/frontend/src/components/tutors/TutorScheduleCalendar.tsx`: enforce Verified Tutor + Tutor Mode guard (showing access guidance otherwise); Week & List view switcher on desktop (`>= 1024 px`) and chronological date-grouped List view on compact/mobile viewports; week navigation and monitoring filter (**Đang được theo dõi** / **Đã kết thúc theo dõi**); **Đối chiếu giờ rảnh** selector overlaying dashed windows labeled `Giờ rảnh của người học · Chưa thống nhất lịch` split cleanly into free/conflict segments naming conflicting classes; solid cards for recorded trial/official/cancelled lessons with inline overlap warnings; List view inline learner name, format, stored fee plan & rate (no reinterpretation), scheduling mode, and monitoring dates (or explicit unavailable wording); strictly non-clickable entries (zero detail modal, zero trial booking, zero UC-17 report button/form, zero private availability editor); loading, empty, and error/`Thử lại` states.
- [X] T035 [US5] Create `/tutors/schedule` page `src/frontend/src/app/tutors/schedule/page.tsx` guarded by `PrivateArea` rendering `TutorScheduleCalendar` (leaving `src/frontend/src/app/bookings/` untouched).

**Checkpoint**: User Story 5 (`UC-11`) is independently functional and verified read-only.

---

## Phase 8: Polish, Automated Verification & End-to-End Quality Gates

**Purpose**: Comprehensive automated backend/frontend test suites, static type verification, responsive/Vietnamese UI audit, shared-file integrity check, and quickstart E2E validation.

- [X] T036 [P] Write backend `pytest` unit & contract test suite in `src/backend/tests/test_tutor_profiles.py` using `httpx.MockTransport` covering: auth/RBAC enforcement (`401`/`403` for guest, Learner Mode, non-admin, cross-owner credential signed URL), 5-step + group-specific category validation (no GPA/age thresholds, Online-only area clearing, professional experience requirement), magic-byte & 10 MB upload rejection (`413`/`415`), UC-08 separated status payload, UC-09/09.1 Admin queue/approve/reject-blank-feedback (`422`), stale `review_version` conflict (`409`), UC-10 atomic mixed-save + immediate-only preservation of pending revision + `new_subject_proof` version bump, public `public_tutors` zero-PII check, and `/api/tutors/operations/{operation_id}` reconciliation.
- [X] T037 [P] Write backend `pytest` unit & contract test suite in `src/backend/tests/test_tutor_schedule.py` verifying UC-11 UTC+7 projection, 30-day monitoring window cutoff (no sessions past day 30), partial availability overlap (`18:00–21:00` vs `19:00–20:00`), multi-lesson boundary splitting, adjacent endpoint touch non-conflict (`18:00–19:00` + `19:00–20:00`), cancelled lesson non-blocking, recorded-vs-recorded overlap retaining both lessons, missing metadata explicit handling, and `403` when not Verified Tutor in Tutor Mode.
- [X] T038 [P] Write pure TypeScript unit tests in `src/frontend/src/lib/tutors/__tests__/scheduleOverlap.test.mts` and `src/frontend/src/lib/tutors/__tests__/validation.test.mts` validating client-side UC-11 interval splitting, UC-07 step validation (including Online-only draft area retention & professional experience condition), and `recovery.ts` sign-out purge.
- [X] T039 Run full verification command batch: backend `python -m pytest tests/test_auth.py tests/test_tutor_profiles.py tests/test_tutor_schedule.py -v` in `src/backend`, frontend `npx tsc --noEmit --incremental false` and `node --test src/lib/tutors/__tests__/*.test.mts` in `src/frontend`, plus `git diff --name-only main` audit confirming zero unintended edits to `Header.tsx`, `navigation.ts`, `layout.tsx`, `AuthContext.tsx`, `middleware.ts`, `PrivateArea.tsx`, `routers/auth.py`, `src/frontend/src/app/bookings/`, or merged X1 migrations.
- [ ] T040 Execute responsive & localization QA pass across `390 px`, `768 px`, `1,024 px`, `1,440 px`, and `200%` zoom verifying Bridge Sans 400/700 Vietnamese diacritics (`Đ`, `đ`, `₫`), contrast ≥ 4.5:1, mobile hit targets ≥ 44 × 44 px, dialog keyboard focus/Escape restore, zero UC IDs/API paths/mock notes in UI copy, and all 5 end-to-end scenarios in `src/specs/002-tutor-profiles/quickstart.md`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Database & Setup)**: No dependencies — starts immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 (especially T001 RPC signatures and T003 `python-multipart`) — **BLOCKS** all User Stories (`US1`–`US5`).
- **Phase 3 (`US1` — P1 MVP)**, **Phase 4 (`US2` — P1)**, **Phase 5 (`US3` — P1)**, **Phase 6 (`US4` — P2)**, **Phase 7 (`US5` — P2)**: All depend on Phase 2 completion. Can execute sequentially in priority order (`US1 → US2 → US3 → US4 → US5`) or in parallel once Phase 2 is ready.
- **Phase 8 (Polish & Verification)**: Depends on all desired User Stories (`US1`–`US5`) being complete; T036–T038 can be drafted alongside or immediately after each story's backend/frontend tasks.

### User Story Dependencies

- **US1 (`UC-07` / `UC-07.1`)**: Independent after Phase 2.
- **US2 (`UC-08`)**: Independent after Phase 2; links out to `/tutors/register` (`US1`) and `/tutor/profile` (`US4`).
- **US3 (`UC-09` / `UC-09.1`)**: Independent after Phase 2; operates on `tutor_applications` and `tutor_profile_revisions` records via merged X1 Admin RPCs.
- **US4 (`UC-10`)**: Independent after Phase 2; links to `/tutors/schedule` (`US5`), `/verification-status` (`US2`), and `/account/settings` (Auth).
- **US5 (`UC-11`)**: Completely independent after Phase 2 (reads exclusively from `public.tutor_schedule_overview`).

### Parallel Opportunities

- **Within Phase 2**: T005 (`tutor_credentials.py`), T006 (`tutor_profiles.py`), T007 (`routers/tutor_profiles.py` shell), T009 (`types.ts`), T010 (`api.ts`), T011 (`recovery.ts`), T012 (shared UI primitives), and T013 (`CredentialUploader.tsx`) operate on distinct files and can run in parallel once T004 (`schemas/tutor_profiles.py`) establishes backend types.
- **Within User Stories**: Backend service/router tasks and Frontend component tasks can proceed in parallel against the frozen [contracts/tutor-api.yaml](contracts/tutor-api.yaml) contract (e.g., T028 + T029 in US4; T031/T032 + T033 in US5).
- **Within Phase 8**: T036 (`test_tutor_profiles.py`), T037 (`test_tutor_schedule.py`), and T038 (frontend TS tests) can all be written in parallel before running T039 and T040.

---

## Parallel Execution Examples

### Parallel Batch — Phase 2 Frontend & Backend Foundations
```text
Task T005: Implement credential validation & storage service in src/backend/services/tutor_credentials.py
Task T009: Create domain types & Zod schemas in src/frontend/src/lib/tutors/types.ts
Task T010: Create typed API client in src/frontend/src/lib/tutors/api.ts
Task T011: Create sessionStorage recovery helper in src/frontend/src/lib/tutors/recovery.ts
Task T012: Create StatusBadge, CredentialPreviewDialog, UnsavedChangesDialog, UncertainOutcomeBanner
```

### Parallel Batch — Phase 6 (`US4` — UC-10 Profile & Public Discovery)
```text
Task T026: Implement public discovery & mixed-save profile services in src/backend/services/tutor_profiles.py
Task T028: Build TutorProfileWorkspace component in src/frontend/src/components/tutors/TutorProfileWorkspace.tsx
Task T029: Build PublicTutorDirectory & PublicTutorDetail in src/frontend/src/components/tutors/
```

### Parallel Batch — Phase 8 Automated Test Authoring
```text
Task T036: Write pytest suite in src/backend/tests/test_tutor_profiles.py
Task T037: Write pytest suite in src/backend/tests/test_tutor_schedule.py
Task T038: Write TS unit tests in src/frontend/src/lib/tutors/__tests__/
```

---

## Implementation Strategy

### MVP First (P1 Core Loop: US1 → US2 → US3)
1. Complete **Phase 1** (additive migration) + **Phase 2** (backend/frontend foundation).
2. Complete **Phase 3 (US1)** → validate 5-step onboarding & private credential upload independently.
3. Complete **Phase 4 (US2)** + **Phase 5 (US3)** → validate complete onboarding → status tracking → Admin review/approve/reject loop end-to-end.

### Full Feature Increment (P2: US4 → US5 → Polish)
4. Complete **Phase 6 (US4)** → validate two-tier mixed-save profile management & public verified tutor discovery.
5. Complete **Phase 7 (US5)** → validate read-only UTC+7 schedule & minute-level overlap comparison.
6. Complete **Phase 8** → pass all backend `pytest` suites, `tsc --noEmit --incremental false`, TS tests, shared-file boundary diff audit, and `quickstart.md` E2E verification.

---

## Phase 9: Performance & Review Hardening

**Purpose**: Address all 13 performance, reliability, and maintainability items from peer review without modifying shared Auth files (`dependencies/auth.py`) or merged X1 migrations.

- [X] T041 Update `src/specs/002-tutor-profiles/contracts/tutor-api.yaml` and `src/backend/schemas/tutor_profiles.py` to add `limit`/`offset`/total pagination fields for `GET /api/tutors` and `GET /api/tutors/admin/queue`, `429` upload rate-limit contract, and `MAX_CREDENTIALS_PER_SUBMISSION = 15`.
- [X] T042 [P] Bounded-read upload (`MAX_CREDENTIAL_SIZE_BYTES + 1` with `file.close()`), sliding-window per-user upload rate limiter (`429 UPLOAD_RATE_LIMITED`), shared `auth_headers()` helper, and best-effort copied object cleanup in `src/backend/services/tutor_credentials.py`, `src/backend/routers/tutor_profiles.py`, and `src/backend/services/tutor_schedule.py`.
- [X] T043 [P] Push `list_public_tutors` filtering (`approved_subjects`, `teaching_areas`, `q`) and `limit`/`offset` + `Prefer: count=exact` to PostgREST, paginate `get_admin_queue`, parallelize independent HTTP calls with `asyncio.gather()`, and clean up copied resubmission objects only on definitive `4xx`/pre-RPC errors in `src/backend/services/tutor_profiles.py`.
- [X] T044 [P] Add branch-level comments to `save_tutor_profile_changes` and extract `c_credential_bucket constant text := 'tutor-credentials';` across RPCs in `src/supabase/migrations/20261127090000_tutor_workflow_helpers_and_x2_policies.sql`.
- [X] T045 [P] Document `COMMON_TEACHING_AREAS` MVP scope and `formatDateVn` `+07:00` rationale in `src/frontend/src/lib/tutors/types.ts`, add 1x retry for idempotent `GET` requests in `src/frontend/src/lib/tutors/api.ts`, and wire pagination controls in `src/frontend/src/components/tutors/AdminVerificationPortal.tsx`.
- [X] T046 Expand `src/backend/tests/test_tutor_profiles.py` with unit tests covering upload rate limiting (`429`), PostgREST public tutor filters/pagination, admin queue pagination, concurrent submission race cleanup vs `503` preservation, stale revision `review_version` conflicts, and parallelized status/reconciliation endpoints.
- [X] T047 Run backend unit tests (`python -m unittest discover -s tests -v`), frontend TS unit tests, and `npm run build` to verify all checks pass.
- [X] T048 Audit `git status` and `git diff --stat` to confirm zero edits outside the profile hardening scope.
- [X] T049 Fix `deactivate_pending_credential` in `src/backend/services/tutor_credentials.py` to call shared `auth_headers(...)` (eliminating `_auth_headers` `NameError`) and add regression tests for pending deactivation and non-pending `403 CREDENTIAL_IMMUTABLE` rejection in `src/backend/tests/test_tutor_profiles.py` per FR-013 / Constitution VII.
- [X] T050 Tighten Storage `DELETE` RLS policy `"Tutors delete own pending credentials"` in `src/supabase/migrations/20261127090000_tutor_workflow_helpers_and_x2_policies.sql` so uncommitted objects under `{uid}/staging/%` and `{uid}/resubmit/%` (`not exists` in `public.tutor_credentials`) can be cleaned up safely while blocking deletion of committed approved/rejected evidence per FR-003 / FR-013 / Constitution III.
- [X] T051 Enforce fail-closed `503 RECONCILIATION_UNAVAILABLE` in `reconcile_operation_status` (`src/backend/services/tutor_profiles.py`) whenever any parallel lookup returns non-2xx without a recorded match, and add a partial-500 regression test in `src/backend/tests/test_tutor_profiles.py` per FR-016 / SC-005.
- [X] T052 Wire `limit`/`offset`/`total` pagination in `src/frontend/src/lib/tutors/api.ts` and `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`, align the search input placeholder (`"Tên, mã số, trường…"`) and `q` query description in `src/specs/002-tutor-profiles/contracts/tutor-api.yaml` with PostgREST search columns per FR-031 / SC-007.
- [X] T053 Guard `src/frontend/src/components/tutors/AdminVerificationPortal.tsx` against empty-page lockouts on `page > 0` by automatically stepping back when remaining records exist on earlier pages and rendering a `Trang trước` action in the empty state per FR-021.
- [X] T054 Clarify the `COMMON_TEACHING_AREAS` MVP scope comment in `src/frontend/src/lib/tutors/types.ts` to accurately reflect preset UI selection vs free-text backend acceptance, and re-verify `pytest` (`28 passed, 8 subtests passed`), `tsc --noEmit --incremental false`, and `node --test` (`6 passed`) per Constitution VII.
- [X] T055 Verify staged credential object existence, real byte size, MIME/magic-bytes, and SHA-256 checksum against Supabase Storage in `src/backend/services/tutor_credentials.py` (`verify_staged_credentials`) before committing `submit_tutor_application`, `save_my_tutor_profile`, and `supplement_current_revision_credentials` in `src/backend/services/tutor_profiles.py`, with regression tests for missing/tampered objects in `src/backend/tests/test_tutor_profiles.py` per FR-013 / FR-030 / Constitution III.
- [X] T056 Guard `PublicTutorDirectory` (`src/frontend/src/components/tutors/PublicTutorDirectory.tsx`) and `listPublicTutors` (`src/frontend/src/lib/tutors/api.ts`) against out-of-order filter/search responses using `AbortController` + latest request ID (`src/frontend/src/lib/tutors/requestRace.ts`), with unit tests for out-of-order resolution and stale failures in `src/frontend/src/lib/tutors/__tests__/requestRace.test.mts` per FR-031 / Constitution VII.

---

## Phase 10: Public Tutor Gender Exposure & Filtering (`approved_gender`)

**Purpose**: Expose Administrator-approved optional gender (`approved_gender`: `'male' | 'female' | 'other' | 'prefer_not_to_say' | null`) on verified public tutor profiles (`UC-10`), support filtering by gender (`male | female | other`) on `/tutors`, and route post-verification gender edits through the single pending revision workflow — strictly via an additive migration with zero edits to merged X1 migrations or shared Auth/shell files.

- [X] T057 [US4] Create additive SQL migration `src/supabase/migrations/20261129090000_add_public_tutor_gender.sql` (zero edits to merged X1 files) adding `approved_gender text check (approved_gender is null or approved_gender in ('male', 'female', 'other', 'prefer_not_to_say'))` and partial index `tutor_profiles_public_gender_idx` to `public.tutor_profiles`, backfilling existing rows from `public.tutor_applications.gender` via `current_application_id`, recreating `public.public_tutors` (`security_invoker = false, security_barrier = true`, `grant select` to `anon, authenticated`) to expose `tp.approved_gender`, and updating `approve_tutor_application` and `approve_tutor_profile_revision` (`SECURITY DEFINER`, `set search_path = ''`, preserving all X2 constraints) to publish `gender` / `proposed_gender` into `approved_gender`.
- [X] T058 [P] [US4] Add `approved_gender: GenderOption | None = None` to `PublicTutorSummary` and `TutorProfileRecord` in `src/backend/schemas/tutor_profiles.py`, add optional `gender: Literal["male", "female", "other"] | None = Query(default=None)` to `GET /api/tutors` in `src/backend/routers/tutor_profiles.py`, and push `approved_gender=eq.{gender}` to PostgREST in `list_public_tutors()` (`src/backend/services/tutor_profiles.py`).
- [X] T059 [P] [US4] Add `approved_gender: GenderOption | null` to `PublicTutorSummary` and `TutorProfileRecord` in `src/frontend/src/lib/tutors/types.ts` and forward optional `gender` query parameter in `listPublicTutors()` (`src/frontend/src/lib/tutors/api.ts`).
- [X] T060 [US4] Add a `Giới tính` filter dropdown (`Tất cả giới tính`, `Nam`, `Nữ`, `Khác`) and render formatted `approved_gender` on tutor cards in `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`, display `approved_gender` in `src/frontend/src/components/tutors/PublicTutorDetail.tsx`, and display `approved_gender` plus allow reviewed-field editing of `proposed_gender` in `src/frontend/src/components/tutors/TutorProfileWorkspace.tsx`.
- [X] T061 [P] [US4] Synchronize gender visibility wording in `docs/analysis-and-design/tutor-profile-academic-verification-and-schedule-specifications.md` so Administrator-approved `Giới tính` is documented as public and filterable on verified tutor profiles while CCCD full name, application phone/email, private credentials, and unapproved revisions remain private.
- [X] T062 [US4] Update `test_uc10_mixed_save_and_public_zero_pii` (verifying `approved_gender` is exposed publicly while `declared_full_name`, `application_phone`, `application_email` remain absent) and add `gender` filter PostgREST pushdown assertions in `src/backend/tests/test_tutor_profiles.py`, plus verify gender formatting/types in `src/frontend/src/lib/tutors/__tests__/validation.test.mts`.
- [X] T063 Run full verification suite (`python -m pytest backend/tests/test_auth.py backend/tests/test_tutor_profiles.py backend/tests/test_tutor_schedule.py -v`, `npx tsc --noEmit --incremental false`, `node --test src/lib/tutors/__tests__/*.test.mts`) and audit `git status --short` confirming zero edits to shared Auth/shell files or merged X1 migrations.
- [X] T064 Consolidate the profile hardening SQL into single post-X2 migration #9 `src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql` (removing `20261127090000_tutor_workflow_helpers_and_x2_policies.sql` and `20261129090000_add_public_tutor_gender.sql`), adding `BEFORE INSERT` DB trigger `verify_tutor_credential_storage_object` (enforcing `storage_provider = 'supabase'`, `storage_bucket = 'tutor-credentials'`, real `storage.objects` existence and `metadata` `size`/`mimetype` match), aligning Storage `DELETE` with X2 unreferenced-only semantics, and syncing `approved_gender` via triggers without overwriting X2 `approve_tutor_profile_revision` per FR-003 / FR-013 / Constitution III.
- [X] T065 Align `deactivate_pending_credential` (`src/backend/services/tutor_credentials.py`) with X2 audit-trail preservation (no physical delete of referenced Storage objects), map DB Storage guard errors to `422` in `src/backend/services/tutor_profiles.py`, and add PGlite DB-level regression suite `src/supabase/tests/tutor_credential_storage_guard.test.mjs` verifying all direct RPC/`INSERT` paths under `authenticated` role plus X2 compatibility.
- [X] T066 Re-verify PGlite DB regression suite, `rls_x2_audit.test.mjs` (all 9 migrations), `pytest`, `tsc --noEmit --incremental false`, frontend `node --test`, and `git status --short`.


---

## Phase 11: Convergence — Sync UC-10 Profile Layout & UC-11 Schedule-Report Handoff

**Purpose**: Synchronize `002-tutor-profiles` Spec Kit, Backend, and Frontend with the approved profile and schedule flows (`UC-10` without duplicate **Xem lịch dạy** + approved prototype layout, and `UC-11` **Báo lịch học** handoff entry to `/bookings/[engagementId]/schedule-report` using existing `public.tutor_schedule_overview` columns).

- [X] T067 Update `src/specs/002-tutor-profiles/spec.md`, `contracts/tutor-api.yaml`, and `data-model.md` for `UC-10` layout/navigation (`FR-027b`) and `UC-11` `reportable_classes` + **Báo lịch học** handoff (`FR-037`).
- [X] T068 [P] Add `ReportableClassItem` and `reportable_classes` field on `TutorScheduleResponse` in `src/backend/schemas/tutor_profiles.py`.
- [X] T069 Compute `reportable_classes` in `project_schedule_rows()` (`src/backend/services/tutor_schedule.py`) enforcing active monitoring, non-cancelled status, `contact_released_at` presence, `schedule_report_id is None`, exclusion of `prepaid + fixed`, and deduplication by `engagement_id`, with unit tests in `src/backend/tests/test_tutor_schedule.py`.
- [X] T070 [P] Add `ReportableClassItem` and `reportable_classes` to `TutorScheduleResponse` in `src/frontend/src/lib/tutors/types.ts`.
- [X] T071 Remove duplicate **Xem lịch dạy** link from `src/frontend/src/components/tutors/TutorProfileWorkspace.tsx`, restore the approved `UC-10` two-column read-only profile layout (banner, left identity card with **Tạo CV bằng AI** → `/tutor/ai-cv`, stacked content cards, bottom verification quick links) and three-step profile editor (`Bước 1/3`..`Bước 3/3`) while preserving all mixed-save, recovery, and evidence logic.
- [X] T072 Add **Lịch dạy** banner with **Báo lịch học** handoff entry button (`data-feature-slot="schedule-report"`) and class-selection `Dialog` linking eligible classes to `/bookings/[engagementId]/schedule-report` in `src/frontend/src/components/tutors/TutorScheduleCalendar.tsx` while keeping calendar entries strictly read-only.
- [X] T073 Run full backend unittest suite, frontend `tsc --noEmit --incremental false`, frontend `node --test`, and `next build` to verify all checks pass.

---

## Phase 12: Review Fix — Neutral Status in Schedule-Report Dialog

**Purpose**: Avoid implying `Assigned` or full payment for reportable classes (e.g. postpaid after deposit) in the `UC-11` **Báo lịch học** dialog.

- [X] T074 Update `FR-037` in `src/specs/002-tutor-profiles/spec.md` to define reportable classes by released contact (not `Assigned`) and require neutral status text **Đã mở liên hệ · Cần báo lịch**.
- [X] T075 Replace the fixed **Đã nhận lớp · Đã xác nhận thanh toán · Đã mở liên hệ** label and dialog helper texts in `src/frontend/src/components/tutors/TutorScheduleCalendar.tsx` with neutral wording.
- [X] T076 Run frontend `tsc --noEmit --incremental false`, frontend `node --test`, and backend unittest suite.

---

## Phase 13: Convergence

**Purpose**: Close all remaining specification, database, backend, and frontend gaps for `UC-09.2` (Manage Tutor Suspension, Reinstatement, and **Hồ sơ đề xuất tạm ngưng** referral queue from `UC-22`), `UC-08` `2g` suspended status tracking, X5 confirmed-email moderation notifications (zero CCCD/private attachments), `UC-25` guard verification, `changed_fields` `"gender"` diff parity, `TutorPolicyDialog` sync, and UI/UX prototype parity on top of the 14 applied baseline migrations.

- [X] T077 Author additive SQL Migration #15 (`src/supabase/migrations/YYYYMMDDHHMMSS_tutor_suspension_management.sql` with timestamp > `20261204120000`, never modifying the 14 existing baseline migrations) adding suspension/reinstatement audit and optimistic-concurrency columns/constraints on `public.tutor_profiles` (`suspended_reason`, `suspended_at`, `suspended_by`, `reinstated_at`, `reinstated_by`, `reinstated_note`, `suspension_version`, `last_suspension_op_id`), creating `public.tutor_suspension_referrals` (`source_ticket_id uuid NOT NULL UNIQUE REFERENCES public.support_tickets(id) ON DELETE RESTRICT`, `tutor_profile_id uuid NOT NULL REFERENCES public.tutor_profiles(id) ON DELETE RESTRICT`, `account_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT`, `reason_summary` 10..1000 chars, `status IN ('pending','suspended','dismissed')`, `review_version`, `last_decision_op_id`) with Admin-only `SELECT` RLS (`public.is_current_user_admin()`), preserving `trg_tutor_profiles_sync_suspension`, adding `TUTOR_SUSPENDED` conflict guard in `approve_tutor_profile_revision`, and defining the 4 `SECURITY DEFINER` Admin RPCs (`create_tutor_suspension_referral`, `suspend_tutor_profile` atomically closing matching pending referrals, `dismiss_tutor_suspension_referral`, `reinstate_tutor_profile`) per `FR-020, FR-024, FR-026, FR-026b, FR-026c, FR-026d, Constitution II` (`missing`).
- [X] T078 [P] Update `src/supabase/migrations/README.md` (listing all 15 migrations in ascending timestamp order) and extend `src/supabase/tests/rls_x2_audit.test.mjs` with PGlite security and concurrency regression tests covering Admin-only `SELECT` on `tutor_suspension_referrals` (`0` rows for Tutor/Learner, lookup by `source_ticket_id` for Admin), non-admin rejection on all 4 Admin RPCs, `create_tutor_suspension_referral` (`201` / idempotent `pending` / `409` on suspended tutor or decided ticket), blank-reason rejection, stale `suspension_version`/`review_version` conflict, `dismiss_tutor_suspension_referral` keeping `verified`, `suspend_tutor_profile` closing pending referrals and blocking `UC-10`/revision approval while permitting `UC-07`, `reinstated_note` isolation from `public_tutors`, and `reinstate_tutor_profile` restoring `is_tutor = true` per `SC-008, Constitution II, Constitution VII` (`missing`).
- [X] T079 [P] Implement `resolve_confirmed_account_email(request, account_id)` (querying Supabase Auth Admin API via `privileged_client` and returning an email strictly when `email_confirmed_at IS NOT NULL`, never reading `tutor_applications.contact_email`) and add the 6 non-attachment Vietnamese templates (`tutor_application_approved`, `tutor_application_rejected`, `tutor_revision_approved`, `tutor_revision_rejected`, `tutor_profile_suspended`, `tutor_profile_reinstated`, excluding CCCD/credentials and internal `reinstated_note`) in `src/backend/services/notifications.py` per `FR-026e, SC-008, Constitution III` (`missing`).
- [X] T080 [P] Remove stale `"học phí mong muốn"` and private-only `"Giới tính"` copy in `src/frontend/src/components/tutors/TutorPolicyDialog.tsx`, aligning the in-app policy dialog with `docs/policies/tutor-application-policy.md` (immediate updates strictly formats/areas, approved optional gender public, and Tutor suspension/reinstatement rules) per `FR-027, FR-031, US4/Independent Test` (`contradicts`).
- [X] T081 [P] Add Pydantic v2 request/response schemas (`TutorVerificationStatus`, `TutorSuspensionState`, `TutorSuspensionReferralStatus`, `CreateSuspensionReferralRequest` validating `reason_summary` 10..1000 chars, `AdminDismissReferralRequest`, `TutorSuspensionReferralItem`, `AdminSuspensionReferralDetailResponse`, `AdminSuspendTutorRequest` with optional `referral_id`, `AdminReinstateTutorRequest`, `AdminTutorProfileSummary`, `AdminTutorProfileDetailResponse`, `AdminSuspensionDecisionResponse`) in `src/backend/schemas/tutor_profiles.py` per `FR-021, FR-026b, FR-026c, FR-026d, plan: Backend Phase` (`missing`).
- [X] T082 Implement Caller-JWT orchestration in `src/backend/services/tutor_profiles.py` for suspension referrals (`list_suspension_referrals` supporting `source_ticket_id`, `create_suspension_referral` returning `201` / `200 deduplicated: true` / `409`, `get_suspension_referral_detail`, `dismiss_suspension_referral`), tutor suspension/reinstatement (`get_admin_profile_detail`, `suspend_tutor_profile`, `reinstate_tutor_profile`), extended `get_admin_queue` (`status=suspended`, `kind=profile|referral`, returning `tutor_profiles` and `suspension_referrals`), extended `get_verification_status` (`UC-08` `2g` suspension state without leaking referrals) and `reconcile_operation_status` (`last_suspension_op_id`, `last_decision_op_id`), non-blocking X5 confirmed-email dispatch across `UC-09`/`UC-09.1`/`UC-09.2` (sending zero penalty email on referral dismissal), and adding `"gender"` (`proposed_gender != approved_gender`) to `changed_fields` in `get_admin_revision_detail` per `FR-018b, FR-021, FR-022, FR-026, FR-026b, FR-026c, FR-026d, FR-026e` (`partial`).
- [X] T083 Register the new Admin suspension and referral routes (`GET/POST /api/tutors/admin/suspension-referrals`, `GET /api/tutors/admin/suspension-referrals/{referral_id}`, `POST /api/tutors/admin/suspension-referrals/{referral_id}/dismiss`, `GET /api/tutors/admin/profiles/{profile_id}`, `POST /api/tutors/admin/profiles/{profile_id}/suspend`, `POST /api/tutors/admin/profiles/{profile_id}/reinstate`) strictly before the dynamic catch-all `GET /api/tutors/{profile_id}` route in `src/backend/routers/tutor_profiles.py` with `Cache-Control: private, no-store` per `FR-020, FR-021, FR-026b, FR-026c, FR-026d, plan: Backend Phase` (`missing`).
- [X] T084 Add backend pytest unit/contract tests in `src/backend/tests/test_tutor_profiles.py` (covering Admin RBAC, `POST /api/tutors/admin/suspension-referrals` `201`/`200 deduplicated: true`/`409`/`422`, `GET ?source_ticket_id=`, dismiss keeping `verified` with zero email, suspend blank-reason `422` / stale `409` / idempotent reconciliation / closing pending referral, reinstate keeping `reinstated_note` internal, `changed_fields` including `"gender"`, non-blocking X5 confirmed-email dispatch excluding unconfirmed emails and private attachments) and verify `UC-25` suspended-tutor `403` blocking in `src/backend/tests/test_tutor_cv.py` per `SC-008, Constitution VII` (`missing`).
- [X] T085 [P] Extend TypeScript domain types and typed API client functions (`getAdminSuspensionReferrals`, `getAdminSuspensionReferralDetail`, `dismissAdminSuspensionReferral`, `getAdminTutorProfileDetail`, `suspendAdminTutorProfile`, `reinstateAdminTutorProfile`, extended `AdminQueueResponse` & `VerificationStatusResponse`) in `src/frontend/src/lib/tutors/types.ts` and `src/frontend/src/lib/tutors/api.ts` per `FR-018b, FR-021, FR-026b, FR-026c, FR-026d` (`missing`).
- [X] T086 [P] Extend `src/frontend/src/components/tutors/StatusBadge.tsx` with semantic 14 px status pills for **Tạm ngưng** (`suspended`), **Chờ xem xét tạm ngưng**, **Đã tạm ngưng**, and **Không tạm ngưng** matching `shared-ui-ux-guidelines.md` tokens per `FR-017, FR-021` (`partial`).
- [X] T087 Update `src/frontend/src/components/tutors/AdminVerificationPortal.tsx` to render the **Hồ sơ đề xuất tạm ngưng** queue table alongside applications/revisions, read `?referralId=<id>` via `useSearchParams()` to open matching referral details directly, link source disputes to `/admin/disputes/<source_ticket_id>?kind=ticket`, provide **Tạm ngưng** status filter and Tutor profile list/detail, implement `560 px` accessible dialogs for **Tạm ngưng gia sư** (mandatory **Lý do tạm ngưng** with inline blank validation and `decision_operation_id` uncertain-outcome reconciliation), **Không tạm ngưng** (**Xác nhận không tạm ngưng** with optional internal note), and **Gỡ tạm ngưng** (optional internal **Ghi chú khôi phục**), and display the confirmed-email non-attachment notice per `FR-021, FR-026, FR-026b, FR-026c, FR-026d, FR-026e, US3/AC9-AC12` (`missing`).
- [X] T088 Update `src/frontend/src/components/tutors/VerificationStatusView.tsx` to implement `UC-08` Alternative Flow `2g` displaying the **Tạm ngưng** badge, hidden-profile / disabled Tutor Mode explanation, recorded **Lý do tạm ngưng**, acting Administrator, timestamp (`UTC+7`), confirmed-email delivery notice (without private attachments), and **Xem hồ sơ đã gửi** while never exposing internal suspension referrals or `reinstated_note` per `FR-018b, US2/AC8` (`missing`).
- [X] T089 Update `src/frontend/src/components/tutors/TutorProfileWorkspace.tsx` and `src/frontend/src/components/tutors/TutorScheduleCalendar.tsx` to withhold Tutor tools/mutations when suspended and display the clear Vietnamese **Tài khoản gia sư đang bị tạm ngưng** block linking to `/verification-status` while verifying approved **Giới tính** display/diff and zero desired-tuition inputs per `FR-018b, FR-027b, US4/AC8` (`missing`).
- [X] T090 Run complete automated verification suite: PGlite `node --test supabase/tests/rls_x2_audit.test.mjs supabase/tests/tutor_credential_storage_guard.test.mjs` (from `src/`), backend `python -m pytest tests/test_tutor_profiles.py tests/test_tutor_cv.py tests/test_tutor_schedule.py -q` (from `src/backend/`), and frontend `npx tsc --noEmit --incremental false`, `node --test src/lib/tutors/__tests__/*.test.ts`, and `npm run build` (from `src/frontend/`) per `SC-007, SC-008, Constitution VII` (`missing`).
- [X] T091 Perform UI/UX prototype parity and accessibility verification across `/admin?view=verification`, `/admin?view=verification&referralId=<id>`, `/verification-status`, `/tutor/profile`, and `/tutors/schedule` at `390 px`, `768 px`, `1,024 px`, and `1,440 px` (verifying zero horizontal overflow, >= 44 x 44 px mobile touch targets, keyboard Tab/Escape focus trap and focus return in `560 px` dialogs, `prefers-reduced-motion: reduce`, Bridge Sans 400/700, zero UC IDs/repo identifiers, and exact Vietnamese copy matching `prototype-tutor-profile-academic-verification-and-schedule.html`) per `SC-007, plan: Verification Plan` (`missing`).

---

## Phase 14: PA5 Flexible Two-Tier Tutor Self-Profile, Multi-Experience & Inline Credential Gallery (UC-10)

**Purpose**: Partition `UC-10` into immediate self-managed teaching updates (Step 1: visibility, formats, 17 HCMC districts, optional gender, subjects with custom chips, grades, 1–5 multi-entry experience milestones dual-synced to legacy summary fields, bio, methods, strengths) vs Admin-moderated identity/portrait/academic/credential updates (Step 2: `moderated_only` revisions for `3:4` `tutor_avatar_url`, private `declared_full_name`, `applicant_group`, `institution`, `academic_details`, and credentials including `'teaching_proof'`), render compact private rows with modal preview in View Mode Card 5 and inline short-lived signed-URL image thumbnails + PDF document tiles in Step 2, and align Admin revision comparison and policies.

- [X] T092 Create additive Migration `#28` (`src/supabase/migrations/20261216120000_flexible_tutor_profile_and_multi_experience.sql`) adding `declared_full_name`, `approved_experience_items`, `'teaching_proof'` credential category, `moderated_only` revision flag, `SECURITY DEFINER` `save_tutor_profile_changes` with revoked direct `approved_*` grants, and `moderated_only` approval branch in `approve_tutor_profile_revision`; update `src/supabase/migrations/README.md`, `src/supabase/tests/rls_x2_audit.test.mjs`, and add `src/supabase/tests/pa5_migration_28.test.mjs`.
- [X] T093 [P] Update FastAPI schemas (`src/backend/schemas/tutor_profiles.py`) and services (`src/backend/services/tutor_profiles.py`) with `ExperienceItem`, `sync_legacy_experience_from_items`, `'teaching_proof'`, immediate Step 1 validation/payload routing, `moderated_only` Step 2 revisions, and expanded self-profile identity/credential responses; add unit tests in `src/backend/tests/test_tutor_profiles.py`.
- [X] T094 [P] Update `src/frontend/src/lib/tutors/types.ts` (17 HCMC `COMMON_TEACHING_AREAS`, `teaching_proof`, `COMMON_TUTOR_INSTITUTIONS`, `ExperienceItem`, `resolveProfileExperienceItems`, `formatFileSizeBytes`) and `src/frontend/src/lib/tutors/__tests__/validation.test.mts`.
- [X] T095 Redesign `src/frontend/src/components/tutors/TutorProfileWorkspace.tsx` (5-card View Mode + private left rail, single edit button, zero contact-admin copy, 3-step wizard with inline per-field publication markers, removable custom subject chips, 1–5 experience milestones, compact View Mode Card 5 private rows + modal preview, and Step 2 inline signed-URL credential image thumbnails & PDF tiles), update `AdminVerificationPortal.tsx` and `TutorPolicyDialog.tsx`, and add Vitest coverage in `src/frontend/src/components/tutors/__tests__/TutorProfileWorkspace.test.tsx`.
- [X] T096 Synchronize documentation (`vision_document.md`, `use_case_model.md`, `tutor-profile-academic-verification-and-schedule-specifications.md`, `tutor-application-policy.md`, PA4-to-PA5 changelogs, and `src/specs/002-tutor-profiles/*`) without modifying `docs/analysis-and-design/architecture/**`.

---

## Phase 15: Post-Review Hardening & Cross-Artifact Convergence

**Purpose**: Close all review findings across Migration `#28`, FastAPI schemas/services, public policy catalogue, Frontend UX/privacy/a11y (`TutorProfileWorkspace`, `VerificationStatusView`, `AdminVerificationPortal`, `PublicTutorDetail`, `TutorPolicyDialog`, `types.ts`), and Spec Kit / documentation parity.

- [X] T097 Harden Migration `#28` (`src/supabase/migrations/20261216120000_flexible_tutor_profile_and_multi_experience.sql`) with `is_valid_tutor_experience_items()`, non-empty/length-bounded backfill & self-healing repair, `sync_tutor_profile_avatar_from_application()` `has_experience = false` reset, revoked direct `authenticated` `UPDATE` grants on `approved_*` columns and `moderated_only`, `SECURITY DEFINER` `save_tutor_profile_changes` with strict JSON validation & server-computed `moderated_only`, aligned `tutor_profiles -> tutor_profile_revisions` `FOR UPDATE` lock order in `approve_tutor_profile_revision`, updated `src/supabase/migrations/README.md`, and expanded PGlite coverage in `src/supabase/tests/pa5_migration_28.test.mjs` and `src/supabase/tests/rls_x2_audit.test.mjs`.
- [X] T098 [P] Harden Backend schemas & services (`src/backend/schemas/tutor_profiles.py`, `src/backend/services/tutor_profiles.py`, `src/backend/services/tutor_cv.py`): separate read-resilient `ExperienceItemRecord` from strict input `ExperienceItem`, derive `moderated_only` strictly on server, fix `sync_legacy_experience_from_items` + `build_tutor_cv_card` bullet formatting, populate `AdminTutorProfileSummary` `declared_full_name` & `approved_experience_items`, remove `limit=25` and fail closed (`503`) in `get_my_tutor_profile`, validate whitespace/no-op saves (`422`), and add regression tests in `src/backend/tests/test_tutor_profiles.py`.
- [X] T099 [P] Synchronize `docs/policies/learner-public-policy-catalogue.md` and `src/backend/data/learner-public-policy-catalogue.md` byte-for-byte with `PA5-VIS-07` / `PA5-POL-CAT-02`, resolve onboarding vs self-management contradictions in `docs/policies/tutor-application-policy.md`, and maintain PA5 changelogs (`changes-learner-public-policy-catalogue-pa5.md`, `changes-tutor-application-policy-pa5.md`, `use_case_model.md`, `tutor-profile-academic-verification-and-schedule-specifications.md`, `prototype-tutor-self-profile-preview.html`).
- [X] T100 Harden `src/frontend/src/components/tutors/TutorProfileWorkspace.tsx` and `src/frontend/src/lib/tutors/types.ts` (signed-URL TTL eviction, retry & `onError` refresh without loading-skeleton deadlock, full cross-account PII reset & stale-request guards, `URL.revokeObjectURL` lifecycle cleanup, staged-file `sessionStorage` recovery & no-op cleanup, Step 3 pill validation redirect to Step 2, sparse `reviewed_changes` without client `moderated_only`, upload busy locks, Learner-mode exit guard, confirmed silent pending-file deactivation, `COMMON_TUTOR_INSTITUTIONS` deduplication + `"ĐH Sư phạm TP.HCM"`, `formatFileSizeBytes` `"Chưa rõ"` fallback, `beforeunload`, `<dl>/<dd>` semantics, `maxLength`, and avatar `onError`).
- [X] T101 [P] Update `src/frontend/src/components/tutors/VerificationStatusView.tsx` (`moderated_only` receipt fields & privacy copy), `src/frontend/src/components/tutors/AdminVerificationPortal.tsx` (`Hiện đang áp dụng` header, `changed_fields` highlights, `moderated_only` queue/approve copy without claiming CCCD is public), `src/frontend/src/components/tutors/PublicTutorDetail.tsx` (`whitespace-pre-line` multi-experience rendering), `src/frontend/src/components/tutors/TutorPolicyDialog.tsx`, and expand `src/frontend/src/components/tutors/__tests__/TutorProfileWorkspace.test.tsx` and `src/frontend/src/lib/tutors/__tests__/validation.test.mts`.
- [X] T102 Execute all 5 PGlite suites, backend `unittest`, frontend `tsc`, Node unit tests, Vitest component suite, and UI design detector checks with zero failures.
