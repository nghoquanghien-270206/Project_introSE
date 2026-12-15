# Data Model: Tuition Request & Tutor Search (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ
**Principle**: Do NOT create feature-local DDL migrations or modify shared schema in this phase. All entities below map to existing Supabase tables/views/RPCs or clearly separated pending owner contracts.

---

## 1. Entity Relationship Overview

```text
profiles.id (account_id)
  ├──< tutor_profiles (profile_id, account_id) ──> public.public_tutors (approved public read projection)
  ├──< tuition_requests (user_id = account_id)
  │       ├──< Official Schedule Slots (fixed | flexible; >= 1 day/week; uniform session_minutes)
  │       └──< class_applications (tutor_id = account_id)
  │               └──> select_tuition_candidate() ──> class_engagements (tuition_unit, session_duration_minutes)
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
| `approved_gender` | Present publicly (`'male' \| 'female' \| 'other' \| 'prefer_not_to_say' \| null`) | Active | Never query private `tutor_applications.gender`; display `"Chưa cung cấp"` when null and `"Không muốn chia sẻ"` for `prefer_not_to_say`. |
| Tutor rate / pricing duration (`hourly_rate_vnd`, `session_rate_vnd`, `session_minutes`, `rate_unit`) | **Removed** from `public.public_tutors`  | **Excluded capability:** Dropped Tutor price filter/sort from `UC-12`/`UC-13`; do **NOT** re-add pricing or pricing duration into `public_tutors` | Rate-free Tutor discovery/profile; zero fabricated prices or hourly-to-session conversion.  |
| Verified ratings / reviews | **Absent** | Out of scope (`UC-23`) | Display `"Chưa có đánh giá xác thực"`; zero synthetic scores or counts. |

---

### 2.2 `TuitionRequest` & `OfficialScheduleSlot` (`UC-14`, `UC-15`, `UC-16`)

1. **DB Schema Mapping & Public/Private Split (`tuition_requests` + `tuition_request_private_details` + `availability_slots`)**:
   - **Public fields (`tuition_requests` & `availability_slots`, returned in `PublicClassSummary`/`PublicClassDetail`)**: `id`, `title` (`5..200`), `subject` (`2..100`), `additional_subjects` (`text[]`), `grade` (`'grade_1'..'grade_12' | 'university' | 'other'`), `learning_mode` (`'in_person' | 'online'`), `public_street`, `district`, `public_area`, `schedule_type` (`'fixed' | 'flexible'`), `sessions_per_week` (`1..7`), `session_minutes` (`1..1440`), `budget` (`> 0`), `price_unit`, `four_week_estimate_vnd` (from `tuition_monthly_estimate(id)`), `status` (`'available' | 'in_trial' | 'assigned' | 'cancelled'`), derived boolean `recruitment_paused` (`recruitment_paused_at is not null`), `student_information` (`<= 1000`), `tutor_requirements` (`<= 1000`), `student_notes` (`<= 1000`), `created_at`, and `schedule_slots` (`day_of_week`: `'monday'..'sunday'`, `start_time`, `end_time`).
   - **Private / Owner-only fields**: `user_id` (`profiles.id` / `profiles.id`), `publication_key` (`uuid` idempotency key), `recruitment_paused_at`, `recruitment_pause_reason` , `closure_reason`, `closed_at`, and `tuition_request_private_details.full_address` (`<= 1000`). Returned ONLY to the owner via `OwnedTuitionRequest` (or to an assigned tutor via `get_released_engagement_contact()` once `contact_released_at` is set) — NEVER projected in public endpoints or responses.

2. **Billing Unit & Terminology (`Q3: A`)**:
   - **New Writes (`UC-14`)**: `POST /api/requests` and `publish_tuition_request` MUST explicitly send **`price_unit = 'session'`** (never relying on an implicit default; the latest shared migration changes defaults/fallbacks). Learner UI renders **`Học phí/buổi`**.
   - **Legacy Reads**: Existing records with `price_unit = 'hour'` keep `'hour'` and display `₫/giờ` without any numeric conversion or relabeling.
   - **Form Draft**: Ephemeral 3-step client in-memory state ONLY. Zero backend draft status/table/RPC.
   - **No Trial Availability in Tuition**: The request wizard stores no trial-availability slots or bookings. Downstream postpaid first-trial reporting and externally recorded trial statuses remain real.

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

5. **Direct Data-Layer Enforcement Limits**:
   - Public visibility/RLS, recruitment-pause rules and contact release remain owned by the shared data layer. A cancelled or unreleased engagement must not expose private contacts.
   - Migration 13 (`20261202150000_harden_tuition_schedule_and_unit_rules.sql`) enforces equal fixed-slot durations, per-session defaults/publication fallback and application rate-unit parity while preserving legacy hourly records. API creation requires positive `session_minutes`; legacy read DTOs remain nullable. Local SQL replay does not establish shared Supabase state. T009 and T049–T050 remain open for live verification; this feature introduces no additional migration or cross-module adapter.
   - Flexible validation uses sum(floor(window_minutes / session_minutes)) >= sessions_per_week. One wide window can hold multiple sessions; this is valid and is not a data-layer defect.
   - Preserve nullable legacy read metadata and historical hourly records. Verify Migration 13 on the agreed shared environment before closing T009.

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
  - Administrator selects candidate -> `select_tuition_candidate(p_application)` (restricted to `is_current_user_admin()`, blocking paused requests and unverified/suspended tutors) atomically sets application `'selected'`, keeps reserve applicants `'pending'`, emits `'candidate_selected'` event with `tuition_monthly_estimate(r.id)`, and provisions the `public.class_engagements` snapshot (`UC-16 -> UC-18`).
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

Homepage previews reuse `PublicTutorSummary` and `PublicClassSummary` only, bounded by `PREVIEW_LIMIT = 6` per list; no new DTO or local marketplace records.

Offer one read-only “Xem kết nối lớp học” link to `/transactions/{engagementId}` only when the application is `selected`, `trial_scheduled` or `assigned`, has a nonblank server-returned engagement ID, and its server-returned engagement status is one of `selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`, `assigned`, `disputed`. Missing ID/status, `cancelled`, unknown status, or `pending`/`withdrawn`/`closed_unselected` applications receive no link. Application status or ID alone never establishes payment/report eligibility. Opening the link performs no financial, schedule, contact-release or engagement-creation mutation. The destination uses TutorAccessGuard and backend ownership/RLS and decides all available plan/payment/report actions.

## 5. Class Board Client Cache & Backend Pagination / Worker Expiry State

- **Client Scoped Public Card Cache (Transient Browser Storage, Non-Authoritative)**:
  - **Cache Gate & Keying**: Activated ONLY after authentication session resolution finishes (`authLoading === false`). Keyed strictly by `{viewerKey, mode, filters, page}` (where `viewerKey` isolates Guest vs distinct signed-in `user.id` + `mode` so account changes, sign-out, or expiry never leak previous viewer data).
  - **Public-Only Payload & Exclusions**: Stores only non-private `PublicClassSummary[]` items (`!is_direct_booking`), `total`, `page`, `page_size`, and timestamp. Targeted private direct invitations (`is_direct_booking = true`) are NEVER written into cached board entries and stay live-fetched strictly for the authenticated targeted Tutor.
  - **Stale-While-Revalidate & Scroll Preservation**: On return navigation or reload, restores matching cached public cards and surface-scoped `sessionStorage` scroll position (`/` vs `/classes`), immediately runs background revalidation guarded by `AbortController` + monotonic sequence numbers, and invalidates cached snapshots on all request/application/selection/direct-booking mutations (`publish`, `close`, `apply`, `withdraw`, `reapply`, `direct-accept`, `direct-decline`, `select`).
- **Backend Database Pagination & Background Worker Expiry**:
  - `GET /api/classes` performs filtering, ordering, `offset`/`limit` slicing, and exact total counting directly in the database query layer while keeping the exact `PublicClassListResponse` schema (`items`, `total`, `page`, `page_size`).
  - Direct-booking expiry sweeps (`expire_direct_tuition_requests`) run in the maintenance worker while it is active. Without that worker, class reads retain the existing expiry check.
