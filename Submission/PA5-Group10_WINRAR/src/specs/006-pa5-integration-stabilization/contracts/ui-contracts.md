# Frontend UI, Route & Component Contracts: Wave 006 Stabilization

**Feature Directory**: `specs/006-pa5-integration-stabilization`<br>
**Author**: Nguyễn Hồ Quang Hiển, Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Hồ Quang Hiển

---

## 1. Next.js 15 Dev-Overlay Zero-Error Contract (`US7`, `FR-022`)

1. **Top Navigation (`src/frontend/src/components/navigation/navigation.ts`)**:
   - Remove `{ label: "Tin nhắn", href: "/messages" }` from both `learner` and `tutor` arrays until `UC-20` is implemented in a future wave (eliminates automatic Next.js `<Link>` prefetch `404`s).
2. **Valid Interactive & Landmark HTML Hierarchy**:
   - `FeePlanSelector.tsx`: Replace `<div>` and `<p>` elements inside `<label>` with `<span className="block ...">` phrasing elements (or wrap `<input type="radio">` + `<div>` card via `htmlFor`/`id` outside `<label>`).
   - `Accordion.tsx`: Replace `<div className="...">` inside `<button>` header with `<span className="flex ...">`.
   - `app/admin/page.tsx` & `app/tutors/schedule/page.tsx`: Replace nested `<main>` wrapper with `<div className="...">` because `app/layout.tsx` already renders the document's root `<main id="main">`.
   - `Dialog.tsx`: Guard `createPortal(..., document.body)` with client-mount / `typeof document !== "undefined"` check.
3. **Console & Icon Hygiene**:
   - `context/AuthContext.tsx`: Remove raw `console.error(...)` calls on handled auth/session/role-switch API responses (`L507`, `L594`, `L627`, `L631`, `L639`).
   - Add `src/frontend/src/app/icon.svg` so `/favicon.ico` / app icon requests return `200`.

---

## 2. Client Error Classification (`src/frontend/src/lib/apiClient.ts`, `FR-005`)

- `method` inspection (`GET` / `HEAD` vs mutating `POST` / `PUT` / `PATCH` / `DELETE`):
  - **Network / Timeout Error**: `outcome_unknown` on mutating requests; `"Không thể kết nối máy chủ. Vui lòng thử lại."` (`temporary_unavailable`) on `GET` requests.
  - **HTTP `5xx` Response**: On `GET` requests, surface the server's Vietnamese `detail` string directly (`kind: "server_error"`) instead of masking `503` behind `"Chưa xác định được kết quả gửi"`; on mutating requests, preserve `kind: "outcome_unknown"` unless the server explicitly indicates pre-commit configuration unavailability (`code: "service_unconfigured"`).
  - **HTTP `409` Conflict**: Extract `existing_id` from JSON error body (`detail.existing_id` or top-level `existing_id`) into `ApiClientError.existingId`.

---

## 3. Screen-by-Screen UI & DTO Contracts

### 3.1. `/applications` (`MyApplicationsList.tsx`, `US1`)
- When `item.status === "selected"` and `item.engagement_id` is present: render **Xem kết nối lớp học** linking to `/transactions/${item.engagement_id}`.
- When `item.status === "selected"` and `!item.engagement_id`: render fallback recovery button **Khởi tạo kết nối lớp học** calling `POST /api/transactions/from-application/${item.id}` and navigating to `/transactions/${res.engagement_id}`.

### 3.2. `/account/settings` & `/admin?view=transactions` (`FR-003`, Clarified Q1 & Q2, `X2` Continuity)
- **`/account/settings` (`app/account/settings/page.tsx`)**:
  - Whenever `profile?.is_tutor === true` (regardless of current `mode` toggle) **or** when `!profile?.is_tutor` and `getVerificationStatus()` reports `tutor_profile?.verification_status === "suspended"` / `suspension?.verification_status === "suspended"`, render the **Tài khoản ngân hàng nhận hoàn phí / hoàn cọc** card loading `GET /api/tutors/me/payout-accounts` (displaying a concise contextual Vietnamese note when suspended explaining that bank payout management remains available to receive pending deposit/insurance refunds from prior classes while new class applications and Postpaid plan selection remain locked during suspension).
  - Shows active account status badge (`Đang chờ xác minh` / `Đã xác minh` / `Cần cập nhật lại` + `rejection_reason`), masked account `****{account_number_last4}`, bank selector (common Vietnam banks + BIN), account number, and account holder name, with actions to register/replace (`POST /api/tutors/me/payout-accounts`) or deactivate (`DELETE /api/tutors/me/payout-accounts/{id}`).
- **`/admin?view=transactions` (`AdminDisputeQueue.tsx`)**:
  - Remove the dead `verification` stub tab (`L200-231`) and invalid `schedule_change` option (`L275`).
  - Inside the `transactions` view, provide a dedicated sub-tab/panel **Tài khoản nhận hoàn của gia sư** loading `GET /api/admin/payout-accounts` with filter (`Chờ duyệt` / `Đã xác minh` / `Từ chối` / `Tất cả`), displaying Tutor display name, bank name/BIN, full `account_number_ref` + holder name for verification, and **Xác minh tài khoản** / **Từ chối** (with mandatory reason input) calling `POST /api/admin/payout-accounts/{id}/review`.
  - Map all `payment_exception_dispositions` statuses (`approved`, `processing`, `completed`, `failed`, `closed_no_payout`) in `insuranceStatus.ts` / `AdminDisputeQueue.tsx`.

### 3.3. `/transactions/{engagementId}/pay` (`VietQrPaymentView.tsx`, `US2`, Clarified Q4)
- Across all three payment types (`prepaid_fee`, `postpaid_deposit`, `postpaid_fee`), whenever `isMatched === true` (on initial mount from already-paid obligations, browser refresh, or after Sandbox/webhook match) or `state === "paid_receipt"`, hide the VietQR image, countdown timer, and Sandbox bar, and render a centered paid-confirmation card (`Thanh toán tiền cọc thành công` for `postpaid_deposit`; `Đóng phí nhận lớp thành công` for `prepaid_fee` and `postpaid_fee`) with transaction/session summary and a link back to `/transactions/${engagementId}` instead of calling `POST /sessions` and hitting `409`.
- Initialize `secondsLeft` directly from `qrData.session.payment_due_at` upon receiving `qrData` (no initial `secondsLeft === 0` expired flash while loading).
- Auto-poll `GET /api/payments/sessions/${sessionId}/status` every `5,000 ms` while `state === "ready"`, `secondsLeft > 0`, and `ledger?.status !== "matched"`.
- When `secondsLeft === 0` and no matched/exception ledger exists, render **Tạo mã QR mới** which generates a fresh `createOperationId()` before calling `POST /api/payments/${engagementId}/sessions`.
- When `qrData.sandbox_enabled === true`, render a clearly badged non-production **Chế độ thử nghiệm (Sandbox)** bar with a primary button **Mô phỏng thanh toán đúng hạn (Sandbox)** (`scenario = "timely"`) and a compact scenario selector (`Đúng hạn & đủ tiền`, `Chuyển trễ hạn`, `Chuyển thiếu tiền`, `Chuyển trùng lần 2`) calling `POST /api/payments/sessions/${sessionId}/sandbox-simulate`.

### 3.4. `/bookings/{engagementId}/schedule-report` & `/tutors/schedule` (`US3`)
- `ScheduleReportForm.tsx`:
  - Inside **1. Lịch học hàng tuần**, display a reference box listing `ctx.posted_slots` (Learner's posted availability windows) alongside `ctx.session_duration_minutes`, auto-suggest `end = start + session_duration_minutes` when entering start times (`#weekly-start-${idx}` and `#trial-start`), and label already-taken start options cleanly as `Đã chọn`.
  - Allow selecting multiple non-overlapping time slots on the same weekday when `available_weekdays.length < sessions_per_week` as long as slots fit posted Learner availability windows; fall back cleanly across `slot.weekday ?? slot.day_of_week`.
  - Update **Quay lại Lịch dạy** links (`L431`, `L515`) from `/bookings` to `/tutors/schedule`.
- `TutorScheduleCalendar.tsx`:
  - Recognize `schedule_type === "flexible"` (with `"arrange_later"` fallback) and render recurring slots projected for `prepaid_fixed` classes.

### 3.5. `/transactions/{engagementId}/insurance`, `/support/new` & `/support/tickets/{id}` (`US4`, Clarified Q3)
- `InsuranceEstimatorView.tsx`:
  - Pre-fill `declaredStartDate` from `ctx.engagement?.official_start_date || ctx.trial_reference_date || ""`, and render `<input id="ins-start-date" type="date">` whenever `Number(sessionsTaught) > 0` so Prepaid Tutors can enter their actual first lesson date.
  - Hide/skip `stopDate` and `declaredStartDate` requirements when `Number(sessionsTaught) === 0` (`claim_kind = "pre_start"`).
  - Debounce/call `POST /api/transactions/${engagementId}/insurance/estimate` (or display live server-validated estimate) as `sessionsTaught`, `declaredStartDate`, and `stopDate` change.
  - Render a user-editable `reason` `<textarea>` and optional `<PrivateEvidenceUploader />` passing uploaded `storagePath` values in `evidence_paths`.
- `TicketFormStepper.tsx` & `app/support/new/page.tsx`:
  - Filter `CATEGORIES` by `useAuth().mode`: hide `insurance` and `deposit` when `mode === "learner"`.
  - Load user's engagements from `GET /api/bookings/overview` into a `<select id="ticket-engagement">` dropdown displaying `{class_title} · {status_label} (#{id.slice(0, 8)})` (supporting preselected `?engagementId=` or `?engagement_id=` and `?category=` or `?type=`, parsing `sessionsTaught` with `Number.isFinite` fallback to `0`).
  - In `Tutor Mode`, when `category === "insurance"` and a valid `engagementId` is chosen, clicking continue navigates directly to `/transactions/${engagementId}/insurance` (Clarified Q3).
- `TicketDetailView.tsx`:
  - Enforce `!hideTutorFinancialTerms` (`isAdmin || mode === "tutor"`) around the `insurance_claim` and `payout` summary blocks (`NFR-11`).
  - Render explicit header & decision outcome badges (`getArbitrationOutcomeUi`), semantic card tones, outcome consequence summary, labeled **Lý do từ quản trị viên**, claim-status-aware refund lines (`0 ₫ (Yêu cầu bị từ chối)` on `rejected`), and chronological `data.supplements` (`Người học` / `Gia sư` / `Quản trị viên`).

### 3.6. `/admin/disputes/{caseId}` (`AdminDisputeDetail.tsx`, `US5`, `US10`)
- Replace legacy ticket action values with exact backend enum values:
  - `"approve_insurance_refund"`, `"approve_deposit_refund"`, `"reverse_deposit_forfeiture"`, `"reject"`, `"request_clarification"`, `"no_payout"`, `"accept_late_reinstatement"`, `"approve_unapplied_payment_refund"`.
  - Separate `learner_reopen_consent` checkbox (enabled on terminating actions) and `learner_reinstatement_consent` checkbox (required on `accept_late_reinstatement`).
  - On actionable unreferred `kind=ticket` cases (when `action !== "request_clarification"`), render an unchecked opt-in checkbox inside **Biên bản quyết định của quản trị viên** revealing the `10..1,000`-char violation summary and chaining decision + `POST /api/tutors/admin/suspension-referrals` in one submit with inline partial-failure retry recovery (`22-A8`).
  - When `payment_exception_dispositions` contains an approved/processing/failed/completed `refund_unapplied_transfer` row on either `kind=payment_exception` or `kind=ticket`, render **Hoàn trả khoản chuyển khoản chưa áp dụng** with the manual disbursement completion trigger (`payoutKind: "payment_exception"`).
  - Exclude already-finalized (`completed`) ledgers from `#exception-ledger-select`; when no eligible exception ledger remains, disable `approve_unapplied_payment_refund` (with submit guard) and default open `payment` tickets to `no_payout`.
- Send `approved_refund_vnd: isRefundApproveAction ? parsedAmount : 0` (never `null` on `PaymentExceptionResolveRequest`).
- Read canonical DTO fields: `res.insurance_claim.official_start_date`, `res.insurance_claim.sessions_taught`, `res.ticket.description`, file basename from `ev.storage_path.split("/").pop()`, and `****${acc.account_number_last4}`.
- Remove duplicate `submit-action` class on `<Button>` in `AdminDisputeDetail.tsx` and `ManualPayoutModal.tsx`.

### 3.7. `UC-24` Widget, `UC-25` AI CV & Shared Copy Hygiene (`US6`, `US7`)
- `TutorSearchAssistantWidget.tsx`: Ignore `Enter` keypress when `isSending` is true; show **Bỏ lọc khu vực** whenever `Boolean(activeCriteria.teaching_area) || areaAmbiguous`; clear/sync composer state cleanly on Retry; route **Mở kênh Hỗ trợ** cleanly for Guests (via sign-in redirect to `/support/new`) and Learners.
- `app/tutor/ai-cv/page.tsx`: Fix stale `savedCvs.length` closure, remove hardcoded `"Nguyễn Minh Anh"` fallback badge when unconfigured, and show suspended-tutor notice when `verification_status === "suspended"`.
- `Header.tsx`, `TutorAccessGuard.tsx`, `globals.css`, `PublicClassDetail.tsx`, `ReopenRecruitmentCard.tsx`, `TransactionListView.tsx`: Highlight default `/admin` tab (`view || "disputes"`), point `TutorAccessGuard` link to `/verification-status`, define `--surface-muted: var(--soft);`, distinguish suspended-tutor lockouts, and replace pre-`UC-16` `"người học chọn"` copy with `"quản trị viên chọn"`.

---

### 3.8. Dual-Channel Notification Bell, Header Role Sync & PA5 UI Polish (`FR-026`, `FR-027`, `FR-032`)
- **`NotificationBell.tsx`**:
  - Clears `items`, `unreadCount`, `error`, and loading flags immediately when `!enabled || !userId` or whenever `userId` changes (`A -> B` account switch) and cancels/ignores out-of-date async responses (`requestSeqRef` + `activeUserIdRef`).
  - Preserves the existing `items` list on transient polling errors instead of wiping the rendered feed, polls every `60,000 ms` only while `document.visibilityState === "visible"`, and supports single-item read and **Đánh dấu đã đọc tất cả**.
- **`Header.tsx`**:
  - Renders `<NotificationBell />` for signed-in accounts; on notification click (`handleSelectNotification`), gates `target_area === "tutor"` with `if (!isSupabaseConfigured && !isTutor)` (mirroring `chooseMode`) so newly approved Tutors with stale client `isTutor === false` can invoke `await switchMode("tutor")` and navigate cleanly.
- **PA5 UI Hygiene (`FR-032`)**:
  - Uses `Inter` (`next/font/google`), restores Landing Trust Bar, keeps `/transactions` clean without the redundant intro subtitle or 4-stat-card grid (`TransactionListView.tsx`), and renders streamlined route-matched headers on `/admin?view=disputes|transactions`.
