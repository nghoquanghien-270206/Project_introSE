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
| `proposed_hourly_rate_vnd` | `bigint` NULL *(Deprecated in #11)* | Legacy column relaxed via `DROP NOT NULL`; omitted (`NULL`) by API/UI under PA4 PR #76 |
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
| **Immediate Fields (UC-10)** | `is_public`, `teaching_formats`, `teaching_areas`, `draft_teaching_areas`, `last_immediate_save_op_id` | Owner (`verified`) can update directly; published immediately on valid save, even during mixed saves; **preserved** when Admin approves a profile revision (`hourly_rate_vnd` relaxed to `NULL` / omitted by PA4 PR #76) |
| **Approved Reviewed Fields (UC-10)** | `approved_applicant_group`, `approved_gender`, `approved_institution`, `approved_academic_details`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, `approved_has_experience`, `approved_experience_workplace`, `approved_experience_period`, `approved_experience_summary` | Updated **only** by `approve_tutor_application` or `approve_tutor_profile_revision` RPCs; never directly writable by `authenticated` |

**Invariants**:
- `tutor_profiles_formats_areas_check`: `teaching_formats` non-empty; `'in_person'` requires non-empty `teaching_areas`; `'online'`-only requires `teaching_areas = '{}'`. Inactive areas persist in `draft_teaching_areas`.
- `public.public_tutors` security-barrier view joins `tutor_profiles` with `public.public_tutor_identities` (`display_name`, `avatar_url`) filtered by `is_public = true AND verification_status = 'verified'`, exposing `approved_gender` alongside approved teaching fields (and `teaching_formats`, `teaching_areas`) with zero `hourly_rate_vnd`, CCCD name, application phone/email, or credential columns.

---

### 2.3 `public.tutor_profile_revisions` (UC-07 1e, UC-08, UC-09, UC-10)

| Column | Purpose |
| :--- | :--- |
| `id`, `tutor_profile_id`, `account_id` | Composite FK `(tutor_profile_id, account_id)` → `tutor_profiles(id, account_id)` |
| `revision_kind` | `'profile_update' \| 'credential_update' \| 'combined'` |
| `review_version` | Auto-incremented by DB trigger `trg_tutor_profile_revision_bump_version` on every `pending -> pending` update; no client `UPDATE(review_version)` grant |
| `last_operation_id` | Unique `(account_id, last_operation_id)` for UC-10 3c reconciliation |
| `proposed_*` columns | Proposed values for `applicant_group`, `declared_full_name`, `gender`, `institution`, `academic_details`, `subjects`, `grade_levels`, `bio`, `teaching_methods`, `strengths`, `has_experience`, `experience_workplace`, `experience_period`, `experience_summary` |
| `submitted_rate_snapshot_vnd` | Deprecated legacy snapshot column (written as `NULL` after Migration #11 under PA4 PR #76) |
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

## 3. Additive Tutor Migrations (`#9` and `#11`)

Files:
- `src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql` (strictly additive #9 migration running before #10 Insurance; zero edits to X1, X2, or M8 files)
- `src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql` (#11 PA4 PR #76 alignment running after #10 Insurance: relaxes `NOT NULL` on `proposed_hourly_rate_vnd` & `hourly_rate_vnd`, removes `hourly_rate_vnd` from `public.public_tutors`, and updates `submit_tutor_application` & `save_tutor_profile_changes` RPCs to omit desired hourly tuition)

1. **X2-Aligned Pending Credential Deactivation & Unreferenced Storage Delete**:
   - `GRANT UPDATE (is_active) ON public.tutor_credentials TO authenticated;` with `tutor_credentials_owner_deactivate_pending` policy.
   - `public.is_tutor_credential_path_referenced(p_bucket, p_path)` (`SECURITY DEFINER`) + `"Tutors delete unreferenced own credentials"` Storage `DELETE` policy: allows deleting ONLY unreferenced orphan objects under `{uid}/%` (preserving referenced files for X2 audit).
2. **DB-Level Storage Existence & Metadata Guard (`BEFORE INSERT ON public.tutor_credentials`)**:
   - `public.verify_tutor_credential_storage_object()` (`SECURITY DEFINER`, `set search_path = ''`, revoked from `public/anon/authenticated`) attached via `trg_tutor_credentials_verify_storage_object`:
     - Enforces `storage_provider = 'supabase'` and `storage_bucket = 'tutor-credentials'`.
     - Requires a matching row in `storage.objects(bucket_id, name)` and verifies `metadata.size` & `metadata.mimetype` whenever present on Supabase Storage.
     - Atomically rolls back direct `INSERT` as well as `submit_tutor_application`, `save_tutor_profile_changes`, and `supplement_tutor_revision_credentials` on violation.
3. **Public Approved Gender & Non-Overwriting Sync Triggers**:
   - `ALTER TABLE public.tutor_profiles ADD COLUMN IF NOT EXISTS approved_gender text CHECK (...)` + partial index `tutor_profiles_public_gender_idx` + idempotent backfill from `tutor_applications.gender`.
   - `CREATE OR REPLACE VIEW public.public_tutors` (`security_invoker = false, security_barrier = true`, `GRANT SELECT TO anon, authenticated`) exposing `tp.approved_gender`.
   - Sync triggers `trg_tutor_profiles_sync_gender_from_app` (`BEFORE INSERT OR UPDATE OF current_application_id`) and `trg_tutor_profile_revision_sync_approved_gender` (`AFTER UPDATE OF status`) publish `gender` / `proposed_gender` into `approved_gender` without redefining X1/X2 Admin RPCs (preserving X2's `suspended`-tutor guard untouched).
4. **ACID `SECURITY INVOKER` Helper Functions** (granted to `authenticated`):
   - `public.submit_tutor_application(p_payload jsonb, p_credentials jsonb) returns uuid`: validates idempotency by `client_submission_id`, inserts `tutor_applications` + all `tutor_credentials` rows atomically.
   - `public.save_tutor_profile_changes(p_operation_id uuid, p_immediate jsonb, p_revision jsonb, p_credentials jsonb) returns jsonb`: executes immediate-only, reviewed-only, or mixed save in one transaction; preserves existing pending revision when `p_revision is null`; coalesces omitted `proposed_*` fields from pending revision → `tutor_profiles.approved_*` (including `approved_gender`); bumps `review_version` via existing trigger.
   - `public.supplement_tutor_revision_credentials(p_revision_id uuid, p_upload_operation_id uuid, p_credentials jsonb) returns jsonb`: idempotently inserts active `tutor_credentials` rows onto a `pending` revision and touches `tutor_profile_revisions.updated_at` so `review_version` increments atomically.
   - `public.tutor_schedule_overview` (`UC-11`, hardened in X2): exposes `engagement_id`, `class_title`, `subject`, `grade`, `learner_display_name`, `payment_plan`, `commission_rate`, `schedule_type`, `engagement_status`, `official_start_date`, `contact_released_at`, `schedule_report_id`, `weekly_slots`, `first_trial_start_at`, `first_trial_end_at`, and `request_availability_slots` strictly to the owning Verified Tutor in Tutor Mode, enabling `GET /api/tutors/me/schedule` to project both calendar entries and `reportable_classes` (`contact_released_at IS NOT NULL`, `schedule_report_id IS NULL`, active monitoring, non-cancelled, excluding `prepaid + fixed`).
