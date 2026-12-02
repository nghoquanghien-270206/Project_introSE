# Contracts Overview: Tuition Request & Tutor Search (`005-tuition-request-search`)

This directory specifies the target API and UI contracts for `UC-12` through `UC-16`:
- [tuition-api.json](./tuition-api.json) — OpenAPI-aligned REST contract & JSON Schemas for FastAPI (`src/backend/`).
- [frontend-routes-and-ui.md](./frontend-routes-and-ui.md) — Route mapping, shared UI guidelines integration, display rules, and PR #68 coordination.

---

## 1. Real Database & Contract Status (`public.public_tutors` at `origin/main` `77d486e`)

| Capability | `origin/main` (`77d486e`) Status | Contract Rule in This Feature (`2026-12-02` Decision) |
|---|---|---|
| Public profile basics (`profile_id`, `account_id`, subjects, grade levels, areas, school) | **Present** (`public.public_tutors`) | Use `profile_id` for `/tutors/{profile_id}`; use `account_id` for tuition ownership/applications. |
| Public `gender` (`approved_gender`) | **Present** (`20261129100000_tutor_workflow_helpers_gender_and_guard.sql`) | Never query private `tutor_applications.gender`. Expose nullable `approved_gender`; display neutral label when null or `prefer_not_to_say`. |
| Tutor rate / pricing duration on `public_tutors` (`UC-12`/`UC-13`) | **Removed** (`20261130100000_deprecate_tutor_desired_hourly_rate.sql` dropped `hourly_rate_vnd`) | **`F1` Superseded (`2026-12-02`):** Dropped Tutor price filter/sort requirement in `UC-12`/`UC-13`. Do **NOT** re-add pricing or pricing duration into `public_tutors` or fabricate rates. |
| Verified ratings / reviews | **Missing** | Out of scope (`UC-23`). Never synthesize scores/review counts; show honest unrated state. |

---

## 2. Unit Non-Conversion & Non-Mixing Contract (`Q3: A` & `F6`)

1. **New writes & application rate-unit matching (`Q3: A` & confirmed `F6`)**:
   - `POST /api/requests` validates and persists `price_unit = "session"` via `publish_tuition_request`.
   - `POST /api/classes/{request_id}/apply` enforces that any `proposed_rate_unit` matches the target class's stored `price_unit`: `'session'` classes MUST receive `proposed_rate_unit = "session"`, and pre-existing legacy `'hour'` classes (`status = 'available'`) MUST receive `proposed_rate_unit = "hour"` (rejected with `422` if mismatched). Legacy `'hour'` classes are NOT silently converted or closed automatically.
2. **Legacy `'hour'` data stays `'hour'`**:
   - Read responses for historical `tuition_requests` and `class_applications` return their stored units (`'hour'` / `₫/giờ` or `'session'` / `₫/buổi`) faithfully without math conversion or unit mixing when filtering `/api/classes`.
3. **Strict Public vs Private Field Separation (`F2`, `F8`)**:
   - `PublicClassSummary` and `PublicClassDetail` (`/api/classes`, `/api/classes/{request_id}`) enforce `additionalProperties: false` over ONLY public fields (`id`, `title`, `subject`, `additional_subjects`, `grade`, `learning_mode`, `public_street`, `district`, `public_area`, `schedule_type`, `sessions_per_week`, `session_minutes`, `budget`, `price_unit`, `four_week_estimate_vnd`, `status`, `created_at`, `student_information`, `tutor_requirements`, `student_notes`, `schedule_slots`).
   - Owner-private fields (`user_id`, `publication_key`, `full_address`, `closure_reason`, `closed_at`) appear strictly in `OwnedTuitionRequest` (`/api/requests/*`) under owner auth + RLS (`owns_tuition_request`).
4. **Rate-Free Tutor Search (`UC-12` — `2026-12-02` Closure)**:
   - Unimplemented Tutor rate query parameters (`min_session_rate_vnd`, `max_session_rate_vnd`, `sort=session_rate_asc/desc`) have been removed from `tuition-api.json` following the decision to drop Tutor price filtering/sorting from `UC-12`/`UC-13`.

---

## 3. Uniform Duration & 4-Week Estimate Contract (`Q1: B`, `Q2: B`)

- **`session_minutes` required for both modes**:
  - For `schedule_mode = "fixed"`, FastAPI validates that every slot satisfies `(end_time - start_time) == session_minutes`. (Closes Gap 1 where `validate_tuition_schedule(p_request)` only checks `n = sessions_per_week`.)
  - For `schedule_mode = "flexible"`, FastAPI validates `session_minutes > 0` and delegates capacity checking to `validate_tuition_schedule(p_request)`.
- **`four_week_estimate_vnd`**:
  - Calculated as `budget * sessions_per_week * 4` when `price_unit = "session"` (matching `tuition_monthly_estimate(p_request)`).
  - Applies identically to `fixed` (count of official slots) and `flexible` (intended `sessions_per_week`, never selectable window count).

---

## 4. Inherited `main` Codebase, DB Owner Boundary & Security

- **Inherited `/tutors` & CORS (`origin/main` `77d486e` merged into PR #84)**: PR #68 (`src/backend/routers/tutor_profiles.py`, `schemas/tutor_profiles.py`, `services/tutor_profiles.py`, `app/tutors/page.tsx`, `app/tutors/[id]/page.tsx`, `PublicTutorDirectory.tsx`, `PublicTutorDetail.tsx`, `lib/tutors/*`) is merged on `origin/main` and extended directly in PR #84 (fixing nested `<main>`, adding `school`, 14-enum `grade_level`, shared `subject`/`teaching_area` alias normalization, `limit=10`, URL/scroll sync, Candidate Queue return context) without creating competing pages/APIs or touching `UC-11` `/tutors/schedule`. `"DELETE"` is enabled in `src/backend/main.py` CORS `allow_methods`. Keep auth strictly forwarded via user Bearer JWT + `httpx.AsyncClient` against Supabase RLS (`services/supabase_proxy.py`, zero `service_role`).
- **Pending Additive DB Hardening PR (`Nguyễn Hồ Quang Hiển` — Confirmed Approach, PR NOT Yet Provided)**: DB owner confirmed the planned fix for a separate additive migration PR (not yet submitted/implemented): (a) column `DEFAULT 'session'` AND `publish_tuition_request` fallback changed to `coalesce(nullif(trim(p_details->>'price_unit'), ''), 'session')` with missing-unit test coverage, (b) `fixed` uniform slot duration & `session_minutes IS NOT NULL`, and (c) `guard_tuition_application` rate-unit parity (`F6`), while preserving legacy `'hour'` records untouched. Do NOT author a competing migration in this PR.

---

## 5. Schedule & Handoff Ownership Matrix (Tuition vs External Modules)

| Capability | Owner | Boundary & Contract Rule in This Feature |
|---|---|---|
| **Official learning schedule entry in request creation (`UC-14`, `/requests/new`)** | **Anh Võ (Tuition)** | Owned here (`fixed`/`flexible` >= 1 day/week, uniform `session_minutes`, zero trial-slot selection). |
| **Schedule reporting for accepted/selected classes (`UC-17a` *Thông báo lịch học* — flows, forms, APIs, `/bookings/[engagementId]/schedule-report`)** | **Nguyễn Thúy Hiền** | **Owned externally by Hiền.** Tuition MUST NOT recreate or modify `UC-17a` forms/APIs; Tuition only (1) displays application status, (2) provides a handoff point to Hiền's reporting module when eligible under Hiền's contract (`engagement_id` / selected readiness), and (3) reads externally persisted status (`in_trial`, `trial_scheduled`, `assigned`, `engagement_status`) to refresh UI. |
| **Viewing Tutor teaching calendar (`UC-11`, `Lịch dạy` `/tutors/schedule`)** | **Nguyễn Trần Trọng Nhân** | **Owned externally by Nhân.** Preserved untouched on Tutor navigation; out of Tuition scope. |
