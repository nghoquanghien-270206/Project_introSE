<!-- File: authentication_use_cases.md (Canonical Use-Case Specification for Subsystem 1: Public Landing, Authentication & Account Management; filename retained from PA3 baseline for cross-reference continuity) -->
# Public Landing Portal, Authentication and Account Use Cases
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

The [Vision Document](../vision_document/vision_document.md#511-authentication--dual-role-switching) is the baseline. Subsystem 1 delivers the **Public Landing & Role-Adapted Entry Portal (`"Trang chủ"`)**, full **Authentication flows**, **Dual-Role Switching (`"Người học / Gia sư"`)**, and **Account Profile & Payout Bank Account Management** for TutorBridge. The production frontend is built on Next.js 15 App Router (`src/frontend/`) backed by Supabase Auth and PostgreSQL, conforming strictly to the official [Shared UI/UX Guidelines](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md) and [Use-Case Model](use_case_model.md).

The root route (`/`) acts as the primary orientation hub and authentication gateway, adapting without cross-role flicker after session resolution for Guests and Learners, Verified Tutors in Tutor Mode, and Administrators. New users register via email with a 6-digit verification OTP or Google OAuth, initializing in Learner Mode. Verified tutors can switch between Learner and Tutor modes seamlessly from the header. All customer-facing copy — including centralized Supabase Auth error localization and the three Supabase Auth email templates — is in natural Vietnamese, using self-hosted **Inter** typography (`400`–`800` weights with full Vietnamese diacritics). Interactive demonstrations are available in the Next.js frontend application; the standalone [interactive prototype](prototype_authentication.html) is preserved as an offline PA4 historical reference.

## Shared Auth Presentation and Navigation
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- One shared root layout (`RootLayout`) owns the full-width sticky Header, outer `<main>` content shell, Footer, and bottom-right `FloatingChatDock`. The sticky Header uses three groups, with the brand logo on the left (transparent `/icon.svg` at `38 × 38` beside `"TutorBridge"`, always linking to `/`), permitted area navigation in the center, and identity controls on the right. Its compact PA5 baseline row height is `58–60 px` on desktop (`min-height: 58px` with `36–38 px` desktop controls and responsive horizontal padding) and maintains `44 × 44 px` touch targets across mobile and compact controls. Below full-bleed homepage hero banners and across subpages, content containers include `24 px` desktop/tablet or `16 px` mobile gutters within a centered maximum width of `1,200 px`. Standard forms have a maximum width of `720 px` (`.form-shell`).
- The compact menu applies below `1,024 px` and whenever desktop controls no longer fit (`ResizeObserver`). On compact viewports, signed-in users see `NotificationBell` directly beside the `"Menu"` trigger (`44 px` touch targets), with compact navigation and notification panels rendered directly beneath `.header-row` so items are never clipped. Both disclosures expose the permitted actions, close on `Escape` or after navigation, and restore focus to their trigger when dismissed. Active links use their actual destination and `aria-current="page"`.
- Guests see one far-right primary pill labeled `"Đăng nhập"` (`/sign-in`). Account creation remains available inside Auth page content and the sign-in-required dialog. Signed-in Learners and Verified Tutors see the `"Người học"` / `"Gia sư"` mode switcher (defaulting to `"Người học"`, with selected modes exposing `aria-pressed="true"`), the **In-App Notification Bell** (`NotificationBell`, displaying unread business alerts mirrored from the shared notification engine while excluding pre-login `UC-01` registration OTP and `UC-04` password-reset emails), followed by the `"Tài khoản"` account-menu trigger button (rendering the user avatar or initials fallback beside the fixed `"Tài khoản"` label, while the opened dropdown displays `display_name` and role status: `"Người học"`, `"Gia sư đã duyệt"`, or `"Quản trị viên"`). In Learner Mode, the opened `"Tài khoản"` dropdown displays `display_name`, `"Người học"` or `"Gia sư đã duyệt"` status text, `"Thông tin tài khoản"` (`/account/settings`), `"Trạng thái xác minh"` (`/verification-status`), and red `"Đăng xuất"` — explicitly omitting `"Hồ sơ gia sư"`. In Tutor Mode, the `"Tài khoản"` dropdown additionally exposes `"Hồ sơ gia sư"` (`/tutor/profile`). Administrators omit the dual-role switcher and see `NotificationBell` plus the `"Tài khoản"` trigger, whose opened dropdown displays `display_name`, `"Quản trị viên"` status text, `"Thông tin tài khoản"`, `"Quản trị"` (`/admin`), and red `"Đăng xuất"`. On `/reset-password`, the Header withholds signed-in identity controls so temporary password-recovery sessions do not expose private navigation prior to completion.
- Area navigation is governed by `components/navigation/navigation.ts`, moving real-time chat and AI assistant entry out of the top Header into the unified bottom-right `FloatingChatDock` (while preserving `/messages` as the full-screen messaging fallback):
  - **Public / Guest (`3` items):** `"Trang chủ"` (`/`), `"Tìm gia sư"` (`/tutors`), `"Bảng tin lớp"` (`/classes`), plus the far-right primary `"Đăng nhập"` pill (and bottom-right `FloatingChatDock` opening `"Trợ lý AI TutorBridge"`).
  - **Learner (`5` items — no top-bar `"Tin nhắn"`):** `"Trang chủ"` (`/`), `"Tìm gia sư"` (`/tutors`), `"Bảng tin lớp"` (`/classes`), `"Yêu cầu học của tôi"` (`/requests`), `"Lịch học"` (`/bookings`), plus bottom-right `FloatingChatDock` (pinning `"Trợ lý AI TutorBridge"` above `UC-20` class conversations and `"Hỗ trợ từ Quản trị viên"`), `NotificationBell`, `"Người học / Gia sư"` defaulting to `"Người học"`, and `"Tài khoản"` omitting `"Hồ sơ gia sư"`.
  - **Verified Tutor (`5` items — no top-bar `"Tin nhắn"`):** `"Trang chủ"` (`/`), `"Bảng tin lớp"` (`/classes`), `"Ứng tuyển của tôi"` (`/applications`), `"Lịch dạy"` (`/tutors/schedule`), `"Giao dịch"` (`/transactions`), plus bottom-right `FloatingChatDock` (excluding the AI assistant in Tutor Mode to display `UC-20` class threads and `"Hỗ trợ từ Quản trị viên"`), `NotificationBell`, `"Người học / Gia sư"`, and `"Tài khoản"` exposing `"Hồ sơ gia sư"`.
  - **Administrator (`4` items):** `"Xác minh gia sư"` (`/admin?view=verification`), `"Chọn gia sư cho lớp"` (`/admin?view=selections`), `"Giao dịch"` (`/admin?view=transactions`), `"Tranh chấp và hoàn phí"` (`/admin?view=disputes`), with no dual-role switcher and no `FloatingChatDock`.
  Each route independently enforces its own authorization checks.
- All page text and controls use the **Inter** family (`400`, `500`, `600`, `700`, `800` weights with Vietnamese glyph support self-hosted via `next/font/google`; offline HTML prototypes retain their bundled `Bridge Sans` asset). Shared tokens are `--paper: #fbf4e8`, `--surface: #ffffff`, `--ink: #1d2943`, `--muted: #46526a`, `--accent: #214aa5`, `--warning: #805400`, `--error: #8a242b`, `--line: #d4dbe8`, and `--soft: #edf0f8` (with `--hero-gold: #f8df91` and `--warm: #f2dea0` for brand/hero surfaces). The linked guidelines define the remaining semantic colors, radii, and shadows. Required labels, statuses, validation alerts, and step labels remain at least `14 px` (`16 px` on mobile inputs below `768 px`). Across authentication pages (`AuthShell.tsx`), the desktop warm gold brand panel renders the unified transparent blue bridge-and-book **B** from `/icon.svg` (`84 × 84`) directly without the legacy blue square container box, optically aligned with the `"Việc học bắt đầu từ một kết nối."` headline axis.
- Customer-facing mode names are `"Người học"` and `"Gia sư"`. Technical values `learner` and `tutor` retain their meaning in API and database contracts. Forms use `"Lưu"`, `"Hủy"`, `"Quay lại"`, and contextual submitting labels such as `"Đang lưu…"`. Show a recorded success only after confirmation and keep errors or follow-up instructions visible. All Supabase Auth (GoTrue) failures pass through the centralized strict-precedence Vietnamese mapper (`lib/authErrors.ts`) so zero raw English provider messages leak to the UI, and all three Supabase Auth email templates (**Confirm signup** 6-digit OTP `{{ .Token }}`, **Reset password**, and **Change email address**) share the minimalist left-aligned white card design used by transactional notifications. Dates use `DD/MM/YYYY`, times use 24-hour `HH:mm`, and decision-relevant timestamps indicate Vietnam local time (`UTC+7`).
- During session resolution, preserve identity-control space and withhold private content. Edge `middleware.ts` requires a confirmed email (`authenticated = Boolean(user && user.email_confirmed_at)`), blocking unconfirmed OTP sessions (`email_confirmed_at IS NULL`) from `/account/*` (`307` redirect to `/sign-in?next=...`) and treating them as unauthenticated on `/admin/*`, `/sign-in`, and `/register`. Session expiry or an account change clears private drafts, selected files, temporary preview URLs, and stale account state, and ignores late responses from a previous account.

### Shared Extension · Sign-In Required
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors and trigger:** A guest attempts a protected action, such as applying to become a tutor, posting a tuition request, or applying to teach a class. A signed-out user may also open a protected route directly.

1. Keep the current page and scroll position when a protected action is selected. Open one dialog titled `"Yêu cầu đăng nhập"` with `"Bạn cần đăng nhập để [tên hành động]."` Private fields and records stay hidden.
2. Offer `"Đăng nhập"` (primary) and `"Tạo tài khoản"` (secondary), linking respectively to `/sign-in?next=...` and `/register?next=...`. Preserve a validated, same-origin relative destination through the Auth flow. Do not put credentials or private draft values in the URL.
3. Offer `"Quay lại"` (ghost). Closing the dialog, including `Escape`, leaves the page and scroll position intact and restores focus to the original action. A direct protected-route visit shows an accessible page shell and this prompt.
4. After successful authentication and authorization, return to the allowed destination. Present the attempted action again where applicable so the user can review and explicitly submit it. When no return destination exists or it is invalid, use the authorized home destination.
5. Render the dialog in the shared full-viewport overlay, lock background scrolling, move and trap focus inside, and restore focus on dismissal. Close navigation disclosures before opening the dialog. Backend permission checks remain required.

![Sign-in-required dialog preserves the protected-action context and offers three actions](../images/authentication/sign_in_required.png)

| System ID | Module ID | Use case | Actor | Vision coverage |
| :---: | :---: | --- | --- | --- |
| **UC-26** | `HOME-01` | Public Landing & Role-Based Entry | Visitor, Learner, Verified Tutor, Administrator | Role-adapted entry hub, dual Hero CTAs, sticky featured-tutor portrait rail + live discovery, and authentication gateway |
| **UC-01** | `AUTH-01` | Register | Visitor | Account creation and email OTP verification (Email-only) |
| **UC-02** | `AUTH-02` | Sign in | Returning user (Learner, Verified Tutor, Administrator), first-time Google user | Password and Google OAuth sign-in; Admin redirect to `/admin` |
| **UC-03** | `AUTH-03` | Sign out | Signed-in user (Learner, Verified Tutor, Administrator) | Session termination and cleanup |
| **UC-04** | `AUTH-04` | Recover password | Account owner with a password | Email-based password recovery and reset link (Email-only) |
| **UC-05** | `AUTH-05` | Switch active mode | Verified tutor | Learner and Tutor modes on one account |
| **UC-06** | `AUTH-06` | Manage account details | Signed-in user | Personal information, contact details, avatar, and Tutor payout bank account (`verified`/`suspended`) |

## UC-26 / HOME-01 · Public Landing & Role-Based Entry
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Visitor (Guest), authenticated Learner, Verified Tutor (Tutor Mode), or Administrator.

**Description:** The root route (`/`, implemented by `HomeMarketplace.tsx`) serves as TutorBridge's role-adapted orientation hub, live discovery workspace, and authentication gateway. Rather than showing a static Trust Bar or a truncated 2-tab preview, `/` gates rendering on session resolution (`loading` | `discovery` | `tutor` | `admin`) to prevent cross-role flicker, pairing a full-bleed warm gold Hero banner with an embedded, centered `1,200 px` live tutor directory for Guests and Learners, an embedded live class board for Verified Tutors in Tutor Mode, and a zero-fetch operational welcome banner for Administrators.

**Preconditions:** The user navigates to the platform root URL (`/`).

### Basic flow
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

1. While authentication state is resolving (`homeAudience === "loading"`), `/` renders a warm status banner (`"Đang kiểm tra phiên đăng nhập và chuẩn bị giao diện phù hợp…"`) and the sticky Header preserves identity-control space with a loading placeholder, withholding role-specific actions and API requests until session resolution completes.
2. For a **Guest or signed-in Learner (`homeAudience === "discovery"`)**, the full-width sticky Header displays the brand logo on the left, permitted area navigation in the center (`3` items for Guests; `5` items for Learners), and either the primary `"Đăng nhập"` button (Guests) or `"Người học / Gia sư"`, `NotificationBell`, and `"Tài khoản"` (Learners) on the right.
3. Directly beneath the Header, the visitor or Learner views the full-bleed warm gold Hero (`--hero-gold`) featuring the display headline `"Đúng gia sư"` / `"Vững từng bước"`, supporting copy `"Tìm gia sư dạy 1 kèm 1 tại TP. Hồ Chí Minh theo môn học và khu vực."`, the illustrated desk artwork (`/tutoring-desk.svg` showing the lamp turned toward books and a handwritten *Knowledge* notebook, aligned beside the title on mobile viewports below `768 px` and hidden below `16 rem` available width), and two balanced role-entry CTAs — with **no Trust Bar and no 2-tab preview switcher** below the Hero:
   - Primary Blue: `"Đăng yêu cầu học"` (Learner action → `/requests/new`).
   - Secondary White: `"Trở thành gia sư"` (Tutor onboarding action → `/tutor/profile`).
4. Inside the centered `1,200 px` `#market` container overlapping the lower edge of the Hero, `/` renders the embedded live `PublicTutorDirectory` (`10` tutor cards per page on `/` in a 2-column desktop grid, compared with `12` per page on standalone `/tutors`) paired with the `"Gia sư tiêu biểu"` `3:4` portrait rail (`FEATURED_LIMIT = 6` via `listPublicTutors({ limit: 6, offset: 0 })`):
   - On desktop (`>= 1,024 px` and container width `>= 58 rem`), `"Gia sư tiêu biểu"` stays pinned as a sticky `240 px` left sidebar (`2`-column grid of full `3:4` portraits or framed initials) alongside the filter panel and 2-column results, displaying `"n/6"` in its accent header independently of active search filters; on narrower screens or high text zoom, the portrait strip wraps cleanly below the filter card so search remains immediately accessible.
   - The raised search and filter card exposes keyword search (`"Tìm theo tên, mã số gia sư, trường học"` + `"Tìm kiếm"`) and six non-rate criteria (`"Môn học"`, `"Trình độ / Lớp"`, `"Giới tính"`, `"Trường đào tạo"`, `"Khu vực"`, `"Hình thức dạy"`, with secondary criteria collapsible behind `"Bộ lọc khác"` on phones and zero tutor pricing or price filters per Vision §5.1.2–§5.1.3).
   - When a search or filter is active, `"Gia sư phù hợp"` displays the live result count (`"{total} kết quả"`) alongside removable filter chips and `"Đặt lại bộ lọc"` (clearing draft keyword, filters, and pagination while returning focus to search). Verified tutor cards show `3:4` portraits, `"Mã số"`, institution, verified applicant group, subjects, grade levels, areas/formats, honest verified rating summaries (`"★ X.X (n đánh giá)"` with `"Nổi bật"` at `>= 4.00` stars, or `"Chưa có đánh giá xác thực"`), and `"Xem hồ sơ"` linking to `/tutors/[profile_id]?returnTo=...`.
5. To sign in directly, a Guest selects `"Đăng nhập"` in the sticky Header and completes `UC-02` (`AUTH-02`). Upon returning to `/`, the Header transitions smoothly to the authenticated state (`"Người học / Gia sư"`, `NotificationBell`, and `"Tài khoản"`) and the bottom-right `FloatingChatDock` unlocks authenticated class messaging alongside the AI assistant in Learner Mode.

### Alternative flows
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **3a · Guest clicks `"Trở thành gia sư"` on the Hero.** The system intercepts the protected action with the shared `SignInRequired` dialog (`"Bạn cần đăng nhập để đăng ký làm gia sư."`), preserving `next=/tutor/profile`. Choosing `"Đăng nhập"` (`AUTH-02`) or `"Tạo tài khoản"` (`AUTH-01`) continues onboarding after authentication; `"Quay lại"` closes the dialog and restores focus. (Signed-in users navigate directly to `/tutor/profile`.)
- **3b · Guest clicks `"Đăng yêu cầu học"` on the Hero (or on standalone `/tutors`).** The system opens the shared `SignInRequired` dialog (`"Bạn cần đăng nhập để đăng yêu cầu học."`), preserving `next=/requests/new` so request creation resumes after authentication.
- **4a · Verified Tutor visits `/` in Tutor Mode (`homeAudience === "tutor"`).** `/` renders the full-bleed warm gold Tutor Hero (`"Tìm lớp phù hợp"` / `"với lịch dạy của bạn"`, subtitle `"Chọn môn, trình độ và khu vực dạy tại TP. Hồ Chí Minh."`) with illustrated desk artwork and two Tutor workspace CTAs — primary `"Ứng tuyển của tôi"` (`/applications`) and secondary `"Hồ sơ gia sư"` (`/tutor/profile`) — directly above the embedded 5-filter `PublicClassBoard` (`"Môn học"`, `"Trình độ / Lớp"`, `"Khu vực"`, `"Loại lịch học"`, `"Học phí/buổi"`, `12` classes per page via the `list_public_classes` RPC). The embedded board omits the duplicate `"Bảng tin lớp"` page heading (reserved for `/classes`), pins any targeted Direct Tutor Registration invitations (`"Đăng ký trực tiếp"`, `"Dành riêng cho bạn · Ghim đầu trang"`) first, displays per-session tuition (preserving legacy hourly units where applicable) and 4-week monthly income estimates, and links cards directly to `/classes/[id]`.
- **4b · Administrator visits `/` (`homeAudience === "admin"`).** `/` renders the administrative welcome banner (`"Quản trị nền tảng · TutorBridge"` / `"Chào mừng Quản trị viên TutorBridge"`) directing the operator to the four top-bar Admin queues (`"Xác minh gia sư"`, `"Chọn gia sư cho lớp"`, `"Giao dịch"`, `"Tranh chấp và hoàn phí"`) and executes **zero** public tutor or public class API fetches.
- **4c · Empty results or transient load failure on `/`.** The `"Gia sư tiêu biểu"` rail and the main directory/class board manage loading, empty, and error states independently (`"Không tải được danh sách gia sư tiêu biểu."` + `"Thử lại"`, `"Chưa có gia sư công khai."`, or directory/board retry alerts without static demo fallbacks). When active tutor filters match zero records (`"Không tìm thấy gia sư phù hợp"`), `"Điều chỉnh bộ lọc"` returns focus to the search input without clearing chosen criteria.
- **4d · Legacy query handoffs on `/`.** Legacy links carrying `?action=post-class` or `?action=tutor-onboard` route signed-in users directly to `/requests/new` or `/tutor/profile` and open `SignInRequired` for guests; `?action=apply-class`, `?view=tutors`, and `?view=classes` redirect cleanly to `/classes` or `/tutors`.
- **5a · Signed-in user selects `"Đăng xuất"` from `"Tài khoản"`.** The system executes `AUTH-03`, clears session state and notifications, and re-renders `/` in the public Guest discovery state.

**Postconditions:** The user views a role-appropriate landing workspace without cross-role leakage and either explores live marketplace listings or enters an authenticated workflow with a preserved return destination.

> **Historical Prototype Note:** The visual capture below and the standalone offline file [`prototype_authentication.html`](prototype_authentication.html) preserve the earlier PA4 two-tab landing layout for design-history continuity, whereas the production Next.js application (`HomeMarketplace.tsx`) implements the finalized PA5 role-adapted Hero, sticky `240 px` `"Gia sư tiêu biểu"` `3:4` portrait rail, and embedded live directory/class boards specified above.

![Landing page visual reference](../images/authentication/home.png)

## UC-01 / AUTH-01 · Register
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Visitor, email delivery service.

**Description:** Create a password-based account by verifying control of the submitted email via a 6-digit OTP. Google registration is the first-time branch of `AUTH-02`.

**Preconditions:** The visitor is signed out and can access the email inbox.

### Basic flow
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

1. The visitor selects `"Đăng nhập"` in the shared Header and follows the `"Đăng ký"` / `"Tạo tài khoản"` option in Auth content, selects `"Tạo tài khoản"` in the sign-in-required dialog, or opens `/register` directly. The visitor enters email, password, and password confirmation inside `AuthShell`.
2. The system validates the fields, requests a signup verification email (using the synchronized Supabase Auth **Confirm signup** template carrying the 6-digit OTP `{{ .Token }}`), records the pending email, and opens `/verify` showing the masked destination (for example, `n•••@gmail.com`).
3. The visitor enters the verification code on `/verify` and selects `"Xác minh"`.
4. The system verifies the code, activates one confirmed account (`email_confirmed_at` populated), and starts an authenticated session in Learner Mode.
5. The system returns to an allowed destination preserved by the sign-in-required interaction, or opens `/` in signed-in Learner discovery mode (see `HOME-01`). The shared Header now displays `"Người học"`, `NotificationBell`, and `"Tài khoản"`. The user can start tutor onboarding from the Hero or `"Trạng thái xác minh"`.

### Alternative flows
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **2a · Invalid email, weak password, or mismatch.** Show field-level Vietnamese feedback (or localized GoTrue feedback from `lib/authErrors.ts`, such as `"Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại."` or `"Mật khẩu chưa đủ mạnh hoặc quá phổ biến. Hãy chọn mật khẩu khác khó đoán hơn."`) and allow correction.
- **2b · Previously registered address (explicit or silent duplicate).** When Supabase returns an existing-account error or an obfuscated zero-identity response (`identities.length === 0`), `signUp` returns a structured `existingAccount` flag without overwriting `pendingEmail`; `/register` stays open and renders an informational alert guiding the user to `"đăng nhập"` or `"đặt lại mật khẩu"` instead of redirecting to a dead-end OTP screen.
- **2c · Send fails or rate-limited.** Map transport, 5xx, `signup_disabled`, or HTTP `429` rate-limit errors through `lib/authErrors.ts` into concise Vietnamese copy and allow retry.
- **3a · Wrong code.** Keep `/verify` open and show localized Vietnamese feedback (`"Mã xác minh chưa đúng hoặc đã hết hạn. Hãy kiểm tra lại hoặc gửi mã mới."`).
- **3b · Expired code.** Offer `"Gửi lại mã xác minh"` to request a fresh code, or `"Đổi địa chỉ email"` to return to `/register` with the preserved `next` path.
- **3c · Resend.** Guard `"Gửi lại mã xác minh"` with a synchronous `useRef` lock alongside `resending` state (`"Đang gửi lại mã…"`) so rapid double-clicks cannot trigger duplicate requests or rate-limit errors; on success, display `"Đã gửi mã xác minh mới vào hộp thư của bạn."` and enforce a 60-second countdown (`"Gửi lại mã sau (60s)"`).
- **4a · Verification or activation fails.** Explain in Vietnamese that verification could not complete and allow retry without creating duplicate accounts.
- **5a · Return destination is invalid or unauthorized.** Discard the unsafe destination via `safeReturnPath` and open `/`. Do not grant the permissions of the originally attempted action.

**Postconditions:** On success, the user is signed in with a confirmed email in Learner Mode. Until OTP confirmation succeeds (`email_confirmed_at IS NULL`), `middleware.ts` treats the session as unauthenticated and blocks `/account/*` (`307` redirect to `/sign-in?next=...`).

**Special requirements:** Verify ownership of the email before granting access. Enforce code expiry, synchronous resend locking, and the 60-second cooldown timer. `/verify` resolves the target email deterministically across SSR and hydration (`?email=` query parameter → `AuthContext.pendingEmail` → `sessionStorage["tb_pending_email"]` inside `useEffect`, never falling back to a demo placeholder when live Supabase is configured, and distinguishing `cursor-not-allowed` when no email is present from `cursor-wait` while submitting). Preserve the safe relative return destination without storing passwords in URLs. Form inputs validate on blur and submit via Zod (`registerSchema`, `verifyOtpSchema`), requiring at least 8 characters with matching confirmation and accessible `PasswordInput` show/hide toggles. `AuthShell` renders the transparent `84 × 84` `/icon.svg` mark directly on the warm gold desktop brand panel without a blue square box, all provider errors localize through `lib/authErrors.ts` with zero raw English leaks, and the **Confirm signup** email is one of **3 synchronized Supabase Auth email templates** (`Confirm signup`, `Reset password`, `Change email address`) matching the minimalist left-aligned white card of the platform notification engine. The Google OAuth option sits in a stacked two-tier section below the submit action (`"Hoặc"` divider → full-width `"Tiếp tục với Google"` → centered sign-in link).

![Registration form and validation, steps 1 and 2a](../images/authentication/register.png)
![Email verification and code errors, steps 2 to 4](../images/authentication/verify.png)
![Existing-email guidance and send failure, steps 2b and 2c](../images/authentication/register_errors.png)

## UC-02 / AUTH-02 · Sign In
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Returning user (Learner, Verified Tutor, or Administrator), first-time Google user, Google as an external identity provider.

**Description:** Start an authenticated session with email and password or a Google account.

**Preconditions:** The visitor is signed out. Password sign-in requires a verified email account (`email_confirmed_at` present) with a password.

### Basic flow
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

1. The user selects the single `"Đăng nhập"` action in the shared Header or the contextual sign-in-required dialog, or opens `/sign-in` directly. The sign-in page renders inside `AuthShell` and retains an allowed relative return destination (`next`) where provided. The user enters email and password.
2. The system submits the credentials and checks password validity and email confirmation status.
3. The system starts a session, restores an authorized mode, and opens the permitted return destination or the account's authorized default destination (`/` for Learners/Tutors, see `HOME-01`; or `/admin` for Administrators per branch `3c`). The Header updates its area navigation and identity controls after session resolution.

### Alternative flows
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **1a · Forgot password.** The user selects `"Quên mật khẩu?"` beneath the password input to open `AUTH-04` (`/forgot-password`).
- **2a · Invalid credentials.** Map `invalid_credentials` (and `user_not_found`, preserving anti-enumeration) via `lib/authErrors.ts` to `"Email hoặc mật khẩu chưa đúng. Vui lòng thử lại."` and allow retry.
- **2b · Email not verified (`email_not_confirmed`).** `signIn` updates `pendingEmail` to the attempted address and returns `unverified: true`. `/sign-in` (`sign-in/page.tsx`) renders a dedicated two-line stacked error alert — `"Email của bạn chưa được xác minh."` on the first line and a bold underlined `"Nhấn vào đây để xác minh email"` link (`w-fit py-0.5` for unobstructed focus-ring clearance) on the second line routing to `/verify` with the preserved `next` path — while enforcing **mutual exclusion** that suppresses generic `serverError`, `oauthErrorMessage`, and `?reset=success` password-reset banners while active, and automatically clears the unverified alert if the user initiates `"Tiếp tục với Google"` or submits a new attempt.
- **2c · Network, rate-limit, or service unavailable.** `lib/authErrors.ts` evaluates transport/5xx failures (`status 0`, `408`, `>= 500`, `request_timeout`) and HTTP `429` rate limits ahead of credential errors — rendering `"Kết nối đang tạm gián đoạn. Vui lòng thử lại sau ít phút."` or `"Bạn thao tác quá nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại."` without falsely blaming the user's password — while keeping the entered email for retry.
- **1b · Continue with Google.** Clear any active error or unverified-email alert and open Google's OAuth consent flow (`/auth/callback`). On success, sign in to the associated identity and restore an allowed return destination; for a first-time Google user, create one confirmed account in Learner Mode.
- **1c · Google cancelled or failed.** Return to `/sign-in` with localized Vietnamese feedback (`"Đăng nhập bằng Google chưa hoàn tất hoặc phiên xác thực đã hết hạn. Vui lòng thử lại."`) and allow another attempt.
- **1d · Existing account needs confirmation.** Direct the user to verify ownership through an existing sign-in method before connecting identities, per platform identity-linking policy.
- **3a · Previously active Tutor Mode is no longer allowed.** Fall back cleanly to Learner Mode and display `"Người học"` as the active mode.
- **3b · Unsafe or unauthorized return destination.** Open the account's authorized default destination (`/` for Learners/Tutors or `/admin` for Administrators). Reject external or protocol-relative return URLs via `safeReturnPath` and keep private routes inaccessible until their permission checks succeed.
- **3c · Authenticated administrator (`«extend»` Redirect to Admin Portal).** When an account with `is_admin = true` signs in with email and password without an explicit `next` return path (or opens `/sign-in` or `/register` while already authenticated with a confirmed email and no `next` query), the system routes directly to `/admin`. The Header renders the `4`-item Admin navigation (`"Xác minh gia sư"`, `"Chọn gia sư cho lớp"`, `"Giao dịch"`, `"Tranh chấp và hoàn phí"`), omits the Learner/Tutor mode switcher and `FloatingChatDock`, and provides `"Quản trị"` (`/admin`) inside `"Tài khoản"`. Unauthenticated guests (and unconfirmed OTP sessions where `email_confirmed_at IS NULL`) requesting `/admin` or `/admin/*` are redirected `307` to `/` by `middleware.ts`. Signed-in non-admin accounts reach the page shell, where `PrivateArea` renders `"Bạn không có quyền truy cập trang này"` with a `"Về trang chủ"` link and loads zero Admin data.

**Postconditions:** On success, an authenticated session with a confirmed email exists for one account. Failed or unconfirmed attempts leave protected `/account/*` and `/admin/*` workspaces inaccessible.

**Special requirements:** Never request a Google password in TutorBridge. Keep password fields out of logs and feedback. Desktop `AuthShell` displays the unified transparent `84 × 84` `/icon.svg` mark directly on the warm gold brand panel without a blue square container. All GoTrue errors map through `lib/authErrors.ts` using strict category precedence (network/5xx → HTTP `429` rate limit → exact GoTrue codes → bounded patterns → neutral fallback, immune to substring collisions from echoed email addresses and never leaking raw English text). Edge `middleware.ts` blocks unconfirmed OTP sessions (`email_confirmed_at IS NULL`) from `/account/*` (`307` to `/sign-in?next=...`). The password field uses `PasswordInput` (suppressing browser-native duplicate reveal icons) with `"Quên mật khẩu?"` placed directly beneath it, and Google OAuth sits in a stacked two-tier section below `"Đăng nhập"` (`"Hoặc"` divider → full-width `"Tiếp tục với Google"` → centered `"Đăng ký"` link).

![Sign-in options and invalid credentials, steps 1 and 2a](../images/authentication/sign_in.png)
![Google handoff, cancellation and account confirmation, branches 1b to 1d](../images/authentication/google.png)
![Verification guidance and unavailable service, branches 2b and 2c](../images/authentication/sign_in_errors.png)

## UC-03 / AUTH-03 · Sign Out
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Signed-in user (Learner, Verified Tutor, or Administrator).

**Description:** End the current session and return to the public application.

**Preconditions:** The user has an active session.

### Basic flow
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

1. The user opens the far-right `"Tài khoản"` disclosure menu (or compact mobile account section) and selects its red `"Đăng xuất"` action.
2. The system requests session termination, clears session cookies, in-app notification state, and authenticated context, removes private in-memory drafts and selected files, revokes temporary avatar-preview URLs, closes private disclosures, and ignores late responses from the previous session.
3. The system navigates to `/` and refreshes the public Guest view.

### Alternative flows
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **2a · Unable to confirm sign-out.** Keep the error status visible (`"Chưa đăng xuất được. Vui lòng thử lại."`) and offer retry if the session is still active.
- **2b · Session already expired.** Clear stale local state and continue to `/`.
- **3a · Protected page reopened.** Withhold private content and use the shared `"Yêu cầu đăng nhập"` interaction (or middleware redirect on `/account/*` and `/admin/*`) to offer sign-in, account creation, and `"Quay lại"`.

**Postconditions:** After success or expiry, the former session no longer grants access through the current client.

![Sign-out action and retry state, steps 1 and 2a](../images/authentication/sign_out.png)
![Public page after sign-out and protected-page feedback, step 3 and branch 3a](../images/authentication/session.png)

## UC-04 / AUTH-04 · Recover Password
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Account owner, email delivery service.

**Description:** Recover access to a password-based account through an email reset link.

**Preconditions:** The user is signed out. Completion requires access to the registered inbox and a valid reset link.

### Basic flow
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

1. The user opens `/forgot-password` (`"Quên mật khẩu"`) inside `AuthShell` and enters an email address.
2. The system accepts the request and displays a neutral anti-enumeration confirmation (`"Nếu email đủ điều kiện, bạn sẽ nhận được liên kết đặt lại mật khẩu trong hộp thư."`). An eligible account receives a single-use recovery link formatted with the synchronized Supabase Auth **Reset password** template.
3. The user opens the link from the email. `/reset-password` validates the recovery session (while the global Header suppresses signed-in identity controls via `isResetPassword`) and displays the new-password form.
4. The user enters and confirms a new password (`"Mật khẩu mới"` and `"Xác nhận mật khẩu mới"`).
5. The system updates the password, terminates the temporary recovery session, and returns the user to `/sign-in?reset=success` with confirmation (`"Mật khẩu đã được cập nhật thành công! Bạn có thể đăng nhập ngay bằng mật khẩu mới."`).

### Alternative flows
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **2a · Invalid address or transient/rate-limited request.** Client schema validation catches malformed addresses on blur/submit. When `requestPasswordReset` encounters a transient failure classified by `isRetryableAuthError` in `lib/authErrors.ts` (network/offline/timeout/5xx outage or HTTP `429` rate limit), `/forgot-password` retains the email form and displays the localized Vietnamese retry alert from `mapAuthError` instead of hiding the form behind a false confirmation banner.
- **2b · Unknown (`user_not_found`) or Google-only account.** `isRetryableAuthError` returns `false`, and `/forgot-password` shows the exact same public confirmation as step 2 so account existence is never disclosed. Google users can continue with Google from `/sign-in`.
- **3a · Invalid, used, or expired link.** Explain in Vietnamese that the recovery link is invalid or expired and offer a direct action back to `/forgot-password` to request a new link.
- **4a · Weak, unchanged, or mismatched password.** Show field-level validation feedback or localized GoTrue feedback from `lib/authErrors.ts` (`"Mật khẩu mới đang trùng mật khẩu cũ. Hãy chọn mật khẩu khác."` for `same_password`, `"Mật khẩu chưa đủ mạnh hoặc quá phổ biến. Hãy chọn mật khẩu khác khó đoán hơn."` for `weak_password`).
- **5a · Save fails or recovery session expired.** Map session-expiry or update failures via `lib/authErrors.ts` (`"Phiên đặt lại mật khẩu đã hết hạn. Hãy yêu cầu liên kết mới."` or `"Chưa thể cập nhật mật khẩu. Hãy thử lại hoặc yêu cầu liên kết mới."`) and provide a safe retry or new recovery request.

**Postconditions:** On success, the new password can be used immediately at `/sign-in`. On failure, no password change is confirmed.

**Special requirements:** Reset links are single-use and expire. Public responses never disclose whether a particular account exists (`user_not_found` anti-enumeration enforced in both `lib/authErrors.ts` and `forgot-password/page.tsx`). Both `"Mật khẩu mới"` and `"Xác nhận mật khẩu mới"` provide the accessible `PasswordInput` visibility toggle without duplicate browser-native reveal icons. `AuthShell` displays the unified transparent `84 × 84` `/icon.svg` brand mark directly on the warm gold desktop panel, and the Supabase Auth **Reset password** template is synchronized alongside **Confirm signup** and **Change email address** to match the platform's minimalist left-aligned white notification card.

![Recovery request, generic confirmation and failed request, steps 1 to 2](../images/authentication/recovery.png)
![New password form, validation and expired link, steps 3 to 5](../images/authentication/reset.png)
![Password reset confirmation on Sign In, step 5](../images/authentication/reset_result.png)

## UC-05 / AUTH-05 · Switch Active Mode
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Verified tutor. A signed-in Learner without tutor approval (or with a suspended tutor profile) encounters restricted-access guidance.

**Description:** Switch between Learner Mode (`"Người học"`) and Tutor Mode (`"Gia sư"`) within the same account from the shared Header.

**Preconditions:** An active confirmed session. Selecting Tutor Mode requires active server-verified tutor approval (`verification_status = 'verified'`).

### Basic flow
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

1. The user locates the `"Người học"` / `"Gia sư"` segmented pill ahead of `NotificationBell` and `"Tài khoản"` in the shared Header, or inside the compact mobile menu.
2. The user selects the other mode. The active segment exposes `aria-pressed="true"` with a white surface, accent blue text, and the shared subtle shadow.
3. The system verifies live server authorization (`PATCH /api/account/role`, synchronizing verified `tutor_profiles` status onto `profiles.is_tutor` when needed so newly approved tutors are never blocked by stale cached client state), persists the active mode, and updates the Header's `5`-item role navigation, `"Tài khoản"` menu (`"Hồ sơ gia sư"` shown strictly in Tutor Mode and hidden in Learner Mode), and `FloatingChatDock` scope (AI assistant pinned in Learner Mode and excluded in Tutor Mode).
4. Upon confirmed server success from a manual Header `"Người học"` / `"Gia sư"` toggle, the system routes consistently to `/` so the role-adapted `HomeMarketplace` renders immediately for the selected mode without stranding the user on a role-guarded route. By contrast, selecting a cross-mode alert inside `NotificationBell` completes the automatic mode switch first and navigates directly to the notification's validated `action_href` deep link (opening `/messages` threads directly inside the bottom-right `FloatingChatDock` when outside `/messages`). The underlying account and personal profile remain the same.

### Alternative flows
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **2a · Tutor approval missing or suspended.** Keep `"Người học"` active and open an explanatory `<Dialog>` only when attempting to enter `"Gia sư"` without active verification (never when switching back to `"Người học"`). For unverified applicants, `"Chưa thể chuyển sang Gia sư"` explains that Administrators must verify the applicant's identity document (CCCD) and required credentials before Tutor Mode opens; for suspended profiles (`verification_status = 'suspended'`), `"Hồ sơ gia sư đang tạm ngưng"` displays any recorded suspension reason. Both dialogs link to `"Hồ sơ và trạng thái xác minh"` (`/verification-status`) and offer `"Quay lại"`, restoring focus when closed.
- **3a · Session expired.** Withhold private controls and use the shared sign-in-required interaction with an allowed return destination (see `AUTH-03`). The attempted switch does not take effect.
- **3b · Save fails.** Keep the previous mode, surface `"Chưa chuyển được chế độ. Vui lòng thử lại."`, and allow retry.
- **3c · Approval no longer valid.** Deny Tutor Mode and retain Learner Mode access.

**Postconditions:** On success, the same account operates in the newly authorized active mode on `/` (or at the target `NotificationBell` `action_href`). Switching modes never confers tutor approval or alters personal profile data.

![Verified tutor mode selection and Tutor destination, steps 1 to 4](../images/authentication/mode.png)
![Pending approval and failed switch, branches 2a and 3b](../images/authentication/mode_errors.png)

## UC-06 / AUTH-06 · Manage Account Details & Payout Bank Account
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Signed-in user.

**Description:** Review and update personal account details, contact information, avatar, and (for verified or suspended Tutors) payout bank account details. Account contact information is separate from sign-in credentials and tutor verification documents.

**Preconditions:** The user has an active confirmed session (`email_confirmed_at` verified by `middleware.ts` on `/account/*`).

### Basic flow
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

1. The user opens `"Tài khoản"` → `"Thông tin tài khoản"` (`/account/settings`). The read view shows a round avatar or initials fallback, display name, sign-in email (rendering `"Chưa cập nhật"` when email metadata is absent rather than a placeholder email), contact phone, applicable role labels such as `"Người học"`, `"Gia sư đã duyệt"`, or `"Quản trị viên"`, and — for accounts with a `verified` or `suspended` Tutor profile — the `"Tài khoản ngân hàng nhận hoàn phí / hoàn cọc"` management panel (`tutor_payout_accounts` for Postpaid unlocking and pending deposit/insurance refunds).
2. The user selects `"Chỉnh sửa thông tin"`. Inside the centered `1,200 px` `MainShell` workspace, the edit card shows the existing display name, contact phone, and avatar. The user may select an image, drag or zoom the crop, review its preview, and apply it before saving. The image crop changes only the local draft until saved.
3. The user selects `"Lưu"`. The control shows `"Đang lưu…"`, retains its size, and prevents duplicate submission while the system validates the values, confirms account ownership, and saves.
4. The account screen displays the updated values and a confirmation. For Tutor payout bank accounts, saving submits or updates the active `pending` record (`upsert_tutor_payout_account`) for Administrator review (`"Bị từ chối"` displays any saved rejection reason), and clicking `"Gỡ tài khoản"` opens a mandatory confirmation `<Dialog>` (`"Xác nhận gỡ tài khoản ngân hàng"`) naming the bank and last four digits (`****1234`), warning of Postpaid deactivation, and offering `"Hủy"` and `"Xác nhận gỡ"` (with non-destructive `"Hủy"` preceding destructive `"Xác nhận gỡ"` in focus order after the modal close control) before calling `deactivate_tutor_payout_account`.

### Alternative flows
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- **2a · User selects `"Hủy"` with unsaved changes.** Open `"Bỏ thay đổi chưa lưu?"` with `"Tiếp tục chỉnh sửa"` and `"Bỏ thay đổi"`. Keep editing preserves the draft. Discard restores the saved values and releases temporary file previews.
- **2b · Crop or replacement selection cancelled.** Keep the last valid draft avatar and safe form values. Closing a crop does not save the profile.
- **3a · Invalid value or avatar file.** Show a field-specific error and keep safe input. Enforce the PNG/JPEG upload limit of `10 MB` (matching Supabase `avatars` bucket policy); reject unsupported, oversized, or unreadable images before applying a crop.
- **3b · Storage or save request fails.** Keep the previous saved values and let the user retry.
- **3c · Session expired or unconfirmed.** Edge `middleware.ts` redirects unauthenticated or unconfirmed OTP requests (`email_confirmed_at IS NULL`) on `/account/*` (`307` to `/sign-in?next=...`); if a session expires client-side, `PrivateArea` withholds private information, clears session-scoped drafts and previews, and presents `SignInRequired`.

**Postconditions:** On success, only the user's own profile or payout record changes. Previously saved values remain intact after cancellation or failure.

**Special requirements:** Protect private contact details. Keep the sign-in email read-only in this personal-details flow (any credential-level email update through Supabase Auth uses the synchronized **Change email address** email template). Show an avatar fallback for missing or failed images. Crop dialogs use the shared overlay and support keyboard zoom/move controls alongside dragging. Validate fields on blur and submit, retain safe values after validation errors, and use a linked error summary for long forms. Avatar uploads accept PNG and JPEG up to `10 MB`, offering client-side cropping before saving. When a response is lost after saving, check the recorded account state before offering another save. Format displayed dates and times according to the shared rules.

![Account settings and edit form, steps 1 to 2](../images/authentication/account.png)
![Avatar crop with zoom and keyboard-adjustable position controls, step 2](../images/authentication/avatar_crop.png)
![Invalid input, unsaved changes and failed save, branches 2a through 3b](../images/authentication/account_errors.png)
![Account after save, step 4](../images/authentication/account_saved.png)

## Review before PA5 baseline synchronization
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- Reconciled with the finalized PA5 Subsystem 1 implementation in `src/frontend/` and aligned with [Shared UI/UX Guidelines](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md) and [Use-Case Model](use_case_model.md).
- Updated `UC-26` (`HOME-01`) and shared navigation to reflect the finalized PA5 homepage and header architecture: compact `58–60 px` full-width Header (`44 px` mobile/compact touch targets), `navigation.ts` `3`-item Guest / `5`-item Learner / `5`-item Verified Tutor / `4`-item Admin menus (relocating messaging and AI assistant entry to the bottom-right `FloatingChatDock`, hiding `"Hồ sơ gia sư"` inside `"Tài khoản"` in Learner Mode), `NotificationBell`, and the session-gated (`loading` | `discovery` | `tutor` | `admin`) `HomeMarketplace.tsx` without any Trust Bar or 2-tab preview switcher (Guest/Learner warm gold Hero + sticky `240 px` `n/6` `"Gia sư tiêu biểu"` `3:4` portrait rail + live 6-filter 2-column `PublicTutorDirectory` at `10`/page; Tutor Hero + embedded 5-filter `PublicClassBoard` at `12`/page via `list_public_classes` RPC with 4-week monthly income preview; Admin zero-fetch welcome banner).
- Synchronized PA5 authentication polish across `UC-01`–`UC-06` (`AUTH-01`–`AUTH-06`): unified transparent `84 × 84` `/icon.svg` brand mark directly on the warm gold desktop `AuthShell` panel without a blue container box; centralized strict-precedence Vietnamese GoTrue error localization in `lib/authErrors.ts` (`mapAuthError`, `isRetryableAuthError`, zero raw English leaks, anti-enumeration on `user_not_found`, silent-duplicate signup detection, hydration-safe `/verify` email resolution + synchronous resend lock); mutually exclusive two-line unverified-email alert isolation on `/sign-in`; `middleware.ts` `email_confirmed_at` guard blocking unconfirmed OTP sessions on `/account/*` and `/admin/*` (`PrivateArea` rendering `"Bạn không có quyền truy cập trang này"` for signed-in non-admins); manual Header `"Người học / Gia sư"` switches routing consistently to `/` while `NotificationBell` preserves direct `action_href` deep-linking; `tutor_payout_accounts` self-service management + `<Dialog>` removal confirmation on `/account/settings` (`verified` and `suspended` tutors), `"Chưa cập nhật"` email fallback, `PasswordInput` visibility toggles, stacked 2-tier Google OAuth layout, `10 MB` avatar upload limit, and **3 synchronized Supabase Auth email templates** (**Confirm signup** 6-digit OTP `{{ .Token }}`, **Reset password**, **Change email address**).
- Removed all mock/demo privilege escalation code to enforce true role-based access control.
- Confirmed module destinations with teammate owners: `/admin`, `/applications`, `/bookings`, `/requests`, `/classes`, `/tutors`, `/tutors/schedule`, `/messages` (plus bottom-right `FloatingChatDock`), `/transactions`, `/tutor/profile`, `/verification-status`, `/account/settings`.
- Maintained validated relative return-destination contract (`/sign-in?next=...`, `/register?next=...`) preventing open redirects or auth loops.
- Verified visual fidelity and responsive behavior at `390`, `768`, `1,024`, and `1,440 px` with self-hosted **Inter** typography (`next/font/google`) and shared design tokens (offline prototypes retain bundled `Bridge Sans`).
- Validated TypeScript types (`npx tsc --noEmit`), automated Vitest suites (`AuthFlows.test.tsx`, `authErrors.test.ts`, `middleware.test.tsx`, `PrivateArea.test.tsx`, `AuthContext.dedupe.test.tsx`, `PasswordInput.test.tsx`, `Header.test.tsx`, `NotificationBell.test.tsx`, and `HomePage.test.tsx`), and production build (`npm run build`) passing with zero errors.

## Current screen behavior
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

After session resolution on `/`, Guests and Learners view the illustrated warm gold discovery Hero alongside the sticky desktop `240 px` `"Gia sư tiêu biểu"` (`n/6`) `3:4` portrait rail and live 6-filter tutor directory (`10` cards/page), Verified Tutors in Tutor Mode view the Tutor Hero above the embedded 5-filter class board (`12` cards/page with 4-week monthly income estimates and no duplicate `"Bảng tin lớp"` heading), and Administrators view the operational welcome banner with zero public listing fetches. Sign-in and registration render the transparent `84 × 84` `/icon.svg` mark directly on the warm gold `AuthShell` panel, translate every GoTrue error into concise Vietnamese via `lib/authErrors.ts`, isolate unverified-email guidance on `/sign-in` into a mutually exclusive two-line alert (`"Email của bạn chưa được xác minh."` + `"Nhấn vào đây để xác minh email"`), and block unconfirmed OTP sessions (`email_confirmed_at IS NULL`) from `/account/*` via `middleware.ts`. Manual `"Người học / Gia sư"` header switches route cleanly to `/`, `NotificationBell` cross-mode clicks preserve direct `action_href` navigation, long account details wrap cleanly on narrow screens, and `/admin/*` displays `"Bạn không có quyền truy cập trang này"` for signed-in non-admin accounts while redirecting unauthenticated guests to `/` (`307`).
