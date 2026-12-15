# Phase 0 Research & Architectural Decisions: Tutor Onboarding, Verification & Read-Only Schedule

**Feature Directory**: `specs/002-tutor-profiles`  
**Branch**: `feat/tutor-onboarding-academic-verify-schedule`  
**Date**: 2026-11-27  
**Author**: Nguyễn Trần Trọng Nhân · **Reviewer**: Nguyễn Thúy Hiền · **Editor**: Nguyễn Trần Trọng Nhân  

---

## R-01: Zero Service-Role Key Architecture & Pure User-JWT RLS Enforcement

- **Decision**: Keep the FastAPI backend strictly free of `SUPABASE_SERVICE_ROLE_KEY`. All PostgREST, RPC, and Storage requests forward the caller's verified Supabase JWT (`Authorization: Bearer <access_token>`) alongside the publishable/anon `apikey` via `request.app.state.supabase`, matching `src/backend/main.py` and `src/backend/routers/auth.py`.
- **Rationale**:
  - `src/backend/.env.example` explicitly documents: *"Backend enforces RLS via user JWT + publishable/anon key only (no service-role key is used)."*
  - All 4 Admin RPCs (`approve_tutor_application`, `approve_tutor_profile_revision`, `reject_tutor_application`, `reject_tutor_profile_revision`) are already `SECURITY DEFINER` granted to `authenticated` and enforce `auth.uid()` + `profiles.is_admin = true` internally.
  - Private bucket `tutor-credentials` already grants `SELECT` to both owners (`name like auth.uid() || '/%'`) and Admins (`profiles.is_admin = true`), allowing short-lived signed preview URLs (`POST /storage/v1/object/sign/tutor-credentials/{path}`) directly under caller JWT without service-role elevation.
- **Alternatives Considered**:
  - Introducing `SUPABASE_SERVICE_ROLE_KEY` into FastAPI to bypass RLS for admin operations or X2 pending-file deletion. Rejected because it breaks the repository's defense-in-depth security contract and increases secret-leakage blast radius (Constitution Principle III).

---

## R-02: Handling the X2 Pending Credential Policy Gap & ACID Atomicity

- **Decision**: Introduce one minimal, purely additive SQL migration (`src/supabase/migrations/20261127090000_tutor_workflow_helpers_and_x2_policies.sql`) without touching any of the 6 merged X1 migrations or recreating any X1 tables. The additive migration provides:
  1. **X2 Pending Credential Policies**:
     - `GRANT UPDATE (is_active) ON public.tutor_credentials TO authenticated` + RLS policy allowing owners to set `is_active = false` ONLY on rows belonging to their own `pending` application or `pending` profile revision.
     - Storage `DELETE` policy on `storage.objects` for `bucket_id = 'tutor-credentials'` restricted to the caller's own prefix (`name like (select auth.uid())::text || '/%'`) for removing unsubmitted drafts or replaced pending files.
  2. **Three `SECURITY INVOKER` Transactional Helper RPCs** (running strictly under the caller's RLS and column grants):
     - `public.submit_tutor_application(...)`: atomically inserts `tutor_applications` (`status = 'pending'`) and all associated `tutor_credentials` rows in one transaction, with idempotent lookup on `(account_id, client_submission_id)`.
     - `public.save_tutor_profile_changes(...)`: atomically executes UC-10 immediate-only, reviewed-only, or mixed saves (updating `tutor_profiles` immediate columns and upserting the single `pending` `tutor_profile_revisions` row if any reviewed field changed) so a failed validation/constraint rolls back both.
     - `public.supplement_tutor_revision_credentials(...)`: atomically inserts new `tutor_credentials` rows (`category = 'new_subject_proof'` or replacement categories) on an owner's `pending` revision and touches `tutor_profile_revisions.updated_at` so `trg_tutor_profile_revision_bump_version` increments `review_version` in the same transaction, guarded by `upload_operation_id` idempotency.
- **Rationale**:
  - Satisfies UC-07 postcondition (*no partial application enters the review queue*), UC-10 mixed-save atomicity (*"A failed save changes neither"*), and UC-10 evidence supplementation (*"The supplement updates the revision version and becomes available to Admin under UC-09"*).
  - Using `SECURITY INVOKER` preserves 100% of X1 RLS policies and column grants with zero privilege escalation.
- **Alternatives Considered**:
  - Sequential multi-call PostgREST inserts/patches from FastAPI. Rejected because a failure on step 2 (e.g., credential insert or revision upsert) leaves partial writes violating UC-07 and UC-10 atomicity requirements.
  - Editing `20261126090000_create_tutor_foundation.sql` in place. Rejected because X1 is already merged and applied to Supabase dev (`tutorbridge-pa3-dev`); modifying historical migrations breaks migration replay parity.

---

## R-03: Credential Upload Lifecycle & Rejected-Application Resubmission

- **Decision**:
  - Use a two-step validated upload flow through FastAPI (`POST /api/tutors/credentials/upload`) rather than direct browser-to-Storage uploads:
    1. FastAPI validates `CurrentAccount`, checks actual byte length (`1 <= size <= 10_485_760`), sniffs file magic bytes (`%PDF-`, PNG signature, JPEG SOI/EOI) to confirm readable PDF/PNG/JPEG, computes SHA-256 checksum, and uploads to Supabase Storage under `{account_id}/staging/{upload_operation_id}/{category}/{uuid}.{ext}` using the caller's JWT.
    2. On Step 5 submission (`POST /api/tutors/applications`) or credential update (`POST /api/tutors/profile/save` / `POST /api/tutors/revisions/current/credentials`), FastAPI verifies every submitted `storage_path` belongs to `{account_id}/` and matches the active applicant group's mandatory categories before invoking the transactional RPC.
  - When a rejected applicant resubmits (`UC-07`), the system inserts a **new** `pending` `tutor_applications` row (keeping the rejected row immutable for audit history, enabled by X1's partial unique index `tutor_applications_one_pending_per_account where status = 'pending'`). Because `tutor_credentials.storage_path` is `UNIQUE`, any unchanged file retained from the rejected application is server-side copied in Supabase Storage to a fresh object path under `{account_id}/resubmit/{new_op_id}/...` before attaching to the new application.
- **Rationale**:
  - Enforces NFR-10, Constitution Principle I (backend validates business rules & file readability), and X1's `UNIQUE(storage_path)` constraint without mutating historical rejected evidence.
- **Alternatives Considered**:
  - Direct browser upload via `@supabase/supabase-js`. Rejected because client-side MIME checks can be spoofed and cannot guarantee magic-byte readability validation or consistent error mapping before entering staging.

---

## R-04: CORS Method Alignment & Router Integration in `main.py`

- **Decision**: Design all `/api/tutors/*` endpoints using exclusively `GET`, `POST`, and `PATCH` HTTP verbs (e.g., `PATCH /api/tutors/credentials/{credential_id}/deactivate` rather than `DELETE`), and mount `tutor_profiles_router` via a minimal 2-line addition in `src/backend/main.py` (`from routers.tutor_profiles import router as tutor_profiles_router` + `app.include_router(tutor_profiles_router)`).
- **Rationale**:
  - `src/backend/main.py` configures `allow_methods=["GET", "PATCH", "POST", "OPTIONS"]`. Staying within these verbs avoids altering shared CORS policy while keeping all endpoints RESTful and explicit.
- **Alternatives Considered**:
  - Adding `DELETE`/`PUT` to `main.py` CORS middleware. Unnecessary since soft deactivation (`is_active = false`) and resource creation/update map cleanly to `PATCH` and `POST`.

---

## R-05: Frontend Route Wiring Without Touching Shared Shell Files

- **Decision**:
  - Keep all core Tutor pages and modules inside Tutor-owned directories:
    - Pages: `src/frontend/src/app/tutors/page.tsx` (public directory), `src/frontend/src/app/tutors/[id]/page.tsx` (public detail), `src/frontend/src/app/tutors/register/page.tsx` (UC-07/UC-07.1 5-step onboarding), `src/frontend/src/app/tutors/schedule/page.tsx` (UC-11 read-only calendar).
    - Components & logic: `src/frontend/src/components/tutors/*`, `src/frontend/src/lib/tutors/*`.
  - Wire existing shared `Header.tsx` & `navigation.ts` destinations directly into Tutor components via thin route wrappers:
    - `src/frontend/src/app/tutor/profile/page.tsx` → renders Tutor Profile (`UC-10`) for verified tutors (or onboarding/status CTA for unverified users).
    - `src/frontend/src/app/verification-status/page.tsx` → renders Verification Status (`UC-08`).
    - `src/frontend/src/app/admin/page.tsx` → replaces the blank placeholder comment (`/* Nội dung phân hệ Admin để trống, chờ đồng đội tích hợp */`) with a query-param view switcher (`view=verification` default renders `UC-09 / UC-09.1` Admin Verification Queue; `view=transactions` and `view=disputes` preserve clean empty placeholder shells for teammates).
  - Leave `Header.tsx`, `navigation.ts`, `layout.tsx`, `AuthContext.tsx`, `middleware.ts`, and `src/frontend/src/app/bookings/` completely untouched.
- **Rationale**:
  - Matches user confirmation ("nối thẳng vào component Tutor") and `AGENTS.md` §1 module ownership rules so zero merge conflicts occur with Auth, Tuition, or Insurance PRs.
- **Alternatives Considered**:
  - Editing `Header.tsx` / `navigation.ts` to change hrefs to `/tutors/*`. Rejected to avoid modifying Auth-owned shared navigation files.

---

## R-06: Uncertain-Outcome Reconciliation Protocol (UC-07 3c, UC-09 3d, UC-10 3c)

- **Decision**:
  - Every mutating action (application submit, profile save, credential supplement, admin approve/reject) generates a client-side UUID `operation_id` persisted in `sessionStorage` keyed by `(account_id, flow_type)` alongside the safe non-secret draft metadata.
  - On network error / timeout / 5xx uncertain outcome:
    - UI enters the explicit **Chưa xác định được kết quả** state, disables blind resubmit, and exposes **Kiểm tra trạng thái** calling `GET /api/tutors/operations/{operation_id}`.
    - Backend queries the matching idempotency column (`client_submission_id`, `last_immediate_save_op_id`, `last_operation_id`, `upload_operation_id`, or `decision_operation_id`) under caller RLS and returns `{ state: "recorded" | "not_found", resource_type, resource_id, summary }`.
    - `recorded` → opens the confirmed record and clears recovery key; `not_found` → unlocks explicit retry reusing the same `operation_id`; lookup failure → remains unresolved and keeps retry blocked.
  - Signing out (detected via `useAuth()` user/account transition to `null` or different `account_id`) immediately clears all in-memory drafts, object URLs, and `sessionStorage` recovery keys.
- **Rationale**:
  - Directly implements the shared uncertain-outcome requirements and sign-out hygiene in `tutor-profile-academic-verification-and-schedule-specifications.md`.

---

## R-07: Deterministic UC-11 Schedule Projection & Minute-Level Overlap Algorithm

- **Decision**:
  - Implement a pure, stateless schedule projection & interval-splitting engine in Python (`src/backend/services/tutor_schedule.py`) for authoritative backend responses and mirror the pure overlap splitter in TypeScript (`src/frontend/src/lib/tutors/scheduleOverlap.ts`) so switching the **Đối chiếu giờ rảnh** dropdown overlays availability instantly without redundant round trips.
  - Timezone fixed to `Asia/Ho_Chi_Minh` (`ZoneInfo("Asia/Ho_Chi_Minh")` / UTC+7).
  - Monitoring window per engagement: `[official_start_date, official_start_date + 29 days]` (30 inclusive calendar days). Sessions are never projected past `official_start_date + 29 days`.
  - Overlap rule: on each `YYYY-MM-DD`, convert `HH:MM` to integer minutes `[start, end)`. Conflict exists iff `max(a.start, b.start) < min(a.end, b.end)`. Cancelled lessons (`engagement_status == 'cancelled'`) are rendered as cancelled but excluded from the conflict-blocking interval set. Availability windows are split at all sorted boundary points of intersecting active lessons into exact contiguous `free` and `conflict` segments naming all conflicting classes.
- **Rationale**:
  - Guarantees deterministic, 100%-unit-testable interval math matching every UC-11 acceptance scenario (partial overlap, multi-lesson split, endpoint touch non-conflict, cancelled lesson non-blocking, recorded-vs-recorded overlap).
