# X1 - Shared Database Schema, Migration Order and Conflict Resolution
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

> **Architecture Artifact:** `X1` (Shared Database Foundation — Finalized PA5 Baseline)<br>
> **Date:** 18/12/2026<br>
> **Scope:** Unify table names, primary/foreign keys, shared status/enum codes, storage buckets, and SQL migration execution order across all subsystems (Authentication, Tutor Profile & Verification, Tuition Requests & Applications, Managing & 30-Day Insurance, Direct In-App Messaging & Personal Inbox, Verified Tutor Ratings, Shared In-App Notification Bell, and Shared `X5` Email Notifications). Detailed role-matrix RLS penetration testing follows in **X2**.<br>
> **Consolidated Inputs:**
> - Authentication baseline: `20261116090000_create_account_profiles.sql`, `20261123180000_fix_account_profiles_and_storage.sql`, `20261126050000_allow_avatar_delete_policy.sql` (Nguyễn Hồ Quang Hiển)
> - Tutor Profile, Verification, Schedule & AI CV proposal: [pa4_tutor_profile_schedule_schema_proposal.md](../pa4_tutor_profile_schedule_schema_proposal.md) (Nguyễn Trần Trọng Nhân)
> - Tuition Requests handoff & integration contract (Ức Nguyễn Anh Võ)
> - Managing, 30-Day Insurance & X5 Email proposal: [pa4_insurance_schema_proposal.md](../pa4_insurance_schema_proposal.md) (Nguyễn Thúy Hiền)
> - PA5 Integration Stabilization, Shared In-App Notification Bell, Exception/Pause Sync, Level-2 Preferred Tutor Nomination, 3×4 Tutor Card Portrait / Sequential Tutor Code, Direct Messaging & Verified Ratings, Private Direct Tutor Registration, Withdrawn-Application Reapply, Paginated Public Classes RPC, Personal Chat Inbox Preferences, Flexible Two-Tier Tutor Self-Profile & Multi-Entry Experience, and Vietnamese Role-Prefix Reviewer Name Masking (`Migration #17` through `Migration #29`)

---

## 1. Official SQL Migration Execution Order (29 Migrations)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

All migrations in `src/supabase/migrations/` execute strictly in ascending UTC timestamp order without circular foreign keys or duplicate table definitions:

| Order | Migration File | Owner / Domain | Objects Created / Updated |
| :-: | :--- | :---: | :--- |
| **1** | `20261116090000_create_account_profiles.sql` | Auth | `profiles`, `provision_account_profile()` trigger, `public_tutor_identities` view |
| **2** | `20261123180000_fix_account_profiles_and_storage.sql` | Auth | Drops `is_parent` check, adds `avatar_url` to `public_tutor_identities`, OAuth metadata trigger sync, public bucket `avatars` |
| **3** | `20261126050000_allow_avatar_delete_policy.sql` | Auth | Owner-only `DELETE` RLS policy on `storage.objects` for `avatars` bucket (`{auth.uid()}/%`) |
| **4** | `20261126090000_create_tutor_foundation.sql` | Tutor (`X1`) | `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials`, `tutor_ai_cv_generations`, `tutor_payout_accounts`, `public_tutors` view, atomic Admin RPCs (`approve_tutor_application()`, `approve_tutor_profile_revision()`, `reject_tutor_application()`, `reject_tutor_profile_revision()`), private bucket `tutor-credentials` |
| **5** | `20261126091000_create_tuition_foundation.sql` | Tuition (`X1`) | `tuition_requests`, `tuition_request_private_details`, `availability_slots`, `class_applications` (with `UNIQUE(id, request_id)` and `UNIQUE(id, request_id, tutor_id)`), `tuition_request_events`, deferred schedule triggers, `publish_tuition_request()`, `select_tuition_candidate()`, `withdraw_tuition_application()`, `close_tuition_request()`, `reopen_tuition_recruitment()` |
| **6** | `20261126092000_create_insurance_and_notifications_foundation.sql` | Insurance & X5 (`X1`) | `class_engagements`, `schedule_reports` (with `weekly_slots jsonb`), `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `support_tickets`, `ticket_evidence`, `insurance_claims`, `arbitration_decisions`, `payouts`, `email_notifications`, `get_released_engagement_contact()` RPC, `tutor_schedule_overview` view, private bucket `insurance-evidence` |
| **7** | `20261128090000_harden_x2_rls_policies.sql` | Shared (`X2`) | Hardens RLS, Dual-Role Isolation, Tutor-only brokerage/refund visibility, active-ticket evidence lock, cancelled-engagement contact cutoff, Admin User-JWT policies, `is_current_user_admin()`, `review_tutor_payout_account()`, and `avatars` server-side MIME/size checks |
| **8** | `20261129090000_increase_avatar_bucket_limit_10mb.sql` | Auth | Raises `avatars` bucket `file_size_limit` from `2 MB` to `10 MB` while keeping `image/png` and `image/jpeg` MIME enforcement |
| **9** | `20261129100000_tutor_workflow_helpers_gender_and_guard.sql` | Tutor | Adds `submit_tutor_application()`, `save_tutor_profile_changes()`, `supplement_tutor_revision_credentials()`, Storage existence guard (`verify_tutor_credential_storage_object`), unreferenced-only Storage `DELETE`, and public `approved_gender` column/view/sync triggers |
| **10** | `20261129110000_extend_insurance_for_prestart_and_rpcs.sql` | Insurance | Adds pre-start `19-A1` insurance claim support (`sessions_taught = 0`), `payment_exception_dispositions` table, `recruitment_paused_at` & `closed_by_assignment_id` reopen support, UUID `operation_id` idempotency keys, and atomic `SECURITY DEFINER` RPCs |
| **11** | `20261130100000_deprecate_tutor_desired_hourly_rate.sql` | Tutor | Drops `NOT NULL` on legacy `proposed_hourly_rate_vnd`/`hourly_rate_vnd`, removes `hourly_rate_vnd` from `public.public_tutors`, and updates Tutor save RPCs (`expand -> contract`) |
| **12** | `20261201090000_limit_tutor_cv_generations.sql` | Tutor AI CV (`UC-25`) | Reserves up to three AI CV generation attempts per account via advisory transaction lock on `tutor_ai_cv_generations` (`reserve_tutor_cv_generation()`) |
| **13** | `20261202150000_harden_tuition_schedule_and_unit_rules.sql` | Tuition | Switches default `price_unit` and `proposed_rate_unit` from `'hour'` to `'session'` (preserving legacy `'hour'` rows read-only), enforces uniform lesson duration in `validate_tuition_schedule()`, and enforces unit equality in `guard_tuition_application()` |
| **14** | `20261204120000_count_only_succeeded_cv_generations.sql` | Tutor AI CV (`UC-25`) | Updates `reserve_tutor_cv_generation()` so only `'succeeded'`/`'applied'` rows consume the 3-attempt quota (`failed` and stale `pending > 150s` rows never deduct attempts) |
| **15** | `20261205120000_transfer_candidate_selection_to_admin.sql` | Tuition (`UC-16`) | Transfers `select_tuition_candidate()` authority from Learner owner to Administrator (`is_current_user_admin()`), blocks paused requests and unverified/suspended tutors, preserves Learner ownership and Pending reserve pool, and logs `selected_by_admin_id` |
| **16** | `20261205180000_tutor_suspension_management.sql` | Tutor / Admin (`UC-09.2`) | Adds tutor suspension/reinstatement audit columns on `tutor_profiles`, creates `tutor_suspension_referrals` (`UC-22 -> UC-09.2`) with Admin-only `SELECT` RLS, and adds `create_tutor_suspension_referral()`, `suspend_tutor_profile()`, `dismiss_tutor_suspension_referral()`, and `reinstate_tutor_profile()` RPCs |
| **17** | `20261206120000_pa5_integration_stabilization.sql` | Cross-Module Stabilization | Atomic `select_tuition_candidate()` `class_engagements` provisioning (`UC-16 -> UC-18`), `get_payment_pilot_clock()`, single-active `tutor_payout_accounts` lifecycle (`verified` & `suspended`) + `upsert`/`deactivate`/`review` RPCs, `schedule_reports` `status` `INSERT` grant, `ticket_supplements` + `supplement_support_ticket()`, `pre_start -> in_coverage` claim promotion, column-level `admin_notes` confidentiality + Admin note RPCs, `email_notifications` outbox columns (`body_context`, `next_retry_at`, `'abandoned'`), `complete_manual_disbursement()` `tutor_id` return, and lookup indexes |
| **18** | `20261207120000_create_user_notifications.sql` | Shared Notifications (In-App Bell) | Creates `public.user_notifications` with `(source_event_type, source_event_id, recipient_id, template_key)` deduplication, recipient-only `SELECT` RLS, and `mark_user_notifications_read(uuid)` atomic RPC for the shared Header Notification Bell |
| **19** | `20261207180000_sync_exception_and_pause_states.sql` | Insurance & Tuition Sync | Replaces `resolve_payment_exception` with single 9-parameter overload (`p_learner_reopen_consent`), updates `complete_manual_disbursement` & `record_arbitration_decision` (`accept_late_reinstatement` pause cleanup + `approve_unapplied_payment_refund` disposition creation), clears pause state in `close_tuition_request()`, and runs idempotent backfill preserving validly reopened requests |
| **20** | `20261208180000_sync_payment_ticket_and_intrial_close.sql` | Insurance & Tuition Sync | Auto-resolves open `'payment'` `support_tickets` (`no_payout`) in `complete_manual_disbursement` & `resolve_payment_exception` when zero open exception ledgers remain, lowers paused Postpaid `'in_trial'` requests to `'available'` on non-consent cancellation, allows `close_tuition_request` to close paused `'in_trial'` requests without active applications, and runs idempotent backfill |
| **21** | `20261210120000_add_preferred_tutor_nomination.sql` | Tuition (`UC-14` / `UC-16`) | Adds nullable `preferred_tutor_profile_id uuid references public.tutor_profiles(id) on delete set null` and partial index `tuition_requests_preferred_tutor_idx` on `public.tuition_requests`, creates `SECURITY DEFINER` trigger `guard_tuition_request_preferred_tutor()` enforcing verified, public, non-self, and post-publication immutability rules, and updates 4-arg `publish_tuition_request()` to accept optional `preferred_tutor_profile_id` |
| **22** | `20261211120000_add_tutor_card_avatar_and_code.sql` | Tutor (`UC-07` / `UC-10` / `UC-13`) | Adds dedicated `tutor_avatar_url` on `public.tutor_applications` and `public.tutor_profiles`, adds sequential unique immutable `tutor_code` (`100001+` via `public.tutor_profile_code_seq` + `guard_tutor_profile_code_immutable()`) on `public.tutor_profiles` with deterministic backfill, attaches approval sync trigger `trg_tutor_profiles_sync_avatar_from_app`, extends `submit_tutor_application()` and `save_tutor_profile_changes()` RPCs for `tutor_avatar_url`, and refreshes `public.public_tutors` (`23` public columns exposing `COALESCE(tutor_avatar_url, avatar_url)`, `tutor_code`, and `tutor_avatar_url`) |
| **23** | `20261212120000_add_direct_messaging_and_ratings.sql` | Messaging & Ratings (`UC-20` / `UC-23`) | Adds `class_engagements_id_parties_unique`, `public.class_conversations`, `public.class_messages` (text-only `1..2,000` chars + `client_message_id` idempotency + conditional `supabase_realtime`), `public.tutor_reviews`, `tutor_profiles` (`rating_avg`, `rating_count`, `is_featured_tutor`), participant-only/Admin-deny RLS (`NFR-11`), `mask_reviewer_display_name()`, `recalculate_tutor_rating_stats()`, `trg_sync_messaging_and_rating_on_engagement_change` (`assigned` auto-unlock & `cancelled` hard-delete chat / revoke review), `public.public_tutor_reviews` security-barrier view, 26-column `public.public_tutors` view, and `send_class_message`, `submit_tutor_review`, `update_tutor_review` RPCs |
| **24** | `20261213120000_add_direct_tutor_registration_flow.sql` | Tuition (`UC-14` / `UC-15` Direct) | Adds `is_direct_booking` and `direct_booking_expires_at` (`created_at + 7 days`) on `public.tuition_requests`, helper `public.is_targeted_direct_tutor()`, private targeted RLS on `requests_read`/`slots_read`/`applications_insert` + `guard_tuition_application()`, blocks `select_tuition_candidate()` on direct bookings, updates 4-arg `publish_tuition_request()`, and adds `accept_direct_tuition_request()`, `decline_direct_tuition_request()`, and `expire_direct_tuition_requests()` RPCs |
| **25** | `20261213180000_allow_reapply_withdrawn_application.sql` | Tuition (`UC-15` Reapply) | Adds `reapply_tuition_application(uuid, text, numeric, text)` (`SECURITY DEFINER`) restoring own `'withdrawn'` `class_applications` row back to `'pending'` on open, non-paused, non-direct public requests (preserving `applied_at`, `UNIQUE (request_id, tutor_id)`, and existing `applications_edit` RLS while logging `'application_reapplied'` in `tuition_request_events`) |
| **26** | `20261214120000_paginate_public_classes_rpc.sql` | Tuition (Public Class Board) | Adds partial index `tuition_requests_public_board_idx`, immutable literal normalization helpers (`normalize_class_subject()`, `normalize_class_area()`), and `SECURITY INVOKER` `list_public_classes(...)` RPC enforcing caller RLS, direct-booking privacy/expiration/accepted-exclusion/pinning, deterministic SQL pagination, preserved `total` count on out-of-range pages, and batched page-only `availability_slots` |
| **27** | `20261215120000_chat_inbox_preferences.sql` | Messaging (`UC-20`) | Adds monotonic `class_messages.message_seq` (`assign_chat_message_seq()` trigger), per-participant `class_chat_preferences` and `class_chat_hidden_messages` tables (`NFR-11` Admin deny) + restrictive `class_chat_visible_history` policy on `class_messages`, `public.class_message_inbox` (`security_invoker = true`) view, `set_class_chat_preference()` RPC, and `suppress_muted_chat_alert()` trigger on `user_notifications` (existing history initialized as read) |
| **28** | `20261216120000_flexible_tutor_profile_and_multi_experience.sql` | Tutor (`UC-10`) | Adds `tutor_profiles.declared_full_name` and multi-entry `approved_experience_items` (`0..5` milestones validated by `is_valid_tutor_experience_items()` and dual-synced to legacy `approved_experience_*` columns for `public.public_tutors` compatibility), `'teaching_proof'` credential category on `tutor_credentials`, server-derived `moderated_only` flag on `tutor_profile_revisions` (`INSERT`/`UPDATE` revoked from `authenticated`), revokes direct `authenticated` `UPDATE` on `approved_*` and `updated_at` on `tutor_profiles`, and updates `SECURITY DEFINER` `save_tutor_profile_changes()` + lock-ordered `approve_tutor_profile_revision()` (`tutor_profiles -> tutor_profile_revisions`) |
| **29** | `20261217120000_preserve_reviewer_role_prefix_masking.sql` | Ratings (`UC-23`) | Updates `public.mask_reviewer_display_name()` in place to preserve normalized two-word Vietnamese role prefixes (`"Phụ huynh"`, `"Học viên"`, `"Học sinh"`, `"Người học"`) before masking subsequent personal name tokens while leaving genuine surnames (such as `"Học Văn An"` -> `"Học V*** A***"`) intact, dynamically reflected by `public.public_tutor_reviews` |

---

## 2. Unified Entity-Relationship Diagram (Mermaid ERD)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

```mermaid
erDiagram
    profiles ||--o{ tutor_applications : submits
    profiles ||--o| tutor_profiles : owns
    tutor_profiles ||--o{ tutor_profile_revisions : has
    tutor_applications ||--o{ tutor_credentials : attaches
    tutor_profile_revisions ||--o{ tutor_credentials : attaches
    profiles ||--o{ tutor_ai_cv_generations : generates
    profiles ||--o{ tutor_payout_accounts : configures

    profiles ||--o{ tuition_requests : posts
    tutor_profiles |o--o{ tuition_requests : nominated_in
    tuition_requests ||--|| tuition_request_private_details : hides_address
    tuition_requests ||--o{ availability_slots : prefers
    tuition_requests ||--o{ class_applications : receives
    profiles ||--o{ class_applications : applies_as_tutor
    tuition_requests ||--o{ tuition_request_events : emits

    tuition_requests ||--o{ class_engagements : commits_to
    class_applications ||--o| class_engagements : selected_for
    class_engagements ||--o{ schedule_reports : tracks_schedule
    class_engagements ||--o{ payment_obligations : requires
    payment_obligations ||--o{ payment_sessions : opens_qr
    payment_obligations ||--o{ payment_ledger : records_payment
    payment_ledger ||--o| deposit_refunds : refunds_deposit
    tutor_payout_accounts ||--o{ deposit_refunds : receives_refund

    class_engagements ||--o{ support_tickets : raises
    support_tickets ||--o{ ticket_evidence : attaches
    support_tickets ||--o| insurance_claims : backs_claim
    support_tickets ||--o{ arbitration_decisions : decided_by
    arbitration_decisions ||--o| payouts : authorizes

    profiles ||--o{ email_notifications : receives_email
    profiles ||--o{ user_notifications : receives_in_app
    support_tickets ||--o{ ticket_supplements : receives_clarification
    support_tickets ||--o| tutor_suspension_referrals : refers_moderation
    payment_ledger ||--o| payment_exception_dispositions : resolves_exception

    class_engagements ||--o| class_conversations : unlocks_chat
    profiles ||--o{ class_conversations : participates_in
    class_conversations ||--o{ class_messages : contains
    profiles ||--o{ class_messages : sends
    class_conversations ||--o{ class_chat_preferences : tracks_inbox_state
    profiles ||--o{ class_chat_preferences : sets_chat_pref
    class_messages ||--o| class_chat_hidden_messages : suppressed_by_sender
    profiles ||--o{ class_chat_hidden_messages : hides_sent_message

    class_engagements ||--o| tutor_reviews : evaluated_by
    tutor_profiles ||--o{ tutor_reviews : receives_review
    profiles ||--o{ tutor_reviews : authors_review
```

---

## 3. Shared Schema Inventory (33 Tables, 5 Views, 3 Storage Buckets)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

### 3.1. Base Tables by Domain
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Domain | Tables (Total: 33) | Primary Foreign Keys & Shared Invariants |
| :--- | :--- | :--- |
| **Auth (1)** | `profiles` | `id -> auth.users(id)`. Single canonical account table referenced by all domains; no duplicate user tables. |
| **Tutor (7)** | `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials`, `tutor_ai_cv_generations`, `tutor_payout_accounts`, `tutor_suspension_referrals` | All user refs point to `profiles(id)`; `tutor_profiles.account_id UNIQUE`; `ON DELETE RESTRICT` on audit refs; `tutor_profiles` stores private `declared_full_name` and multi-entry `approved_experience_items jsonb` (`0..5` `{workplace, period, summary}` milestones checked by `is_valid_tutor_experience_items()` and dual-synced to legacy `approved_experience_*` columns so `public.public_tutors` remains backwards-compatible), with direct `authenticated` `UPDATE` revoked on `approved_*` and `updated_at` in favor of `SECURITY DEFINER` `save_tutor_profile_changes()`; `tutor_profile_revisions` carries server-derived `moderated_only` (`INSERT`/`UPDATE` revoked from `authenticated`); `tutor_credentials` enforces `application_id XOR revision_id` and supports `'teaching_proof'` alongside identity/academic categories; atomic `approve_tutor_application()` elevates `profiles.is_tutor = true`; `tutor_payout_accounts` enforces at most one `is_active = true` row per account (`verified` & `suspended` continuity) while archiving historical rows for FK integrity; `tutor_suspension_referrals` anchors `UC-22 -> UC-09.2` moderation. |
| **Tuition (5)** | `tuition_requests`, `tuition_request_private_details`, `availability_slots`, `class_applications`, `tuition_request_events` | `tuition_requests.preferred_tutor_profile_id -> tutor_profiles(id) ON DELETE SET NULL`, `is_direct_booking`, and `direct_booking_expires_at` (`created_at + 7 days`, verified/public/non-self guarded by `guard_tuition_request_preferred_tutor()`, hidden from public/non-targeted RLS via `is_targeted_direct_tutor()`, with `accept_direct_tuition_request()`, `decline_direct_tuition_request()`, and `expire_direct_tuition_requests()`); partial index `tuition_requests_public_board_idx`, immutable literal helpers (`normalize_class_subject()`, `normalize_class_area()`), and `SECURITY INVOKER` `list_public_classes(...)` power server-side filtering, deterministic SQL pagination, and batched page-only schedule loading; `availability_slots` is strictly Learner-owned (`request_id NOT NULL`, no `tutor_id`); `class_applications` carries `UNIQUE(request_id, tutor_id)`, `UNIQUE(id, request_id)` for Insurance composite FK, partial unique `applications_one_active_candidate`, and `reapply_tuition_application()` for safe `withdrawn -> pending` restoration without weakening `applications_edit` RLS; `tuition_request_private_details` isolates `full_address`; `select_tuition_candidate()` is restricted to Administrators and blocks direct bookings. |
| **Insurance (13)** | `class_engagements`, `schedule_reports`, `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `support_tickets`, `ticket_evidence`, `ticket_supplements`, `insurance_claims`, `arbitration_decisions`, `payouts`, `payment_exception_dispositions` | All financial/audit links use `ON DELETE RESTRICT`; `class_engagements` uses composite FK `(selected_application_id, tuition_request_id) -> class_applications(id, request_id)` and `class_engagements_id_parties_unique` `(id, learner_id, tutor_id)`; `insurance_claims` enforces `ticket_id UNIQUE`, composite FK `(ticket_id, engagement_id) -> support_tickets(id, engagement_id)`, and `pre_start -> in_coverage` promotion; `ticket_supplements` enforces `(ticket_id, operation_id)` idempotency; `payment_exception_dispositions` records late/partial/duplicate transfer arbitration. |
| **Shared Notifications (2)** | `email_notifications`, `user_notifications` | Both tables enforce `UNIQUE (source_event_type, source_event_id, recipient_id, template_key)`. `email_notifications` adds `body_context jsonb`, `next_retry_at timestamptz`, and `'abandoned'` status for `X5` retries; `user_notifications` stores role-scoped (`target_area`), internal-route-only (`action_href LIKE '/%'`) in-app alerts for the Header Notification Bell (filtered for muted conversations via `suppress_muted_chat_alert()`). |
| **Messaging & Ratings (3)** | `class_conversations`, `class_messages`, `tutor_reviews` | `class_conversations` & `class_messages` (`body` `1..2,000` chars, `client_message_id` idempotency, monotonic `message_seq` assigned under conversation `FOR UPDATE` lock via `assign_chat_message_seq()`) enforce participant-only/Admin-deny `SELECT` RLS (`NFR-11`), restrictive per-viewer hide filtering (`class_chat_visible_history`), and hard deletion on engagement cancellation via `trg_sync_messaging_and_rating_on_engagement_change`; `tutor_reviews` enforces 30-day submission, 7-day edit lock, cancellation revocation (`is_revoked`), atomic `recalculate_tutor_rating_stats()` (`>= 4.00` stars = `is_featured_tutor`), and role-prefix-aware reviewer masking (`mask_reviewer_display_name()`). |
| **Personal Inbox (2)** | `class_chat_preferences`, `class_chat_hidden_messages` | Per-participant inbox state (`(conversation_id, user_id)` PK storing `read_through`, `hidden_through`, `is_pinned`, `is_muted`) and sender-only personal message tombstones (`message_id` PK) under participant-only/Admin-deny `SELECT` RLS (`NFR-11`). Personal hides affect only the acting viewer's history; both tables `ON DELETE CASCADE` when the underlying conversation or message is removed. |

### 3.2. Views and Cross-Module RPCs
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Object | Type | Purpose & Security Boundary |
| :--- | :---: | :--- |
| `public.public_tutor_identities` | View (`security_barrier = true`) | Exposes `(id, display_name, avatar_url)` of verified tutors only to `anon`/`authenticated`. |
| `public.public_tutors` | View (`security_barrier = true`) | Joins `tutor_profiles` + `public_tutor_identities` (`26` public columns appending `rating_avg`, `rating_count`, `is_featured_tutor` plus `tutor_code`, `tutor_avatar_url`) for Landing, Search, and AI Chatbot (`X3`), exposing `approved_gender` and approved teaching/dual-synced experience fields while strictly hiding CCCD, `declared_full_name`, phone/email, credentials, drafts, deprecated `hourly_rate_vnd`, and AI CV logs. |
| `public.public_tutor_reviews` | View (`security_barrier = true`) | Filters non-revoked verified reviews (`is_revoked = false`) of verified public tutors and exposes partially masked Learner names via `mask_reviewer_display_name()` (updated in Migration `#29` to preserve normalized two-word Vietnamese role prefixes `"Phụ huynh"`, `"Học viên"`, `"Học sinh"`, and `"Người học"` before masking personal name tokens without altering genuine surnames), `stars`, `comment`, timestamps, and `is_edited` while hiding `learner_id` and `engagement_id`. |
| `public.tutor_schedule_overview` | View (`security_barrier = true`) | Read-only `UC-11` calendar source scoped strictly to verified tutors (`ca.tutor_id = auth.uid()` and `profiles.is_tutor = true` in Tutor Mode), merging `class_engagements` snapshots (`ce.sessions_per_week`, `ce.session_duration_minutes as session_minutes`), latest submitted `schedule_reports` (`weekly_weekdays`, `weekly_slots`), ordered `request_availability_slots jsonb` from `availability_slots`, `tuition_requests` (`title`, `subject`, `grade`, `learning_mode`, `schedule_type`), and Learner `display_name` (zero PII leakage). |
| `public.class_message_inbox` | View (`security_invoker = true`) | Invoker-rights inbox snapshot per conversation reading strictly the calling participant's RLS-visible history (`NFR-11` Admin exclusion), returning `unread_count` (`message_seq > read_through`), `is_pinned`, `is_muted`, `is_hidden`, latest visible message preview, and `counterpart_public_tutor_profile_id` without leaking state across participants. |
| `public.list_public_classes(...)`, `normalize_class_subject(...)`, `normalize_class_area(...)` | RPC (`SECURITY INVOKER`) & Immutable Helpers | Executes under caller RLS (`anon`/`authenticated`) using `tuition_requests_public_board_idx`, enforcing direct-booking privacy, 7-day expiration, accepted-booking exclusion, targeted-tutor pinning (`is_targeted_for_viewer`), literal subject/area normalization, deterministic SQL pagination, preserved `total` count on out-of-range pages, and batched page-only `availability_slots`. |
| `public.set_class_chat_preference(...)` | RPC (`SECURITY DEFINER`) | Mutates strictly the authenticated participant's inbox preferences (`mark_read` without rewinding newer read positions, `mark_unread`, thread `hide`, sender-only `hide_message`, `pin`/`unpin`, `mute`/`unmute`) under `FOR UPDATE` engagement + conversation locking while rejecting outsiders and Administrators (`CHAT_FORBIDDEN`). |
| `public.send_class_message(...)`, `submit_tutor_review(...)`, `update_tutor_review(...)` | RPCs (`SECURITY DEFINER`) | Atomic `UC-20` text-only messaging with idempotent `client_message_id` and monotonic `message_seq` (`NFR-11` Admin exclusion) plus `UC-23` 30-day review submit / 7-day edit RPCs updating `tutor_profiles` rollups. |
| `public.is_targeted_direct_tutor(...)`, `accept_direct_tuition_request(...)`, `decline_direct_tuition_request(...)`, `expire_direct_tuition_requests(...)`, `reapply_tuition_application(...)` | Helper / RPCs (`SECURITY DEFINER`) | Enforces single-tutor privacy on direct bookings, converts Tutor acceptance directly into a selected `class_engagements` (bypassing Admin `select_tuition_candidate()`), cancels on explicit decline, sweeps expired 7-day direct bookings, and restores withdrawn Tutor applications cleanly on open public requests. |
| `public.save_tutor_profile_changes(...)` | RPC (`SECURITY DEFINER`) | Enforces `is_tutor = true AND active_role = 'tutor'` and `verification_status = 'verified'`, locks `tutor_profiles -> tutor_profile_revisions FOR UPDATE`, applies immediate Step 1 self-service updates (`is_public`, `teaching_formats`, `teaching_areas`, `draft_teaching_areas`, `approved_gender`, `approved_subjects`, `approved_grade_levels`, `approved_bio`, `approved_teaching_methods`, `approved_strengths`, and `0..5` `approved_experience_items` dual-synced to legacy experience columns) without creating a revision, and routes Step 2 identity/academic/portrait/credential edits (`'teaching_proof'` included) into `tutor_profile_revisions` with server-derived `moderated_only`. |
| `public.approve_tutor_application(...)` | RPC (`SECURITY DEFINER`) | Verifies `is_admin = true`, locks `tutor_applications FOR UPDATE`, checks `review_version`, upserts `tutor_profiles` (syncing `tutor_avatar_url`, `declared_full_name`, and `approved_experience_items`, preserving live immediate fields on active profiles while restoring them when reactivating from `suspended`), and sets `profiles.is_tutor = true` atomically. |
| `public.approve_tutor_profile_revision(...)` | RPC (`SECURITY DEFINER`) | Verifies `is_admin = true`, acquires locks strictly in `tutor_profiles -> tutor_profile_revisions FOR UPDATE` order (preventing `40P01` deadlocks against concurrent `save_tutor_profile_changes()`), checks `review_version`, rejects suspended profiles, marks revision `approved`, and respects `moderated_only = true` (publishing `approved_applicant_group`, `approved_institution`, `approved_academic_details`, `declared_full_name`, and `tutor_avatar_url` without overwriting newer immediate Step 1 teaching/experience edits). |
| `public.reject_tutor_application(...)` / `reject_tutor_profile_revision(...)` | RPCs (`SECURITY DEFINER`) | Verify `is_admin = true`, enforce non-empty `rejection_feedback` (`UC-09.1`), check `review_version` with `FOR UPDATE` locking and idempotent `decision_operation_id`, and preserve existing verified `tutor_profiles` on revision rejection. |
| `public.create_tutor_suspension_referral(...)`, `suspend_tutor_profile(...)`, `dismiss_tutor_suspension_referral(...)`, `reinstate_tutor_profile(...)` | RPCs (`SECURITY DEFINER`) | Manage `UC-09.2` moderation referrals (`UC-22 -> UC-09.2`), optimistic-concurrency suspension/reinstatement, and `profiles.is_tutor` sync. |
| `public.upsert_tutor_payout_account(...)`, `deactivate_tutor_payout_account(...)`, `review_tutor_payout_account(...)` | RPCs (`SECURITY DEFINER`) | Enforce single-active payout account lifecycle for `verified` and `suspended` tutors (`FR-018`) and Admin verification with `rejection_reason`. |
| `public.get_released_engagement_contact(...)` | RPC (`SECURITY DEFINER`) | Releases `full_address` (excluding `legacy_payload`) and Learner `contact_phone` to the assigned Tutor **only** when `class_engagements.contact_released_at IS NOT NULL` and `status <> 'cancelled'` (or to the Learner owner / Admin). |
| `public.get_payment_pilot_clock()` | RPC | Single-source database ICT (`UTC+7`) clock (`server_now`, `is_pilot_window`) preventing host-clock drift on fee-plan quotes. |
| `public.get_admin_arbitration_notes(...)` / `get_admin_deposit_refund_notes(...)` | RPCs (`SECURITY DEFINER`) | Return confidential `admin_notes` strictly to verified Administrators (`is_current_user_admin()`). |
| `public.mark_user_notifications_read(uuid)` | RPC (`SECURITY DEFINER`) | Atomically marks one notification (or all unread notifications when `NULL`) as read strictly for `auth.uid()` and returns `{ updated_count, unread_count }`. |

### 3.3. Supabase Storage Buckets
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Bucket ID | Visibility | Size Limit | Allowed MIME Types | Usage |
| :--- | :---: | :---: | :--- | :--- |
| `avatars` | **Public** | Server & Client <= **10 MB** | `image/png`, `image/jpeg` | User cropped profile avatars (`{auth.uid()}/...`) |
| `tutor-credentials` | **Private (`public = false`)** | 10 MB | `application/pdf`, `image/png`, `image/jpeg` | Tutor CCCD, student cards, degrees, transcripts, and teaching proofs (`'teaching_proof'`, Signed URL access only) |
| `insurance-evidence` | **Private (`public = false`)** | 10 MB | `application/pdf`, `image/png`, `image/jpeg` | Dispute ticket evidence and manual payout/refund transfer proofs (Signed URL access only) |

---

## 4. Shared Cross-Module Enum / Classification Contract
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

All categorical columns use `text` + `CHECK` constraints (standardized across all domains):

| Shared Concept | Exact Values | Used In |
| :--- | :--- | :--- |
| Learning / Teaching Format | `in_person`, `online` | `tuition_requests.learning_mode`, `tutor_applications.teaching_formats`, `tutor_profiles.teaching_formats` |
| Grade Level | `grade_1` .. `grade_12`, `university`, `other` | `tuition_requests.grade`, `tutor_applications.proposed_grade_levels`, `tutor_profiles.approved_grade_levels`, `tutor_profile_revisions.proposed_grade_levels` |
| Tutor Credential Category | `cccd_front`, `cccd_back`, `student_card`, `enrollment_cert`, `transcript`, `academic_material`, `degree_cert`, `employment_proof`, `experience_proof`, `new_subject_proof`, `teaching_proof` | `tutor_credentials.category` |
| Tuition Price Unit | `hour` *(legacy read-only)*, `session` *(default)* | `tuition_requests.price_unit`, `class_applications.proposed_rate_unit`, `class_engagements.tuition_unit` |
| Day of Week | `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`, `sunday` | `availability_slots.day_of_week`, `schedule_reports.weekly_weekdays` / `weekly_slots` |
| Account Active Role | `learner`, `tutor` | `profiles.active_role` |
| Notification Target Area | `learner`, `tutor`, `admin`, `account` | `user_notifications.target_area` |
| Tuition Request Status | `available`, `in_trial`, `assigned`, `cancelled` | `tuition_requests.status` |
| Class Application Status | `pending`, `selected`, `trial_scheduled`, `assigned`, `closed_unselected`, `withdrawn` | `class_applications.status` |
| Engagement Status | `selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`, `assigned`, `cancelled`, `disputed` | `class_engagements.status` |
| Payment Plan / Obligation Kind | `prepaid`, `postpaid` / `prepaid_fee`, `postpaid_deposit`, `postpaid_fee` | `class_engagements.payment_plan`, `payment_obligations.kind` |
| Email Notification Status | `pending`, `sent`, `failed`, `abandoned` | `email_notifications.status` |
| Schedule Slot JSON Element (`UC-11` / `UC-17a`) | `[{"day_of_week": "monday", "start_time": "18:00", "end_time": "19:30"}]` | `schedule_reports.weekly_slots`, `tutor_schedule_overview.request_availability_slots` |
| Tutor Experience Item JSON (`UC-10`) | `[{"workplace": "...", "period": "...", "summary": "..."}]` (`0..5` entries) | `tutor_profiles.approved_experience_items` (`is_valid_tutor_experience_items()`) |

---

## 5. Cross-Module Conflict Resolution & Decision Log
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| # | Conflict / Gap Identified | Agreed Resolution Applied in X1 | Stakeholders |
| :-: | :--- | :--- | :---: |
| **D1** | `schedule_reports` only stored `weekly_weekdays text[]`, lacking time ranges needed by Tutor calendar `UC-11` for flexible classes; `UC-11` also asked about per-session cancellation. | Added optional `weekly_slots jsonb` (array check) to `schedule_reports` alongside `weekly_weekdays`, and created `public.tutor_schedule_overview`. PA4 cancellation remains at engagement level (`class_engagements.status = 'cancelled'`). | Hiền, Nhân, Hiển |
| **D2** | Independent FKs on `class_engagements` did not guarantee that `selected_application_id` belongs to `tuition_request_id`, nor that `learner_id` matches `tuition_requests.user_id` and `tutor_id` matches `class_applications.tutor_id`, while `tuition_requests` had parent-to-child cascades. | Added `UNIQUE (id, user_id)` on `tuition_requests` and `UNIQUE (id, request_id, tutor_id)` on `class_applications`, enforcing composite FKs `(tuition_request_id, learner_id) -> tuition_requests(id, user_id) ON DELETE RESTRICT` and `(selected_application_id, tuition_request_id, tutor_id) -> class_applications(id, request_id, tutor_id) ON DELETE RESTRICT`. Hardened `get_released_engagement_contact()` and `tutor_schedule_overview` to join against source `tuition_requests` and `class_applications`. | Võ, Hiền, Hiển |
| **D3** | `deposit_refunds` required a verified Tutor payout destination while `tutor_payout_accounts` was marked optional. | Promoted `tutor_payout_accounts` into `20261126090000_create_tutor_foundation.sql` and linked `deposit_refunds.payout_account_id -> tutor_payout_accounts(id) ON DELETE RESTRICT` alongside `payout_destination_ref`. | Nhân, Hiền, Hiển |
| **D4** | Legacy archive table (`legacy_tutor_availability_slots`) from an early Tuition draft proposal was unused. | Consolidated Tuition cleanly into `20261126091000_create_tuition_foundation.sql` without the unused legacy archive table, ordered cleanly after Tutor and before Insurance + `email_notifications`. | Võ, Hiển |
| **D5** | Storage strategy across modules (`tutor-credentials` Supabase vs Cloudflare R2, plus `insurance-evidence` privacy) and controlled contact release without exposing `legacy_payload`. | Provisioned `tutor-credentials` and `insurance-evidence` as private Supabase Storage buckets (`public = false`, 10 MB limit, PDF/PNG/JPEG) while preserving `tutor_credentials.storage_provider` for future R2; added `get_released_engagement_contact()` RPC enforcing `contact_released_at IS NOT NULL`. | Nhân, Võ, Hiền, Hiển |
| **D6** | Financial integrity review on `payment_ledger`, `deposit_refunds`, `arbitration_decisions`, and `payouts` (same-obligation session, same-engagement matched deposit ledger, verified tutor payout account, anti-duplicate payout per ticket/claim/engagement, and fixed schedule slots in UC-11 view). | Added composite FK `(session_id, obligation_id) -> payment_sessions(id, obligation_id)`, made `deposit_refunds.payout_account_id NOT NULL` with `guard_deposit_refund_integrity()` (`FOR UPDATE` engagement lock), added partial unique index `arbitration_decisions_one_payout_approval_per_ticket` (`outcome IN ('approve_insurance_refund', 'approve_deposit_refund')`), enforced `payouts.decision_id UNIQUE` plus `guard_payout_decision_outcome()` (`FOR UPDATE` engagement lock blocking `reject`/`no_payout`, mismatched kinds, and duplicate active payouts per ticket or `(engagement_id, kind)`), and added ordered `request_availability_slots jsonb` from `availability_slots` into `public.tutor_schedule_overview`. | Hiền, Nhân, Hiển |
| **D7** | Full-database proactive hardening audit across Tutor, Tuition, and Insurance (payout-account post-verification tampering, cross-account ownership FKs, UC-10/X4 User-JWT `UPDATE` grants, private storage path namespaces, manual payout proof invariants, cross-path double deposit-refund prevention, and admin-only arbitration/settlement actor guards). | Added `guard_tutor_payout_account_update()` (immutable verified bank details + auto-reset on rejected edits), composite ownership FKs on `tutor_profiles`, `tutor_credentials`, `tutor_ai_cv_generations`, and `tuition_request_events`, owner `UPDATE` grants/RLS for pending `tutor_profile_revisions` (UC-10) and `tutor_ai_cv_generations` (X4), full re-approval column sync in `approve_tutor_application()`, storage-path namespace checks on `tutor_credentials` & `ticket_evidence`, `schedule_reports`/`payment_obligations`/`payment_ledger` consistency checks, `completed` proof constraints + admin actor checks + cross-path double deposit-refund guards on `deposit_refunds` & `payouts`, and deterministic tie-breaker in `tutor_schedule_overview`. | Nhân, Võ, Hiền, Hiển |
| **D8** | Final review sign-off items from Hiền (immutable `arbitration_decisions.outcome` and completed `payouts`/`deposit_refunds`) and Nhân (`teaching_formats`/`teaching_areas` & `rejection_feedback` CHECKs, server-bumped `review_version`, revision/rejection Admin RPCs, `UC-11` snapshot fields/`grade`/`is_tutor` guard, and 6-migration sync with the shared baseline). | Blocked post-creation `outcome`/`ticket_id`/`decided_by` mutation on `arbitration_decisions` and post-`completed` reversion on `payouts` & `deposit_refunds`; added `teaching_formats`/`teaching_areas` & `rejection_feedback` CHECK constraints, `default ''` on `strengths*`, and partial indexes on `tutor_credentials`; revoked client `UPDATE(review_version)` and added `bump_tutor_profile_revision_version()` trigger; added `approve_tutor_profile_revision()`, `reject_tutor_application()`, and `reject_tutor_profile_revision()` RPCs while protecting live immediate fields in `approve_tutor_application()`; updated `tutor_schedule_overview` to use `ce.sessions_per_week`, `ce.session_duration_minutes`, `tr.grade`, `request_availability_slots`, and `is_tutor = true`; synchronized the shared baseline to align all 6 initial migrations. Deferred `tutor-credentials` owner `DELETE` storage policy and pending `is_active` toggle to **X2**. | Hiền, Nhân, Võ, Hiển |

---

## 6. Domain Owner Sign-Off
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Domain | Owner | Schema Confirmation Status |
| :--- | :--- | :---: |
| Authentication & Shared Core | Nguyễn Hồ Quang Hiển | Confirmed (Author) |
| Tuition Requests & Applications | Ức Nguyễn Anh Võ | Approved |
| Tutor Profile, Verification & Schedule | Nguyễn Trần Trọng Nhân | Approved |
| Managing, 30-Day Insurance & X5 Email | Nguyễn Thúy Hiền | Approved |

---

## 7. Migration Replay & Verification Evidence
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

### 7.1. Historical PA4 Baseline — Initial 6-Migration PostgreSQL Replay (PGlite)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

All 6 initial PA4 baseline migrations (`#1` through `#6`) were replayed sequentially on a clean PostgreSQL instance (PGlite) through **27/11/2026**, verifying foundational schema creation, constraints, triggers, RPCs, views, and storage buckets:

```text
[PASS] Applied migration: 20261116090000_create_account_profiles.sql
[PASS] Applied migration: 20261123180000_fix_account_profiles_and_storage.sql
[PASS] Applied migration: 20261126090000_create_tutor_foundation.sql
[PASS] Applied migration: 20261126091000_create_tuition_foundation.sql
[PASS] Applied migration: 20261126092000_create_insurance_and_notifications_foundation.sql
[PASS] Verified all 24 public tables exist cleanly
[PASS] Verified all 3 security-barrier views exist
[PASS] Verified 3 storage buckets (avatars=public, tutor-credentials=private, insurance-evidence=private)
[PASS] approve_tutor_application atomically elevates profiles.is_tutor and publishes public_tutors
[PASS] publish_tuition_request + select_tuition_candidate work with deferred schedule checks
[PASS] Composite FKs block mismatched request/application, wrong learner_id, and wrong tutor_id on INSERT
[PASS] Composite FKs block tampering learner_id or tutor_id on UPDATE
[PASS] Composite FK blocks mismatched (tutor_profile_id, account_id) on tutor_profile_revisions
[PASS] ON DELETE RESTRICT blocks hard deletion of tuition_requests/profiles with financial engagement
[PASS] schedule_reports.weekly_slots & UC-11 tutor_schedule_overview return exact tutor schedule
[PASS] get_released_engagement_contact hides PII before payment and releases after contact_released_at
[PASS] tutor_payout_accounts connects cleanly to deposit_refunds
[PASS] insurance_claims enforces category='insurance', same engagement, and ticket_id UNIQUE
[PASS] email_notifications enforces deduplication key across modules
[PASS] (27/11/2026 D6/D7 Hardening - 20/20 test groups) Verified tutor_payout_accounts immutability after verified, composite ownership FKs on tutor_profiles/tutor_credentials/tutor_ai_cv_generations/tuition_request_events, UC-10/X4 owner UPDATE grants, private storage-path namespaces, payment_ledger session/exception/single-matched checks, deposit_refunds verified-tutor & proof checks, admin-only arbitration/settlement actors, payout uniqueness/outcome guards, and cross-path anti-double deposit refund
[PASS] (27/11/2026 D8 Final 6-Migration Replay - 23/23 test groups) Verified 6-file replay including 20261126050000_allow_avatar_delete_policy.sql, teaching_formats/teaching_areas & rejection_feedback CHECKs, server-bumped review_version, approve_tutor_profile_revision preserving immediate fields, reject_tutor_application/revision RPCs, tutor_schedule_overview snapshots + grade + request_availability_slots + is_tutor gate, and immutability of arbitration_decisions.outcome & completed payouts/deposit_refunds
```

### 7.2. Historical PA4 Baseline — Supabase Dev Environment Deployment Evidence
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

- [x] Applied `20261126090000_create_tutor_foundation.sql`, `20261126091000_create_tuition_foundation.sql`, and `20261126092000_create_insurance_and_notifications_foundation.sql` to the shared Supabase dev project (`tutorbridge-pa3-dev`) on **26/11/2026** on top of existing Auth migrations (`20261116090000` and `20261123180000`).
- [x] Verified **24 base tables + 3 security-barrier views (27 objects in `public`)** and **3 Storage buckets** (`avatars` Public; `tutor-credentials` and `insurance-evidence` Private with 10 MB limit and PDF/PNG/JPEG MIME restrictions).

![X1 Supabase SQL Verification Query (24 tables, 3 views, 3 buckets)](../../images/pa4-evidences/x1_supabase_verify_query.jpg)

![X1 Supabase Public Tables Part 1 (arbitration_decisions to profiles)](../../images/pa4-evidences/x1_supabase_tables_part1.jpg)

![X1 Supabase Public Tables Part 2 (public_tutor_identities to tutor_schedule_overview - 27 total)](../../images/pa4-evidences/x1_supabase_tables_part2.jpg)

![X1 Supabase Storage Buckets (avatars Public, tutor-credentials & insurance-evidence Private)](../../images/pa4-evidences/x1_supabase_buckets.png)

### 7.3. Finalized PA5 Verification — Full 29-Migration PostgreSQL Replay (18 PGlite Suites)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

For the finalized PA5 baseline (**18/12/2026**), all **29 ordered SQL migrations** (`#1` `20261116090000_create_account_profiles.sql` through `#29` `20261217120000_preserve_reviewer_role_prefix_masking.sql`) were replayed end-to-end on clean embedded PostgreSQL (`@electric-sql/pglite`) across all **18 automated `.test.mjs` suites** in `src/supabase/tests/`:

- **Automated PGlite Replay Totals:** `18` `.test.mjs` test suites (`56` Node test nodes / `52` leaf checks, `0` failures).
- **RLS-Protected Base Tables:** `33 / 33` `public` base tables verified with `relrowsecurity = true` (`100%` RLS coverage across Auth, Tutor, Tuition, Insurance, Shared Notifications, Direct Messaging & Personal Inbox, and Verified Ratings).
- **Public Views (`5` total):** `4` `security_barrier = true` views (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`, `public_tutor_reviews`) plus `1` `security_invoker = true` view (`class_message_inbox`).
- **Supabase Storage Buckets (`3` total, `10 MB` each):** `avatars` (public, `image/png` & `image/jpeg`), `tutor-credentials` (private, `application/pdf`, `image/png`, `image/jpeg`), and `insurance-evidence` (private, `application/pdf`, `image/png`, `image/jpeg`).
- **Suites Executed (`src/supabase/tests/*.test.mjs`):** `rls_x2_audit.test.mjs`, `public_classes_rpc.test.mjs`, `cv_generation_quota.test.mjs`, `tuition_admin_selection.test.mjs`, `tuition_db_rules_hardening.test.mjs`, `tuition_rls_and_invariants.test.mjs`, `tutor_credential_storage_guard.test.mjs`, and forward-migration suites `pa5_migration_17.test.mjs`, `pa5_migration_19.test.mjs`, `pa5_migration_20.test.mjs`, `pa5_migration_21.test.mjs`, `pa5_migration_22.test.mjs`, `pa5_migration_23.test.mjs`, `pa5_migration_24.test.mjs`, `pa5_migration_25.test.mjs`, `pa5_migration_27.test.mjs`, `pa5_migration_28.test.mjs`, and `pa5_migration_29.test.mjs`.
