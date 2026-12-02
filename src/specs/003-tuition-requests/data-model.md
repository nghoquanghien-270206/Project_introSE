# Data Model: Tuition Request & Tutor Search (`003-tuition-requests`)

**Branch**: `feat/pa4-tuition-vo-clean` (integrated with `origin/main`)  
**Principle**: Do NOT create feature-local DDL migrations or modify shared schema in this phase. All entities below map to existing Supabase tables/views/RPCs or clearly separated pending owner contracts.

---

## 1. Entity Relationship Overview

```text
accounts.id (account_id)
  ├──< tutor_profiles (profile_id, account_id) ──> public.public_tutors (approved public read projection)
  ├──< tuition_requests (learner_id = account_id)
  │       ├──< Official Schedule Slots (fixed | flexible; >= 1 day/week; uniform session_minutes)
  │       └──< class_applications (tutor_id = account_id)
  │               └──> select_tuition_candidate() ──> class_engagements (tuition_unit, session_duration_minutes)
  └──< get_released_engagement_contact() (post-selection contact release)
```

- **Identity boundary**: Public tutor routes/endpoints identify a tutor by **`profile_id`** (`public.public_tutors.profile_id`). Authenticated learner/tutor actions (`tuition_requests`, `class_applications`, `class_engagements`) reference **`account_id`**.

---

## 2. Core Entities & Validation Rules

### 2.1 `PublicTutor` (Public Tutor Profile — `UC-12`, `UC-13`)

| Field / Concept | `origin/main` (`77d486e`, 12 Migrations) | Current Rule in PR #84 (`2026-12-02` Decision) | Usage & Honesty Rule |
|---|---|---|---|
| `profile_id`, `account_id` | Available (`public.public_tutors`) | Active | Keep `profile_id` vs `account_id` distinct. |
| `approved_subjects`, `approved_grade_levels`, `approved_institution`, `teaching_areas`, `teaching_formats`, `approved_bio`, `approved_teaching_methods`, experience | Available (`public.public_tutors`) | Active (`school`, 14 `GradeLevel`s, normalized `subject`/`area` aliases) | Public-only fields; never read private `tutor_applications` fields. |
| `approved_gender` | Present via `20261129100000` (`'male' \| 'female' \| 'other' \| 'prefer_not_to_say' \| null`) | Active | Never query private `tutor_applications.gender`; display `"Chưa cung cấp"` when null or `prefer_not_to_say`. |
| Tutor rate / pricing duration (`hourly_rate_vnd`, `session_rate_vnd`, `session_minutes`, `rate_unit`) | **Removed** from `public.public_tutors` (`20261130100000_deprecate_tutor_desired_hourly_rate.sql`) | **`F1` Superseded (`2026-12-02`):** Dropped Tutor price filter/sort from `UC-12`/`UC-13`; do **NOT** re-add pricing or pricing duration into `public_tutors` | Rate-free Tutor discovery/profile; zero fabricated prices or hourly-to-session conversion. *(Trace: replaces earlier `F1` rate-filter retention proposal.)* |
| Verified ratings / reviews | **Absent** | Out of scope (`UC-23`) | Display `"Chưa có đánh giá xác thực"`; zero synthetic scores or counts. |

---

### 2.2 `TuitionRequest` & `OfficialScheduleSlot` (`UC-14`, `UC-15`, `UC-16`)

1. **DB Schema Mapping & Public/Private Split (`tuition_requests` + `tuition_request_private_details` + `availability_slots`)**:
   - **Public fields (`tuition_requests` & `availability_slots`, returned in `PublicClassSummary`/`PublicClassDetail`)**: `id`, `title` (`5..200`), `subject` (`2..100`), `additional_subjects` (`text[]`), `grade` (`'grade_1'..'grade_12' | 'university' | 'other'`), `learning_mode` (`'in_person' | 'online'`), `public_street`, `district`, `public_area`, `schedule_type` (`'fixed' | 'flexible'`), `sessions_per_week` (`1..7`), `session_minutes` (`1..1440`), `budget` (`> 0`), `price_unit`, `four_week_estimate_vnd` (from `tuition_monthly_estimate(id)`), `status` (`'available' | 'in_trial' | 'assigned' | 'cancelled'`), derived boolean `recruitment_paused` (`recruitment_paused_at is not null`), `student_information` (`<= 1000`), `tutor_requirements` (`<= 1000`), `student_notes` (`<= 1000`), `created_at`, and `schedule_slots` (`day_of_week`: `'monday'..'sunday'`, `start_time`, `end_time`).
   - **Private / Owner-only fields**: `user_id` (`accounts.id` / `profiles.id`), `publication_key` (`uuid` idempotency key), `recruitment_paused_at`, `recruitment_pause_reason` (`20261129110000`), `closure_reason`, `closed_at`, and `tuition_request_private_details.full_address` (`<= 1000`). Returned ONLY to the owner via `OwnedTuitionRequest` (or to an assigned tutor via `get_released_engagement_contact()` once `contact_released_at` is set) — NEVER projected in public endpoints or responses.

2. **Billing Unit & Terminology (`Q3: A`)**:
   - **New Writes (`UC-14`)**: `POST /api/requests` and `publish_tuition_request` MUST explicitly send **`price_unit = 'session'`** (never relying on the SQL `default 'hour'` on `tuition_requests.price_unit` or `coalesce(..., 'hour')`). Learner UI renders **`Học phí/buổi`**.
   - **Legacy Reads**: Existing records with `price_unit = 'hour'` keep `'hour'` and display `₫/giờ` without any numeric conversion or relabeling.
   - **Form Draft**: Ephemeral 3-step client in-memory state ONLY. Zero backend draft status/table/RPC.
   - **No Trial Availability**: No trial-availability fields, trial slots, or trial-booking states exist.

3. **Uniform Session Duration (`Q1: B`)**:
   - **`session_minutes`** (`Thời lượng/buổi`, positive integer; downstream `class_engagements.session_duration_minutes` requires `1..1440`) is **required** for **both** `fixed` and `flexible` requests.
   - **`fixed` mode**: Weekdays (`day_of_week`) and start times may differ across chosen days, **but every slot MUST have identical `(end_time - start_time) == session_minutes`**. Unequal daily slot durations are rejected (`422`); never infer duration from the first slot, average, or a default fallback.
   - **`flexible` mode**: `sessions_per_week` (`1..7`) represents intended weekly sessions, while selectable availability windows denote when sessions can occur and must have window length sufficient for `session_minutes` per `validate_tuition_schedule`.
   - Do NOT invent custom duration floors or caps beyond positive integers / DB constraints.

4. **4-Week Cost Estimate Formula (`Q2: B`)**:
   - **For `price_unit = 'session'`**:
     $$\text{four\_week\_estimate\_vnd} = \text{budget} \times \text{sessions\_per\_week} \times 4$$
     - `fixed`: `sessions_per_week` equals the count of selected official sessions per week.
     - `flexible`: `sessions_per_week` equals intended weekly sessions (selectable availability windows are NEVER counted as payable sessions).
     - Matches `tuition_monthly_estimate(p_request)` SQL logic (`when r.price_unit = 'session' then r.budget * 4 * r.sessions_per_week`).
   - **For legacy `price_unit = 'hour'`**: Preserve existing DB `tuition_monthly_estimate(p_request)` output and display strictly alongside `₫/giờ` without unit mixing.
   - **Labeling rule**: Always render `four_week_estimate_vnd` explicitly as **“Ước tính 4 tuần (không phải hóa đơn tháng thực tế)”** (4-week estimate, not an actual monthly invoice), alongside both `Học phí/buổi` and `Thời lượng/buổi`.

5. **Chronological Migration, SQL / RPC Gap Audit & Hiển's Pending DB PR (`20261116090000` .. `20261201090000`)**:
   - **Hardened across subsequent migrations (`20261128090000` .. `20261201090000`)**: `slots_read` enforces `(not r.needs_spec_review and r.status in ('available', 'in_trial'))`; `applications_insert` enforces `not needs_spec_review and recruitment_paused_at is null`; `select_tuition_candidate` blocks candidate selection when `recruitment_paused_at is not null`; `record_tuition_application_result` closes reserve applications cleanly on assignment while preserving reopening; `get_released_engagement_contact()` hides learner PII once an engagement is `'cancelled'`; `20261129100000` adds `approved_gender`; `20261130100000` removes `hourly_rate_vnd` from `public.public_tutors`.
   - **Remaining SQL / RPC gaps on `origin/main` (Pending DB Owner `Nguyễn Hồ Quang Hiển`'s Additive Migration PR — NOT yet implemented)**:
     - **Gap 1 — Uniform Fixed Duration**: `validate_tuition_schedule(p_request)` (`20261126091000`) checks `n = r.sessions_per_week` (`1..7`) for `fixed` slots, **but does NOT verify equal `(end_time - start_time)` across slots or require non-null `session_minutes` on `fixed`**. Because `authenticated` retains direct `GRANT INSERT/UPDATE` on `tuition_requests` and `availability_slots` (`20261126091000` L588–602, unchanged by `20261128090000`), direct PostgREST writes bypassing FastAPI are NOT blocked by the database yet.
     - **Gap 2 — Flexible Window Capacity**: `validate_tuition_schedule(p_request)` in `flexible` checks `sum(floor(slot_minutes / r.session_minutes)) >= r.sessions_per_week`, allowing 1 wide window to satisfy multiple intended sessions; application logic stays compatible while UI clarifies scheduling windows vs payable sessions.
     - **Gap 3 — Default `'hour'` Fallback in `publish_tuition_request` & Unchecked `proposed_rate_unit`**: Both column defaults (`price_unit`, `proposed_rate_unit`) **and** internal `coalesce(..., 'hour')` fallback inside `publish_tuition_request()` default to `'hour'`, and `guard_tuition_application` does not enforce `proposed_rate_unit = r.price_unit`. **Confirmed Planned Fix by DB Owner `Hiển` (PR NOT yet provided — NOT yet implemented):** Hiển confirmed switching the `publish_tuition_request()` fallback to `coalesce(nullif(trim(p_details->>'price_unit'), ''), 'session')`, adding tests when `price_unit` is omitted, hardening `DEFAULT`/duration/`F6` checks, and preserving legacy `'hour'` rows (zero competing migration here).

---

### 2.3 `ClassApplication` (`UC-15`, `UC-16`)

- **Purpose**: Verified/eligible tutor applies to an open Tuition Request, optionally proposing a counter-rate (`note`, `proposed_rate`, `proposed_rate_unit`).
- **Database Backing**: `class_applications`, `guard_tuition_application`, `select_tuition_candidate`, `withdraw_tuition_application`, `tuition_request_events`.
- **Unit Alignment (`Q3: A` & Confirmed `F6`)**:
  - Tutor application `proposed_rate_unit` MUST strictly match the target class's stored `price_unit`:
    - Applications against `'session'` Tuition Requests MUST send **`proposed_rate_unit = 'session'`** (never relying on SQL `default 'hour'`).
    - Applications against pre-existing `'available'` legacy `'hour'` Tuition Requests MUST send **`proposed_rate_unit = 'hour'`** (rendered as `₫/giờ`); mismatched units are rejected (`422`), and legacy `'hour'` classes are NEVER silently converted or auto-closed.
  - Historical applications stored with `proposed_rate_unit = 'hour'` render `'₫/giờ'` read-only without conversion.
- **State Transitions**:
  - Tutor applies -> Trigger `guard_tuition_application` + RLS `applications_insert` validate verified Tutor Mode, open `'available'` request (`not needs_spec_review`), and non-self ownership.
  - Tutor withdraws -> `withdraw_tuition_application(p_application)` transitions `'pending'` -> `'withdrawn'` and logs `'application_withdrawn'`.
  - Learner selects candidate -> `select_tuition_candidate(p_application)` atomically sets application `'selected'`, keeps reserve applicants `'pending'`, emits `'candidate_selected'` event with `tuition_monthly_estimate(r.id)` (returns `void`; does NOT create `class_engagements` yet — `class_engagements` & `contact_released_at` are managed downstream in Insurance / `UC-18`).
  - Learner closes request -> `close_tuition_request(p_request, p_reason)`.
