# X1 - Shared Database Schema, Migration Order and Conflict Resolution

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

> **Task ID:** `X1` (Shared Database Foundation — PA5 Pre-Implementation Baseline)  
> **Date:** 10/12/2026  
> **Scope:** Unify table names, primary/foreign keys, shared status/enum codes, storage buckets, and SQL migration execution order across all subsystems (Authentication, Tutor Profile & Verification, Tuition Requests & Applications, Managing & 30-Day Insurance, Shared In-App Notification Bell, and Shared `X5` Email Notifications). Detailed role-matrix RLS penetration testing follows in **X2**.  
> **Consolidated Inputs:**
> - Authentication baseline: `20261116090000_create_account_profiles.sql`, `20261123180000_fix_account_profiles_and_storage.sql`, `20261126050000_allow_avatar_delete_policy.sql` (Nguyễn Hồ Quang Hiển)
> - Tutor Profile, Verification, Schedule & AI CV proposal: [pa4_tutor_profile_schedule_schema_proposal.md](../pa4_tutor_profile_schedule_schema_proposal.md) (Nguyễn Trần Trọng Nhân)
> - Tuition Requests handoff & integration contract (Ức Nguyễn Anh Võ)
> - Managing, 30-Day Insurance & X5 Email proposal: [pa4_insurance_schema_proposal.md](../pa4_insurance_schema_proposal.md) (Nguyễn Thúy Hiền)
> - PA5 Integration Stabilization, Shared In-App Notification Bell, Exception/Pause Sync, Level-2 Preferred Tutor Nomination, 3×4 Tutor Card Portrait / Sequential Tutor Code, Direct Messaging & Verified Ratings, Private Direct Tutor Registration, and Withdrawn-Application Reapply (`Migration #17` through `Migration #25`)

---

## 1. Official SQL Migration Execution Order (27 Migrations)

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
| **26** | `20261214120000_paginate_public_classes_rpc.sql` | Tuition (Public Class Board) | Adds `list_public_classes()` for server-side public filtering, pagination and schedule retrieval. |
| **27** | `20261215120000_chat_inbox_preferences.sql` | Messaging (UC-20) | Adds ordered message sequences, per-participant `class_chat_preferences` and `class_chat_hidden_messages`, the `class_message_inbox` view, the `set_class_chat_preference()` RPC and suppression of muted chat alerts. Existing history starts read. |

---

## 2. Unified Entity-Relationship Diagram (Mermaid ERD)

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
```

---

## 3. Shared Schema Inventory (33 Tables, 5 Views, 3 Storage Buckets)

### 3.1. Base Tables by Domain

| Domain | Tables (Total: 33) | Primary Foreign Keys & Shared Invariants |
| :--- | :--- | :--- |
| **Auth (1)** | `profiles` | `id -> auth.users(id)`. Single canonical account table referenced by all domains; no duplicate user tables. |
| **Tutor (7)** | `tutor_applications`, `tutor_profiles`, `tutor_profile_revisions`, `tutor_credentials`, `tutor_ai_cv_generations`, `tutor_payout_accounts`, `tutor_suspension_referrals` | All user refs point to `profiles(id)`; `tutor_profiles.account_id UNIQUE`; `ON DELETE RESTRICT` on audit refs; `tutor_credentials` enforces `application_id XOR revision_id`; atomic `approve_tutor_application()` elevates `profiles.is_tutor = true`; `tutor_payout_accounts` enforces at most one `is_active = true` row per account (`verified` & `suspended` continuity) while archiving historical rows for FK integrity; `tutor_suspension_referrals` anchors `UC-22 -> UC-09.2` moderation. |
| **Tuition (5)** | `tuition_requests`, `tuition_request_private_details`, `availability_slots`, `class_applications`, `tuition_request_events` | `tuition_requests.preferred_tutor_profile_id -> tutor_profiles(id) ON DELETE SET NULL`, `is_direct_booking`, and `direct_booking_expires_at` (`created_at + 7 days`, verified/public/non-self guarded by `guard_tuition_request_preferred_tutor()`, hidden from public/non-targeted RLS via `is_targeted_direct_tutor()`, with `accept_direct_tuition_request()`, `decline_direct_tuition_request()`, and `expire_direct_tuition_requests()`); `availability_slots` is strictly Learner-owned (`request_id NOT NULL`, no `tutor_id`); `class_applications` carries `UNIQUE(request_id, tutor_id)`, `UNIQUE(id, request_id)` for Insurance composite FK, partial unique `applications_one_active_candidate`, and `reapply_tuition_application()` for safe `withdrawn -> pending` restoration without weakening `applications_edit` RLS; `tuition_request_private_details` isolates `full_address`; `select_tuition_candidate()` is restricted to Administrators and blocks direct bookings. |
| **Insurance (13)** | `class_engagements`, `schedule_reports`, `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `support_tickets`, `ticket_evidence`, `ticket_supplements`, `insurance_claims`, `arbitration_decisions`, `payouts`, `payment_exception_dispositions` | All financial/audit links use `ON DELETE RESTRICT`; `class_engagements` uses composite FK `(selected_application_id, tuition_request_id) -> class_applications(id, request_id)` and `class_engagements_id_parties_unique` `(id, learner_id, tutor_id)`; `insurance_claims` enforces `ticket_id UNIQUE`, composite FK `(ticket_id, engagement_id) -> support_tickets(id, engagement_id)`, and `pre_start -> in_coverage` promotion; `ticket_supplements` enforces `(ticket_id, operation_id)` idempotency; `payment_exception_dispositions` records late/partial/duplicate transfer arbitration. |
| **Shared Notifications (2)** | `email_notifications`, `user_notifications` | Both tables enforce `UNIQUE (source_event_type, source_event_id, recipient_id, template_key)`. `email_notifications` adds `body_context jsonb`, `next_retry_at timestamptz`, and `'abandoned'` status for `X5` retries; `user_notifications` stores role-scoped (`target_area`), internal-route-only (`action_href LIKE '/%'`) in-app alerts for the Header Notification Bell. |
| **Messaging & Ratings (3)** | `class_conversations`, `class_messages`, `tutor_reviews` | `class_conversations` & `class_messages` (`body` 1..2,000 chars + `client_message_id` idempotency) enforce participant-only/Admin-deny `SELECT` RLS (`NFR-11`) and hard deletion on engagement cancellation via `trg_sync_messaging_and_rating_on_engagement_change`; `tutor_reviews` enforces 30-day submission, 7-day edit lock, cancellation revocation (`is_revoked`), and atomic `recalculate_tutor_rating_stats()` (`>= 4.00` stars = `is_featured_tutor`). |
| **Personal Inbox (2)** | `class_chat_preferences`, `class_chat_hidden_messages` | A participant’s read and hide positions, pin and mute flags are keyed by conversation and account. A sent-message hide record affects the sender’s view only. Both tables cascade when the underlying conversation or message is removed. |

### 3.2. Views and Cross-Module RPCs

| Object | Type | Purpose & Security Boundary |
| :--- | :---: | :--- |
| `public.public_tutor_identities` | View (`security_barrier`) | Exposes `(id, display_name, avatar_url)` of verified tutors only to `anon`/`authenticated`. |
| `public.public_tutors` | View (`security_barrier`) | Joins `tutor_profiles` + `public_tutor_identities` (`26` public columns appending `rating_avg`, `rating_count`, `is_featured_tutor` plus `tutor_code`, `tutor_avatar_url`) for Landing, Search, and AI Chatbot (`X3`), exposing `approved_gender` and approved teaching fields while strictly hiding CCCD, `declared_full_name`, phone/email, credentials, drafts, deprecated `hourly_rate_vnd`, and AI CV logs. |
| `public.public_tutor_reviews` | View (`security_barrier`) | Filters non-revoked verified reviews (`is_revoked = false`) and exposes partially masked Learner names via `mask_reviewer_display_name()`, `stars`, `comment`, timestamps, and `is_edited` while hiding `learner_id` and `engagement_id`. |
| `public.tutor_schedule_overview` | View (`security_barrier`) | Read-only `UC-11` calendar source scoped strictly to verified tutors (`ca.tutor_id = auth.uid()` and `profiles.is_tutor = true`), merging `class_engagements` snapshots (`ce.sessions_per_week`, `ce.session_duration_minutes as session_minutes`), latest submitted `schedule_reports` (`weekly_weekdays`, `weekly_slots`), ordered `request_availability_slots jsonb` from `availability_slots`, `tuition_requests` (`title`, `subject`, `grade`, `learning_mode`, `schedule_type`), and Learner `display_name` (zero PII leakage). |
| `public.class_message_inbox` | View (`security_invoker`) | Reads only the current participant’s visible history under RLS. Returns unread incoming counts, pin/mute state, visible preview and an eligible published tutor profile ID where applicable. |
| `public.set_class_chat_preference()` | RPC (`SECURITY DEFINER`) | Changes only the authenticated participant’s inbox state. Enforces class membership, excludes Administrators and validates referenced messages. |
| `public.send_class_message(...)`, `submit_tutor_review(...)`, `update_tutor_review(...)` | RPCs (`SECURITY DEFINER`) | Atomic `UC-20` text-only messaging with idempotent `client_message_id` (`NFR-11` Admin exclusion) and `UC-23` 30-day review submit / 7-day edit RPCs updating `tutor_profiles` rollups. |
| `public.is_targeted_direct_tutor(...)`, `accept_direct_tuition_request(...)`, `decline_direct_tuition_request(...)`, `expire_direct_tuition_requests(...)`, `reapply_tuition_application(...)` | Helper / RPCs (`SECURITY DEFINER`) | Enforces single-tutor privacy on direct bookings, converts Tutor acceptance directly into a selected `class_engagements` (bypassing Admin `select_tuition_candidate()`), cancels on explicit decline, sweeps expired 7-day direct bookings, and restores withdrawn Tutor applications cleanly on open public requests. |
| `public.approve_tutor_application(...)` | RPC (`SECURITY DEFINER`) | Verifies `is_admin = true`, locks `tutor_applications FOR UPDATE`, checks `review_version`, upserts `tutor_profiles` (preserving live immediate fields on active profiles while restoring them when reactivating from `suspended`), and sets `profiles.is_tutor = true` atomically. |
| `public.approve_tutor_profile_revision(...)` | RPC (`SECURITY DEFINER`) | Verifies `is_admin = true`, locks `tutor_profile_revisions FOR UPDATE`, checks `review_version`, marks revision `approved`, and updates only `approved_*` columns on `tutor_profiles` (including `approved_gender`) while strictly preserving latest `teaching_formats`, `teaching_areas`, and `is_public`. |
| `public.reject_tutor_application(...)` / `reject_tutor_profile_revision(...)` | RPCs (`SECURITY DEFINER`) | Verify `is_admin = true`, enforce non-empty `rejection_feedback` (`UC-09.1`), check `review_version` with `FOR UPDATE` locking and idempotent `decision_operation_id`, and preserve existing verified `tutor_profiles` on revision rejection. |
| `public.create_tutor_suspension_referral(...)`, `suspend_tutor_profile(...)`, `dismiss_tutor_suspension_referral(...)`, `reinstate_tutor_profile(...)` | RPCs (`SECURITY DEFINER`) | Manage `UC-09.2` moderation referrals (`UC-22 -> UC-09.2`), optimistic-concurrency suspension/reinstatement, and `profiles.is_tutor` sync. |
| `public.upsert_tutor_payout_account(...)`, `deactivate_tutor_payout_account(...)`, `review_tutor_payout_account(...)` | RPCs (`SECURITY DEFINER`) | Enforce single-active payout account lifecycle for `verified` and `suspended` tutors (`FR-018`) and Admin verification with `rejection_reason`. |
| `public.get_released_engagement_contact(...)` | RPC (`SECURITY DEFINER`) | Releases `full_address` (excluding `legacy_payload`) and Learner `contact_phone` to the assigned Tutor **only** when `class_engagements.contact_released_at IS NOT NULL` and `status <> 'cancelled'` (or to the Learner owner / Admin). |
| `public.get_payment_pilot_clock()` | RPC | Single-source database ICT (`UTC+7`) clock (`server_now`, `is_pilot_window`) preventing host-clock drift on fee-plan quotes. |
| `public.get_admin_arbitration_notes(...)` / `get_admin_deposit_refund_notes(...)` | RPCs (`SECURITY DEFINER`) | Return confidential `admin_notes` strictly to verified Administrators (`is_current_user_admin()`). |
| `public.mark_user_notifications_read(uuid)` | RPC (`SECURITY DEFINER`) | Atomically marks one notification (or all unread notifications when `NULL`) as read strictly for `auth.uid()` and returns `{ updated_count, unread_count }`. |

### 3.3. Supabase Storage Buckets

| Bucket ID | Visibility | Size Limit | Allowed MIME Types | Usage |
| :--- | :---: | :---: | :--- | :--- |
| `avatars` | **Public** | Server & Client <= **10 MB** | `image/png`, `image/jpeg` | User cropped profile avatars (`{auth.uid()}/...`) |
| `tutor-credentials` | **Private (`public = false`)** | 10 MB | `application/pdf`, `image/png`, `image/jpeg` | Tutor CCCD, student cards, degrees, transcripts (Signed URL access only) |
| `insurance-evidence` | **Private (`public = false`)** | 10 MB | `application/pdf`, `image/png`, `image/jpeg` | Dispute ticket evidence and manual payout/refund transfer proofs (Signed URL access only) |

---

## 4. Shared Cross-Module Enum / Classification Contract

All categorical columns use `text` + `CHECK` constraints (standardized across all domains):

| Shared Concept | Exact Values | Used In |
| :--- | :--- | :--- |
| Learning / Teaching Format | `in_person`, `online` | `tuition_requests.learning_mode`, `tutor_applications.teaching_formats`, `tutor_profiles.teaching_formats` |
| Grade Level | `grade_1` .. `grade_12`, `university`, `other` | `tuition_requests.grade`, `tutor_applications.proposed_grade_levels`, `tutor_profiles.approved_grade_levels`, `tutor_profile_revisions.proposed_grade_levels` |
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

---

## 5. Cross-Module Conflict Resolution & Decision Log

| # | Conflict / Gap Identified | Agreed Resolution Applied in X1 | Stakeholders |
| :-: | :--- | :--- | :---: |
| **D1** | `schedule_reports` only stored `weekly_weekdays text[]`, lacking time ranges needed by Tutor calendar `UC-11` for flexible classes; `UC-11` also asked about per-session cancellation. | Added optional `weekly_slots jsonb` (array check) to `schedule_reports` alongside `weekly_weekdays`, and created `public.tutor_schedule_overview`. PA4 cancellation remains at engagement level (`class_engagements.status = 'cancelled'`). | Hiền, Nhân, Hiển |
| **D2** | Independent FKs on `class_engagements` did not guarantee that `selected_application_id` belongs to `tuition_request_id`, nor that `learner_id` matches `tuition_requests.user_id` and `tutor_id` matches `class_applications.tutor_id`, while `tuition_requests` had parent-to-child cascades. | Added `UNIQUE (id, user_id)` on `tuition_requests` and `UNIQUE (id, request_id, tutor_id)` on `class_applications`, enforcing composite FKs `(tuition_request_id, learner_id) -> tuition_requests(id, user_id) ON DELETE RESTRICT` and `(selected_application_id, tuition_request_id, tutor_id) -> class_applications(id, request_id, tutor_id) ON DELETE RESTRICT`. Hardened `get_released_engagement_contact()` and `tutor_schedule_overview` to join against source `tuition_requests` and `class_applications`. | Võ, Hiền, Hiển |
| **D3** | `deposit_refunds` required a verified Tutor payout destination while `tutor_payout_accounts` was marked optional. | Promoted `tutor_payout_accounts` into `20261126090000_create_tutor_foundation.sql` and linked `deposit_refunds.payout_account_id -> tutor_payout_accounts(id) ON DELETE RESTRICT` alongside `payout_destination_ref`. | Nhân, Hiền, Hiển |
| **D4** | Legacy archive table (`legacy_tutor_availability_slots`) from an early Tuition draft branch was unused. | Consolidated Tuition cleanly into `20261126091000_create_tuition_foundation.sql` without the unused legacy archive table, ordered cleanly after Tutor and before Insurance + `email_notifications`. | Võ, Hiển |
| **D5** | Storage strategy across modules (`tutor-credentials` Supabase vs Cloudflare R2, plus `insurance-evidence` privacy) and controlled contact release without exposing `legacy_payload`. | Provisioned `tutor-credentials` and `insurance-evidence` as private Supabase Storage buckets (`public = false`, 10 MB limit, PDF/PNG/JPEG) while preserving `tutor_credentials.storage_provider` for future R2; added `get_released_engagement_contact()` RPC enforcing `contact_released_at IS NOT NULL`. | Nhân, Võ, Hiền, Hiển |
| **D6** | Financial integrity review on `payment_ledger`, `deposit_refunds`, `arbitration_decisions`, and `payouts` (same-obligation session, same-engagement matched deposit ledger, verified tutor payout account, anti-duplicate payout per ticket/claim/engagement, and fixed schedule slots in UC-11 view). | Added composite FK `(session_id, obligation_id) -> payment_sessions(id, obligation_id)`, made `deposit_refunds.payout_account_id NOT NULL` with `guard_deposit_refund_integrity()` (`FOR UPDATE` engagement lock), added partial unique index `arbitration_decisions_one_payout_approval_per_ticket` (`outcome IN ('approve_insurance_refund', 'approve_deposit_refund')`), enforced `payouts.decision_id UNIQUE` plus `guard_payout_decision_outcome()` (`FOR UPDATE` engagement lock blocking `reject`/`no_payout`, mismatched kinds, and duplicate active payouts per ticket or `(engagement_id, kind)`), and added ordered `request_availability_slots jsonb` from `availability_slots` into `public.tutor_schedule_overview`. | Hiền, Nhân, Hiển |
| **D7** | Full-database proactive hardening audit across Tutor, Tuition, and Insurance (payout-account post-verification tampering, cross-account ownership FKs, UC-10/X4 User-JWT `UPDATE` grants, private storage path namespaces, manual payout proof invariants, cross-path double deposit-refund prevention, and admin-only arbitration/settlement actor guards). | Added `guard_tutor_payout_account_update()` (immutable verified bank details + auto-reset on rejected edits), composite ownership FKs on `tutor_profiles`, `tutor_credentials`, `tutor_ai_cv_generations`, and `tuition_request_events`, owner `UPDATE` grants/RLS for pending `tutor_profile_revisions` (UC-10) and `tutor_ai_cv_generations` (X4), full re-approval column sync in `approve_tutor_application()`, storage-path namespace checks on `tutor_credentials` & `ticket_evidence`, `schedule_reports`/`payment_obligations`/`payment_ledger` consistency checks, `completed` proof constraints + admin actor checks + cross-path double deposit-refund guards on `deposit_refunds` & `payouts`, and deterministic tie-breaker in `tutor_schedule_overview`. | Nhân, Võ, Hiền, Hiển |
| **D8** | Final review sign-off items from Hiền (immutable `arbitration_decisions.outcome` and completed `payouts`/`deposit_refunds`) and Nhân (`teaching_formats`/`teaching_areas` & `rejection_feedback` CHECKs, server-bumped `review_version`, revision/rejection Admin RPCs, `UC-11` snapshot fields/`grade`/`is_tutor` guard, and 6-migration sync with `main`). | Blocked post-creation `outcome`/`ticket_id`/`decided_by` mutation on `arbitration_decisions` and post-`completed` reversion on `payouts` & `deposit_refunds`; added `teaching_formats`/`teaching_areas` & `rejection_feedback` CHECK constraints, `default ''` on `strengths*`, and partial indexes on `tutor_credentials`; revoked client `UPDATE(review_version)` and added `bump_tutor_profile_revision_version()` trigger; added `approve_tutor_profile_revision()`, `reject_tutor_application()`, and `reject_tutor_profile_revision()` RPCs while protecting live immediate fields in `approve_tutor_application()`; updated `tutor_schedule_overview` to use `ce.sessions_per_week`, `ce.session_duration_minutes`, `tr.grade`, `request_availability_slots`, and `is_tutor = true`; merged `main` to align all 6 migrations. Deferred `tutor-credentials` owner `DELETE` storage policy and pending `is_active` toggle to **X2**. | Hiền, Nhân, Võ, Hiển |

---

## 6. Domain Owner Sign-Off

| Domain | Owner | Schema Confirmation Status |
| :--- | :--- | :---: |
| Authentication & Shared Core | Nguyễn Hồ Quang Hiển | Confirmed (Author) |
| Tuition Requests & Applications | Ức Nguyễn Anh Võ | Approved |
| Tutor Profile, Verification & Schedule | Nguyễn Trần Trọng Nhân | Approved |
| Managing, 30-Day Insurance & X5 Email | Nguyễn Thúy Hiền | Approved |

---

## 7. Migration Replay & Verification Evidence

### 7.1. Local Full-Chain PostgreSQL Replay Verification (PGlite)

All 6 baseline migrations were replayed sequentially on a clean PostgreSQL instance (PGlite) through **27/11/2026**, verifying schema creation, constraints, triggers, RPCs, views, and storage buckets:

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

### 7.2. Supabase Dev Environment Deployment Evidence

- [x] Applied `20261126090000_create_tutor_foundation.sql`, `20261126091000_create_tuition_foundation.sql`, and `20261126092000_create_insurance_and_notifications_foundation.sql` to the shared Supabase dev project (`tutorbridge-pa3-dev`) on **26/11/2026** on top of existing Auth migrations (`20261116090000` and `20261123180000`).
- [x] Verified **24 base tables + 3 security-barrier views (27 objects in `public`)** and **3 Storage buckets** (`avatars` Public; `tutor-credentials` and `insurance-evidence` Private with 10 MB limit and PDF/PNG/JPEG MIME restrictions).

![X1 Supabase SQL Verification Query (24 tables, 3 views, 3 buckets)](../../images/pa4-evidences/x1_supabase_verify_query.jpg)

![X1 Supabase Public Tables Part 1 (arbitration_decisions to profiles)](../../images/pa4-evidences/x1_supabase_tables_part1.jpg)

![X1 Supabase Public Tables Part 2 (public_tutor_identities to tutor_schedule_overview - 27 total)](../../images/pa4-evidences/x1_supabase_tables_part2.jpg)

![X1 Supabase Storage Buckets (avatars Public, tutor-credentials & insurance-evidence Private)](../../images/pa4-evidences/x1_supabase_buckets.png)
