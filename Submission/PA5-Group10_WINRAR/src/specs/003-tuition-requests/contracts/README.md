# Contracts Overview: Tuition Request & Tutor Search (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

This directory specifies the target API and UI contracts for `UC-12` through `UC-16`:
- [tuition-api.json](./tuition-api.json) — OpenAPI-aligned REST contract & JSON Schemas for FastAPI (`src/backend/`).
- [frontend-routes-and-ui.md](./frontend-routes-and-ui.md) — Route mapping, shared UI, display rules and functional integration boundaries.

---

## 1. Public Tutor Data & Contract Status

| Capability | Shared interface status | Current contract rule |
|---|---|---|
| Public profile basics (`profile_id`, `account_id`, subjects, grade levels, areas, school) | **Present** (`public.public_tutors`) | Use `profile_id` for `/tutors/{profile_id}`; use `account_id` for tuition ownership/applications. |
| Public `gender` (`approved_gender`) | **Present** | Never query private `tutor_applications.gender`. Expose nullable `approved_gender`; display `"Chưa cung cấp"` when null and `"Không muốn chia sẻ"` for `prefer_not_to_say`. |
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
  - For `schedule_mode = "fixed"`, FastAPI validates that every slot satisfies `(end_time - start_time) == session_minutes`. The shared Migration 13 validator rejects unequal fixed slots and checks every populated session_minutes against the slots; nullable legacy reads do not authorize unequal durations.
  - For `schedule_mode = "flexible"`, FastAPI validates `session_minutes > 0` and delegates capacity checking to `validate_tuition_schedule(p_request)`.
- **`four_week_estimate_vnd`**:
  - Calculated as `budget * sessions_per_week * 4` when `price_unit = "session"` (matching `tuition_monthly_estimate(p_request)`).
  - Applies identically to `fixed` (count of official slots) and `flexible` (intended `sessions_per_week`, never selectable window count).

---

## 4. Shared Data Access & Unverified Enforcement

- Reuse existing Tutor endpoints/pages; do not duplicate routes or alter UC-11. Feature requests use forwarded user JWTs and RLS. Public discovery never reads private applicant fields.
- Migration 13 (`20261202150000_harden_tuition_schedule_and_unit_rules.sql`) enforces equal fixed-slot durations, per-session defaults/publication fallback and application rate-unit parity while preserving legacy hourly records. API creation requires positive `session_minutes`; legacy read DTOs remain nullable. Local SQL replay does not establish shared Supabase state. T009 and T049–T050 remain open for live verification; this feature introduces no additional migration or cross-module adapter.

---

## 5. Schedule & Handoff Ownership Matrix (Tuition vs External Modules)

| Capability | Owner | Boundary & Contract Rule in This Feature |
|---|---|---|
| **Official learning schedule entry in request creation (`UC-14`, `/requests/new`)** | **Anh Võ (Tuition)** | Owned here (`fixed`/`flexible` >= 1 day/week, uniform `session_minutes`, zero trial-slot selection). |
| **Schedule reporting and fee/payment actions (UC-17a / UC-18)** | **Nguyễn Thúy Hiền** | Tuition offers only the conditional read-only `/transactions/{engagementId}` handoff in the UI contract; destination guard and backend/RLS decide all plan/payment/report actions. No contact release or engagement creation here. Postpaid trial reporting remains external. |
| **Viewing Tutor teaching calendar (`UC-11`, `Lịch dạy` `/tutors/schedule`)** | **Nguyễn Trần Trọng Nhân** | **Owned externally by Nhân.** Preserved untouched on Tutor navigation; out of Tuition scope. |

Homepage uses only bounded existing public DTOs and real routes; shared SignInRequired protects guest entry to onboarding/request creation. Constitution v1.1.0 alignment is verified; local checks do not satisfy live acceptance or official DoD.

---

## 6. Class Board Database Pagination, Public Card Caching & Background Expiry

1. **Unchanged `/api/classes` Contract with Database Pagination**: `GET /api/classes` retains its existing query parameters (`subject`, `grade`, `area`, `schedule_type`, `min_budget_vnd`, `max_budget_vnd`, `price_unit`, `page`, `page_size`) and `PublicClassListResponse` payload (`items`, `total`, `page`, `page_size`) while performing filtering, ordering, slicing, and total counting at the database query layer.
2. **Background Direct-Booking Expiry**: When the backend maintenance worker is active (`SUPABASE_SERVICE_ROLE_KEY` configured and sweep not disabled), direct-booking expiry sweeps run asynchronously in the background worker instead of adding synchronous request-path sweep overhead to `/api/classes`.
3. **Client Public-Card Restoration & Isolation**: On `/` (Tutor Mode) and `/classes`, the board waits for auth session resolution before restoring or fetching cards, restores cached **public** class cards on return navigation or reload scoped strictly by `{viewer, mode, filters, page}`, runs background revalidation with `AbortController` + monotonic sequence guards, excludes private direct invitations (`is_direct_booking`) from public caches and prevents cross-account leakage, invalidates caches on relevant mutations (`publish`, `close`, `apply`, `withdraw`, `reapply`, `direct-accept`, `direct-decline`, `select`), and preserves scroll via `sessionStorage`.
