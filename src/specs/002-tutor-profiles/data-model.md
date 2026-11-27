# Data Model & Schema Mapping: Tutor Onboarding, Verification & Read-Only Schedule

**Feature Directory**: `specs/002-tutor-profiles`  
**Branch**: `feat/tutor-onboarding-academic-verify-schedule`  
**Date**: 2026-11-27  
**Author**: Nguyễn Trần Trọng Nhân · **Reviewer**: Nguyễn Thúy Hiền · **Editor**: Nguyễn Trần Trọng Nhân  

---

## 1. Reused Merged X1 Foundation (Do Not Recreate)

All core tables, views, Admin RPCs, and the private storage bucket are already merged into `main`:
- [20261126090000_create_tutor_foundation.sql](../../../supabase/migrations/20261126090000_create_tutor_foundation.sql)
- [20261126092000_create_insurance_and_notifications_foundation.sql](../../../supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql)

Out-of-scope X1 tables (`public.tutor_ai_cv_generations`, `public.tutor_payout_accounts`) remain untouched by `002-tutor-profiles`.

---

## 2. Entity Mapping & Field Rules

### 2.1 `public.tutor_applications` (UC-07, UC-08, UC-09)

| Column | Type | Constraints / Business Rules |
| :--- | :--- | :--- |
| `id` | `uuid` PK | Default `gen_random_uuid()`; unique `(id, account_id)` |
| `application_code` | `text` UNIQUE | Human-readable code (e.g. `APP-YYYYMMDD-XXXXXX`) |
| `account_id` | `uuid` FK → `profiles(id)` | Owner account; never altered |
| `client_submission_id` | `uuid` NULL | Unique `(account_id, client_submission_id)` for UC-07 3c reconciliation |
| `declared_full_name` | `text` NOT NULL | Private CCCD identity (distinct from `profiles.display_name`) |
| `application_phone` | `text` NOT NULL | Private application contact phone |
| `application_email` | `text` NOT NULL | Private application contact email |
| `gender` | `text` NULL | `'male' \| 'female' \| 'other' \| 'prefer_not_to_say'` or `NULL` (UI shows `Chưa cung cấp`) |
| `applicant_group` | `text` NOT NULL | `'student' \| 'professional'` |
| `institution` | `text` NOT NULL | School/university or workplace/organization |
| `academic_details` | `text` NOT NULL | Academic or professional summary (no GPA/age/student-ID threshold) |
| `proposed_subjects` | `text[]` NOT NULL | Non-empty subject list validated at API layer |
| `proposed_grade_levels` | `text[]` NOT NULL | Subset of `grade_1..grade_12`, `university`, `other`; non-empty at API layer |
| `proposed_hourly_rate_vnd` | `bigint` NOT NULL | `> 0` (displayed as `₫/giờ`) |
| `teaching_formats` | `text[]` NOT NULL | Non-empty subset of `['online', 'in_person']` |
| `teaching_areas` | `text[]` NOT NULL | Non-empty iff `'in_person'` in `teaching_formats`; empty `{}` when `'online'`-only |
| `bio` | `text` NOT NULL | Personal introduction |
| `teaching_methods` | `text` NOT NULL | Teaching approach |
| `strengths` | `text` NOT NULL | Optional, default `''` |
| `has_experience` | `boolean` NOT NULL | Default `false` |
| `experience_workplace` | `text` NULL | Required non-blank when `applicant_group = 'professional' AND has_experience = true` |
| `experience_period` | `text` NULL | Required non-blank when `applicant_group = 'professional' AND has_experience = true` |
| `experience_summary` | `text` NULL | Optional description when experience declared |
| `status` | `text` NOT NULL | `'pending' \| 'approved' \| 'rejected'`; partial unique index enforces ≤ 1 `'pending'` per `account_id` |
| `review_version` | `integer` NOT NULL | `>= 1`; optimistic lock checked by Admin RPCs |
| `decision_operation_id` | `uuid` NULL | Unique `(id, decision_operation_id)` for UC-09 3d idempotency |
| `reviewer_id`, `reviewed_at` | `uuid`, `timestamptz` | Set atomically by Admin RPC |
| `rejection_feedback` | `text` NULL | CHECK requires non-blank when `status = 'rejected'` |

**State Machine (`tutor_applications`)**:
```text
[none] --(UC-07 submit)--> pending
pending --(approve_tutor_application RPC)--> approved (+ upserts tutor_profiles, sets profiles.is_tutor = true)
pending --(reject_tutor_application RPC with feedback)--> rejected
rejected --(UC-07 resubmit)--> [new row inserted as pending; old rejected row retained for audit]
```

---

### 2.2 `public.tutor_profiles` (UC-09, UC-10)

| Field Group | Columns | Publication & Update Authority |
| :--- | :--- | :--- |
| Identity & Status | `id`, `account_id` (UNIQUE), `verification_status` (`'verified' \| 'suspended'`), `current_application_id`, `verified_at`, `verified_by` | Controlled exclusively by Admin approval RPCs |
| **Immediate Fields (UC-10)** | `is_public`, `hourly_rate_vnd`, `teaching_formats`, `teaching_areas`, `draft_teaching_areas`, `last_immediate_save_op_id` | Owner (`verified`) can update directly; published immediately on valid save, even during mixed saves; **preserved** when Admin approves a profile revision |
| **Approved Reviewed Fields (UC-10)** | `approved_applicant_group`, `approved_institution`, `approved_academic_details`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, `approved_has_experience`, `approved_experience_workplace`, `approved_experience_period`, `approved_experience_summary` | Updated **only** by `approve_tutor_application` or `approve_tutor_profile_revision` RPCs; never directly writable by `authenticated` |

**Invariants**:
- `tutor_profiles_formats_areas_check`: `teaching_formats` non-empty; `'in_person'` requires non-empty `teaching_areas`; `'online'`-only requires `teaching_areas = '{}'`. Inactive areas persist in `draft_teaching_areas`.
- `public.public_tutors` security-barrier view joins `tutor_profiles` with `public.public_tutor_identities` (`display_name`, `avatar_url`) filtered by `is_public = true AND verification_status = 'verified'`. Zero private identity or credential columns are exposed.

---

### 2.3 `public.tutor_profile_revisions` (UC-07 1e, UC-08, UC-09, UC-10)

| Column | Purpose |
| :--- | :--- |
| `id`, `tutor_profile_id`, `account_id` | Composite FK `(tutor_profile_id, account_id)` → `tutor_profiles(id, account_id)` |
| `revision_kind` | `'profile_update' \| 'credential_update' \| 'combined'` |
| `review_version` | Auto-incremented by DB trigger `trg_tutor_profile_revision_bump_version` on every `pending -> pending` update; no client `UPDATE(review_version)` grant |
| `last_operation_id` | Unique `(account_id, last_operation_id)` for UC-10 3c reconciliation |
| `proposed_*` columns | Proposed values for `applicant_group`, `declared_full_name`, `gender`, `institution`, `academic_details`, `subjects`, `grade_levels`, `bio`, `teaching_methods`, `strengths`, `has_experience`, `experience_workplace`, `experience_period`, `experience_summary` |
| `submitted_rate_snapshot_vnd` | Read-only snapshot of hourly rate at revision submission time (displayed in UC-08 receipt; **never** overwrites `tutor_profiles.hourly_rate_vnd` on approval) |
| `status` | `'pending' \| 'approved' \| 'rejected'`; partial unique index enforces ≤ 1 `'pending'` per `tutor_profile_id` |
| `decision_operation_id`, `reviewer_id`, `reviewed_at`, `rejection_feedback` | Managed exclusively by `approve_tutor_profile_revision` / `reject_tutor_profile_revision` RPCs |

**State Machine (`tutor_profile_revisions`)**:
```text
[no pending] --(UC-10 reviewed edit or UC-07 1b credential update)--> pending (review_version = 1)
pending --(UC-10 continue editing reviewed fields / credential supplement)--> pending (review_version += 1)
pending --(UC-10 immediate-only save)--> [unchanged! status, proposals, version, files untouched]
pending --(approve_tutor_profile_revision RPC)--> approved (copies proposed_* to tutor_profiles.approved_*, preserves immediate fields)
pending --(reject_tutor_profile_revision RPC with feedback)--> rejected (tutor_profiles approved_* & verified status preserved)
```

---

### 2.4 `public.tutor_credentials` & Storage Bucket `tutor-credentials` (UC-07.1, UC-09, UC-10)

| Column / Constraint | Rule |
| :--- | :--- |
| Parent XOR | Exactly one of `application_id` or `revision_id` is non-null, with composite FK matching `account_id` |
| `category` | `'cccd_front'`, `'cccd_back'`, `'student_card'`, `'enrollment_cert'`, `'transcript'`, `'academic_material'`, `'degree_cert'`, `'employment_proof'`, `'experience_proof'`, `'new_subject_proof'` |
| `target_subjects` | `text[]` tagging subjects supported by `'new_subject_proof'` |
| File constraints | `mime_type in ('application/pdf', 'image/png', 'image/jpeg')`, `1 <= file_size_bytes <= 10485760` (10 MB) |
| Storage namespace | `storage_bucket = 'tutor-credentials'`, `storage_path like account_id::text || '/%'`, `storage_path !~* '^https?://'`, UNIQUE `storage_path` |
| `upload_operation_id` | Idempotency token for evidence supplementation & staged uploads |
| `is_active` | Default `true`; set to `false` when owner removes/replaces an attachment on a `pending` record |

**Mandatory Category Validation Matrix (Backend Enforced before Submit/Approval)**:
- **All initial applications**: `cccd_front` (≥ 1 active) **AND** `cccd_back` (≥ 1 active).
- **`student` group**: (`student_card` OR `enrollment_cert` ≥ 1 active) **AND** (`transcript` OR `academic_material` ≥ 1 active).
- **`professional` group**: (`degree_cert` OR `employment_proof` ≥ 1 active); PLUS `experience_proof` (≥ 1 active) whenever `has_experience = true`.
- **UC-10 adding new subject(s)**: `new_subject_proof` (≥ 1 active) with `target_subjects` covering newly proposed subjects not in `tutor_profiles.approved_subjects`.

---

### 2.5 `public.tutor_schedule_overview` (UC-11 Read-Only Projection)

Read-only security-barrier view filtered internally by `ca.tutor_id = auth.uid()` and `profiles.is_tutor = true`:
- Engagement metadata: `engagement_id`, `tuition_request_id`, `class_title`, `subject`, `grade`, `learner_display_name`, `learning_mode` (`online`/`in_person`), `schedule_type` (`fixed`/`arrange_later`), `sessions_per_week`, `session_minutes`, `engagement_status`, `payment_plan` (`prepaid`/`postpaid`), `commission_rate`, `official_start_date`, `contact_released_at`.
- Latest submitted schedule report: `schedule_report_id`, `report_kind`, `weekly_weekdays`, `weekly_slots` (`[{"day_of_week":"monday","start_time":"18:00","end_time":"19:30"}]`), `first_trial_start_at`, `first_trial_end_at`, `schedule_reported_at`.
- Unresolved learner availability: `request_availability_slots` (`[{"day_of_week":"monday","start_time":"18:00","end_time":"21:00"}]`).

---

## 3. Minimal Additive Migration Specification (X2 Policies + ACID Helpers)

File: `src/supabase/migrations/20261127090000_tutor_workflow_helpers_and_x2_policies.sql` (strictly additive; zero changes to X1 files):

1. **X2 Pending Credential Policies**:
   - `GRANT UPDATE (is_active) ON public.tutor_credentials TO authenticated;`
   - RLS policy `tutor_credentials_owner_deactivate_pending` (`FOR UPDATE TO authenticated`): `USING` owner + active + parent application/revision is `pending`; `WITH CHECK` owner + `is_active = false`.
   - Storage policy `"Tutors delete own pending credentials"` (`FOR DELETE TO authenticated` on `storage.objects`): restricted strictly to `bucket_id = 'tutor-credentials'` AND `name LIKE (SELECT auth.uid())::text || '/%'` AND (`name LIKE (SELECT auth.uid())::text || '/staging/%'` OR a matching `public.tutor_credentials` row owned by `auth.uid()` is inactive (`is_active = false`) or linked to a `pending` parent application/revision) — preserving immutable audit files for approved/rejected records.
2. **ACID `SECURITY INVOKER` Helper Functions** (granted to `authenticated`):
   - `public.submit_tutor_application(p_payload jsonb, p_credentials jsonb) returns uuid`: validates idempotency by `client_submission_id`, inserts `tutor_applications` + all `tutor_credentials` rows atomically.
   - `public.save_tutor_profile_changes(p_immediate jsonb, p_revision jsonb, p_credentials jsonb) returns jsonb`: executes immediate-only, reviewed-only, or mixed save in one transaction; preserves existing pending revision when `p_revision is null`; **coalesces any omitted `proposed_*` field from existing pending revision → `tutor_profiles.approved_*`** (preventing `NOT NULL` errors on `proposed_bio`/`proposed_teaching_methods` during single-field reviewed edits while retaining unchanged proposals); bumps `review_version` via existing trigger when updating a pending revision.
   - `public.supplement_tutor_revision_credentials(p_revision_id uuid, p_upload_operation_id uuid, p_credentials jsonb) returns jsonb`: idempotently inserts active `tutor_credentials` rows onto a `pending` revision and touches `tutor_profile_revisions.updated_at` so `review_version` increments atomically.
