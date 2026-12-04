# SQL Migration File Names & X1 Execution Order

Use `YYYYMMDDHHMMSS_description.sql` with a unique UTC timestamp and a short lowercase description in `snake_case`.

Migrations run strictly in ascending timestamp order. A migration that references a table must come after the migration that creates it.

## Shared Migration Order (X1, X2, Tutor Workflow, Insurance & Tuition Hardening - 14 Migrations)

1. `20261116090000_create_account_profiles.sql` - Auth core (`public.profiles`, `provision_account_profile`, `public.public_tutor_identities`).
2. `20261123180000_fix_account_profiles_and_storage.sql` - Auth profile fixes, OAuth metadata trigger sync, and public `avatars` bucket.
3. `20261126050000_allow_avatar_delete_policy.sql` - Auth `avatars` bucket owner-only `DELETE` RLS policy for safe orphan avatar cleanup (PR #59).
4. `20261126090000_create_tutor_foundation.sql` - Tutor onboarding, profiles, revisions (with auto-incrementing `review_version` trigger), private credentials (`tutor-credentials` bucket), AI CV history, `tutor_payout_accounts`, `public.public_tutors` view, and atomic Admin RPCs (`approve_tutor_application`, `approve_tutor_profile_revision`, `reject_tutor_application`, `reject_tutor_profile_revision`).
5. `20261126091000_create_tuition_foundation.sql` - Tuition requests, private addresses, Learner availability slots, class applications (with `UNIQUE(id, request_id)` and `UNIQUE(id, request_id, tutor_id)`), outbox events, deferred schedule validation triggers, and lifecycle RPCs.
6. `20261126092000_create_insurance_and_notifications_foundation.sql` - Managing & 30-day insurance tables (11 tables with `ON DELETE RESTRICT`, composite FKs, immutable decisions/completed payouts, and anti-double-payout guards), shared `email_notifications` (`X5`), private `insurance-evidence` bucket, `get_released_engagement_contact` RPC, and `public.tutor_schedule_overview` (`UC-11`) view.
7. `20261128090000_harden_x2_rls_policies.sql` - X2 RLS & access-control hardening across all 24 tables, 3 buckets, and Admin User-JWT paths (pending-parent credential guards, Dual-Role `active_role = 'tutor'` isolation, suspension sync, Tutor-only brokerage/refund visibility, active-ticket evidence lock, cancelled-engagement contact cutoff, and server-side `avatars` size/MIME limits).
8. `20261129090000_increase_avatar_bucket_limit_10mb.sql` - Raises `avatars` bucket server-side `file_size_limit` from 2 MB to 10 MB while keeping `image/png` and `image/jpeg` MIME enforcement.
9. `20261129100000_tutor_workflow_helpers_gender_and_guard.sql` - Tutor workflow ACID RPCs (`submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials`), DB-level `BEFORE INSERT` credential Storage existence/metadata guard (`verify_tutor_credential_storage_object`), X2-aligned unreferenced-only Storage `DELETE` & pending credential soft-deactivation, and public `approved_gender` column/view/sync triggers (preserving X2 Admin RPCs untouched).
10. `20261129110000_extend_insurance_for_prestart_and_rpcs.sql` - Managing & Insurance PA4 extensions: pre-start `19-A1` claims (`NULL` start/coverage dates, `sessions_taught = 0`), single submitted schedule report lock (`17a-A6`), `payment_exception_dispositions` (`18-A6` / `18-A10`), `recruitment_paused_at` (`FR-013`) & selective `closed_by_assignment_id` reopen (`22-A5`), complete UUID `operation_id` idempotency keys, and atomic `SECURITY DEFINER` RPCs.
11. `20261130100000_deprecate_tutor_desired_hourly_rate.sql` - PA4 PR #76 Tutor alignment (`expand -> contract` phase): drops `NOT NULL` on `tutor_applications.proposed_hourly_rate_vnd` and `tutor_profiles.hourly_rate_vnd`, removes `hourly_rate_vnd` from `public.public_tutors`, and updates `submit_tutor_application` and `save_tutor_profile_changes` RPCs to omit desired hourly tuition while preserving X1/X2 compatibility.
12. `20261201090000_limit_tutor_cv_generations.sql` - Reserves up to three AI CV generation attempts per account via advisory transaction lock on `tutor_ai_cv_generations`.
13. `20261202150000_harden_tuition_schedule_and_unit_rules.sql` - PA4 PR #84 Tuition DB rules hardening: switches `tuition_requests.price_unit` and `class_applications.proposed_rate_unit` column defaults and `publish_tuition_request()` fallback from `'hour'` to `'session'` (preserving legacy `'hour'` rows), enforces equal lesson durations across fixed-schedule `availability_slots` in `validate_tuition_schedule()`, and enforces `proposed_rate_unit = request.price_unit` in `guard_tuition_application()`.
14. `20261204120000_count_only_succeeded_cv_generations.sql` - Updates `reserve_tutor_cv_generation` for UC-25 so only `'succeeded'`/`'applied'` rows consume the 3-attempt quota and layouts (`failed` and stale `pending > 150s` rows never deduct attempts).

For the full ERD, cross-module enum contract, conflict resolution decisions, and replay verification log, see [X1 Shared Database Schema](../../../docs/analysis-and-design/architecture/x1_shared_database_schema.md) and [X2 RLS & Access Control Audit](../../../docs/analysis-and-design/architecture/x2_rls_access_control_audit.md).

Migration 9 (`20261129100000`), Migration 10 (`20261129110000`), and Migration 11 (`20261130100000`) run strictly in ascending timestamp order. No hosted database was changed.

## CV generation quota

Apply `20261201090000_limit_tutor_cv_generations.sql` and `20261204120000_count_only_succeeded_cv_generations.sql` after the existing Tutor/Insurance migrations. They reserve up to three **successful** AI CV generations (`status IN ('succeeded', 'applied')`) per account using an advisory transaction lock on `tutor_ai_cv_generations`, with one unused layout per successful result. Failed provider attempts and stale abandoned pending requests (`> 150s`) never deduct quota or lock layouts. Historical rows without `three-templates-v1` are excluded. Verified in isolated PGlite via `src/supabase/tests/cv_generation_quota.test.mjs`.

## Tuition schedule & price-unit hardening

Apply `20261202150000_harden_tuition_schedule_and_unit_rules.sql` after `20261201090000_limit_tutor_cv_generations.sql`. It changes `tuition_requests.price_unit`, `class_applications.proposed_rate_unit`, and `publish_tuition_request()` fallback from `'hour'` to `'session'` while keeping legacy `'hour'` rows intact, requires identical lesson duration across all slots of a `fixed` schedule, and enforces `class_applications.proposed_rate_unit = tuition_requests.price_unit` in `guard_tuition_application()`. Verified in isolated PGlite via `src/supabase/tests/tuition_db_rules_hardening.test.mjs`.
