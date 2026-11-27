# SQL Migration File Names & X1 Execution Order

Use `YYYYMMDDHHMMSS_description.sql` with a unique UTC timestamp and a short lowercase description in `snake_case`.

Migrations run strictly in ascending timestamp order. A migration that references a table must come after the migration that creates it.

## Shared Migration Order (X1 Baseline - 6 Migrations)

1. `20261116090000_create_account_profiles.sql` - Auth core (`public.profiles`, `provision_account_profile`, `public.public_tutor_identities`).
2. `20261123180000_fix_account_profiles_and_storage.sql` - Auth profile fixes, OAuth metadata trigger sync, and public `avatars` bucket.
3. `20261126050000_allow_avatar_delete_policy.sql` - Auth `avatars` bucket owner-only `DELETE` RLS policy for safe orphan avatar cleanup (PR #59).
4. `20261126090000_create_tutor_foundation.sql` - Tutor onboarding, profiles, revisions (with auto-incrementing `review_version` trigger), private credentials (`tutor-credentials` bucket), AI CV history, `tutor_payout_accounts`, `public.public_tutors` view, and atomic Admin RPCs (`approve_tutor_application`, `approve_tutor_profile_revision`, `reject_tutor_application`, `reject_tutor_profile_revision`).
5. `20261126091000_create_tuition_foundation.sql` - Tuition requests, private addresses, Learner availability slots, class applications (with `UNIQUE(id, request_id)` and `UNIQUE(id, request_id, tutor_id)`), outbox events, deferred schedule validation triggers, and lifecycle RPCs.
6. `20261126092000_create_insurance_and_notifications_foundation.sql` - Managing & 30-day insurance tables (11 tables with `ON DELETE RESTRICT`, composite FKs, immutable decisions/completed payouts, and anti-double-payout guards), shared `email_notifications` (`X5`), private `insurance-evidence` bucket, `get_released_engagement_contact` RPC, and `public.tutor_schedule_overview` (`UC-11`) view.

For the full ERD, cross-module enum contract, conflict resolution decisions, and replay verification log, see [X1 Shared Database Schema](../../../docs/analysis-and-design/architecture/x1_shared_database_schema.md).
