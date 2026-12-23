# Data Model & Schema Mapping: Tutor Onboarding, Verification & Read-Only Schedule

**Feature Directory**: `specs/002-tutor-profiles`  
**Date**: 2026-12-05  
**Author**: Nguyễn Trần Trọng Nhân · **Reviewer**: Nguyễn Thúy Hiền · **Editor**: Nguyễn Trần Trọng Nhân  

---

## 1. Authoritative X1 Supabase Baseline

All core tables, views, Admin RPCs, and the private storage bucket are deployed on top of the 14 existing SQL migrations applied on `main` (immutable baseline):
- [20261126090000_create_tutor_foundation.sql](../../supabase/migrations/20261126090000_create_tutor_foundation.sql)
- [20261126092000_create_insurance_and_notifications_foundation.sql](../../supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql)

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
| `proposed_hourly_rate_vnd` | `bigint` NULL *(Deprecated in #11)* | Legacy column relaxed via `DROP NOT NULL`; omitted (`NULL`) by API/UI |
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
| Identity & Status | `id`, `account_id` (UNIQUE), `tutor_code` (immutable sequential `100001+`), `verification_status` (`'verified' \| 'suspended'`), `current_application_id`, `verified_at`, `verified_by` | Controlled exclusively by Admin approval and suspension/reinstatement RPCs |
| **Suspension & Reinstatement Audit (`UC-09.2`)** | `suspended_reason`, `suspended_at`, `suspended_by`, `reinstated_at`, `reinstated_by`, `reinstated_note` *(Admin-only)*, `suspension_version`, `last_suspension_op_id` | Controlled exclusively by `suspend_tutor_profile` and `reinstate_tutor_profile` Admin RPCs (`suspension_version` enforces optimistic concurrency; `last_suspension_op_id` provides uncertain-outcome reconciliation). `reinstated_note` is strictly internal and must never be exposed to Learners or public endpoints |
| **Immediate Self-Managed Fields (UC-10 Step 1)** | `is_public`, `teaching_formats`, `teaching_areas`, `draft_teaching_areas`, `approved_gender`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, `approved_has_experience`, `approved_experience_workplace`, `approved_experience_period`, `approved_experience_summary`, `approved_experience_items` (`jsonb` array, 0–5 `{workplace, period, summary}` items validated by `is_valid_tutor_experience_items()`), `last_immediate_save_op_id` | Owner (`verified`, `active_role = 'tutor'`) updates strictly via `save_tutor_profile_changes` `SECURITY DEFINER` RPC (direct `authenticated` `UPDATE` grants on `approved_*` columns are revoked); published immediately on valid save, even during mixed saves; **preserved** when Admin approves a `moderated_only` profile revision (`approved_experience_items` dual-syncs to legacy `approved_has_experience`/`workplace`/`period`/`summary` columns; `hourly_rate_vnd` deprecated/omitted) |
| **Admin-Moderated Identity & Academic Fields (UC-10 Step 2 / UC-09)** | `tutor_avatar_url`, `declared_full_name` *(private)*, `approved_applicant_group`, `approved_institution`, `approved_academic_details` | Updated **only** by `approve_tutor_application` or `approve_tutor_profile_revision` RPCs; never directly writable by `authenticated` |

**Invariants**:
- `tutor_profiles_formats_areas_check`: `teaching_formats` non-empty; `'in_person'` requires non-empty `teaching_areas`; `'online'`-only requires `teaching_areas = '{}'`. Inactive areas persist in `draft_teaching_areas`.
- `public.public_tutors` security-barrier view joins `tutor_profiles` with `public.public_tutor_identities` (`display_name`, `avatar_url`) filtered by `is_public = true AND verification_status = 'verified'`, exposing `approved_gender` alongside approved teaching fields (and `teaching_formats`, `teaching_areas`) with zero `hourly_rate_vnd`, CCCD name, application phone/email, credential columns, or `suspended_*` / `reinstated_*` fields.
- **UC-22 Escalation Boundary**: `UC-09.2` also receives serious-violation referrals escalated from `UC-22`, but creating a dispute ticket or referral in `UC-22` never changes `verification_status` or `public.profiles.is_tutor` until an authorized Administrator explicitly confirms suspension via `suspend_tutor_profile`.
- **Suspended State Enforcement**: When `verification_status = 'suspended'`, `trg_tutor_profiles_sync_suspension` forces `public.profiles.is_tutor = false` and `active_role = 'learner'`; `UC-10`, `UC-11`, `UC-15`, `UC-25`, and `approve_tutor_profile_revision` remain blocked until reinstated (`reinstate_tutor_profile`) or re-applied (`UC-07`) and re-approved (`UC-09`). `UC-07` re-application and `UC-08` (`2g` suspended view) remain accessible to the owning user.

**State Transitions (`verification_status`)**:
- `(none)` → `'verified'` via `approve_tutor_application`
- `'verified'` → `'suspended'` via `suspend_tutor_profile` (requires non-empty `reason`, increments `suspension_version`, records `suspended_by`/`suspended_at`/`last_suspension_op_id`, preserves prior `approved_*` snapshot for reinstatement, and closes any matching `pending` rows in `public.tutor_suspension_referrals` as `'suspended'`)
- `'suspended'` → `'verified'` via `reinstate_tutor_profile` (increments `suspension_version`, records `reinstated_by`/`reinstated_at`/optional internal `reinstated_note`/`last_suspension_op_id`, restores `is_tutor = true` and visibility of the last approved teaching profile when `is_public = true`) or via fresh `UC-07` application + `UC-09` `approve_tutor_application`

### 2.2b `public.tutor_suspension_referrals` (UC-09.2 Admin-Only Referral Table from UC-22)

| Column | Type | Constraints / Business Rules |
| :--- | :--- | :--- |
| `id` | `uuid` PK | Default `gen_random_uuid()` |
| `tutor_profile_id` | `uuid` NOT NULL | `REFERENCES public.tutor_profiles(id) ON DELETE RESTRICT` |
| `account_id` | `uuid` NOT NULL | `REFERENCES public.profiles(id) ON DELETE RESTRICT` (`tutor_profiles.account_id`, matching `engagement.tutor_id`) |
| `source_ticket_id` | `uuid` NOT NULL UNIQUE | `REFERENCES public.support_tickets(id) ON DELETE RESTRICT` (`UNIQUE` guarantees at most one referral per dispute ticket: idempotent replay when `pending`, `409` if already `suspended`/`dismissed`) |
| `reason_summary` | `text` NOT NULL | `char_length(btrim(reason_summary)) BETWEEN 10 AND 1000` |
| `status` | `text` NOT NULL DEFAULT `'pending'` | `CHECK (status IN ('pending', 'suspended', 'dismissed'))` |
| `referred_by` | `uuid` NOT NULL | Acting Admin `REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `referred_at` | `timestamptz` NOT NULL DEFAULT `now()` | Timestamp of `UC-22` referral creation |
| `decided_by` | `uuid` NULL | Acting Admin `REFERENCES public.profiles(id) ON DELETE RESTRICT` |
| `decided_at` | `timestamptz` NULL | Timestamp of Admin suspend or dismiss decision |
| `decision_note` | `text` NULL | Suspension reason (when `'suspended'`) or optional internal dismissal note (when `'dismissed'`) |
| `review_version` | `integer` NOT NULL DEFAULT `1` | Optimistic concurrency token checked on dismiss |
| `last_decision_op_id` | `uuid` NULL | Unique partial index `WHERE last_decision_op_id IS NOT NULL` for idempotent reconciliation |

**RLS & Integration Rules**:
- Row Level Security enabled: **`SELECT` permitted exclusively when `public.is_current_user_admin()` is true** (allowing both `UC-09.2` and `UC-22` `GET /api/admin/disputes/{ticket_id}` under Admin JWT to inspect referral state on reload while returning `0` rows to Tutors and Learners). Direct client `INSERT`/`UPDATE`/`DELETE` policies are denied; all writes go through `SECURITY DEFINER` Admin RPCs.
- Creating a referral **never** modifies `tutor_profiles.verification_status` or `profiles.is_tutor`.

---

### 2.3 `public.tutor_profile_revisions` (UC-07 1e, UC-08, UC-09, UC-10)

| Column | Purpose |
| :--- | :--- |
| `id`, `tutor_profile_id`, `account_id` | Composite FK `(tutor_profile_id, account_id)` → `tutor_profiles(id, account_id)` |
| `revision_kind` | `'profile_update' \| 'credential_update' \| 'combined'` |
| `moderated_only` | `boolean not null default false`; strictly server- and SQL-computed (`not has_legacy_teaching and (pending is null or pending.moderated_only)`) with zero direct `authenticated` `INSERT`/`UPDATE` grants; when `true`, `approve_tutor_profile_revision` updates only moderated columns (`tutor_avatar_url`, `declared_full_name`, `approved_applicant_group`, `approved_institution`, `approved_academic_details`) so immediate Step 1 edits are never overwritten |
| `review_version` | Auto-incremented by DB trigger `trg_tutor_profile_revision_bump_version` on every `pending -> pending` update; no client `UPDATE(review_version)` grant |
| `last_operation_id` | Unique `(account_id, last_operation_id)` for UC-10 3c reconciliation |
| `proposed_*` columns | Proposed values for `tutor_avatar_url`, `applicant_group`, `declared_full_name`, `gender`, `institution`, `academic_details`, `subjects`, `grade_levels`, `bio`, `teaching_methods`, `strengths`, `has_experience`, `experience_workplace`, `experience_period`, `experience_summary` (`gender` through `experience_summary` remain populated for transition/legacy non-`moderated_only` revisions) |
| `submitted_rate_snapshot_vnd` | Deprecated legacy snapshot column (written as `NULL` after Migration #11) |
| `status` | `'pending' \| 'approved' \| 'rejected'`; partial unique index enforces ≤ 1 `'pending'` per `tutor_profile_id` |
| `decision_operation_id`, `reviewer_id`, `reviewed_at`, `rejection_feedback` | Managed exclusively by `approve_tutor_profile_revision` / `reject_tutor_profile_revision` RPCs |

**State Machine (`tutor_profile_revisions`)**:
```text
[no pending] --(UC-10 Step 2 moderated edit or credential update)--> pending (review_version = 1, moderated_only = true)
pending --(UC-10 continue editing moderated fields / credential supplement)--> pending (review_version += 1)
pending --(UC-10 immediate-only Step 1 save)--> [unchanged! status, proposals, version, files untouched]
pending --(approve_tutor_profile_revision RPC, moderated_only = true)--> approved (copies proposed portrait/CCCD name/group/institution/academic details to tutor_profiles, preserves all Step 1 immediate fields)
pending --(approve_tutor_profile_revision RPC, moderated_only = false)--> approved (legacy full-teaching publish, still preserving formats/areas)
pending --(reject_tutor_profile_revision RPC with feedback)--> rejected (tutor_profiles approved_* & verified status preserved)
```

---

### 2.4 `public.tutor_credentials` & Storage Bucket `tutor-credentials` (UC-07.1, UC-09, UC-10)

| Column / Constraint | Rule |
| :--- | :--- |
| Parent XOR | Exactly one of `application_id` or `revision_id` is non-null, with composite FK matching `account_id` |
| `category` | `'cccd_front'`, `'cccd_back'`, `'student_card'`, `'enrollment_cert'`, `'transcript'`, `'academic_material'`, `'degree_cert'`, `'employment_proof'`, `'experience_proof'`, `'new_subject_proof'`, `'teaching_proof'` |
| `target_subjects` | `text[]` tagging subjects supported by `'new_subject_proof'` |
| File constraints | `mime_type in ('application/pdf', 'image/png', 'image/jpeg')`, `1 <= file_size_bytes <= 10485760` (10 MB) |
| Storage namespace | `storage_bucket = 'tutor-credentials'`, `storage_path like account_id::text \|\| '/%'`, `storage_path !~* '^https?://'`, UNIQUE `storage_path` |
| `upload_operation_id` | Idempotency token for evidence supplementation & staged uploads |
| `is_active` | Default `true`; set to `false` when owner removes/replaces an attachment on a `pending` record |

**Mandatory Category Validation Matrix (Backend Enforced before Submit/Approval)**:
- **All initial applications**: `cccd_front` (≥ 1 active) **AND** `cccd_back` (≥ 1 active).
- **`student` group**: (`student_card` OR `enrollment_cert` ≥ 1 active) **AND** (`transcript` OR `academic_material` ≥ 1 active).
- **`professional` group**: (`degree_cert` OR `employment_proof` ≥ 1 active); PLUS `experience_proof` (≥ 1 active) whenever `has_experience = true`.
- **UC-10 post-verification documents**: Optional additions/replacements across `cccd_front`, `cccd_back`, `student_card`, `enrollment_cert`, `transcript`, `academic_material`, `degree_cert`, `employment_proof`, `experience_proof`, `teaching_proof`, and `new_subject_proof` attach to the single pending `moderated_only` revision (teaching subjects themselves are self-managed immediately in Step 1 without mandatory proof upload).

---

### 2.5 `public.tutor_schedule_overview` (UC-11 Read-Only Projection)

Read-only security-barrier view filtered internally by `ca.tutor_id = auth.uid()` and `profiles.is_tutor = true`:
- Engagement metadata: `engagement_id`, `tuition_request_id`, `class_title`, `subject`, `grade`, `learner_display_name`, `learning_mode` (`online`/`in_person`), `schedule_type` (`fixed`/`arrange_later`), `sessions_per_week`, `session_minutes`, `engagement_status`, `payment_plan` (`prepaid`/`postpaid`), `commission_rate`, `official_start_date`, `contact_released_at`.
- Latest submitted schedule report: `schedule_report_id`, `report_kind`, `weekly_weekdays`, `weekly_slots` (`[{"day_of_week":"monday","start_time":"18:00","end_time":"19:30"}]`), `first_trial_start_at`, `first_trial_end_at`, `schedule_reported_at`.
- Unresolved learner availability: `request_availability_slots` (`[{"day_of_week":"monday","start_time":"18:00","end_time":"21:00"}]`).

### 2.6 `public.email_notifications` (X5 Transactional Outbox Reuse for UC-09 / UC-09.1 / UC-09.2)

Reuses the X5 `public.email_notifications` table (`UNIQUE (source_event_type, source_event_id, recipient_id, template_key)`), written exclusively via the backend `privileged_client` (`notifications.py`) after resolving the target user's confirmed account email (`email_confirmed_at IS NOT NULL`) rather than `tutor_applications.contact_email`:

| Template Key | Triggering Action | `source_event_type` | `source_event_id` | Content & Privacy Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `tutor_application_approved` | Admin approves initial application (`UC-09`) | `tutor_application` | `application_id` | Outcome summary + link to `/verification-status`; **zero** CCCD/student card/transcript/certificate files or private fields |
| `tutor_application_rejected` | Admin rejects initial application (`UC-09`) | `tutor_application` | `application_id` | Outcome + `rejection_feedback`; **zero** CCCD/student card/transcript/certificate files |
| `tutor_revision_approved` | Admin approves profile revision (`UC-09.1`) | `tutor_profile_revision` | `revision_id` | Outcome summary; **zero** attachments or credential details |
| `tutor_revision_rejected` | Admin rejects profile revision (`UC-09.1`) | `tutor_profile_revision` | `revision_id` | Outcome + `rejection_feedback`; **zero** attachments or credential details |
| `tutor_profile_suspended` | Admin suspends verified tutor (`UC-09.2`) | `tutor_profile` | `{profile_id}:{suspension_version}` | Suspension notice + `suspended_reason` + action timestamp (`UTC+7`) + link to `/verification-status`; **zero** CCCD or private documents |
| `tutor_profile_reinstated` | Admin reinstates suspended tutor (`UC-09.2`) | `tutor_profile` | `{profile_id}:{suspension_version}` | Reinstatement confirmation + action timestamp (`UTC+7`) + link to `/tutor/profile`; omits internal `reinstated_note` and any attachments |

---

## 3. Additive Tutor Migrations (`#9`, `#11`, and Planned `#15`)

Applied baseline files on `main` (immutable):
- `src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql` (#9 strictly additive migration running before #10 Insurance)
- `src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql` (#11 alignment running after #10 Insurance: relaxes `NOT NULL` on `proposed_hourly_rate_vnd` & `hourly_rate_vnd`, removes `hourly_rate_vnd` from `public.public_tutors`, and updates `submit_tutor_application` & `save_tutor_profile_changes` RPCs to omit desired hourly tuition)

Implemented additive Migration `#16` (`20261205180000_tutor_suspension_management.sql`):
1. **Additive Columns & Constraints on `public.tutor_profiles`**:
   - `suspended_reason text NULL`
   - `suspended_at timestamptz NULL`
   - `suspended_by uuid NULL REFERENCES public.profiles(id)`
   - `reinstated_at timestamptz NULL`
   - `reinstated_by uuid NULL REFERENCES public.profiles(id)`
   - `reinstated_note text NULL`
   - `suspension_version integer NOT NULL DEFAULT 0`
   - `last_suspension_op_id uuid NULL`
   - Unique partial index on `last_suspension_op_id WHERE last_suspension_op_id IS NOT NULL` and check constraint requiring `verification_status <> 'suspended' OR (suspended_reason IS NOT NULL AND char_length(btrim(suspended_reason)) > 0)`.
2. **`public.tutor_suspension_referrals` Table & Admin-Only RLS**:
   - Create `public.tutor_suspension_referrals` with `source_ticket_id uuid NOT NULL UNIQUE REFERENCES public.support_tickets(id) ON DELETE RESTRICT`, `tutor_profile_id uuid NOT NULL REFERENCES public.tutor_profiles(id) ON DELETE RESTRICT`, `account_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT`, `reason_summary` length check (`10..1000`), `status IN ('pending', 'suspended', 'dismissed')`, audit/version columns, unique partial index on `last_decision_op_id`, index on `tutor_profile_id`, and Admin-only `SELECT` RLS policy (`public.is_current_user_admin()`).
3. **Suspension Guard & X2 Trigger Preservation**:
   - Preserve `trg_tutor_profiles_sync_suspension` (`verification_status = 'suspended'` → `public.profiles.is_tutor = false, active_role = 'learner'`).
   - Guard `public.approve_tutor_profile_revision` so approving a pending profile revision while `tutor_profiles.verification_status = 'suspended'` raises an explicit conflict (`TUTOR_SUSPENDED` → `409 Conflict`).
   - Update reinstatement & re-approval sync so returning to `'verified'` restores `public.profiles.is_tutor = true` safely without altering unrelated fields.
4. **SECURITY DEFINER Admin RPCs**:
   - `public.create_tutor_suspension_referral(p_source_ticket_id uuid, p_tutor_account_id uuid, p_reason_summary text)`: Verifies `public.is_current_user_admin()`, trims and validates `char_length(btrim(p_reason_summary)) BETWEEN 10 AND 1000`, locks `public.tutor_profiles` by `account_id = p_tutor_account_id` (`404` if missing), verifies `public.support_tickets` exists and `support_tickets.engagement_id -> class_engagements.tutor_id = p_tutor_account_id` (`404` if ticket missing, `422 INVALID_REFERRAL_TARGET` on tutor mismatch), checks `public.tutor_suspension_referrals` by `source_ticket_id` (`pending` → returns existing row with `deduplicated: true`; `suspended`/`dismissed` → raises `409 REFERRAL_ALREADY_DECIDED`), rejects already-suspended tutors (`409 ALREADY_SUSPENDED`), inserts `'pending'` referral row without altering `tutor_profiles`, and returns JSONB row (`deduplicated: false`).
   - `public.suspend_tutor_profile(p_profile_id uuid, p_reason text, p_expected_suspension_version integer, p_operation_id uuid, p_referral_id uuid DEFAULT NULL)`: Verifies `public.is_current_user_admin()`, trims and validates non-empty `p_reason`, locks `public.tutor_profiles` `FOR UPDATE`, supports idempotent replay on matching `last_suspension_op_id`, verifies `p_expected_suspension_version` against `suspension_version` (`409 STALE_STATE`), requires `verification_status = 'verified'`, transitions to `'suspended'`, increments `suspension_version`, records `suspended_reason`/`suspended_at`/`suspended_by`/`last_suspension_op_id`, atomically closes any matching `'pending'` rows in `public.tutor_suspension_referrals` on `tutor_profile_id = p_profile_id` as `'suspended'` (recording `decided_by`, `decided_at`, `decision_note`, `last_decision_op_id`), and returns JSONB state (`suspension_version`, `verification_status`, `suspended_at`).
   - `public.dismiss_tutor_suspension_referral(p_referral_id uuid, p_note text, p_expected_review_version integer, p_operation_id uuid)`: Verifies `public.is_current_user_admin()`, locks `public.tutor_suspension_referrals` `FOR UPDATE`, supports idempotent replay on matching `last_decision_op_id`, checks `p_expected_review_version = review_version` (`409 STALE_STATE`), requires `status = 'pending'` (`409 ALREADY_DECIDED`), updates status to `'dismissed'` (`decided_by`, `decided_at`, nullable trimmed `decision_note`, increments `review_version`, sets `last_decision_op_id`) without touching `tutor_profiles` or `profiles`, and returns JSONB state.
   - `public.reinstate_tutor_profile(p_profile_id uuid, p_note text, p_expected_suspension_version integer, p_operation_id uuid)`: Verifies `public.is_current_user_admin()`, locks `public.tutor_profiles` `FOR UPDATE`, supports idempotent replay on matching `last_suspension_op_id`, verifies `p_expected_suspension_version` (`409 STALE_STATE`), requires `verification_status = 'suspended'`, restores `verification_status = 'verified'`, increments `suspension_version`, records `reinstated_at`/`reinstated_by`/nullable trimmed `reinstated_note`/`last_suspension_op_id`, syncs `public.profiles.is_tutor = true`, and returns JSONB state (`suspension_version`, `verification_status`, `reinstated_at`).
   - Grants `EXECUTE` on all 4 RPCs exclusively to `authenticated` (with internal `is_current_user_admin()` enforcement).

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
4. **ACID RPC Helper Functions & Read Views** (granted to `authenticated`):
   - `public.submit_tutor_application(p_payload jsonb, p_credentials jsonb) returns uuid` (`SECURITY INVOKER`): validates idempotency by `client_submission_id`, inserts `tutor_applications` + all `tutor_credentials` rows atomically.
   - `public.save_tutor_profile_changes(p_operation_id uuid, p_immediate jsonb, p_revision jsonb, p_credentials jsonb) returns jsonb` (`SECURITY DEFINER`, `set search_path = ''`, explicit caller/Tutor-mode/verified guards + revoked direct `approved_*` column grants in Migration `#28`): executes immediate-only Step 1 updates (including `is_public`, formats, areas, gender, subjects, grades, bio, teaching methods, strengths, and multi-entry `experience_items` dual-synced to legacy experience columns), Step 2 `moderated_only` identity/portrait/academic/credential updates (`tutor_avatar_url`, `declared_full_name`, `applicant_group`, `institution`, `academic_details`, `new_credentials` including `'teaching_proof'`), or mixed saves in one transaction; preserves existing pending revision when `p_revision is null`; bumps `review_version` cleanly after credential inserts.
   - `public.supplement_tutor_revision_credentials(p_revision_id uuid, p_upload_operation_id uuid, p_credentials jsonb) returns jsonb` (`SECURITY INVOKER`): idempotently inserts active `tutor_credentials` rows onto a `pending` revision and touches `tutor_profile_revisions.updated_at` so `review_version` increments atomically.
   - `public.tutor_schedule_overview` (`UC-11`, hardened in X2): exposes `engagement_id`, `class_title`, `subject`, `grade`, `learner_display_name`, `payment_plan`, `commission_rate`, `schedule_type`, `engagement_status`, `official_start_date`, `contact_released_at`, `schedule_report_id`, `weekly_slots`, `first_trial_start_at`, `first_trial_end_at`, and `request_availability_slots` strictly to the owning Verified Tutor in Tutor Mode, enabling `GET /api/tutors/me/schedule` to project both calendar entries and `reportable_classes` (`contact_released_at IS NOT NULL`, `schedule_report_id IS NULL`, active monitoring, non-cancelled, excluding `prepaid + fixed`).

Implemented additive Migration `#28` (`src/supabase/migrations/20261216120000_flexible_tutor_profile_and_multi_experience.sql`):
- Adds `declared_full_name` and `approved_experience_items jsonb not null default '[]'::jsonb` (validated at table level via immutable `public.is_valid_tutor_experience_items(jsonb)` for 0–5 `{workplace, period, summary}` objects) onto `public.tutor_profiles`, with resilient legacy backfills (`'Kinh nghiệm giảng dạy'` / `'Đã kê khai'` fallbacks and `200`/`120`/`500` bounds) and updated `sync_tutor_profile_avatar_from_application()` (clearing `approved_experience_items` when `approved_has_experience = false`).
- Revokes direct `authenticated` `UPDATE` grants on `approved_*` columns and `INSERT`/`UPDATE` grants on `tutor_profile_revisions.moderated_only` so all Step 1 / Step 2 writes flow exclusively through `save_tutor_profile_changes` (`SECURITY DEFINER`, `set search_path = ''`, explicit `is_tutor` + `active_role = 'tutor'` + `verification_status = 'verified'` verification, strict JSON validation, and server-derived `moderated_only`).
- Adds `'teaching_proof'` to `public.tutor_credentials` `category` check and `moderated_only boolean not null default false` onto `public.tutor_profile_revisions`.
- Updates `sync_tutor_profile_gender_from_revision()`, `save_tutor_profile_changes(uuid, jsonb, jsonb, jsonb)`, and `approve_tutor_profile_revision(uuid, integer, uuid)` (aligned `tutor_profiles -> tutor_profile_revisions` `FOR UPDATE` lock ordering and non-clobbering `moderated_only` branch).
