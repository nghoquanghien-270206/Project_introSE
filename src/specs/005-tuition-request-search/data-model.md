# Data Model: Tuition Request & Tutor Search (`005-tuition-request-search`)

**Branch**: `feat/pa4-tuition-vo-clean` (base `origin/main` `eae10c3`)  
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

| Field / Concept | `origin/main` Status (`eae10c3`) | Unmerged PR #68 (`eced9d5`, Migration #9) | Pending Tutor/DB Contract | Usage & Honesty Rule |
|---|---|---|---|---|
| `profile_id`, `account_id` | Available (`public.public_tutors`) | Same | — | Keep `profile_id` vs `account_id` distinct. |
| Subjects, teaching areas, bio, verification/academic fields | Available (`public.public_tutors`) | Extended with verification/academic columns | — | Public-only fields; never read private `tutor_applications` fields. |
| `hourly_rate_vnd` | Available (`public.public_tutors`) | Still **only** `hourly_rate_vnd` | Retained only for legacy/hourly honesty | Display strictly as `₫/giờ`; **NEVER** convert to or re-label as `₫/buổi`; excluded from `Học phí/buổi` filters. |
| `approved_gender` | **Absent** | Added in `20261129100000` (`public.public_tutors.approved_gender`: `'male' \| 'female' \| 'other' \| 'prefer_not_to_say' \| null`) | Active once PR #68 merges | Never query private `tutor_applications.gender`; display neutral/undisclosed label when null or unavailable. |
| `session_rate_vnd` / `session_minutes` / `rate_unit` (`Học phí/buổi` + `Thời lượng/buổi`) | **Absent** | **Absent** | **F1 — Anh Võ confirmed keeping; awaiting cross-module contract confirmation from Nhân/DB owner** | Public Tutor profile requires per-session fee accompanied by `session_minutes` once confirmed & exposed; profiles lacking a public per-session rate MUST NOT match `Học phí/buổi` filter criteria and cannot be mixed with `'hour'` rates in sorting. |
| Verified ratings / reviews | **Absent** | **Absent** | Out of scope (`UC-23`) | Display honest empty/unrated status; zero synthetic scores or counts. |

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
   - **Labeling rule**: Always render `four_week_estimate_vnd` explicitly as **ước tính 4 tuần** (*không phải hóa đơn tháng thực tế*), alongside both `Học phí/buổi` and `Thời lượng/buổi`.

5. **Chronological Migration & SQL / RPC Gap Audit (`20261116090000` .. `20261129110000`)**:
   - **Hardened across subsequent migrations (`20261128090000` & `20261129110000`)**: `slots_read` enforces `(not r.needs_spec_review and r.status in ('available', 'in_trial'))`; `applications_insert` enforces `not needs_spec_review and recruitment_paused_at is null`; `select_tuition_candidate` blocks candidate selection when `recruitment_paused_at is not null`; `record_tuition_application_result` records `closed_by_assignment_id` so Insurance arbitration/reopening (`reopen_tuition_recruitment`) can restore reserve applications safely; `get_released_engagement_contact()` hides learner PII once an engagement is `'cancelled'`; Admin read policies are isolated via `is_current_user_admin()`.
   - **Remaining SQL / RPC gaps on `origin/main` after all 9 migrations**:
     - **Gap 1 — Uniform Fixed Duration**: `validate_tuition_schedule(p_request)` (`20261126091000`) checks `n = r.sessions_per_week` (`1..7`) for `fixed` slots, **but does NOT verify equal `(end_time - start_time)` across slots or require non-null `session_minutes` on `fixed`**. Because `authenticated` retains direct `GRANT INSERT/UPDATE` on `tuition_requests` and `availability_slots` (`20261126091000` L588–602, unchanged by `20261128090000`), direct PostgREST writes bypassing FastAPI are NOT blocked by the database today. An additive DB migration / grant hardening with DB owner coordination is needed to guarantee DB-level enforcement; testing this gap does not fix it.
     - **Gap 2 — Flexible Window Capacity**: `validate_tuition_schedule(p_request)` in `flexible` checks `sum(floor(slot_minutes / r.session_minutes)) >= r.sessions_per_week`, allowing 1 wide window to satisfy multiple intended sessions; application logic stays compatible while UI clarifies scheduling windows vs payable sessions.
     - **Gap 3 — Default `'hour'` & Unchecked `proposed_rate_unit`**: SQL column defaults (`price_unit`, `proposed_rate_unit`) and `publish_tuition_request` fallback default to `'hour'`, and `guard_tuition_application` does not enforce `proposed_rate_unit = r.price_unit` (`'session'`). FastAPI must always supply `'session'` explicitly on new writes; direct PostgREST protection would require an additive migration.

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
