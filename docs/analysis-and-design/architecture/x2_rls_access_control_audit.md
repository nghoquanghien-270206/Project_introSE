# X2 - RLS and Access Control Audit Report

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

> **Task ID:** `X2` (PA4 Extra - Shared Database RLS & Access Control Audit)  
> **Date:** 28/11/2026  
> **Baseline Audited:** `main` (`cd6a577` - 6 X1 SQL migrations, 24 tables, 3 security-barrier views, 3 Storage buckets, FastAPI Auth API, Next.js Middleware)  
> **Hardening Migration:** [20261128090000_harden_x2_rls_policies.sql](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) (Migration 7 of 7)  
> **Automated Role-Matrix Test Suite:** [rls_x2_audit.test.mjs](../../../src/supabase/tests/rls_x2_audit.test.mjs)  
> **Companion Architecture Doc:** [x1_shared_database_schema.md](./x1_shared_database_schema.md)

---

## 1. Audit Scope and Methodology

This audit evaluates Row-Level Security (RLS), table/column privileges (`GRANT` / `REVOKE`), `SECURITY DEFINER` RPCs, security-barrier views, Supabase Storage bucket rules, and application-layer authentication guards across the entire shared Tutor Bridge database schema established in **X1**:

- **24 PostgreSQL tables** across 5 domains: Auth (1), Tutor Profile & Verification (6), Tuition Requests & Applications (5), Managing & 30-Day Insurance (11), and Shared Transactional Email Outbox (1).
- **3 security-barrier views:** `public.public_tutor_identities`, `public.public_tutors`, and `public.tutor_schedule_overview`.
- **3 Supabase Storage buckets:** `avatars` (public), `tutor-credentials` (private), and `insurance-evidence` (private).
- **11 client/admin/service RPCs** and all privilege-guard triggers.
- **Application Auth boundary:** Next.js route middleware (`src/frontend/src/middleware.ts`) and FastAPI account endpoints (`src/backend/routers/auth.py`, `src/backend/schemas/auth.py`).

### Verification Method (Real PostgreSQL Engine, Not Static Review)

Instead of static SQL inspection alone, [rls_x2_audit.test.mjs](../../../src/supabase/tests/rls_x2_audit.test.mjs) boots a real PostgreSQL engine via `@electric-sql/pglite`, replays all 7 migrations in official timestamp order (`20261116090000` through `20261128090000`), and executes live SQL statements inside transactions with `SET LOCAL ROLE anon`, `SET LOCAL ROLE authenticated` (with per-actor `request.jwt.claim.sub`), and `SET LOCAL ROLE service_role`. Both **ALLOW** (expected rows/mutations succeed) and **DENY** (explicit PostgreSQL permission/RLS/trigger errors or 0-row filtered reads/updates) are asserted deterministically.

---

## 2. Test Actors and Dual-Role Isolation Model

All tables enforce **Dual-Role Isolation** (per `constitution.md`): a verified Tutor holds a single `profiles` account with `is_tutor = true`, and must explicitly switch `active_role` between `'learner'` and `'tutor'`. Learner-side write actions require `active_role = 'learner'`, while Tutor-side write actions require `is_tutor = true AND active_role = 'tutor'` (plus `tutor_profiles.verification_status = 'verified'` where applicable).

| Test Actor | PostgreSQL Role | `profiles` Flags / Domain State | Primary Audit Scenarios |
| :--- | :--- | :--- | :--- |
| **`anon`** | `anon` (`sub = NULL`) | Unauthenticated visitor | Public catalog reads (`public_tutors`, published `tuition_requests`, `availability_slots`); must be denied all PII, private tables, internal tables, and writes. |
| **`learner`** | `authenticated` | `is_tutor = false`, `active_role = 'learner'` | Owns `tuition_requests`, `availability_slots`, `tuition_request_private_details`, `class_engagements`, `support_tickets`; must be denied Tutor brokerage fees, Tutor deposits/payouts, and other users' rows. |
| **`other_learner`** | `authenticated` | `is_tutor = false`, `active_role = 'learner'` | Cross-user lateral movement attacker; must be denied reading/editing `learner` or `tutor` private records, addresses, contacts, credentials, or tickets. |
| **`unverified_applicant`** | `authenticated` | `is_tutor = false`, `active_role = 'learner'` | Submits `tutor_applications` and uploads `tutor_credentials` while `status = 'pending'`; must be denied Tutor Mode switch, applying to classes, or modifying finalized applications. |
| **`verified_tutor`** | `authenticated` | `is_tutor = true`, `verification_status = 'verified'`, tested in **both** `active_role = 'learner'` and `'tutor'` | Verifies Dual-Role Isolation: Tutor writes (`tutor_profiles`, `tutor_profile_revisions`, revision credentials, `class_applications`, `schedule_reports`) are **DENIED** in Learner Mode and **ALLOWED** in Tutor Mode. |
| **`suspended_tutor`** | `authenticated` | `tutor_profiles.verification_status = 'suspended'` (auto-synced to `is_tutor = false, active_role = 'learner'`) | Must be blocked from `tutor_profiles` updates, `tutor_profile_revisions`, `tutor_schedule_overview`, `class_applications`, and `approve_tutor_profile_revision()`; **ALLOWED** to submit a new `tutor_applications` re-application for Admin review. |
| **`admin`** | `authenticated` | `is_admin = true` (User-JWT, not `service_role`) | Verifies Admin read visibility across Auth/Tutor/Tuition/Insurance and Admin User-JWT operations (`approve/reject` RPCs, `review_tutor_payout_account()`, arbitration decisions, ticket/claim status updates, payout/refund settlement). |
| **`service_role`** | `service_role` (`BYPASSRLS`) | Backend privileged workers & webhooks | Internal outbox (`email_notifications`, `tuition_request_events`), payment webhooks, engagement provisioning, `reopen_tuition_recruitment()`, and UC-25 AI CV finalization. |

---

## 3. Complete Role-Based Access Control Matrix (Allow / Deny)

Legend:
- **ALLOW** = Operation permitted under listed scope/conditions.
- **DENY** = Operation blocked by `REVOKE`, column-level `GRANT`, RLS `USING` / `WITH CHECK` (0 rows visible/updated or RLS violation), or `SECURITY DEFINER` / trigger guard.
- `Admin` refers to an authenticated user with `profiles.is_admin = true` using a regular **User-JWT** (`authenticated` role). `service_role` bypasses RLS for server-side workers.

### 3.1. Auth Domain (1 Table, 1 View, 1 Bucket)

| Object | `anon` | `learner` / `other_learner` | `verified_tutor` (Learner / Tutor Mode) | `suspended_tutor` | `admin` (User-JWT) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `public.profiles` | **DENY** all | **ALLOW** `SELECT`/`UPDATE` own safe columns (`display_name`, `contact_phone`, `avatar_url`, `active_role` where `active_role = 'learner'`). **DENY** other users, **DENY** `active_role = 'tutor'`, **DENY** `is_tutor`/`is_admin` mutation, **DENY** `INSERT`/`DELETE`. | **ALLOW** own `SELECT`/`UPDATE` including switching `active_role` between `'learner'` and `'tutor'`. **DENY** `is_tutor`/`is_admin` mutation. | **ALLOW** own `SELECT`/`UPDATE` safe fields. **DENY** switching `active_role = 'tutor'` (trigger syncs `is_tutor = false`). | **ALLOW** `SELECT` all profiles (`profiles_admin_read`). **ALLOW** `UPDATE` own safe columns only. |
| `public.public_tutor_identities` *(View)* | **ALLOW** `SELECT` verified tutors `(id, display_name, avatar_url)` only. **DENY** writes. | **ALLOW** `SELECT` verified tutors only (hides learners and suspended tutors). | **ALLOW** `SELECT` verified tutors only. | Excluded from view (`is_tutor = false`). **ALLOW** `SELECT` others. | **ALLOW** `SELECT` verified tutors. |
| `storage.objects` (`avatars` bucket) | **ALLOW** `SELECT` public objects. **DENY** `INSERT`/`UPDATE`/`DELETE`. | **ALLOW** `SELECT` all; `INSERT`/`UPDATE`/`DELETE` strictly under `{auth.uid()}/%`. **DENY** other prefixes; server enforces <= 2 MB and `image/png`, `image/jpeg`. | Same as `learner`. | Same as `learner`. | Same as `learner` (own prefix for writes). |

### 3.2. Tutor Profile, Verification & Payout Domain (6 Tables, 1 View, 1 Bucket, 5 RPCs)

| Object | `anon` | `learner` / `unverified_applicant` | `verified_tutor` (`learner` mode vs `tutor` mode) | `suspended_tutor` | `admin` (User-JWT) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `public.tutor_applications` | **DENY** all | **ALLOW** `SELECT` own; `INSERT` (`status = 'pending'`, 1 active pending per account). **DENY** other users, **DENY** `UPDATE`/`DELETE`. | **ALLOW** `SELECT` own history. **DENY** `INSERT` new application while `verification_status = 'verified'` (must use revisions). | **ALLOW** `SELECT` own; **ALLOW** `INSERT` new re-application (`status = 'pending'`) for reactivation review. | **ALLOW** `SELECT` all applications. Decisions via atomic RPCs only. |
| `public.tutor_profiles` | **DENY** all | **DENY** all (no row owned; `INSERT`/`DELETE` revoked). | **ALLOW** `SELECT` own. `UPDATE` immediate fields (`hourly_rate_vnd`, `teaching_formats`, `teaching_areas`, `is_public`, etc.): **DENY** in `learner` mode; **ALLOW** in `tutor` mode. **DENY** `approved_*` and `verification_status` mutation. | **ALLOW** `SELECT` own. **DENY** `UPDATE` (blocked by `verification_status = 'verified'` and `is_tutor = false`). | **ALLOW** `SELECT` all profiles. Approval/revision updates via RPCs; suspension via `service_role`/Admin workflow triggers profile sync. |
| `public.tutor_profile_revisions` | **DENY** all | **DENY** `INSERT`/`UPDATE` (no verified `tutor_profiles`). | **ALLOW** `SELECT` own. `INSERT` & `UPDATE` (`status = 'pending'`): **DENY** in `learner` mode; **ALLOW** in `tutor` mode. **DENY** updating approved/rejected revisions. | **ALLOW** `SELECT` own history. **DENY** `INSERT`/`UPDATE`. | **ALLOW** `SELECT` all revisions. Decisions via RPCs only. |
| `public.tutor_credentials` | **DENY** all | **ALLOW** `SELECT` own; **ALLOW** `INSERT` (`is_active = true`, `{auth.uid()}/%`, non-URL) & `UPDATE (is_active)` **only** while own parent `tutor_applications.status = 'pending'` (locks parent `FOR UPDATE`, rejects finalized parents, auto-bumps `review_version`). **DENY** once parent is `approved`/`rejected`. | **ALLOW** `SELECT` own. For revision credentials: **DENY** in `learner` mode or non-pending revision; **ALLOW** `INSERT` & `UPDATE (is_active)` in `tutor` mode when parent revision is `pending` (locks parent `FOR UPDATE OF trv`, rejects finalized/suspended parents, auto-bumps `review_version`). **DENY** `DELETE`. | **ALLOW** `SELECT` own; **ALLOW** `INSERT`/`UPDATE (is_active)` only on own new `pending` re-application. **DENY** on old finalized records or revisions. | **ALLOW** `SELECT` all credentials for verification review. **DENY** direct mutations. |
| `public.tutor_ai_cv_generations` | **DENY** all | **ALLOW** `SELECT` own rows only. **DENY** direct `INSERT`/`UPDATE`/`DELETE` after migration `20261204120000`; reservation uses `reserve_tutor_cv_generation` and FastAPI finalizes with isolated `service_role`. | **ALLOW** `SELECT` own rows; direct writes denied. | **ALLOW** `SELECT` own rows; direct writes denied. | **ALLOW** `SELECT` own rows; direct writes denied. |
| `public.tutor_payout_accounts` | **DENY** all | **ALLOW** `SELECT`/`INSERT` (`verification_status = 'pending'`) and `UPDATE` own non-verified bank fields. **DENY** mutating `verification_status` or editing bank details once `verified`. | Same as owner; **DENY** mutating `verification_status` or verified bank details. | **ALLOW** own payout account management (supports refund payout for prior engagements). | **ALLOW** `SELECT` all accounts. Status verification strictly via `review_tutor_payout_account()`. |
| `public.public_tutors` *(View)* | **ALLOW** `SELECT` verified & `is_public = true` tutors only (zero CCCD/phone/email/credentials). | **ALLOW** `SELECT` public verified tutors. | **ALLOW** `SELECT` public verified tutors. | Excluded from view (`verification_status = 'suspended'`). | **ALLOW** `SELECT` public verified tutors. |
| `storage.objects` (`tutor-credentials` bucket) | **DENY** all (private bucket) | **ALLOW** `SELECT`/`INSERT` own `{auth.uid()}/%`; **ALLOW** `DELETE` own `{auth.uid()}/%` **only** if path is NOT referenced by `public.tutor_credentials` (orphan draft uploads only). **DENY** deleting any referenced file (pending or finalized) or accessing others. | Same as owner (can remove unreferenced draft uploads; referenced credentials must use controlled `UPDATE is_active = false`, which bumps `review_version`). | Same as owner. | **ALLOW** `SELECT` all objects (for Admin signed-URL verification). **DENY** deleting tutor files. |
| Admin Tutor RPCs (`approve/reject_tutor_application`, `approve/reject_tutor_profile_revision`, `review_tutor_payout_account`) | **DENY** (`EXECUTE` revoked) | **DENY** (`Admin privileges required`) | **DENY** (`Admin privileges required`) | **DENY** (`Admin privileges required`) | **ALLOW** (with optimistic `review_version`, `FOR UPDATE` locking, idempotent `decision_operation_id`; `approve_tutor_profile_revision` also **DENIES** suspended tutor profiles). |

### 3.3. Tuition Requests & Applications Domain (5 Tables, 5 RPCs)

| Object | `anon` | `learner` / `other_learner` | `verified_tutor` (`learner` mode vs `tutor` mode) | `suspended_tutor` | `admin` (User-JWT) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `public.tuition_requests` | **ALLOW** `SELECT` where `not needs_spec_review AND status in ('available', 'in_trial')`. **DENY** `needs_spec_review = true`, closed/cancelled rows, and all writes. | **ALLOW** `SELECT` public + own rows; `INSERT`/`UPDATE` own editable `available` rows when `active_role = 'learner'`. **DENY** editing others or `in_trial`/`assigned` rows. | **ALLOW** `SELECT` public + own + applied requests. `INSERT`/`UPDATE` learner requests **ALLOW** in `learner` mode, **DENY** in `tutor` mode. | Same as `learner`. | **ALLOW** `SELECT` all requests including `needs_spec_review`, `closed`, `cancelled` (`requests_admin_read`). |
| `public.availability_slots` | **ALLOW** `SELECT` **only** for parent requests with `not needs_spec_review AND status in ('available', 'in_trial')`. **DENY** `needs_spec_review` slots and all writes. | **ALLOW** `SELECT` public + own; `INSERT`/`UPDATE`/`DELETE` on own editable `available` request in `learner` mode. **DENY** `other_learner` reading hidden `needs_spec_review` slots or mutating `learner` slots. | **ALLOW** `SELECT` public + own + applied requests. Writes allowed only on own editable request in `learner` mode. | Same as `learner`. | **ALLOW** `SELECT` all slots (`slots_admin_read`, split from `slots_read` so `anon` never evaluates `is_current_user_admin()`). |
| `public.tuition_request_private_details` | **DENY** all | **ALLOW** `SELECT`/`INSERT`/`UPDATE` strictly for own request (`owns_tuition_request` / `owns_editable_tuition_request`). **DENY** `other_learner` and all Tutors directly (even after engagement; must use `get_released_engagement_contact`). | **DENY** direct table `SELECT` on Learner requests (even when selected). | **DENY** on others' requests. | **ALLOW** `SELECT` all private addresses (`private_admin_read`) for UC-22 dispute arbitration. |
| `public.class_applications` | **DENY** all | **ALLOW** `SELECT` on own tuition requests only. **DENY** `INSERT` (`is_tutor = false`), **DENY** `other_learner` `SELECT`. | **ALLOW** `SELECT` own applications. `INSERT` (`status = 'pending'`, target `status = 'available' AND not needs_spec_review`, non-self) & `UPDATE`: **DENY** in `learner` mode; **ALLOW** in `tutor` mode. | **DENY** `INSERT`/`UPDATE` (`is_tutor = false`). **ALLOW** `SELECT` own historical applications. | **ALLOW** `SELECT` all applications (`applications_admin_read`). |
| `public.tuition_request_events` | **DENY** all | **DENY** all | **DENY** all | **DENY** all | **DENY** all (`service_role` only). |
| Tuition RPCs (`publish_tuition_request`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, `reopen_tuition_recruitment`) | **DENY** (`EXECUTE` revoked) | **ALLOW** `publish`, `select`, `close` strictly on own request in `learner` mode. **DENY** `other_learner` and `reopen_tuition_recruitment` (`service_role` only). | **ALLOW** `withdraw_tuition_application` on own `pending` application. **DENY** Learner RPCs while in `tutor` mode. | **DENY** Tutor actions; **ALLOW** own Learner actions. | Same ownership rules; `reopen_tuition_recruitment` is `service_role` only. |

### 3.4. Managing, 30-Day Insurance & Shared X5 Email Domain (12 Tables, 1 View, 1 Bucket, 1 RPC)

| Object | `anon` | `learner` (engagement participant) vs `other_learner` | `verified_tutor` (assigned participant) | `suspended_tutor` | `admin` (User-JWT) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `public.class_engagements` | **DENY** all | `learner`: **ALLOW** `SELECT` own engagements. `other_learner`: **DENY**. Writes: **DENY** (`service_role` only). | **ALLOW** `SELECT` assigned engagements. **DENY** writes. | **ALLOW** `SELECT` historical engagements. **DENY** writes. | **ALLOW** `SELECT` all engagements. |
| `public.schedule_reports` | **DENY** all | `learner`: **ALLOW** `SELECT` own engagement reports. **DENY** `INSERT`. `other_learner`: **DENY**. | **ALLOW** `SELECT` own engagement reports. `INSERT` (`reported_by = auth.uid()`, `status = 'submitted'`, `ce.status <> 'cancelled'`): **DENY** in `learner` mode; **ALLOW** in `tutor` mode. | **DENY** `INSERT` (`is_tutor = false`). **ALLOW** `SELECT` own history. | **ALLOW** `SELECT` all reports. |
| `public.payment_obligations`, `payment_sessions`, `payment_ledger` | **DENY** all | **DENY** for both `learner` and `other_learner` (Tutor-side brokerage fee & deposit financial records are strictly isolated from Learners). | **DENY** in `learner` mode (0 rows); **ALLOW** `SELECT` own engagement obligations/sessions/ledger in `tutor` mode (`is_tutor = true AND active_role = 'tutor'`). **DENY** writes (`service_role` webhook/checkout only). | **DENY** (0 rows; `is_tutor = false`). | **ALLOW** `SELECT` all records. |
| `public.deposit_refunds` | **DENY** all | **DENY** for both `learner` and `other_learner` (protects Tutor refund amount, bank reference, and transfer proof). | **DENY** in `learner` mode (0 rows); **ALLOW** `SELECT` own engagement deposit refunds in `tutor` mode (`is_tutor = true AND active_role = 'tutor'`). **DENY** writes. | **DENY** (0 rows; `is_tutor = false`). | **ALLOW** `SELECT` all; **ALLOW** `UPDATE` settlement columns (`approved_amount_vnd`, `return_due_at`, `status`, `transfer_reference`, `proof_storage_path`, `processed_by`, `completed_at`, `updated_at`). |
| `public.support_tickets` | **DENY** all | `learner`: **ALLOW** `SELECT` & `INSERT` (`opened_by = auth.uid()`, `status = 'open'`) on own engagement; **DENY** `UPDATE` status. `other_learner`: **DENY**. | **ALLOW** `SELECT` & `INSERT` (`status = 'open'`) on own engagement; **DENY** `UPDATE` status. | **ALLOW** `SELECT`/`INSERT` on own historical engagement. | **ALLOW** `SELECT` all; **ALLOW** `UPDATE (status, updated_at)` (`support_tickets_admin_update`). |
| `public.ticket_evidence` | **DENY** all | `learner`: **ALLOW** `SELECT` own engagement evidence; **ALLOW** `INSERT` (`uploaded_by = auth.uid()`, `{auth.uid()}/%`, non-URL) **only** when ticket `status in ('open', 'under_review', 'awaiting_evidence')`. **DENY** on `resolved`/`closed`/`rejected` tickets or URL/foreign prefix. `other_learner`: **DENY**. | Same as `learner` participant. | Same as participant on active ticket. | **ALLOW** `SELECT` all evidence. |
| `public.insurance_claims` | **DENY** all | `learner`: **ALLOW** `SELECT` own engagement claims; **DENY** `INSERT`/`UPDATE`. `other_learner`: **DENY**. | **ALLOW** `SELECT` own engagement claims; **DENY** `INSERT`/`UPDATE`. | **ALLOW** `SELECT` own historical claims. | **ALLOW** `SELECT` all; **ALLOW** `UPDATE (status, updated_at)` (`insurance_claims_admin_update`). |
| `public.arbitration_decisions` | **DENY** all | `learner`: **ALLOW** `SELECT` own engagement decisions; **DENY** `INSERT`/`UPDATE`. `other_learner`: **DENY**. | **ALLOW** `SELECT` own engagement decisions; **DENY** `INSERT`/`UPDATE`. | **ALLOW** `SELECT` own historical decisions. | **ALLOW** `SELECT` all; **ALLOW** `INSERT` (`decided_by = auth.uid()`, immutable via trigger). |
| `public.payouts` | **DENY** all | **DENY** for both `learner` and `other_learner` (Tutor-side `insurance_refund` and `deposit_refund` settlements). | **DENY** in `learner` mode (0 rows); **ALLOW** `SELECT` own engagement payouts in `tutor` mode (`is_tutor = true AND active_role = 'tutor'`). **DENY** writes. | **DENY** (0 rows; `is_tutor = false`). | **ALLOW** `SELECT` all; **ALLOW** `INSERT` & `UPDATE` (completed payouts immutable via trigger). |
| `public.email_notifications` | **DENY** all | **DENY** all | **DENY** all | **DENY** all | **DENY** all (`service_role` only). |
| `public.tutor_schedule_overview` *(View)* | **DENY** all | **DENY** / 0 rows (`is_tutor = false`). | **DENY** in `learner` mode (0 rows); **ALLOW** `SELECT` own assigned engagements in `tutor` mode (`is_tutor = true AND active_role = 'tutor' AND verification_status = 'verified'`, zero Learner PII). | **0 rows** (auto-synced `is_tutor = false` & `verification_status = 'suspended'`). | 0 rows unless Admin is also a verified tutor in `tutor` mode. |
| `storage.objects` (`insurance-evidence` bucket) | **DENY** all (private bucket) | **ALLOW** `SELECT`/`INSERT` own `{auth.uid()}/%`; **ALLOW** `DELETE` own `{auth.uid()}/%` **only** if path is NOT referenced by `ticket_evidence`, `deposit_refunds`, or `payouts`. **DENY** deleting referenced proofs or viewing other users' objects directly. | Same as `learner`. | Same as `learner`. | **ALLOW** `SELECT` all objects (`Owners and admins view insurance evidence`). |
| `public.get_released_engagement_contact(uuid)` *(RPC)* | **DENY** (`EXECUTE` revoked) | `learner`: **ALLOW** own engagement. `other_learner`: **0 rows**. | **0 rows** before `contact_released_at`; **ALLOW** once `contact_released_at IS NOT NULL` AND `ce.status <> 'cancelled'`; **0 rows** immediately once `ce.status = 'cancelled'`. | **0 rows** when cancelled. | **ALLOW** any engagement (for dispute resolution; never returns `legacy_payload`). |

---

## 4. Audit Findings and Remediations

### 4.1. Database and Storage Hardening (`20261128090000_harden_x2_rls_policies.sql`)

All 12 database and storage findings discovered during the X1 PR #63 review and full X2 role-matrix penetration audit have been fixed in Migration 7 (`20261128090000_harden_x2_rls_policies.sql`):

| Finding ID | Severity | Affected Objects | Root Cause / Exploit Scenario | Remediation Applied in Migration 7 |
| :--- | :---: | :--- | :--- | :--- |
| **`X2-DB-01`** *(PR #63)* | **High** | `tutor_credentials`, `tutor_applications`, `tutor_profile_revisions`, `storage.objects` (`tutor-credentials`) | `tutor_credentials_owner_insert` only checked `account_id = auth.uid()`, allowing post-decision tampering or concurrent race insertions after RLS snapshot checks; lacked `UPDATE (is_active)` for pending edits; failed to serialize parent locks & bump `review_version` on credential changes; and allowed direct Storage `DELETE` of referenced pending files bypassing `review_version`. | Locked `tutor_credentials_owner_insert` and `tutor_credentials_owner_update_pending` (`GRANT UPDATE (is_active)`) to `status = 'pending'` owned parents (plus `verified` + `is_tutor` + `active_role = 'tutor'` for revisions) and `{auth.uid()}/%` non-URL paths. Added `BEFORE INSERT OR UPDATE` trigger `trg_tutor_credentials_guard_and_bump_parent` (`guard_and_bump_parent_on_credential_change()`) that acquires `FOR UPDATE` on the parent application/revision, raises an exception (rolling back) if finalized/suspended, and atomically bumps `review_version` on both `tutor_profile_revisions` and `tutor_applications`. Restricted `"Tutors delete unreferenced own credentials"` via `is_credential_storage_path_referenced()` so only unreferenced orphan uploads can be deleted directly. |
| **`X2-DB-02`** *(PR #63)* | **High** | `tutor_profiles`, `tutor_profile_revisions`, `tutor_schedule_overview` | `tutor_revisions_owner_insert` and `tutor_revisions_owner_update_pending` did not check `tutor_profiles.verification_status = 'verified'`, and neither Tutor write policies nor `tutor_schedule_overview` (`UC-11`) enforced Dual-Role Isolation (`profiles.is_tutor = true AND profiles.active_role = 'tutor'`). | Updated `tutor_profiles_owner_update`, `tutor_revisions_owner_insert`, `tutor_revisions_owner_update_pending`, and view `public.tutor_schedule_overview` to require `verification_status = 'verified'`, `profiles.is_tutor = true`, and `profiles.active_role = 'tutor'` (verified on the same tutor account across Tutor Mode `ALLOW`, Learner Mode `DENY`, and post-suspension `DENY`). |
| **`X2-DB-03`** *(PR #63)* | **Medium** | `tutor_applications` | `tutor_applications_owner_insert` allowed already-`verified` tutors to insert new onboarding applications via PostgREST, bypassing the `tutor_profile_revisions` workflow (`UC-07`). | Added `NOT EXISTS (SELECT 1 FROM public.tutor_profiles WHERE account_id = auth.uid() AND verification_status = 'verified')` while preserving the reactivation path for `suspended` tutors. |
| **`X2-DB-04`** | **High** | `tutor_profiles`, `profiles`, `approve_tutor_profile_revision()` | Suspending a tutor (`tutor_profiles.verification_status = 'suspended'`) left `profiles.is_tutor = true` and `active_role = 'tutor'` (including any tutors already suspended prior to Migration 7), allowing a suspended tutor to continue applying to classes (`class_applications`), submitting schedule reports, reading `tutor_schedule_overview`, or having a stale pending revision approved. | Added trigger `trg_tutor_profiles_sync_suspension` (`sync_tutor_suspension_to_profile()`) plus an idempotent Migration 7 backfill `UPDATE public.profiles` for pre-existing `suspended` tutors to converge `is_tutor = false, active_role = 'learner'`. Hardened `approve_tutor_profile_revision()` to lock `tutor_profiles` and reject approval if `verification_status <> 'verified'`. |
| **`X2-DB-05`** | **High** | `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `payouts` | X1 baseline `SELECT` policies granted visibility to both `ce.learner_id` and `ce.tutor_id` without checking Tutor Mode or active tutor verification, exposing Tutor brokerage fees, VietQR sessions, deposit amounts, payout bank accounts, and transfer references to Learners, Learner-mode Tutors, and suspended Tutors. | Replaced all 5 policies (`*_tutor_or_admin_select`) to require `profiles.is_tutor = true AND profiles.active_role = 'tutor'` alongside `ce.tutor_id = auth.uid()` on the Tutor branch, while keeping `is_current_user_admin()` as an independent Admin branch. Verified on the same tutor account across Tutor Mode (`ALLOW`), Learner Mode (`DENY`), and post-suspension (`DENY`). |
| **`X2-DB-06`** | **High** | `get_released_engagement_contact()` | After `contact_released_at` was set, the Tutor continued receiving Learner phone number and `full_address` even after `class_engagements.status` transitioned to `'cancelled'`. | Added `AND ce.status <> 'cancelled'` to the Tutor branch of `get_released_engagement_contact()` (Learner owner and Admin retain access). |
| **`X2-DB-07`** | **Medium** | `availability_slots`, `class_applications` | `slots_read` and `applications_insert` omitted `NOT r.needs_spec_review`, leaking schedule slots of unreviewed legacy requests to `anon`/other users and allowing Tutors to apply to unreviewed requests. | Added `NOT r.needs_spec_review` to both policies. Split Admin read on `availability_slots` into a separate `slots_admin_read` (`FOR SELECT TO authenticated`) so `anon` never hits a parse-time permission error on `is_current_user_admin()`. |
| **`X2-DB-08`** | **Medium** | `schedule_reports` | `schedule_reports_selected_tutor_insert` did not verify Dual-Role (`is_tutor = true AND active_role = 'tutor'`) or pin `status = 'submitted'`. | Updated `schedule_reports_selected_tutor_insert` to require `status = 'submitted'`, `profiles.is_tutor = true`, and `profiles.active_role = 'tutor'`. |
| **`X2-DB-09`** | **Medium** | `support_tickets`, `ticket_evidence`, `storage.objects` (`insurance-evidence`) | `support_tickets_participant_insert` did not pin `status = 'open'`; `ticket_evidence_participant_insert` allowed attaching evidence to already `resolved`/`closed`/`rejected` tickets and did not enforce `{auth.uid()}/%` non-URL storage paths; `insurance-evidence` bucket lacked safe orphan `DELETE`. | Pinned `status = 'open'` on ticket creation; restricted `ticket_evidence_participant_insert` to `st.status in ('open', 'under_review', 'awaiting_evidence')` + `{auth.uid()}/%` + non-URL; added `"Users delete unreferenced own insurance evidence"` using `is_insurance_storage_path_referenced()`. |
| **`X2-DB-10`** | **Medium** | `profiles`, `tuition_requests`, `availability_slots`, `tuition_request_private_details`, `class_applications` | Admin User-JWT accounts had no `SELECT` RLS policy on Auth/Tuition tables, forcing Admin UI (`UC-22` dispute arbitration and user lookup) to fall back to `service_role`. | Added non-recursive `SECURITY DEFINER` helper `is_current_user_admin()` and Admin read policies (`profiles_admin_read`, `requests_admin_read`, `slots_admin_read`, `private_admin_read`, `applications_admin_read`). |
| **`X2-DB-11`** | **Medium** | `support_tickets`, `insurance_claims`, `arbitration_decisions`, `payouts`, `deposit_refunds`, `tutor_payout_accounts` | Admin User-JWT lacked write paths for UC-22 arbitration, payout/refund settlement, and payout-account verification. Granting `UPDATE (verification_status)` directly on `tutor_payout_accounts` would have let owners self-verify via existing owner `UPDATE` policy. | Added Admin-only `GRANT` + RLS policies on `support_tickets`, `insurance_claims`, `arbitration_decisions`, `payouts`, and `deposit_refunds` (where non-admins have zero `INSERT`/`UPDATE` policies), and added `SECURITY DEFINER` RPC `review_tutor_payout_account(uuid, text)` for safe Admin payout-account verification. |
| **`X2-DB-12`** | **Medium** | `storage.buckets` (`avatars`) | `avatars` bucket relied solely on client-side validation with `file_size_limit = NULL` and `allowed_mime_types = NULL`, allowing direct Storage REST uploads of arbitrary MIME types (e.g., `text/html`, `image/svg+xml`) or oversized files under a public URL. | Updated `storage.buckets` for `avatars` to enforce `file_size_limit = 2097152` (2 MB) and `allowed_mime_types = ARRAY['image/png', 'image/jpeg']` server-side. |

### 4.2. Application Auth Boundary Hardening (Group B)

| Finding ID | Severity | File(s) Modified | Root Cause | Remediation Applied |
| :--- | :---: | :--- | :--- | :--- |
| **`X2-APP-01`** | **Medium** | [middleware.ts](../../../src/frontend/src/middleware.ts) | Next.js middleware treated `Boolean(data.user)` as authenticated without checking `data.user.email_confirmed_at`, diverging from FastAPI `dependencies/auth.py` which rejects unverified-email JWTs with `403`. | Updated middleware guard to `authenticated = Boolean(data.user && data.user.email_confirmed_at)`. |
| **`X2-APP-02`** | **Medium** | [schemas/auth.py](../../../src/backend/schemas/auth.py) | `UpdateProfileRequest.avatar_url` accepted arbitrary strings up to 2048 characters, permitting `javascript:` or `data:` URI schemes to be stored in `profiles.avatar_url`. | Added `@field_validator("avatar_url")` allowing only empty string `""`, valid `https://` URLs with host, or `http://localhost` / `http://127.0.0.1` for local dev. |
| **`X2-APP-03`** | **Low** | [routers/auth.py](../../../src/backend/routers/auth.py), [test_auth.py](../../../src/backend/tests/test_auth.py) | `update_account_profile` and `update_active_role` collapsed PostgREST `401`/`403` responses into generic `503` service unavailable errors, masking expired tokens and RLS rejections. | Mapped upstream PostgREST `401 -> 401` (`unauthorized()`) and `403 -> 403` cleanly and added unit test coverage (`test_update_profile_rejects_unsafe_avatar_url_schemes_and_maps_401_403`). |

### 4.3. Verified Intentional Design Decisions (Confirmed Safe)

1. **`public.tutor_payout_accounts`:** Keeps owner `SELECT`/`INSERT`/`UPDATE` scoped by `account_id = auth.uid()` without requiring `active_role = 'tutor'`, ensuring a suspended or Learner-mode Tutor can still supply bank details to receive pending deposit refunds while `verification_status` remains locked behind `review_tutor_payout_account()`.
2. **`insurance-evidence` Storage `SELECT`:** Scoped directly to uploader prefix (`{auth.uid()}/%`) and Admin; opposing-party viewing during dispute arbitration is intentionally mediated by backend `service_role` short-lived Signed URLs after verifying engagement membership.
3. **Separate `slots_admin_read` Policy:** Referencing `public.is_current_user_admin()` (revoked from `anon`) inside a `FOR SELECT TO anon, authenticated` policy triggers a PostgreSQL parse-time `permission denied for function` error for `anon`. Keeping `slots_read` free of Admin helpers and adding a separate `FOR SELECT TO authenticated` `slots_admin_read` policy was caught and verified by the live PGlite test suite.
4. **Single-Session PGlite vs. Multi-Session Concurrency Verification:** PGlite runs PostgreSQL in single-session mode, so `rls_x2_audit.test.mjs` deterministically proves `FOR UPDATE` parent row-lock acquisition (`xmax = pg_current_xact_id()` inside uncommitted transactions), stale `review_version` conflict errors on Admin `approve`/`reject`, and post-RLS trigger rollback (bypassing RLS via `service_role` on approved/rejected applications and revisions). True two-connection lock contention will be smoke-tested directly on multi-session Supabase dev (`tutorbridge-pa3-dev`) during integration.

---

## 5. Automated Test Suites and Saved Verification Evidence

### 5.1. Live PostgreSQL 6-Role RLS Audit Suite (`rls_x2_audit.test.mjs`)

- **Command:**
  ```powershell
  # Install PGlite once in a scratch/local folder if not already cached:
  #   npm install --prefix <scratch_dir> @electric-sql/pglite
  $env:NODE_PATH = "<scratch_dir>\node_modules"
  node --test src/supabase/tests/rls_x2_audit.test.mjs
  ```
- **Saved Output (28/11/2026 - 8/8 PASS):**
  ```text
  ▶ X2 Full 6-Role RLS & Access Control Audit across 24 tables, 3 views, 3 buckets, and RPCs
    ✔ 1. Auth profiles & avatars bucket server-side limits + RLS (42.9609ms)
    ✔ 2. Tutor onboarding, credentials pending lock, Storage DELETE & Admin approval (164.0148ms)
    ✔ 3. Tutor Dual-Role isolation, credential revision_version auto-bump & suspension sync (152.5756ms)
    ✔ 4. Tuition needs_spec_review lock, Dual-Role apply, Private Address & Admin read (53.7541ms)
    ✔ 5. Insurance RLS: Tutor-only brokerage/refunds, Dual-Role reports, Active-ticket evidence, Cancelled PII cutoff & Admin JWT (334.6577ms)
    ✔ 6. Service-role-only internal tables (email_notifications & tuition_request_events) (19.8149ms)
    ✔ 7. Pre-Migration-7 suspended tutor backfill & Migration 7 idempotency (1005.328ms)
  ✔ X2 Full 6-Role RLS & Access Control Audit across 24 tables, 3 views, 3 buckets, and RPCs (3307.4452ms)
  ℹ tests 8
  ℹ pass 8
  ℹ fail 0
  ℹ duration_ms 3454.917
  ```

### 5.2. Regression Verification Across Backend and Frontend

| Test Suite | Command | Result | Highlights Verified |
| :--- | :--- | :---: | :--- |
| **FastAPI Backend Unit Tests** | `python -m unittest discover -s src/backend/tests -v` | **12/12 PASS** (`0.323s`) | Unverified email rejection (`403`), `avatar_url` scheme rejection (`javascript:`, `data:`, `http://evil`), PostgREST `401`/`403` status propagation, CORS hardening, profile & role mutations. |
| **Frontend Account Mutation Tests** | `node --test src/frontend/scripts/test-account-mutation.test.mjs` | **11/11 PASS** (`238ms`) | Account settings validation, avatar upload/delete flow, dual-role switching. |
| **Next.js Production Build & Typecheck** | `npm run build` (in `src/frontend`) | **PASS** (12/12 routes, Middleware `94.9 kB`) | Zero ESLint or TypeScript errors after `middleware.ts` `email_confirmed_at` hardening. |
| **Frontend E2E Auth Verification (`QH-05`)** | `node src/frontend/scripts/test-e2e-auth.mjs` | **8/8 PASS** (100%) | Registration, dual-role toggle, settings persistence, logout, anti-enumeration, Zod checks, unverified tutor block, middleware route guards. |

---

## 6. Deployment Checklist (Supabase Dev) and Team Sign-Off

### 6.1. Applying Migration 7 to Supabase Dev (`tutorbridge-pa3-dev`)

1. Open **Supabase Dashboard -> SQL Editor** on project `tutorbridge-pa3-dev` (where Migrations 1 through 6 from **X1** are already applied).
2. Paste and run [20261128090000_harden_x2_rls_policies.sql](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql).
   - *Note:* Supabase SQL Editor displays its standard yellow confirmation prompt because the migration includes idempotent `DROP POLICY IF EXISTS`, `DROP TRIGGER IF EXISTS`, and `DROP FUNCTION IF EXISTS` statements before recreating hardened policies and triggers. Confirm execution to apply Migration 7.
3. Verify zero errors and confirm `storage.buckets` (`avatars`) reports `file_size_limit = 2097152` and `allowed_mime_types = {image/png,image/jpeg}`, alongside triggers `trg_tutor_credentials_guard_and_bump_parent` and `trg_tutor_profiles_sync_suspension`.
4. **Post-Merge Integration Smoke-Test (Supabase Dev):** Because PGlite is single-session, perform live multi-session verification on `tutorbridge-pa3-dev` during module integration:
   - Live User-JWT Tuition & Insurance RLS checks (per Anh Võ's PR #67 note).
   - Live two-connection concurrency test between `tutor_credentials` `INSERT`/`UPDATE (is_active)` and Admin `approve`/`reject` RPCs (per Trọng Nhân's PR #67 note and Section 4.3 item 4).

### 6.2. Cross-Subsystem Review Sign-Off

| Member | Subsystem | Scope Reviewed | Status |
| :--- | :--- | :--- | :---: |
| **Nguyễn Hồ Quang Hiển** | Auth, Storage, DevOps & Shared X2 Audit | Migration 7, `rls_x2_audit.test.mjs`, FastAPI/Middleware fixes, Audit Report | **Author / Tested (28/11/2026)** |
| **Nguyễn Trần Trọng Nhân** | Tutor Profile, Verification, Schedule & AI CV | `X2-DB-01`..`X2-DB-04`, `X2-DB-11` (`review_tutor_payout_account`), `tutor_schedule_overview` | **Approved** *(PR #67 @ `b7ff106`, 28/11/2026)* |
| **Ức Nguyễn Anh Võ** | Tuition Requests & Class Applications | `X2-DB-07` (`needs_spec_review` + split `slots_admin_read`), `X2-DB-10` Admin reads | **Approved** *(PR #67 @ `317cc0d`, 28/11/2026)* |
| **Nguyễn Thúy Hiền** | Managing, 30-Day Insurance & X5 Email | `X2-DB-05`, `X2-DB-06`, `X2-DB-08`, `X2-DB-09`, `X2-DB-11` Admin arbitration/settlement | **Approved** *(PR #67 @ `317cc0d`, 28/11/2026)* |
