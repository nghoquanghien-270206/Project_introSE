# Contracts Overview: Tuition Request & Tutor Search (`003-tuition-requests`)

This directory specifies the target API and UI contracts for `UC-12` through `UC-16`:
- [tuition-api.json](./tuition-api.json) — OpenAPI-aligned REST contract & JSON Schemas for FastAPI (`src/backend/`).
- [frontend-routes-and-ui.md](./frontend-routes-and-ui.md) — Route mapping, shared UI, display rules and functional integration boundaries.

---

## 1. Public Tutor Data & Contract Status

| Capability | Shared interface status | Current contract rule |
|---|---|---|
| Public profile basics (`profile_id`, `account_id`, subjects, grade levels, areas, school) | **Present** (`public.public_tutors`) | Use `profile_id` for `/tutors/{profile_id}`; use `account_id` for tuition ownership/applications. |
| Public `gender` (`approved_gender`) | **Present** | Never query private `tutor_applications.gender`. Expose nullable `approved_gender`; display neutral label when null or `prefer_not_to_say`. |
| Tutor rate / pricing duration on `public_tutors` (`UC-12`/`UC-13`) | **Not exposed** | **Excluded capability:** Dropped Tutor price filter/sort requirement in `UC-12`/`UC-13`. Do **NOT** re-add pricing or pricing duration into `public_tutors` or fabricate rates. |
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

## 4. Shared Data Access & Unverified Enforcement

- Reuse existing Tutor endpoints/pages; do not duplicate routes or alter UC-11. Feature requests use forwarded user JWTs and RLS. Public discovery never reads private applicant fields.
- Direct enforcement of per-session defaults/publication fallback, uniform fixed duration and application rate-unit parity remains unverified after a reported data-layer update (T009). Local API validation does not prove live/direct SQL enforcement. Preserve legacy hourly records; do not author competing schema changes.

---

## 5. Schedule & Handoff Ownership Matrix (Tuition vs External Modules)

| Capability | Owner | Boundary & Contract Rule in This Feature |
|---|---|---|
| **Official learning schedule entry in request creation (`UC-14`, `/requests/new`)** | **Anh Võ (Tuition)** | Owned here (`fixed`/`flexible` >= 1 day/week, uniform `session_minutes`, zero trial-slot selection). |
| **Schedule reporting for accepted/selected classes (`UC-17a` *Thông báo lịch học* — flows, forms, APIs, `/bookings/[engagementId]/schedule-report`)** | **Nguyễn Thúy Hiền** | **Owned externally by Hiền.** Tuition MUST NOT recreate or modify `UC-17a` forms/APIs; Tuition only (1) displays application status, (2) displays a disabled schedule-reporting placeholder on selected applications; navigation is not integrated even with `engagement_id`, and (3) reads externally persisted status (`in_trial`, `trial_scheduled`, `assigned`, `engagement_status`) to refresh UI. |
| **Viewing Tutor teaching calendar (`UC-11`, `Lịch dạy` `/tutors/schedule`)** | **Nguyễn Trần Trọng Nhân** | **Owned externally by Nhân.** Preserved untouched on Tutor navigation; out of Tuition scope. |
