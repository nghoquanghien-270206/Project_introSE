# Interface Contracts: Managing, Fee Settlement & 30-Day Class Insurance

**Feature Directory**: `specs/004-bookings-insurance`<br>
**Date**: 2026-11-29<br>
**Author**: Nguyễn Thúy Hiền | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Thúy Hiền<br>
**Files in `contracts/`**:
1. [`openapi.json`](openapi.json) — OpenAPI 3.1 REST & Webhook specification for FastAPI backend endpoints (`/api/bookings/*`, `/api/transactions/*`, `/api/payments/*`, `/api/support/*`, `/api/admin/*`, `/api/internal/*`).
2. [`ui-routes-and-states.md`](ui-routes-and-states.md) — Frontend route map, role-visibility matrix, shared layout/motion tokens, Vietnamese label mappings, and interactive state contracts.

---

## Shared Architectural Rules Across All Contracts

1. **Authentication & Cache Headers**:
   - All authenticated User/Admin endpoints depend on `Authenticated` / `CurrentAccount` (`backend/dependencies/auth.py`), validating Bearer JWT + `email_confirmed_at` via Supabase Auth and enforcing `Cache-Control: private, no-store`.
   - User & Admin endpoints execute PostgREST/RPC calls using the caller's Bearer JWT + `publishable`/`anon` key so PostgreSQL RLS and `auth.uid()` are always enforced.
   - `SUPABASE_SERVICE_ROLE_KEY` is restricted exclusively to:
     - `POST /api/webhooks/payments/{provider}` (HMAC/token-verified inbound bank webhook reconciliation)
     - `POST /api/internal/jobs/deadline-sweep` & `POST /api/internal/jobs/notifications-dispatch` (`X-Cron-Secret` authenticated workers)
     - Short-lived (`120 s`) signed URL generation after User-JWT engagement/admin ownership verification for `insurance-evidence` viewing (opposing-party ticket evidence and Tutor viewing of Admin manual payout `proof_storage_path` on `/transactions/[engagementId]` and `/support/tickets/[ticketId]`)
     - Provider reconciliation lookup inside payment status check when synchronizing bank state
2. **Idempotency & Uncertain Outcome Recovery (`18-A3`, `21-A3`, `22-A3`, `22-A4`)**:
   - Mutating commands accept an `operation_id` (UUID) matching `openapi.json`:
     - `POST /api/bookings/engagements/{engagement_id}/schedule-report`
     - `POST /api/bookings/engagements/{engagement_id}/reopen`
     - `POST /api/transactions/{engagement_id}/plans`
     - `POST /api/transactions/{engagement_id}/continue`
     - `POST /api/payments/{engagement_id}/sessions`
     - `POST /api/transactions/{engagement_id}/insurance/claim`
     - `POST /api/support/tickets`
     - `POST /api/support/tickets/{ticket_id}/supplement`
     - `POST /api/admin/disputes/{ticket_id}/decisions`
     - `POST /api/admin/deposit-refunds/{deposit_refund_id}/review`
     - `POST /api/admin/payment-exceptions/{ledger_id}/resolve`
     - `POST /api/admin/payouts/{payout_kind}/{payout_id}/complete`
   - Clients losing a response retain `operation_id` and call the corresponding `GET` lookup/status/detail endpoint before offering explicit retry with the **same** `operation_id`.
3. **Cross-Module Handoffs (Explicit Boundary Only — Peer Routes Owned Separately)**:
   - **UC-16**: Reads `tuition_requests` & `class_applications` (`selected_at`); invokes `reopen_engagement_recruitment` only upon explicit Learner consent (`recruitment_paused_at` blocks new selections until Learner confirms). Peer UI routes (`/requests`, `/applications`) remain outside this feature's implementation scope and are linked safely only via documented boundary contracts.
   - **UC-11**: Writes `schedule_reports` consumed by `public.tutor_schedule_overview`.
   - **Tutor Payout Accounts**: Reads `public.tutor_payout_accounts` (`verification_status = 'verified'`) on both `POST /api/transactions/{engagement_id}/plans` (Postpaid selection) and `POST /api/payments/{engagement_id}/sessions` (opening `postpaid_deposit` QR), and displays masked verified bank details. Self-service payout-account management lives at `/account/settings` (`src/backend/routers/payout_accounts.py`), with Admin verification inside `/admin?view=transactions`.
   - **Dual-Channel Notifications (`X5` Email + In-App Bell)**: Enqueues deduplicated records simultaneously to `public.user_notifications` (exposed via `GET /api/notifications`, `POST /api/notifications/{id}/read`, `POST /api/notifications/read-all` backed by `mark_user_notifications_read`) and `public.email_notifications` (`source_event_type`, `source_event_id`, `recipient_id`, `template_key`, `body_context`, `next_retry_at`, `'abandoned'`).
   - **Consolidation of Stabilization Additions**: Incorporates `ticket_supplements` (`POST /api/support/tickets/{id}/supplement`), `payout_accounts.py`, and non-production `/api/payments/{id}/sandbox-simulate`.
   - **`UC-09.2` Severe-Violation Suspension Referral (`22-A8`)**: For confirmed serious Tutor violations during `UC-22` ticket arbitration, Admin UI submits `{ source_ticket_id, tutor_account_id, reason_summary }` (Admin User-JWT, idempotent while `source_ticket_id` is `pending`) to sibling `POST /api/tutors/admin/suspension-referrals` (owned by Tutor module `002-tutor-profiles`). `GET /api/admin/disputes/{ticket_id}` reads back the latest `suspension_referral` under Admin User-JWT RLS (invisible to Tutors/Learners prior to confirmed suspension). Bidirectional Admin links connect `/admin?view=verification&referralId=<id>` (`UC-22 → UC-09.2`) and `/admin/disputes/{source_ticket_id}?kind=ticket` (`UC-09.2 → UC-22`).
