# Contracts Overview: Tuition Request & Tutor Search (`005-tuition-request-search`)

This directory specifies the target API and UI contracts for `UC-12` through `UC-16`:
- [tuition-api.json](./tuition-api.json) — OpenAPI-aligned REST contract & JSON Schemas for FastAPI (`src/backend/`).
- [frontend-routes-and-ui.md](./frontend-routes-and-ui.md) — Route mapping, shared UI guidelines integration, display rules, and PR #68 coordination.

---

## 1. Real Database & Contract Status (`public.public_tutors`)

| Capability | `origin/main` (`eae10c3`) | Unmerged PR #68 (`eced9d5`) | Contract Rule in This Feature |
|---|---|---|---|
| Public profile basics (`profile_id`, `account_id`, subjects, areas, `hourly_rate_vnd`) | Present | Present (extended with academic/verification display fields) | Use `profile_id` for `/tutors/{profile_id}`; use `account_id` for tuition ownership/applications. |
| Public `gender` (`approved_gender`) | **Missing** | **Present** via Migration #9 (`20261129100000_tutor_workflow_helpers_gender_and_guard.sql`: `public.public_tutors.approved_gender`) | Never query private `tutor_applications.gender`. Expose nullable `approved_gender` in contract; return/render neutral state until PR #68 merges. |
| Public per-session rate (`Học phí/buổi`) & session duration (`Thời lượng/buổi`) | **Missing** (`hourly_rate_vnd` only) | **Missing** (`hourly_rate_vnd` only; note unmerged `origin/docs/pa4-tutor-spec-remove-rate-gencv` proposes removing Tutor rates entirely) | **F1 — Anh Võ confirmed keeping `Học phí/buổi` kèm `Thời lượng/buổi`; awaiting cross-module contract confirmation from Nhân/DB owner**. API/UI define optional nullable `session_rate_vnd`, `session_minutes`, and `rate_unit`; never convert or re-label `hourly_rate_vnd` as `₫/buổi`. |
| Verified ratings / reviews | **Missing** | **Missing** | Out of scope (`UC-23`). Never synthesize scores/review counts. |

---

## 2. Unit Non-Conversion & Non-Mixing Contract (`Q3: A`)

1. **New writes & application rate-unit matching (`Q3: A` & confirmed `F6`)**:
   - `POST /api/requests` validates and persists `price_unit = "session"` via `publish_tuition_request`.
   - `POST /api/classes/{request_id}/apply` enforces that any `proposed_rate_unit` matches the target class's stored `price_unit`: `'session'` classes MUST receive `proposed_rate_unit = "session"`, and pre-existing legacy `'hour'` classes (`status = 'available'`) MUST receive `proposed_rate_unit = "hour"` (rejected with `422` if mismatched). Legacy `'hour'` classes are NOT silently converted or closed automatically.
2. **Legacy `'hour'` data stays `'hour'`**:
   - Read responses for historical `tuition_requests`, `class_applications`, and `public_tutors.hourly_rate_vnd` return stored units faithfully without math conversion.
3. **Strict Public vs Private Field Separation (`F2`, `F8`)**:
   - `PublicClassSummary` and `PublicClassDetail` (`/api/classes`, `/api/classes/{request_id}`) enforce `additionalProperties: false` over ONLY public fields (`id`, `title`, `subject`, `additional_subjects`, `grade`, `learning_mode`, `public_street`, `district`, `public_area`, `schedule_type`, `sessions_per_week`, `session_minutes`, `budget`, `price_unit`, `four_week_estimate_vnd`, `status`, `created_at`, `student_information`, `tutor_requirements`, `student_notes`, `schedule_slots`).
   - Owner-private fields (`user_id`, `publication_key`, `full_address`, `closure_reason`, `closed_at`) appear strictly in `OwnedTuitionRequest` (`/api/requests/*`) under owner auth + RLS (`owns_tuition_request`).
4. **Strict Tutor Search Filtering & Sorting (`UC-12`)**:
   - Filter parameters `min_session_rate_vnd` and `max_session_rate_vnd` inspect ONLY `session_rate_vnd` (where public per-session pricing exists; currently `[BLOCKED]` per Section 1).
   - Profiles having only `hourly_rate_vnd` (`session_rate_vnd == null`) **MUST NOT match** any `Học phí/buổi` filter and **MUST NOT be mixed** into `session_rate_asc` / `session_rate_desc` price sorting.

---

## 3. Uniform Duration & 4-Week Estimate Contract (`Q1: B`, `Q2: B`)

- **`session_minutes` required for both modes**:
  - For `schedule_mode = "fixed"`, FastAPI validates that every slot satisfies `(end_time - start_time) == session_minutes`. (Closes Gap 1 where `validate_tuition_schedule(p_request)` only checks `n = sessions_per_week`.)
  - For `schedule_mode = "flexible"`, FastAPI validates `session_minutes > 0` and delegates capacity checking to `validate_tuition_schedule(p_request)`.
- **`four_week_estimate_vnd`**:
  - Calculated as `budget * sessions_per_week * 4` when `price_unit = "session"` (matching `tuition_monthly_estimate(p_request)`).
  - Applies identically to `fixed` (count of official slots) and `flexible` (intended `sessions_per_week`, never selectable window count).

---

## 4. Coordination with PR #68 & Defense-in-Depth Security

- **PR #68 Route/API Overlap & Proposed Coordination (NOT yet confirmed by Nhân)**: PR #68 (`origin/feat/tutor-onboarding-academic-verify-schedule` at `eced9d5`, unmerged) defines `GET /api/tutors` and `GET /api/tutors/{profile_id}` in `src/backend/routers/tutor_profiles.py` (with `src/backend/schemas/tutor_profiles.py`, `src/backend/services/tutor_profiles.py`, mounted in `src/backend/main.py`) plus frontend `src/frontend/src/app/tutors/page.tsx`, `src/frontend/src/app/tutors/[id]/page.tsx`, `PublicTutorDirectory.tsx`, `PublicTutorDetail.tsx`, `src/frontend/src/lib/tutors/api.ts`, and `src/frontend/src/lib/tutors/types.ts`. Anh Võ proposes that Nhân keeps Tutor data/onboarding/review (`UC-07`–`UC-10`) while Anh Võ inherits & extends this `/tutors` set for search/prototype UI using **one** shared codebase — **pending Nhân's confirmation** on: (1) public `session_rate_vnd` + `session_minutes`, (2) `approved_gender`, and (3) edit authorization on those shared files (including fixing nested `<main>` tags). Keep auth strictly forwarded via user Bearer JWT + `httpx.AsyncClient` against Supabase RLS (zero `service_role`).
- **CORS Methods on FastAPI (`src/backend/main.py`)**: `origin/main` currently configures `allow_methods=["GET", "PATCH", "POST", "OPTIONS"]`; implementing `DELETE /api/applications/{application_id}` requires adding `"DELETE"` to `allow_methods`.
- **Explicit `'session'` RPC parameters**: Backend explicitly supplies `'session'` to Supabase inserts/RPC calls (`publish_tuition_request`) so SQL `default 'hour'` fallbacks are never triggered.

---

## 5. Schedule & Handoff Ownership Matrix (Tuition vs External Modules)

| Capability | Owner | Boundary & Contract Rule in This Feature |
|---|---|---|
| **Official learning schedule entry in request creation (`UC-14`, `/requests/new`)** | **Anh Võ (Tuition)** | Owned here (`fixed`/`flexible` >= 1 day/week, uniform `session_minutes`, zero trial-slot selection). |
| **Schedule reporting for accepted/selected classes (`UC-17a` *Thông báo lịch học* — flows, forms, APIs, `/bookings/[engagementId]/schedule-report`)** | **Nguyễn Thúy Hiền** | **Owned externally by Hiền.** Tuition MUST NOT recreate or modify `UC-17a` forms/APIs; Tuition only (1) displays application status, (2) provides a handoff point to Hiền's reporting module when eligible under Hiền's contract (`engagement_id` / selected readiness), and (3) reads externally persisted status (`in_trial`, `trial_scheduled`, `assigned`, `engagement_status`) to refresh UI. |
| **Viewing Tutor teaching calendar (`UC-11`, `Lịch dạy` `/tutors/schedule`)** | **Nguyễn Trần Trọng Nhân** | **Owned externally by Nhân.** Preserved untouched on Tutor navigation; out of Tuition scope. |
