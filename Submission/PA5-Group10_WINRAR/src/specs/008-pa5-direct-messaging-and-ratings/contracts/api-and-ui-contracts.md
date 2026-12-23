# API & UI Contracts: PA5 Wave 008 (`UC-20` Direct Messaging & `UC-23` Verified Ratings)

---

## 1. Backend REST API Contracts

### A. Direct Messaging (`/api/messages` — `src/backend/routers/messages.py`)

All endpoints require a valid Bearer JWT (`Authenticated`). **System Administrators (`context.user.is_admin`) MUST receive `403 Forbidden`** (`"Quản trị viên không có quyền truy cập nội dung tin nhắn riêng tư giữa Người học và Gia sư."`) on every `/api/messages/*` endpoint (`NFR-11`, `20-A5`).

#### `GET /api/messages/threads`
- **Role Scope**:
  - `active_role == "tutor"` (requires `is_tutor`): lists engagements where `tutor_id = context.user.id`.
  - `active_role == "learner"`: lists engagements where `learner_id = context.user.id`.
- **Response `200 OK`**:
```json
{
  "role": "learner",
  "items": [
    {
      "engagement_id": "uuid",
      "conversation_id": "uuid-or-null",
      "class_code": "REQ-4F667D",
      "class_title": "Toán lớp 9 · Ôn thi tuyển sinh",
      "subject": "Toán",
      "engagement_status": "assigned",
      "chat_state": "active",
      "status_label": "Đã giao lớp · Đang mở chat",
      "counterpart_name": "Trần Hoàng Nam",
      "counterpart_role_label": "Gia sư đã xác minh",
      "last_message_preview": "Tối thứ 4 lúc 19:00 mình bắt đầu đúng hẹn nhé.",
      "last_message_at": "2026-12-10T12:36:00Z",
      "updated_at": "2026-12-10T12:36:00Z"
    }
  ]
}
```
- `chat_state` enum: `"active"` (`assigned`) | `"locked_before_fee"` (`selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`) | `"locked_disputed"` (`disputed`) | `"cancelled_deleted"` (`cancelled`).
- When `chat_state` is `"cancelled_deleted"` or `"locked_before_fee"`, `conversation_id` is `null` and `last_message_preview` is `null`.

#### `GET /api/messages/threads/{engagement_id}`
- **Authorization**: Must belong to `context.user.id` as matched `learner_id` or `tutor_id` (and match active role or valid participant; Admin/non-participant → `403`).
- **Response `200 OK`**:
```json
{
  "thread": { "...same shape as thread item..." },
  "messages": [
    {
      "id": "uuid",
      "conversation_id": "uuid",
      "sender_id": "uuid",
      "is_mine": true,
      "sender_name": "Bạn",
      "body": "Chào thầy Nam ạ.",
      "client_message_id": "uuid",
      "created_at": "2026-12-10T12:34:00Z"
    }
  ]
}
```
- When `chat_state` is `"cancelled_deleted"` or `"locked_before_fee"`, `messages` is strictly `[]`.

#### `POST /api/messages/threads/{engagement_id}`
- **Request Body** (Pydantic `extra="forbid"`, JSON only — rejects file/media fields):
```json
{
  "body": "Tối thứ 4 lúc 19:00 mình bắt đầu nhé.",
  "client_message_id": "550e8400-e29b-41d4-a716-446655440000"
}
```
- **Validation & Error Mapping**:
  - Blank / `< 1` or `> 2,000` trimmed chars → `422`: `"Vui lòng nhập nội dung văn bản từ 1 đến 2.000 ký tự. Hệ thống chỉ hỗ trợ nhắn tin văn bản."`
  - Non-participant / Admin → `403`
  - Pre-fee locked → `409`: `"Kênh nhắn tin trực tiếp chỉ mở sau khi hoàn tất đóng phí và giao nhận lớp thành công."`
  - Disputed → `409`: `"Lớp học đang trong quá trình xử lý tranh chấp nên tạm khóa gửi tin nhắn mới."`
  - Cancelled → `409`: `"Cuộc trò chuyện đã bị hủy và toàn bộ lịch sử tin nhắn đã được xóa."`
- **Response `201 Created`** (or `200 OK` on `idempotent_replay: true`):
```json
{
  "message": {
    "id": "uuid",
    "conversation_id": "uuid",
    "sender_id": "uuid",
    "is_mine": true,
    "sender_name": "Bạn",
    "body": "Tối thứ 4 lúc 19:00 mình bắt đầu nhé.",
    "client_message_id": "550e8400-e29b-41d4-a716-446655440000",
    "created_at": "2026-12-10T12:36:00Z"
  },
  "idempotent_replay": false
}
```
- **Side Effect**: When `not idempotent_replay`, calls `enqueue_notification(..., template_key="direct_message_received", in_app_only=True)` targeting the counterpart's role (`target_area = "tutor"` if Learner sent, `"learner"` if Tutor sent) with `action_href = f"/messages?thread={engagement_id}"` and **generic non-sensitive body** (zero message text in notification or email).

---

### B. Verified Ratings & Reviews (`/api/reviews` — `src/backend/routers/reviews.py`)

#### `GET /api/reviews/engagements/{engagement_id}`
- **Authorization**: Strictly owning Learner (`engagement.learner_id == context.user.id`). Non-owner / Tutor / Admin → `403`.
- **Response `200 OK`**:
```json
{
  "engagement_id": "uuid",
  "class_code": "REQ-4F667D",
  "class_title": "Toán lớp 9 · Ôn thi tuyển sinh",
  "subject": "Toán",
  "grade": "grade_9",
  "engagement_status": "assigned",
  "tutor_name": "Trần Hoàng Nam",
  "tutor_profile_id": "uuid",
  "assigned_at": "2026-12-01T09:00:00Z",
  "review_deadline_at": "2026-12-31T09:00:00Z",
  "masked_preview_name": "Nguyễn M*** A***",
  "review_state": "eligible",
  "review": null
}
```
- `review_state` enum: `"not_assigned"` | `"eligible"` | `"submitted_editable"` | `"locked_7d"` | `"revoked"` | `"expired_30d"` | `"locked_disputed"`.

#### `POST /api/reviews/engagements/{engagement_id}`
- **Request Body** (`extra="forbid"`): `{ "stars": 5, "comment": "Thầy giảng dễ hiểu." }` (`stars` integer `1..5`, `comment` optional trimmed `<= 1,000` chars).
- **Error Mapping**:
  - Missing/invalid stars → `422`: `"Vui lòng chọn số sao đánh giá từ 1 đến 5."`
  - Comment `> 1,000` chars → `422`: `"Nhận xét không được vượt quá 1.000 ký tự."`
  - Non-owner / Tutor self-review → `403`: `"Chỉ người học sở hữu lớp mới có quyền gửi đánh giá gia sư."`
  - Cancelled → `409`: `"Lớp học đã bị hủy nên quyền gửi và chỉnh sửa đánh giá đã bị thu hồi."`
  - Not assigned / Disputed → `409`
  - Expired `> 30 days` → `409`: `"Đã quá thời hạn 30 ngày kể từ ngày nhận lớp thành công."`
  - Duplicate → `409`: `"Bạn đã gửi đánh giá cho lớp học này."`
- **Side Effect**: Calls `enqueue_notification(..., template_key="tutor_review_submitted", in_app_only=True)` targeting `target_area = "tutor"`, `action_href = f"/tutors/{tutor_profile_id}"`.

#### `PATCH /api/reviews/{review_id}`
- **Request Body** (`extra="forbid"`): `{ "stars": 4, "comment": "Cập nhật nhận xét." }`.
- **Error Mapping**:
  - `> 7 days` (`REVIEW_EDIT_WINDOW_EXPIRED`) → `409`: `"Đã hết thời hạn 7 ngày chỉnh sửa đánh giá."`
  - Cancelled / Revoked (`REVIEW_REVOKED_CANCELLED`) → `409`: `"Lớp học đã bị hủy nên quyền chỉnh sửa đánh giá đã bị thu hồi."`
- **Side Effect**: Calls `enqueue_notification(..., template_key="tutor_review_updated", in_app_only=True)` targeting `target_area = "tutor"`, `action_href = f"/tutors/{tutor_profile_id}"`.

---

### C. Public Tutor Extensions (`GET /api/tutors` & `GET /api/tutors/{profile_id}`)

- `PublicTutorSummary` appends:
  - `rating_avg: float | None = None`
  - `rating_count: int = 0`
  - `is_featured_tutor: bool = False`
- `PublicTutorDetailResponse` (returned by `GET /api/tutors/{profile_id}`) appends:
  - `reviews: list[PublicTutorReviewItem]` where each item contains strictly `{ id, reviewer_masked_name, stars, comment, created_at, updated_at, is_edited }` (ZERO `learner_id`, ZERO `engagement_id`, ZERO raw full name).
- `list_public_tutors` orders results by `is_featured_tutor.desc,rating_avg.desc.nullslast,rating_count.desc,verified_at.desc,profile_id.asc`.

---

## 2. In-App Notification Bell Templates (`in_app_only = True`)

| `template_key` | `target_area` | `action_href` | Vietnamese Title & Safe Body |
| :--- | :--- | :--- | :--- |
| `direct_message_unlocked` | `"learner"` / `"tutor"` | `/messages?thread={engagement_id}` | `"Kênh nhắn tin lớp học đã mở"` — `"Lớp học đã hoàn tất giao nhận. Bạn có thể trao đổi trực tiếp qua tin nhắn văn bản tại mục Tin nhắn."` |
| `direct_message_received` | `"learner"` / `"tutor"` | `/messages?thread={engagement_id}` | `"Bạn có tin nhắn mới"` — `"Đối tác lớp học vừa gửi tin nhắn mới. Nhấn để xem và phản hồi trong mục Tin nhắn."` *(zero message body text)* |
| `tutor_review_submitted` | `"tutor"` | `/tutors/{tutor_profile_id}` | `"Bạn nhận được đánh giá mới"` — `"Người học vừa gửi đánh giá xác thực cho lớp học đã giao. Nhấn để xem điểm uy tín trên hồ sơ công khai."` |
| `tutor_review_updated` | `"tutor"` | `/tutors/{tutor_profile_id}` | `"Đánh giá lớp học vừa được cập nhật"` — `"Người học vừa chỉnh sửa đánh giá trong hạn 7 ngày. Điểm uy tín trên hồ sơ công khai đã được cập nhật."` |

---

## 3. Frontend UI Contracts (Aligned with Prototypes & Wave 007 Compact Shell)

- **Header Navigation (`src/frontend/src/components/navigation/navigation.ts`)**:
  - `guest`: `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`)
  - `learner`: `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`), `Yêu cầu học của tôi` (`/requests`), `Lịch học` (`/bookings`), **`Tin nhắn` (`/messages`)**
  - `tutor`: `Trang chủ` (`/`), `Ứng tuyển của tôi` (`/applications`), `Lịch dạy` (`/tutors/schedule`), **`Tin nhắn` (`/messages`)**, `Giao dịch` (`/transactions`)
  - `admin`: `Xác minh gia sư`, `Chọn gia sư cho lớp`, `Giao dịch`, `Tranh chấp và hoàn phí` (NO `/messages`)
- **`/messages` (`DirectMessagingWorkspace.tsx`)**:
  - Centered inside `<MainShell>` (`max-w-[1200px]`), `grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-4`.
  - Thread list (`data-testid="messages-thread-list"`), active chat log (`data-testid="messages-chat-log"`, `role="log"`, `aria-live="polite"`), text-only composer (`data-testid="messages-composer"`, `maxLength={2000}`, live `X / 2.000` counter, ZERO `<input type="file">`).
  - Locked / disputed / cancelled / empty / Admin-blocked panels with clear icons, badges, and contextual action buttons.
- **`/bookings/[engagementId]/review` (`TutorReviewWorkspace.tsx`)**:
  - Centered inside `<MainShell>` (`max-w-[1200px]`), `grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5`.
  - Left column: interactive 1–5 star button group (`aria-pressed`, `min-h-[44px]` touch targets), comment textarea (`maxLength={1000}`), live partial-name-masking helper text, inline error summary, submit/edit/cancel buttons, or read-only locked/revoked/expired status panels.
  - Right column: **Thông tin lớp học** summary card (`Môn & Khối lớp`, `Gia sư`, `Ngày nhận lớp`, `Hạn mở đánh giá (30 ngày)`, `Thời hạn chỉnh sửa (7 ngày)`).
- **`/tutors/[id]` (`PublicTutorDetail.tsx`)**:
  - Verified rating summary box (`bg-warm border-gold-line`, big score `X.X ★`, gold **`★ Gia sư nổi bật`** pill when `is_featured_tutor === true`, review count) + chronological list of masked review cards (`reviewer_masked_name`, star display, formatted date + `· Đã chỉnh sửa` badge when `is_edited`, comment text). When `rating_count === 0`, retains `"Chưa có đánh giá xác thực"`.
- **`/tutors` & Homepage (`PublicTutorDirectory.tsx`)**:
  - Card footer replaces `"Chưa có đánh giá xác thực"` with `★ X.X (N đánh giá)` + compact **`Nổi bật`** badge when `rating_count >= 1`; retains `"Chưa có đánh giá xác thực"` when `rating_count === 0`.

---

## 4. Wave 008 Amendment Contracts (Shopee Chat Dock, Header, Google Maps Ratings & Direct Tutor Registration)

- **Header Navigation (`navigation.ts`)**:
  - `guest` (`3`): `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`)
  - `learner` (`5`): `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`), `Yêu cầu học của tôi` (`/requests`), `Lịch học` (`/bookings`)
  - `tutor` (`5`): `Trang chủ` (`/`), `Bảng tin lớp` (`/classes`), `Ứng tuyển của tôi` (`/applications`), `Lịch dạy` (`/tutors/schedule`), `Giao dịch` (`/transactions`)
  - `admin` (`4`): `Xác minh gia sư`, `Chọn gia sư cho lớp`, `Giao dịch`, `Tranh chấp và hoàn phí`
- **Floating Chat Dock (`FloatingChatDock.tsx`)**:
  - Anchored bottom-right globally (`layout.tsx`), hidden on `isAdmin`, `isLoading`, `/messages`, and auth routes.
  - Place the collapsed launcher at the right edge of an opaque sticky bottom row in document flow. Include the safe area, reserve space above the on-screen keyboard and keep the last action reachable. When focus or the visible viewport changes, reveal controls obscured by the launcher. Respect reduced motion when scrolling conversations.
  - Left column (`md:grid-cols-[minmax(13.5rem,36%)_minmax(0,1fr)]`): search bar + (Guest/Learner only) pinned #1 `Trợ lý AI TutorBridge` (single-line unclipped title, no subtitle line, `h-8 w-8` circular avatar, and rotated muted pin labelled **Đã ghim** matching `UC-20` threads) + (Learner/Tutor) searchable `UC-20` class conversations + `Hỗ trợ từ Quản trị viên` link (`/support/new`).
  - Right column: active AI Tutor-Search panel or full text-only `UC-20` conversation panel (`max 2.000` chars, Realtime + 5s polling fallback, expand link to `/messages?thread=...`); `FloatingChatDock` hosts the Guest `<SignInRequired action="gửi yêu cầu hỗ trợ và hoàn tiền" next={pendingSignInUrl} />` dialog outside the collapsible panel so **Mở kênh Hỗ trợ** collapses the dock while preserving the current page and filters on **Quay lại** / `Escape`.
- **Google Maps Ratings & Direct CTA (`/tutors/[id]`)**:
  - Remove `"Thông tin xác minh & quyền riêng tư"` `<aside>`.
  - CTA button renamed **`Đăng ký học với gia sư này`** rendered ABOVE the Ratings section.
  - Ratings section below CTA renders Google Maps summary (`rating_avg`, 5-star icons, total verified count, **`★ Gia sư nổi bật`** when `is_featured_tutor`) alongside 5 horizontal percentage bars (`5 ★`..`1 ★`), sort tabs, and full-width masked review cards.
- **Direct Registration API (`/api/classes/*`)**:
  - `GET /api/classes` & `GET /api/classes/{id}` accept `OptionalAuthenticated`: private `is_direct_booking = true` classes return strictly to the targeted Tutor (pinned first on page 1), owning Learner, or Admin (`404` otherwise).
  - `POST /api/classes/{request_id}/direct-accept` (`VerifiedTutorAccount`) → `200 OK { engagement_id, request_id, redirect_path: "/transactions/{engagement_id}/plans" }` + Learner notification `direct_booking_accepted`.
  - `POST /api/classes/{request_id}/direct-decline` (`VerifiedTutorAccount`, optional `{ reason }`) → `200 OK { request_id, status: "cancelled" }` + Learner notification `direct_booking_declined`.
  - Admin `GET /api/requests/admin/queue` excludes `is_direct_booking = true`.

---

## 5. Wave 008 Amendment Batch 2 Contracts (Request Form Refinement, Tuition QA Fixes & Reapply Flow)

- **`POST /api/requests` Validation (`schemas/tuition_requests.py` & `services/tuition_validation.py`)**:
  - Requires non-empty trimmed `student_information` (`>= 1` char, `<= 1000` chars) and non-empty trimmed `tutor_requirements` (`>= 1` char, `<= 1000` chars), returning HTTP `422` Vietnamese validation errors if missing.
  - `public_area` stays optional defaulting to `""` cleanly without requiring input on `/requests/new`.
- **Reapply Flow API (`services/classes.py` & `routers/classes.py`)**:
  - `GET /api/classes/{request_id}/viewer-state`: returns `can_apply = true, reason = "can_reapply", existing_application = <withdrawn summary>` strictly when the authenticated verified active-Tutor viewer already has a `withdrawn` application on an open (`status = 'available'`), non-paused, non-direct, non-owned request; returns `can_apply = false` if blocked by suspension, wrong mode, pause, or closed status (`existing_application` still returned read-only).
  - `POST /api/classes/{request_id}/apply`: when `ctx.state.reason == "can_reapply"`, executes PostgREST RPC `/rest/v1/rpc/reapply_tuition_application` (`p_request`, `p_note`, `p_proposed_rate`, `p_proposed_rate_unit`), re-fetches the restored row (`status = "pending"`), and returns `201/200 ClassApplicationSummary` with the original `id` (preserving unique row & prior withdrawal audit history).
- **Admin Live-Update Fingerprint & Banner (`CandidateQueueView.tsx` & `AdminCandidateSelectionPortal.tsx`)**:
  - Every `10,000 ms` (when `isAuthorizedAdmin`, tab visible, and no modal open), runs silent background refresh and compares:
    - Queue detail (`CandidateQueueView`): serializes request `status`, `recruitment_paused_at`, `pending_count`, and ordered applicant tuples `${id}:${status}:${updated_at}:${applied_at}:${note}` so even a `withdrawn -> pending` reapply with unchanged total array length triggers `hasPendingUpdates = true` (plus optional new-candidate count message) and reveals the in-page **`Cập nhật danh sách`** banner without shifting scroll or closing modals.
    - Queue index (`AdminCandidateSelectionPortal`): compares ordered request tuples `${id}:${status}:${application_count}:${pending_count}:${has_active_selection}:${recruitment_paused_at}` and reveals the in-page **`Cập nhật danh sách`** banner cleanly.
- **Wizard, Request List, Applications & Class Board UI Contracts**:
  - `/requests/new`: removes subtitle `"Thông tin rõ ràng..."`, removes yellow `preferred-tutor-summary-card` and `Bỏ đề xuất` button, titles `<h1>` as `Đăng ký học với gia sư [Tên gia sư]` when targeted, enforces `*` on `Thông tin người học` & `Yêu cầu gia sư`, strips `(công khai)` / `(công khai, tùy chọn)` from labels, removes `Khu vực` field completely, sets `#req-budget` `min={0} step={10000}`.
  - `/requests`: publish banner reads `"Yêu cầu học của bạn đã được ghi nhận."`; card footer omits `Mã yêu cầu: ...`; status badge wraps inside non-wrapping `min-w-0 flex-1` + `shrink-0` header; `formatRecruitmentPauseReason()` formats raw pause codes cleanly.
  - `/applications`: card header prevents `Đang chờ` drop-down on desktop (`min-w-0 flex-1` + `shrink-0`); withdrawn cards show `"Lớp đang mở nhận đơn — bạn có thể ứng tuyển lại trực tiếp trên trang chi tiết lớp."` with clear route back to `/classes/[id]`.
  - `/classes` & `/classes/[id]`: `PublicClassBoard` uses `AbortController` + `requestSeqRef`, syncs filters/page in URL query params + `sessionStorage` scroll restore + safe relative `returnTo`; `PublicClassDetail` shows **`Ứng tuyển lại`** for `reason === "can_reapply"`, classifies network interruptions as `TuitionOutcomeUnknownError` (`applyToClass`) with **`Kiểm tra trạng thái đơn`**, and syncs state on `409`.

---

## 6. Wave 008 Amendment Batch 3 Contracts (City Field, Detailed Address Composition & `Đang tuyển` Blue Badge)

- **Detailed Address Composition Contract (`tuition_validation.compose_detailed_address` & `formatters.formatDetailedAddress`)**:
  - For `learning_mode === "in_person"` and non-empty base `full_address`, composes `[base, public_street, district, city]` (`city = public_area.trim() || "TP. Hồ Chí Minh"`), checking case-insensitively whether each segment (or stripped street name without leading `"đường "` / `"duong "`, or HCMC aliases `"tp. hồ chí minh"`, `"tp.hcm"`, `"tp hcm"`, `"hồ chí minh"`, `"tphcm"`) is already present so duplicates never occur.
  - Applied at creation time (`validate_and_normalize_tuition_request` & `TuitionRequestWizard` submission) AND dynamically at read time in:
    - `tuition_requests._hydrate_requests` (`GET /api/requests/mine` & `GET /api/requests/by-publication/{key}`)
    - `candidate_queue._fetch_released_contact_if_any` (`released_contact.full_address` on `GET /api/requests/{id}/applications`)
    - `transactions.get_transaction_detail` (`released_contact.full_address` on `GET /api/transactions/{engagement_id}`)
    - `MyRequestsList.tsx` (`formatDetailedAddress(item)`) so pre-existing rows with short private strings like `"số 9"` render full detailed addresses immediately.
- **Wizard City Field (`TuitionRequestWizard.tsx`)**:
  - Step 1 `in_person` renders a 2×2 grid: `Tên đường *` (`#req-publicStreet`), `Quận / Huyện *` (`#req-district`), **`Thành phố *`** (`#req-city`, bound to `publicArea`, datalist `CITY_OPTIONS`, default `"TP. Hồ Chí Minh"`, validated non-empty on Step 1), and `Địa chỉ học riêng tư *` (`#req-fullAddress`).
- **Badge Color Contract (`constants.ts` `TUITION_STATUS_META`)**:
  - `available` (`Đang tuyển`): `tone: "info"` → `bg-[#ebf3ff] text-[#1d4ed8] border-[#bfd7ff]` across `MyRequestsList.tsx`, `PublicClassDetail.tsx`, and `AdminCandidateSelectionPortal.tsx`.
  - `assigned` (`Đã giao lớp`): remains `tone: "success"` → `bg-[#e9f5ed] text-[#21573f] border-[#bbdecb]`.

## PA5 interaction details

The floating dock reserves space for controls and follows the visible viewport. Opening a conversation and following new messages respect reduced motion. Existing role restrictions still apply.
