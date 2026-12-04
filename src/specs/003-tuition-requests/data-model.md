# Data Model: Tuition Request & Tutor Search (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ
**Principle**: Reuse existing shared migrations (through Migration 13) without editing applied migrations or silently rewriting historical rows. Existing schema/RPC signatures, units and security boundaries remain authoritative.

---

## 1. Entity Relationship Overview

```text
profiles.id (account_id)
  ├──< tutor_profiles (profile_id, account_id) ──> public.public_tutors (approved public read projection)
  ├──< tuition_requests (user_id = account_id)
  │       ├──< Official Schedule Slots (fixed | flexible; 1–7 lessons/week; each lesson has its own duration)
  │       └──< class_applications (tutor_id = account_id)
  │               └──> select_tuition_candidate() ──> class_engagements (tuition_unit, lesson_terms, nullable truthful summary)
  └──< get_released_engagement_contact() (post-selection contact release)
```

- **Identity boundary**: Public tutor routes/endpoints identify a tutor by **`profile_id`** (`public.public_tutors.profile_id`). Authenticated learner/tutor actions (`tuition_requests`, `class_applications`, `class_engagements`) reference **`account_id`**.

---

## 2. Core Entities & Validation Rules

### 2.1 `PublicTutor` (Public Tutor Profile — `UC-12`, `UC-13`)

| Field / Concept | Shared data projection | Current functional rule | Usage & Honesty Rule |
|---|---|---|---|
| `profile_id`, `account_id` | Available (`public.public_tutors`) | Active | Keep `profile_id` vs `account_id` distinct. |
| `approved_subjects`, `approved_grade_levels`, `approved_institution`, `teaching_areas`, `teaching_formats`, `approved_bio`, `approved_teaching_methods`, experience | Available (`public.public_tutors`) | Active (`school`, 14 `GradeLevel`s, normalized `subject`/`area` aliases) | Public-only fields; never read private `tutor_applications` fields. |
| `approved_gender` | Present publicly (`'male' \| 'female' \| 'other' \| 'prefer_not_to_say' \| null`) | Active | Never query private `tutor_applications.gender`; display `"Chưa cung cấp"` when null or `prefer_not_to_say`. |
| Tutor rate / pricing duration (`hourly_rate_vnd`, `session_rate_vnd`, `session_minutes`, `rate_unit`) | **Removed** from `public.public_tutors`  | **Excluded capability:** Dropped Tutor price filter/sort from `UC-12`/`UC-13`; do **NOT** re-add pricing or pricing duration into `public_tutors` | Rate-free Tutor discovery/profile; zero fabricated prices or hourly-to-session conversion.  |
| Verified ratings / reviews | **Absent** | Out of scope (`UC-23`) | Display `"Chưa có đánh giá xác thực"`; zero synthetic scores or counts. |

---

### 2.2 `TuitionRequest` & `OfficialScheduleSlot` (`UC-14`, `UC-15`, `UC-16`)

1. **DB Schema Mapping & Public/Private Split (`tuition_requests` + `tuition_request_private_details` + `availability_slots`)**:
   - **Public fields (`tuition_requests` & `availability_slots`, returned in `PublicClassSummary`/`PublicClassDetail`)**: `id`, `title` (`5..200`), `subject` (`2..100`), `additional_subjects` (`text[]`), `grade` (`'grade_1'..'grade_12' | 'university' | 'other'`), `learning_mode` (`'in_person' | 'online'`), `public_street`, `district`, `public_area`, `schedule_type` (`'fixed' | 'flexible'`), `sessions_per_week` (`1..7`), `lesson_durations_minutes` (canonical read vector), `session_minutes` (nullable truthful common summary for per-session data), `budget` (`> 0`), `price_unit`, `four_week_estimate_vnd` (from `tuition_monthly_estimate(id)`), `status` (`'available' | 'in_trial' | 'assigned' | 'cancelled'`), derived boolean `recruitment_paused` (`recruitment_paused_at is not null`), `student_information` (`<= 1000`), `tutor_requirements` (`<= 1000`), `student_notes` (`<= 1000`), `created_at`, and `schedule_slots` (`day_of_week`: `'monday'..'sunday'`, `start_time`, `end_time`).
   - **Private / Owner-only fields**: `user_id` (`profiles.id` / `profiles.id`), `publication_key` (`uuid` idempotency key), `recruitment_paused_at`, `recruitment_pause_reason` , `closure_reason`, `closed_at`, and `tuition_request_private_details.full_address` (`<= 1000`). Returned ONLY to the owner via `OwnedTuitionRequest` (or to an assigned tutor via `get_released_engagement_contact()` once `contact_released_at` is set) — NEVER projected in public endpoints or responses.

2. **Billing Unit & Terminology (`Q3: A`)**:
   - **New Writes (`UC-14`)**: `POST /api/requests` and `publish_tuition_request` MUST explicitly send **`price_unit = 'session'`** (never relying on an implicit default; the latest shared migration changes defaults/fallbacks). Learner UI renders **`Học phí/buổi`**.
   - **Legacy Reads**: Existing records with `price_unit = 'hour'` keep `'hour'` and display `₫/giờ` without any numeric conversion or relabeling.
   - **Form Draft**: Ephemeral 3-step client in-memory state ONLY. Zero backend draft status/table/RPC.
   - **No Trial Availability in Tuition**: The request wizard stores no trial-availability slots or bookings. Downstream postpaid first-trial reporting and externally recorded trial statuses remain real.

3. **Per-Lesson Duration (Q1: B refined by the current decision)**:
   - `fixed`: authoritative durations are the positive differences of each `schedule_slots` start/end range. Order by weekday Monday–Sunday, start, then end. Do not store a second authoritative duration array for fixed requests.
   - `flexible`: persist `tuition_requests.lesson_durations_minutes integer[] NULL`; a new explicit vector has exactly `sessions_per_week` entries (1–7), each an integer in the existing positive 1..1440 domain. It describes intended lessons, not availability-window lengths. Old scalar-only clients normalize to N equal expected durations; new clients send the vector.
   - New `session_minutes` is optional: scalar-only flexible input expands to N lessons; with explicit per-lesson data, a supplied non-null scalar must equal every duration. Fixed input omits/nulls the vector and derives durations from slots. Fixed variable input must omit/null its scalar. Read common = that duration only when all agree, else null. No first/average/default value.
   - Preserve minute-precision publication and positive/non-overlap constraints. The existing 1440 upper bound is retained; no new lower bound or requirement to divide by 15 is added.

4. **4-Week Cost Estimate Formula (`Q2: B`)**:
   - **For `price_unit = 'session'`**:
     $$\text{four\_week\_estimate\_vnd} = \text{budget} \times \text{sessions\_per\_week} \times 4$$
     - `fixed`: `sessions_per_week` equals the count of selected official sessions per week.
     - `flexible`: `sessions_per_week` equals intended weekly sessions (selectable availability windows are NEVER counted as payable sessions).
     - Matches `tuition_monthly_estimate(p_request)` SQL logic (`when r.price_unit = 'session' then r.budget * 4 * r.sessions_per_week`).
   - **For legacy `price_unit = 'hour'`**: Preserve existing DB `tuition_monthly_estimate(p_request)` output and display strictly alongside `₫/giờ` without unit mixing.
   - **Labeling rule**: Always render `four_week_estimate_vnd` explicitly as **“Ước tính 4 tuần (không phải hóa đơn tháng thực tế)”** (4-week estimate, not an actual monthly invoice), alongside both `Học phí/buổi` and `Thời lượng/buổi`.

5. **Data-Layer Readiness**:
   - Old-policy migration-13 replay checked equal fixed durations and scalar defaults/parity. Its null-scalar probes are historical measurements, not the new implementation objective.
   - T009 now verifies per-lesson normalization, exact flexible packing, truthful nullable summaries, legacy compatibility, cross-module snapshots and shared live readiness. It stays open. A new forward migration supersedes equality for per-session classes; migration 13 and the old-12 replay remain unchanged historical baselines.
   - No existing row is rewritten. Old hourly numeric amounts/units and SQL estimate formulas stay intact. Incomplete legacy data stays readable with an explicit unavailable-terms state; never fill a missing agreement from a default 90 or an average.


---

### 2.3 `ClassApplication` (`UC-15`, `UC-16`)

- **Purpose**: Verified/eligible tutor applies to an open Tuition Request, optionally proposing a counter-rate (`note`, `proposed_rate`, `proposed_rate_unit`).
- **Database Backing**: `class_applications`, `guard_tuition_application`, `select_tuition_candidate`, `withdraw_tuition_application`, `tuition_request_events`.
- **Unit Alignment (`Q3: A` & Confirmed `F6`)**:
  - Tutor application `proposed_rate_unit` MUST strictly match the target class's stored `price_unit`:
    - Applications against `'session'` Tuition Requests MUST send **`proposed_rate_unit = 'session'`** (send the class unit explicitly rather than relying on a default).
    - Applications against pre-existing `'available'` legacy `'hour'` Tuition Requests MUST send **`proposed_rate_unit = 'hour'`** (rendered as `₫/giờ`); mismatched units are rejected (`422`), and legacy `'hour'` classes are NEVER silently converted or auto-closed.
  - Historical applications stored with `proposed_rate_unit = 'hour'` render `'₫/giờ'` read-only without conversion.
- **State Transitions**:
  - Tutor applies -> Trigger `guard_tuition_application` + RLS `applications_insert` validate verified Tutor Mode, open `'available'` request (`not needs_spec_review`), and non-self ownership.
  - Tutor withdraws -> `withdraw_tuition_application(p_application)` transitions `'pending'` -> `'withdrawn'` and logs `'application_withdrawn'`.
  - Learner selects candidate -> `select_tuition_candidate(p_application)` atomically sets application `'selected'`, keeps reserve applicants `'pending'`, emits `'candidate_selected'` event with `tuition_monthly_estimate(r.id)` (returns `void`; does NOT create `class_engagements` yet — `class_engagements` & `contact_released_at` are managed downstream in Insurance / `UC-18`).
  - Learner closes request -> `close_tuition_request(p_request, p_reason)`.

## 3. Transient Wizard Leave State (Not Persisted)

| State/concept | Required data | Lifetime/invariant |
| --- | --- | --- |
| Draft | Existing wizard fields, current step and publication reference | Active form memory only; never copied into history, URL or durable storage |
| Href intent | Same-tab destination and connected initiating focus target | One pending dialog; cancel retains current URL/step/input |
| Traversal intent | Original and target entry keys/indexes, direction and restoration/bypass flags | Browser metadata only; preserve Next state, history length and forward stack |
| Coordinator phase | idle, restoring-history, confirming, allowing-once | No stacked dialogs or loop; confirm authorizes one intended transition |
| Auth/submission snapshot | Current account/mode, dirty state, busy/unknown/result reference | Latest refs; revoke on loss of authorization; never replay a stale account's navigation |

The leave-guard and homepage/handoff slices introduced no backend entity, draft persistence, or new migration. The handoff reads only existing engagement ID/status, adds no persisted state and performs no mutation. See the UI contract for eligibility and destination authorization.

## 4. Public Preview & Engagement Handoff

Homepage previews reuse `PublicTutorSummary` and `PublicClassSummary` only, bounded to three per list; no new DTO or local marketplace records.

Offer one read-only “Xem kết nối lớp học” link to `/transactions/{engagementId}` only when the application is `selected`, `trial_scheduled` or `assigned`, has a nonblank server-returned engagement ID, and its server-returned engagement status is one of `selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`, `assigned`, `disputed`. Missing ID/status, `cancelled`, unknown status, or `pending`/`withdrawn`/`closed_unselected` applications receive no link. Application status or ID alone never establishes payment/report eligibility. Opening the link performs no financial, schedule, contact-release or engagement-creation mutation. The destination uses TutorAccessGuard and backend ownership/RLS and decides all available plan/payment/report actions.
