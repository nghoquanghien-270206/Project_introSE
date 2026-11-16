# TutorBridge UI/UX Standards
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Apply these standards when building public pages and the Learner, Tutor, and Admin areas. Use the shared layout and components for every new screen. Follow the feature's approved use case for business rules, permissions, and status transitions.

## 1. Layout

- Use a shared header above a centered content area. On desktop, place the TutorBridge logo on the left, area navigation in the center, and role and account controls on the right. On mobile, keep the logo visible and collapse navigation into a labeled menu.
- Use a maximum content width of **1,200 px** and a maximum form width of **720 px**. Use horizontal gutters of **24 px on desktop** and **16 px on mobile**. Define these values in the shared layout.
- Give each page one clear title. Show a back link or breadcrumb when it helps users return to the parent page. Put status and decision-critical information near the action they affect.
- Stack content in reading order on mobile. Keep labels, actions, and keyboard focus visible, including on pages with a fixed header or action bar.

- Use these viewport ranges. Mobile is below 768 px, tablet is 768 px to below 1,024 px, and desktop starts at 1,024 px.
- Give standalone buttons and controls on mobile a touch target of at least 44 × 44 CSS px.
- On narrow screens, use a horizontally scrollable table when users need to compare columns, such as amounts and statuses in an Admin payment queue. Use stacked cards when users act on individual records, such as upcoming lessons. Keep field labels, status, and primary actions available in either layout.

| Page type | Required structure |
|---|---|
| Discovery | Page title or short introduction, one primary discovery action, then supporting content. |
| List or search | Title and optional create action, filters, applied filters, then results. Use cards for quick scanning and tables for comparing consistent fields. |
| Details | Title and status, key information, available actions, then secondary information or history. |
| Form | Title, labeled fields in logical groups, and submit or save actions at the end. Use a dedicated page for longer or multi-step tasks. |
| Admin queue | Area navigation, filters, and records with plain-text status. Open a detail view for decisions and provide a clear way back to the queue. |

## 2. Navigation and Access

| Area | Main navigation |
|---|---|
| Public | **Trang chủ**, **Tìm gia sư**, **Bảng tin lớp**. Place **Đăng nhập** in the header. Show only public listings and profile fields. |
| Learner | **Tìm gia sư**, **Yêu cầu học của tôi**, **Lịch học**, **Tin nhắn**. |
| Tutor | **Bảng tin lớp**, **Ứng tuyển của tôi**, **Lịch học**, **Tin nhắn**, **Giao dịch**. Place **Hồ sơ gia sư** under **Tài khoản**. |
| Admin | **Xác minh gia sư**, **Giao dịch**, **Tranh chấp và hoàn phí**. Require Admin permissions. |

- Place the **Người học / Gia sư** switch next to **Tài khoản** on desktop and in the account area on mobile. Enable Tutor Mode after verification. Applicants can still open their tutor profile and check verification status from **Tài khoản**.
- For guests or expired sessions, show a sign-in prompt. If an eligible user is in the wrong mode, offer to switch modes. If the account lacks permission, show **Bạn không có quyền truy cập trang này** and link to an accessible page. Keep restricted records and actions out of the page.
- Keep navigation labels and the locations of Account, Notifications, and Help consistent where they apply. Show the current Learner or Tutor role separately from the active page. Mark the active page visually and use `aria-current="page"` on its link.
- Use links for navigation and buttons for actions. Give pages opened from a notification or needed later a direct route. Show current data and actions allowed for the signed-in user.
- When a user returns from a detail page, restore the list's filters, sort order, and scroll position when available. Show applied filters above results, with controls to remove each filter or clear all filters.
- Use dialogs for short actions or confirmations. Move focus into the dialog, keep Tab navigation inside, and support a close button and Escape. Restore focus to the trigger or the next logical element. Confirm before discarding unsaved changes that would otherwise be lost.

## 3. Shared Components

Reuse shared components and define design tokens for color, type, spacing, and border radius in the frontend theme.

- Use semantic colors for primary actions, secondary actions, success, warning, and destructive actions. Pair status colors with text.
- Use a 4 px spacing grid. Use 16 px for body text, 14 px for secondary text, and 20 px for section headings. Use 24 px for page titles below desktop widths and 32 px on desktop. Use a minimum text contrast ratio of 4.5:1 for normal text and 3:1 for large text.
- Use one shared icon library. Use 20 px as the default inline icon size. Show initials or a default avatar when a profile image is missing or fails to load.
- Keep user-facing copy in clear Vietnamese. Use `Lưu`, `Hủy`, `Xóa`, `Gửi`, and `Xác nhận` consistently for the corresponding actions.
- Give every keyboard-operable control a visible focus indicator. Use text labels for statuses alongside any color or icon.

| Component | Implementation rule |
|---|---|
| Buttons and links | Use one primary button per action group for the main outcome, such as **Lưu hồ sơ**. Use a secondary button for **Quay lại**, **Sửa**, or **Giữ lịch**. Give icon-only controls an accessible name. |
| Forms and uploads | Use visible labels and explain required formats or file limits where needed. Place a specific error next to its field and associate the message with the field. Retain values that are safe to keep. For long forms with several errors, focus an error summary linked to the affected fields. Show selected file names and upload progress when available. |
| Cards, tables, and badges | Keep the same field order for items of the same type. Use text for status and keep its wording consistent across lists, details, and notifications. |
| Review and confirmation | Before important submissions or payment confirmations, summarize what the user is about to confirm and allow edits where applicable. Require confirmation before canceling a trial lesson, permanently deleting a record, or discarding unsaved changes. For trial cancellation, show the lesson date and time. Offer **Giữ lịch** and **Hủy lịch học thử** and place initial keyboard focus on **Giữ lịch**. |
| Alerts and toasts | Keep feedback that requires attention or follow-up visible on the page. Use a toast for short confirmations and update the affected content on the page. Announce relevant status changes to assistive technology. |
| AI-assisted controls | Let users review and edit AI suggestions before applying them. Keep manual search and editing available when AI is unavailable. |

## 4. Vietnamese Formatting and Interface States

Use `DD/MM/YYYY` for dates and 24-hour `HH:mm` for times. Display times in `Asia/Ho_Chi_Minh` (UTC+7) by default. Show the time zone where it matters for a decision or appointment. Format Vietnamese đồng with a period as the thousands separator and the `₫` symbol. Show the billing unit where applicable.

| Value | Example |
|---|---|
| Date | `21/11/2026` |
| Time | `19:30` |
| Appointment with time zone | `21/11/2026 · 19:30 (UTC+7)` |
| Amount or rate | `250.000 ₫` or `250.000 ₫/buổi` |

Implement the states that apply to each screen. Use readable text as well as visual cues. Show the latest status and only the data and actions the user is authorized to access.

| State | Required response |
|---|---|
| Ready | Show the current data and available actions. |
| Loading | Show **Đang tải yêu cầu…** and a loading indicator in the affected area. Keep the page structure visible. |
| Submitting | Show **Đang gửi…** on the submit button. Prevent duplicate submissions while processing. |
| Empty | Show **Bạn chưa có yêu cầu nào**. Offer **Tạo yêu cầu** where permitted. |
| No matching results | Keep the filters visible and offer a way to remove or clear them. |
| Validation error | Identify the affected field and explain how to fix it. |
| Request failed or data changed | Explain what did not complete. Show **Không tải được yêu cầu** and **Thử lại** for a retryable load failure. Reload the current state when the data has changed. |
| Session expired or access restricted | Explain the next action, such as signing in again or returning to an accessible page. |
| Success | Confirm the completed action and update the affected data. For example, show **Đã lưu hồ sơ** alongside the updated profile. Provide access to details or a receipt where applicable. |
| Pending review or confirmation | Show the recorded submission and the next actor. For verification, show **Đã gửi hồ sơ · Chờ xét duyệt**, identify the reviewer, and link to **Trạng thái xác minh**. Keep pending status visible after loading has completed. |
