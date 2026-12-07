# Frontend UI Routes, Role Access, States & Motion Contract

**Feature Directory**: `specs/004-bookings-insurance`<br>
**Author**: Nguyễn Thúy Hiền | **Reviewer**: Nguyễn Hồ Quang Hiển | **Editor**: Nguyễn Thúy Hiền<br>
**Date**: 2026-11-29

---

## 1. Screen & Route Map (Aligned with `navigation.ts` & Prototypes)

| Route | Screen Title (Vietnamese) | Permitted Role / Mode | API Endpoints Used | Prototype Reference |
| :--- | :--- | :--- | :--- | :--- |
| `/bookings` | **Lịch học** (Learner engagements) / **Lịch học & kết nối** overview (Verified Tutor teaching calendar lives at `/tutors/schedule`) | Learner (`learner` mode) or Verified Tutor (`tutor` mode) | `GET /api/bookings/overview` (`tutor_schedule_overview` `UC-11`, Learner engagements, paused reopen items, support tickets), `POST /api/bookings/engagements/{id}/reopen` | `prototype-tutor-profile-and-schedule.html`, `prototype-schedule-report.html` |
| `/bookings/[engagementId]/schedule-report` | **Thông báo lịch học** | Verified Tutor (`tutor` mode) owning engagement | `GET / POST /api/bookings/engagements/{id}/schedule-report` | `prototype-schedule-report.html` |
| `/transactions` | **Giao dịch** | Verified Tutor (`tutor` mode) | `GET /api/transactions?type=&status=&search=&page=` (displays **Giao dịch** heading + **Làm mới** directly above category tabs, search/filter bar, and list without intro subtitle or 4-card summary grid) | `prototype-insurance.html` (`TX-01`..`TX-12`) |
| `/transactions/[engagementId]` | **Chi tiết giao dịch** | Verified Tutor (`tutor` mode) owning engagement | `GET /api/transactions/{id}` (includes `decisions`, cause-specific `cancellation_summary`, and `proof_signed_url` for completed refunds), `GET /api/payments/sessions/{sid}/status` | `prototype-insurance.html` (`18-B3`, `18-B7`..`B9`, `18-A*`) |
| `/transactions/[engagementId]/plans` | **Phương án phí nhận lớp** | Verified Tutor (`tutor` mode) | `GET / POST /api/transactions/{id}/plans` (distinguishes 24h opening-window expiry from post-release/arbitrated cancellation banners) | `prototype-insurance.html` (`18-B1`, `18-A1b`, `18-A12a`) |
| `/transactions/[engagementId]/pay` | **Thanh toán** / **Thanh toán tiền cọc** | Verified Tutor (`tutor` mode) | `POST /api/payments/{id}/sessions`, `GET /api/payments/sessions/{sid}/status` | `prototype-insurance.html` (`18-B2`, `18-B6`, `18-A1a`, `18-A3*`) |
| `/transactions/[engagementId]/continue` | **Xác nhận tiếp tục nhận lớp** | Verified Tutor (`tutor` mode) | `GET /api/transactions/{id}`, `POST /api/transactions/{id}/continue` | `prototype-insurance.html` (`18-B4`, `18-B5`) |
| `/transactions/[engagementId]/insurance` | **Bảo hiểm lớp học** | Verified Tutor (`tutor` mode) | `GET /api/transactions/{id}/insurance`, `POST .../estimate` | `prototype-insurance.html` (`19-B1`, `19-A1`..`19-A6`) |
| `/support/new` *(with Tutor redirect from `/transactions/[engagementId]/support/new`)* | **Gửi yêu cầu hỗ trợ và hoàn tiền** | Learner (`learner` mode) or Verified Tutor (`tutor` mode) | `POST /api/transactions/{id}/insurance/claim` or `POST /api/support/tickets`, `GET /api/support/tickets/lookup` | `prototype-insurance.html` (`19-B2`, `21-B1`..`B2`, `21-A*`) |
| `/support/tickets/[ticketId]` | **Chi tiết & bổ sung yêu cầu** *(role-aware back link: **Bảo hiểm & tranh chấp** for Admin, **Chi tiết giao dịch**/**Giao dịch** for Tutor Mode, **Lịch học** for Learner Mode)* | Engagement participants (`learner_id` or `tutor_id`) or Admin | `GET /api/support/tickets/{id}`, `POST .../supplement` | `prototype-insurance.html` (`19-B3`, `21-B3`, `21-A4*`) |
| `/admin?view=disputes` & `/admin/disputes/[caseId]?kind=ticket\|payment_exception\|deposit_refund` | **Bảo hiểm & tranh chấp** *(menu: **Tranh chấp và hoàn phí**)* / **Hồ sơ thẩm định** | Admin (`is_admin = true`) | `GET /api/admin/disputes`, `GET/POST /api/admin/disputes/{id}/*`, `GET/POST /api/admin/deposit-refunds/{id}/*`, `GET/POST /api/admin/payment-exceptions/{id}/*`, `POST /api/admin/payouts/{kind}/{id}/complete`, plus sibling `POST /api/tutors/admin/suspension-referrals` (`22-A8` on `kind=ticket`) | `prototype-insurance.html` (`22-B1`..`B5`, `22-A*`, `22-Q*`, `22-R*`, `22-S*`) |
| `/admin?view=transactions` | **Quản trị giao dịch** *(menu: **Giao dịch**)* | Admin (`is_admin = true`) | `GET /api/admin/transactions`, `GET /api/admin/payout-accounts` | `navigation.ts` + `prototype-insurance.html` |

*Admin Queue Header & `22-A8` / `UC-22` Detail Contracts*:
- **Queue Headers (`/admin?view=transactions` & `/admin?view=disputes`)**: Render only the route-matched heading (**Quản trị giao dịch** or **Bảo hiểm & tranh chấp**) alongside **Làm mới dữ liệu**, omitting any umbrella eyebrow, umbrella subtitle, or redundant top two-tab switcher while preserving **Danh sách dòng tiền & nghĩa vụ** and **Tài khoản nhận hoàn của gia sư**.
- **Unmasked Admin Beneficiary Visibility & Processed-Case Form Gating (`/admin/disputes/[caseId]`)**: Admin detail and manual-payout views show full unmasked bank account details (`bank_name`, `bank_code`, `account_number_ref`, `account_holder_name`), flagging `pending` accounts with **Chờ xác minh tài khoản** and a link to `/admin?view=transactions`. Resolved/closed tickets, decided/approved/completed deposit refunds (showing manual retry only on `failed`), and resolved payment exceptions hide **Biên bản quyết định của quản trị viên**, retaining only pending manual disbursement controls; `rejected` deposit refunds reveal the `22-R2` reversal form only when explicitly invoked.
- **Unreferred (`suspension_referral == null`)**: Renders **Đề xuất xem xét tạm ngưng gia sư** card only while the ticket remains actionable (`open`/`under_review`/`awaiting_evidence`), with `reason_summary` (`10..1000` trimmed chars) and **Chuyển hồ sơ để xem xét**, calling sibling `POST /api/tutors/admin/suspension-referrals` (`{ source_ticket_id, tutor_account_id, reason_summary }`) without auto-suspending the Tutor; hidden once the ticket is resolved or closed unless an existing referral exists.
- **Referred (`suspension_referral != null`)**: Renders read-only persisted status badge (**Chờ xem xét tạm ngưng** for `pending`, **Đã tạm ngưng** for `suspended`, **Không tạm ngưng** for `dismissed`), summary, timestamp, and safe Admin navigation **Mở hồ sơ bên Xác minh gia sư** → `/admin?view=verification&referralId=<id>`.

*Note on External Peer Routes & Consolidated Contracts*: `/requests`, `/applications` (Tuition module `UC-16`), `/account/settings` (Tutor payout account settings for `verified` and `suspended` tutors via `payout_accounts.py`), and `/admin?view=verification` (Tutor verification & `UC-09.2` **Hồ sơ đề xuất tạm ngưng** module, linking back via `/admin/disputes/<source_ticket_id>?kind=ticket`) remain owned by sibling feature modules. In addition, `ticket_supplements` (`POST /api/support/tickets/{id}/supplement`), non-production `/api/payments/{id}/sandbox-simulate`, and shared In-App Notification Bell endpoints (`GET /api/notifications`, `POST /api/notifications/{id}/read`, `POST /api/notifications/read-all`) are consolidated into the runtime API surface. Components in this feature must only emit verified Admin links to `/admin?view=verification&referralId=<id>` once the sibling queue is wired and must never emit broken 404 links or claim those sibling pages are implemented here.

---

## 2. Role & Access Guard Matrix

- **Guest / Expired session**: `PrivateArea` renders `SignInRequired` modal (`Yêu cầu đăng nhập` / `Phiên đăng nhập đã hết hạn`) with `Đăng nhập`, `Tạo tài khoản`, and `Quay lại` (returning to safe public route `/` if opened via direct URL).
- **Verified Tutor in `Learner Mode`** opening `/transactions*` (excluding the shared `/support/new` destination) or `/bookings/[id]/schedule-report`: Renders the `TX-11` screen (**Chuyển sang chế độ Gia sư**) with direct mode-switch button (`switchMode("tutor")`).
- **Unverified Tutor Applicant** opening `/transactions*`: Renders `TX-12` (**Hồ sơ gia sư cần được xác minh**) linking to `/verification-status`.
- **Shared Support Route (`/support/new`, `/support/tickets/[ticketId]`)**: Accessible to **both** authenticated `learner_id` (`learner` mode) and `tutor_id` (`tutor` mode) owning the engagement (never blocked by `/transactions*` Tutor-only `TX-10`/`TX-11` guards); cross-user access renders `TX-10` (**Bạn không có quyền truy cập trang này**).
- **Admin losing permission/session**: Immediately hides private queue/detail/evidence content (`22-A7b`).

---

## 3. Shared Layout, UI States & Motion Contract

- **Shell & Typography**: Single `Header`, `1,200 px` `main` (`720 px` max `.form-shell` for forms), `Footer`, `Dialog` portal, and single global `ToastHost`. `Inter` (`400`–`800` with Vietnamese glyphs via `next/font/google`), shared CSS tokens (`globals.css`), `lucide-react` icons (`20 px` / `16 px`), `14 px` semantic badges & step labels.
- **Required Interactive States on Every Screen**: `ready`, `loading` (dimension-preserving skeleton/spinner), `empty` (object-specific copy), `no-results` (filters kept + clear controls), `validation-error` (inline field error + focusable top `ErrorSummary`), `submitting` (button keeps resting width/height via `.submit-action`, disables repeat clicks), `success` (only post-server save), `pending` (names next actor), `outcome-unknown` (`Chưa xác định được kết quả gửi` + `Kiểm tra trạng thái` preserving `operation_id`), `data-changed`, `access-denied`, `expired-session`.
- **Motion Specification (`New Design Default` in `globals.css`)**:
  - Control micro-interactions (`--motion-micro: 160ms cubic-bezier(0.2, 0.8, 0.2, 1)`): button hover/active scale-free color & border transitions, fee-plan radio card highlight, pill tab active transition, weekday listbox open/close fade+slide (`4 px`), accordion chevron rotation & content reveal, inline validation alert appear.
  - Content & dialog transitions (`--motion-panel: 240ms cubic-bezier(0.2, 0.8, 0.2, 1)`): `<dialog>` entrance fade+scale (`0.98 -> 1`), multi-step form transition, transaction/ticket/admin detail entry.
  - Strictly non-blocking (click/keyboard never waits for animation completion), stable dimensions on loading (no CLS), zero fake payment/refund completion animations, and fully disabled/collapsed under `@media (prefers-reduced-motion: reduce)`.
