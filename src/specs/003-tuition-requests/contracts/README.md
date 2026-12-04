# Contracts Overview: Tuition Request & Tutor Search (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

This directory specifies the target API and UI contracts (including a planned variable-lesson extension; runtime implementation is pending) for `UC-12` through `UC-16`:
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

## 3. Per-Lesson Duration & 4-Week Estimate (Q1: B refined, Q2: B unchanged)

Fixed actual durations are derived from each slot; flexible expected durations are an ordered vector distinct from availability windows. Every intended lesson must fit contiguously without overlap; exact packing replaces common-duration division. A common scalar is optional and non-null only when truthful for all per-session lessons. Old uniform payloads remain accepted through explicit normalization; existing hourly amounts/units and estimates remain unchanged.

New per-session engagement snapshots, quotes, explicit plan refresh and first-trial reporting use the same full lesson terms. See [data-model.md](../data-model.md#5-planned-compatibility-contract) and [plan.md](../plan.md#forward-migration-plan). Financial formulas, rates, dates, rounding, contact/assignment and operation-id gates are preserved. No request or handoff action auto-commits payment or schedule state.

---

## 4. Shared Data Access & Unverified Enforcement

- Reuse existing Tutor endpoints/pages; do not duplicate routes or alter UC-11. Feature requests use forwarded user JWTs and RLS. Public discovery never reads private applicant fields.
- **Old-policy evidence:** migration-13 replay verified uniform fixed enforcement; null-summary probes measured its former gap. T009 now tracks per-lesson validation, snapshot/report compatibility and live readiness. New-rule enforcement requires a forward migration after 13, leaving all applied migrations untouched. No new-policy verification is claimed.

---

## 5. Schedule & Handoff Ownership Matrix (Tuition vs External Modules)

| Capability | Owner | Boundary & Contract Rule in This Feature |
|---|---|---|
| **Official learning schedule entry in request creation (`UC-14`, `/requests/new`)** | **Anh Võ (Tuition)** | Owned here (`fixed`/`flexible` 1–7 lessons/week, independent actual/expected durations, zero trial-slot selection). |
| **Schedule reporting and fee/payment actions (UC-17a / UC-18)** | **Nguyễn Thúy Hiền** | Tuition offers only the conditional read-only `/transactions/{engagementId}` handoff in the UI contract; destination guard and backend/RLS decide all plan/payment/report actions. No contact release or engagement creation here. Postpaid trial reporting remains external. |
| **Viewing Tutor teaching calendar (`UC-11`, `Lịch dạy` `/tutors/schedule`)** | **Nguyễn Trần Trọng Nhân** | **Owned externally by Nhân.** Preserved untouched on Tutor navigation; out of Tuition scope. |

Homepage uses only bounded existing public DTOs and real routes; shared SignInRequired protects guest entry to onboarding/request creation. Constitution v1.1.0 alignment is verified; local checks do not satisfy live acceptance or official DoD.

## 6. Planned Cross-Module Adapters

`tuition-api.json` records additive request/read fields plus explicit integration schemas for existing quote/plan/report routes; these describe a target contract, not implemented endpoints or a transfer of module ownership. Keep old SQL publication/ensure/commit signatures. A distinctly named duration-aware commit adapter compares complete expected terms atomically; legacy uniform/hourly clients retain the existing entry point. No overload ambiguity, common-duration fabrication or silent historical conversion.

Pending quarter-hour reporting details require minimal reconciliation of scalar equality, multiple same-day lessons and `weekday`→`day_of_week` wire keys. Preserve the report grid and all workflow gates. Valid publication does not guarantee a non-grid duration can be reported; expose that exact limit, do not invent a new duration policy. Earlier passing runs prove the prior policy only; new tests/tasks are planned before runtime changes.
