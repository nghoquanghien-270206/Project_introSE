# Backend REST & Webhook API Contracts: Wave 006 Stabilization

**Feature Directory**: `specs/006-pa5-integration-stabilization`<br>
**Author**: Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Hồ Quang Hiển

---

## 1. Shared Cross-Endpoint Invariants

1. **Zero Leaked Internal Spec Codes (`FR-005`)**: No participant-facing `detail` string across `4xx`/`5xx` HTTP responses may include internal specification or rule tags (`(17a-A6)`, `FR-018:`, `18-A12:`, `22-A3:`, `FR-013`, `FR-019`). SQL exception mappers translate internal constraint/RPC messages into clean Vietnamese sentences.
2. **Non-Blocking Privileged Side Effects (`FR-004`)**:
   - `services/notifications.py:enqueue_notification(...)` catches missing-credential `HTTPException(503)` and `httpx.HTTPError`, logs a warning, and returns `None`.
   - `services/privileged_supabase.py:create_signed_evidence_url(...)` catches missing-credential `HTTPException(503)` and `httpx.HTTPError`, logs a warning, and returns `None` (`signed_url: null` on evidence items).
3. **Auth Dependency Matrix**:
   - `VerifiedTutorAccount`: `is_tutor = true`, `active_role = 'tutor'`, `tutor_profiles.verification_status = 'verified'`.
   - `VerifiedTutorProfileAccount` (**NEW** in `dependencies/auth.py`): queries `public.tutor_profiles` directly (`account_id = auth.uid()`) without early `not context.user.is_tutor` rejection and allows `tutor_profiles.verification_status in ('verified', 'suspended')` independent of `active_role` (used strictly for `/api/tutors/me/payout-accounts` per Clarified Q2 and `x2_rls_access_control_audit.md` §3.2/§4.3 so both Verified and `UC-09.2` Suspended Tutors can manage refund payout accounts while unverified learners/applicants receive `403` and Postpaid new-class plan selection remains restricted to `VerifiedTutorAccount`).
   - `LearnerAccount`: `active_role = 'learner'`.
   - `AdminAccount`: `is_admin = true`.

---

## 2. New & Updated Endpoints

### 2.1. Tutor Payout Bank Accounts (`FR-003`, `FR-018`)

#### `GET /api/tutors/me/payout-accounts`
- **Auth**: `VerifiedTutorProfileAccount` (`tutor_profiles.verification_status in ('verified', 'suspended')`; User-JWT RLS filters `account_id = auth.uid()` and `is_active = true`; returns `403` to unverified learners/applicants).
- **Response `200`**:
  ```json
  {
    "active_account": {
      "id": "uuid",
      "bank_code": "970436",
      "bank_name": "Vietcombank",
      "account_number_last4": "6789",
      "account_holder_name": "NGUYEN THUY HIEN",
      "verification_status": "pending | verified | rejected",
      "rejection_reason": null,
      "reviewed_at": null,
      "created_at": "2026-12-06T11:00:00Z",
      "updated_at": "2026-12-06T11:00:00Z"
    }
  }
  ```

#### `POST /api/tutors/me/payout-accounts`
- **Auth**: `VerifiedTutorProfileAccount` (`verified` or `suspended` Tutor; invokes `public.upsert_tutor_payout_account`).
- **Request**:
  ```json
  {
    "bank_code": "970436",
    "bank_name": "Vietcombank",
    "account_number": "0123456789",
    "account_holder_name": "NGUYEN THUY HIEN"
  }
  ```
- **Response `200`**: `{"active_account": { ... }}` (`verification_status = "pending"`, archiving any previous active row).

#### `DELETE /api/tutors/me/payout-accounts/{payout_account_id}`
- **Auth**: `VerifiedTutorProfileAccount` (`verified` or `suspended` Tutor; invokes `public.deactivate_tutor_payout_account`).
- **Response `200`**: `{"id": "uuid", "deactivated": true}`.

#### `GET /api/admin/payout-accounts`
- **Auth**: `AdminAccount` (queries `tutor_payout_accounts` with `is_active = true`, optional `?status=pending|verified|rejected|all`, joining tutor `display_name` from `public.profiles`).
- **Response `200`**:
  ```json
  {
    "items": [
      {
        "id": "uuid",
        "account_id": "uuid",
        "tutor_display_name": "Nguyễn Thúy Hiền",
        "bank_code": "970436",
        "bank_name": "Vietcombank",
        "account_number_last4": "6789",
        "account_number_ref": "0123456789",
        "account_holder_name": "NGUYEN THUY HIEN",
        "verification_status": "pending",
        "rejection_reason": null,
        "reviewed_at": null,
        "created_at": "2026-12-06T11:00:00Z"
      }
    ]
  }
  ```

#### `POST /api/admin/payout-accounts/{payout_account_id}/review`
- **Auth**: `AdminAccount` (invokes `public.review_tutor_payout_account`).
- **Request**:
  ```json
  {
    "status": "verified | rejected",
    "rejection_reason": "Tên chủ tài khoản không khớp với hồ sơ xác minh."
  }
  ```
- **Validation**: `rejection_reason` required (`min_length=5`) when `status == "rejected"`.
- **Response `200`**: `{"id": "uuid", "verification_status": "verified | rejected"}`.

---

### 2.2. Transactions, VietQR, Sandbox Simulation & Live SePay Webhook (`UC-18`)

- **`GET /api/transactions`**:
  - Strictly scopes `payment_obligations`, `deposit_refunds`, and `payouts` to the authenticated Tutor's `engagement_ids` / `decision_ids`; honors `?type=refund` cleanly.
- **`GET /api/transactions/{engagement_id}/plans`**:
  - Calls `public.get_payment_pilot_clock()` so `is_pilot_window` matches PostgreSQL `now()` in `Asia/Ho_Chi_Minh`.
  - Filters `tutor_payout_accounts` by `is_active = eq.true` AND `verification_status = eq.verified`.
- **`POST /api/payments/{engagement_id}/sessions`**:
  - Filters `tutor_payout_accounts` by `is_active = eq.true` AND `verification_status = eq.verified` (clean Vietnamese `409` without `"FR-018:"`).
  - Only reuses an existing `operation_id`-matched or `open` session if `payment_due_at > now`.
  - Includes `"sandbox_enabled": bool` (`PAYMENT_PROVIDER_MODE == "sandbox"` and non-production runtime) in response JSON and maps `bank_bin` to human-readable `bank_name` via Vietnam Napas BIN dictionary.
- **`POST /api/payments/sessions/{session_id}/sandbox-simulate`** (**NEW**, Clarified Q4):
  - **Auth**: `VerifiedTutorAccount` (must own the engagement of `session_id`).
  - **Guard**: Returns `404` / `403` whenever `APP_ENV == "production"`, `VERCEL_ENV == "production"`, or `PAYMENT_PROVIDER_MODE != "sandbox"`.
  - **Request**: `{"operation_id": "uuid", "scenario": "timely" | "late" | "underpaid" | "duplicate"}`.
  - **Behavior**: Synthesizes a `WebhookTransferEvent` (`amount_vnd` = full due amount for `timely`/`late`/`duplicate` or `max(1000, amount_vnd - 10000)` for `underpaid`; `bank_completed_at` = `min(now, payment_due_at - 1s)` for `timely`/`underpaid`/`duplicate` or `payment_due_at + 60s` for `late`) and executes `reconcile_transfer_event(request, event)`.
- **`POST /api/webhooks/payments/{provider}`**:
  - Validates `provider == "sepay"` (`404` otherwise).
  - Ignores `transferType != "in"` (`200 {"success": true, "ignored": true, "reason": "outbound_transfer"}`).
  - Parses `transferAmount` / `amount_in` via `Decimal(str(val))` (accepting `"100000.00"`).
  - Extracts `TB[A-F0-9]{14}` case-insensitively from `code`, `referenceCode`, or `content`.
  - Attaches `ZoneInfo("Asia/Ho_Chi_Minh")` (`UTC+7`) to naive `transactionDate` before `.astimezone(timezone.utc)`.
  - On `duplicate` transfer when obligation is already `paid` / engagement is already `assigned`, inserts `payment_ledger` (`status = 'exception'`, `exception_reason = 'duplicate'`) without downgrading `payment_obligations` or `class_engagements`.
  - Always includes `"success": true` in `200` JSON responses.

---

### 2.3. Schedule Reporting, Bookings & Calendar (`UC-17a`, `UC-11`)

- **`POST /api/bookings/engagements/{engagement_id}/schedule-report`**:
  - Omits `"status": "submitted"` from direct PostgREST insert payload (uses DB default + Migration #17 grant).
  - Removes `"(17a-A6)"` from duplicate-report `409` message.
  - Relaxes flexible schedule validation: allows `len(available_weekdays) < sessions_per_week` when `len(weekly_slots) == sessions_per_week`, all slots have duration `session_duration_minutes`, same-weekday slots do not overlap, and every slot fits inside a posted Learner `availability_slots` window on that weekday.
- **`GET /api/bookings/overview`**:
  - `paused_reopen_items` includes a request ONLY when `tr.get("recruitment_paused_at") is not None`.
  - Scopes `schedule_reports` and `support_tickets` strictly to the caller's owned `engagement_ids` and active role (`learner` vs `tutor`).
- **`GET /api/tutors/me/schedule` (`services/tutor_schedule.py`)**:
  - Recognizes `schedule_type == "flexible"` (plus legacy `"arrange_later"` fallback).
  - Projects recurring weekly sessions for `prepaid` + `fixed` engagements from `request_availability_slots` rather than placing them in `unresolved_classes`.

---

### 2.4. Insurance Claims, Support Tickets, Supplements & Admin Arbitration (`UC-19`, `UC-21`, `UC-22`)

- **`POST /api/transactions/{engagement_id}/insurance/claim`**:
  - On `409` existing claim/ticket conflict, returns JSON detail object / body containing `"existing_id": "<ticket_id>"` so `apiClient.ts` populates `ApiClientError.existingId`.
- **`GET /api/support/tickets/{ticket_id}` & `GET /api/admin/disputes/{ticket_id}`**:
  - Returns `"supplements": [{ "id", "author_id", "author_role", "note", "evidence_paths", "created_at" }]` ordered chronologically (`created_at asc`).
  - Participant view (`GET /api/support/tickets/{ticket_id}`) excludes Admin `internal_note` and `admin_contact_record`, and withholds `insurance_claim` alongside `payout` whenever the caller is neither Admin nor Verified Tutor in `Tutor Mode` (`NFR-11`).
  - Admin view (`GET /api/admin/disputes/{ticket_id}`) includes `internal_note`, `admin_contact_record`, `suspension_referral`, and `payment_exception_dispositions` (with `proof_signed_url`) for the engagement.
- **`POST /api/support/tickets/{ticket_id}/supplement`**:
  - Invokes `public.supplement_support_ticket` RPC with `operation_id`, `p_note`, and `p_evidence_paths`, durably persisting text and transitioning `awaiting_evidence -> under_review`.
- **`POST /api/admin/disputes/{ticket_id}/decisions` & `POST /api/admin/deposit-refunds/{id}/review` & `POST /api/admin/payment-exceptions/{id}/resolve`**:
  - Forwards `p_internal_note`, `p_admin_contact_record`, and optional `p_ledger_id` (from `ledger_id`) to `record_arbitration_decision`, `p_internal_note` to `review_deposit_refund`, and `p_learner_reopen_consent` (9th arg) to `resolve_payment_exception`.
  - When `action == "approve_unapplied_payment_refund"`, targets `p_ledger_id` when supplied (or otherwise selects the newest non-completed `'exception'` ledger, preferring un-dispositioned rows) and returns `disposition_id` from `record_arbitration_decision`.
  - Dual-channel `arbitration_decided` notifications on `insurance`/`deposit`/`payment` tickets never notify Learners on `request_clarification`, and Learner class-status notifications on those tickets link to `/bookings` (`learner_href`) without Tutor fee/refund terms (`NFR-11`).
- **`POST /api/admin/payouts/{kind}/{record_id}/complete`**:
  - Dispatches `payout_completed` strictly to `result.get("tutor_id")` (never falling back to Admin `context.user.id`) with empty synthetic email fallback (`recipient_email=""`).

---

### 2.5. Tutor Suspension Name Lookup & AI Endpoints (`UC-09.2`, `UC-24`, `UC-25`)

- **Admin Tutor Verification & Suspension Endpoints (`services/tutor_profiles.py`)**:
  - `_fetch_display_name_map` queries `public.profiles` (`id, display_name`) when called with Admin User-JWT so suspended tutors (`is_tutor = false`) and Admin reviewers retain full display names.
- **`POST /api/tutors/me/ai-cv` (`UC-25`)**:
  - Uses `DEFAULT_GEMINI_CV_MODEL = "gemini-3.6-flash"` when `GEMINI_MODEL` is unset; returns clean Vietnamese `503` guidance if `SUPABASE_SERVICE_ROLE_KEY` is missing; strips formatted `+84` / dotted / dashed phone numbers, emails, and 12-digit CCCDs via shared regexes; uses `temperature = 0.25` and whitespace/boilerplate-normalized validation.
- **`POST /api/ai/assistant` (`UC-24`)**:
  - Uses direct `request.client.host` rate-limit bucketing by default (ignoring untrusted `X-Forwarded-For` headers unless `TRUST_PROXY_HEADERS=true`) with TTL pruning + `max_buckets = 2048` eviction; uses `maxOutputTokens = 768` and strips markdown code fences in policy synthesis; applies PostgREST filter pushdowns in `mcp_assistant_tools.py`; serves updated `UC-16` Admin-selection policy excerpt.

---

### 2.6. Dual-Channel In-App Notifications, Live-Safe `X5` Email & Background Match Alerts (`FR-026`, `FR-029`)

- **`GET /api/notifications`** (`limit` `1..50`):
  - **Auth**: `Authenticated` (User-JWT RLS on `public.user_notifications`). Returns `{ items, unread_count }`.
- **`POST /api/notifications/{notification_id}/read`** & **`POST /api/notifications/read-all`**:
  - **Auth**: `Authenticated`. Invokes `public.mark_user_notifications_read(...)` and returns `{ updated_count, unread_count }`.
- **Notification Delivery Hygiene (`services/notifications.py`)**:
  - Supports 18 Vietnamese templates (mapping `target_area` across `learner`, `tutor`, `admin`, `account`, isolating Learner expiry/arbitration copy from Tutor brokerage fees).
  - Callers pass `recipient_email=""`; `enqueue_notification` resolves confirmed account emails via Auth Admin API and never writes `.local` fallback rows even when `EMAIL_PROVIDER=disabled`.
  - `deliver_notification_row` abandons any legacy/synthetic address missing `@` or ending in `.local` (`status = "abandoned"`) prior to external provider calls.
  - `dispatch_pending_notifications` exits immediately with `{"checked": 0, ...}` when `EMAIL_PROVIDER == "disabled"` and filters `(next_retry_at.is.null,next_retry_at.lte.<now>)` at the PostgREST query layer when enabled.
- **`POST /api/requests` (`routers/tuition_requests.py`)**:
  - Schedules `notify_matching_tutors` via FastAPI `BackgroundTasks` after `publish_tuition_request` succeeds so `201 Created` returns without blocking on sequential matching-tutor fan-out HTTP calls.
