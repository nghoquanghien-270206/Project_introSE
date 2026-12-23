# TutorBridge UI/UX Standards
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Apply these standards to public, authentication, Learner, Tutor and Admin screens. This document defines the shared presentation and interaction contract. Feature use cases remain authoritative for business rules, permissions and status transitions. A feature must not introduce its own visual system or redefine a shared interaction. Shared rules cover typography, color, spacing, header/navigation, reusable controls and feedback/accessibility behavior. Feature owners choose their inner page composition, illustrations and arrangement of content within those rules. Example Auth, Form and Admin screens are optional interaction demonstrations, not mandatory feature designs or substitutes for their approved UCs; fields, OTP flows and business decisions remain with their owners.

The canonical shared interaction and visual reference is [the shared UI/UX prototype](prototype-shared-ui-ux.html). Start with [its reviewer guide and coverage map](shared-ui/README.md). The original `prototype-san-hoc-tap-chi-hoc-duong.html` remains a historical layout/business-flow reference; authentication and feature prototypes must adopt the new shared foundation when migrated. Existing feature prototypes are not silently redefined by this document. The rules below are implementation requirements, not a claim that the current frontend already meets them. Implementing code, changing prototypes and migrating existing screens are separate work items.

## 1. Shared Font and Typography
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Use **Inter** (`latin` and `vietnamese` subsets, loaded via `next/font/google` in the root layout so Next.js self-hosts the font files at build time with zero third-party runtime font latency) throughout the web application. Historical standalone single-file HTML prototypes may retain their embedded **Bridge Sans** (`DejaVu Sans`) subset for offline portability.
- Load the family once in the root layout. Define one family token, `--font-ui`, and map Tailwind `font-sans` to it. Use the stack `var(--font-inter), "Inter", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`. Headings, body text, navigation, buttons, inputs, selects, textareas, tables, dialogs and toasts inherit this family.
- Do not mix page-specific Roboto, serif headings, or unrelated decorative fonts with the shared family. Intentional brand artwork and provider logos are assets, not exceptions for page text.
- Use genuine bundled weights **400** (regular), **500** (medium), **600** (semibold), **700** (bold), and **800** (extrabold) without flattening `font-medium` or `font-semibold` to 700. Do not introduce arbitrary non-standard weights.

| Text role | Size | Weight | Line height |
|---|---|---|---|
| Body and field values | 16 px | 400 | 1.5 |
| Labels, buttons, navigation and secondary text | 14 px | 700 for labels/actions; 400 for supporting text | 1.5 |
| Nonessential metadata | 12 px minimum | 400 | 1.5 |
| Section heading | 20 px | 700 | 1.4 |
| Page title below desktop | 24 px | 700 | 1.25 |
| Page title on desktop | 32 px | 700 | 1.25 |

- Use tabular figures for amounts. The inherited desktop body is 15 px at 1.48 line height; use the 16 px target for reading and forms. Compact page titles use 20–24 px and dialog titles 18 px.
- Give each page one primary heading. Labels, errors, prices, statuses and required instructions must not use the metadata size to fit more content on screen. Status badges and multi-step progress labels remain at least **14 px** on desktop and mobile.
- Vietnamese accents, `Đ`, `đ` and `₫` must render correctly at all declared weights. Verify the actual loaded font, not just the CSS family name. Keep normal text contrast at least 4.5:1 and large text contrast at least 3:1.


**Visual reference**

![Typography, real Regular/Bold weights and Vietnamese glyphs; desktop 1,440 px.](../images/shared-ui-ux/10-typography.png)

## 2. Header Position and Action Order
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Desktop header order is **logo on the left → area navigation in the center → identity controls on the right**. The right edge is the edge of the shared 1,200 px container after its gutter, not the browser window edge.
- For a guest, **Đăng nhập** occupies the far-right identity position. Use one sign-in action there; account creation remains available in the authentication content and sign-in-required dialog. Do not put the sign-in/sign-up segmented selector in the global header.
- For a signed-in Learner or Tutor, replace that guest position with **Người học / Gia sư**, followed by **Tài khoản** at the far right. Do not show the guest sign-in action at the same time.
- Put avatar/display name, account settings and **Đăng xuất** inside the account menu. Do not add a separate sign-out icon after the far-right account control. Keep the fixed **Tài khoản** trigger label fully visible alongside its avatar and chevron. Only a long personal display name may truncate; make the full name available inside the menu. Use compact navigation if the complete header no longer fits.
- The logo always opens the website home page. For an Admin, keep the account menu at the far right without a **Trang chủ / Quản trị** toggle or Learner/Tutor mode switch. Provide **Quản trị** inside the Admin account menu to enter or return to the Admin area; navigating home preserves the account and its permissions. Do not add a second global header.
- Where Notifications or Help are implemented, place them consistently before the identity controls. Do not add nonfunctional placeholders solely to fill this position.
- Use a sticky header with a minimum row height of 58 px in both modes. Allow growth at larger text sizes and leave focused controls and anchors visible.
- Use the blue bridge-and-book **B** from `/icon.svg` in the browser tab, beside the TutorBridge name, and directly on the warm gold desktop `AuthShell` brand panel without a container box. Keep its transparent background and original proportions. The wordmark names the home link, so the adjacent image has empty alternative text. The decorative desk illustration shows the lamp turned toward the books and handwritten **Knowledge** on the notebook.

```text
Guest:           [Logo]       [Public navigation]        [Đăng nhập]
Learner / Tutor: [Logo]       [Role navigation]          [Người học | Gia sư] [Tài khoản]
Admin area:      [Logo]       [Admin navigation]                             [Tài khoản]
```


**Visual reference**

![Guest desktop: sign-in at the far-right identity position.](../images/shared-ui-ux/01-header-guest-desktop.png)

![Signed-in Learner: mode switch followed by the far-right account control.](../images/shared-ui-ux/03-header-learner.png)

## 3. Header States and Navigation
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

| Account state | Identity controls and behavior |
|---|---|
| Session loading | Preserve the identity area's space with a loading placeholder. Do not briefly show sign-in, Admin actions, notification bells, or a different role before resolving the session. |
| Guest | Show the far-right **Đăng nhập** action; hide account, notification bell, and role controls. |
| Signed-in Learner or unverified applicant | Show **Người học** as the active mode, the **In-App Notification Bell**, and the account menu. Attempting to enter Tutor Mode explains the verification requirement and links to application/status; it does not switch the mode. |
| Verified Tutor | Show the mode switch, the **In-App Notification Bell**, and the account menu; identify the active mode explicitly. Switching mode preserves the same account. |
| Admin | Show the **In-App Notification Bell** and account menu without a mode/area toggle; its **Quản trị** link opens the Admin area. Verify Admin permission independently of the visible controls. |
| Expired session | Withhold private records, notifications, and actions. Explain the expiry and offer sign-in using section 9; do not leave stale account controls appearing usable. |

**Shared In-App Notification Bell (`NotificationBell`)**

- **Placement & Visibility:** Hidden for `Guest` and `Expired session`, and covered by the session-loading placeholder until auth resolves. For all authenticated states, render the bell control inside `[data-identity]` immediately before the **Tài khoản** trigger on desktop, and render it directly on the compact/mobile header bar beside the **Menu** trigger (with its mobile disclosure panel rendered as a direct child of `<header>` below `.header-row` so compact-row clipping never cuts off notifications).
- **Touch Target, Badge & Keyboard Contract:** Minimum `44 × 44 px` trigger button with a `3 px` `--focus-ring`, accessible label (`Thông báo (N chưa đọc)` when unread items exist), and unread badge (`1`–`9`, `9+`). Opening the bell disclosure closes any open **Tài khoản** or **Menu** disclosure (and vice versa). Pressing `Escape` closes the disclosure and restores focus to the active bell trigger.
- **Content, Role Separation & Cross-Mode Navigation:** Display a Vietnamese title, concise summary (never exposing raw backend enum codes, template keys, or Tutor brokerage fees/deposits to Learner accounts), role context badge (**Người học**, **Gia sư**, **Quản trị**, or **Tài khoản**), timestamp, unread indicator, and **Đánh dấu tất cả đã đọc**. When a verified dual-role user selects a notification targeting their other permitted mode, switch mode automatically before navigating to the target route. Provide all four boundary states (loading, empty, recoverable error with **Thử lại**, and bounded scrollable list) and clear all notification state immediately upon sign-out or account change.

| Area | Main navigation |
|---|---|
| Public (Guest) | **Trang chủ** (`/`), **Tìm gia sư** (`/tutors`), **Bảng tin lớp** (`/classes`). Only published fields are public; the illustrated hero precedes tutor filters, featured portraits and results on `/`, paired with the bottom-right AI discovery launcher inside the **Floating Chat Dock** (`💬 Chat`). |
| Learner | **Trang chủ** (`/`), **Tìm gia sư** (`/tutors`), **Bảng tin lớp** (`/classes`), **Yêu cầu học của tôi** (`/requests`), **Lịch học** (`/bookings`). Direct messaging opens from the bottom-right Shopee-style **Floating Chat Dock** (`💬 Chat` — pinning **Trợ lý AI TutorBridge** first above `UC-20` class threads and a **Hỗ trợ từ Quản trị viên** `/support/new` shortcut, with optional full-page `/messages` view) rather than cluttering the top Header; the Account dropdown hides **Hồ sơ gia sư** in Learner Mode while retaining **Thông tin tài khoản** and **Trạng thái xác minh**. |
| Tutor | **Trang chủ** (`/`), **Bảng tin lớp** (`/classes`), **Ứng tuyển của tôi** (`/applications`), **Lịch dạy** (`/tutors/schedule`), **Giao dịch** (`/transactions`). Show **Hồ sơ gia sư** under **Tài khoản** strictly in Tutor Mode; the bottom-right **Floating Chat Dock** (`💬 Chat`) omits the Learner AI assistant and shows only `UC-20` class threads plus the **Hỗ trợ từ Quản trị viên** (`/support/new`) shortcut (with `/messages` as optional full-page fallback). |
| Admin | **Xác minh gia sư**, **Chọn gia sư cho lớp**, **Giao dịch**, **Tranh chấp và hoàn phí**. Require Admin permissions; the brand logo always links to `/` where Administrators stay on a clean banner-only landing view, and the **Floating Chat Dock** is completely hidden (`NFR-11`). |

### Chat controls

Show a small circular options button inside the conversation row on hover, keyboard focus or while the menu is open. Keep it visible on touch devices. A pin and a crossed-out bell indicate the participant’s preferences independently of the unread count.

- In the floating panel and on `/messages`, **Enter** sends once, **Shift+Enter** adds a line break, and Enter during input-method composition does not send. Keep a visible submit button. Use the same rounded, auto-growing composer and circular Send button in AI chat, the class dock and `/messages`.
- Show the count of incoming unread **messages**, not classes, at the top right of the launcher. Each conversation shows its own count. Omit zero badges and expose the count in the accessible name. A Bell alert and an unread chat message are different states.
- In the signed-in inbox, use a narrow list and a wider transcript or empty prompt on desktop. On mobile, switch between the list and the active conversation with a visible back action. Keep the guest's direct AI entry and authorized class deep links.
- Anchor the ellipsis menu next to its row without reflow. Keep explicit Vietnamese labels for unread, pin, mute and personal deletion. Close on outside interaction or Escape, returning focus on Escape; keep the popover inside the viewport.
- The active conversation header shows only the participant name and a small chevron. The separate popup has a **Tắt thông báo** switch and **Xem hồ sơ**. The latter opens an eligible public tutor page or a separate participant-only identity view; never expose private account details in the header, popup or identity view.
- Render safe Markdown for both sides of class and AI conversations. Preserve line breaks, wrap long text and keep code within the bubble. Disallow raw HTML, embedded images and unsafe link schemes. Keep verified profile actions distinct from message links.

See [UC-20](../use_cases/direct_messaging_specifications.md#inbox-and-participant-controls) for the exact effect of each participant action.

### Role navigation

- Schedule navigation labels must reflect the active role: use **Lịch học** in Learner mode and **Lịch dạy** in Tutor mode. Any secondary link inside Tutor screens that opens the teaching calendar must use consistent Tutor terminology (for example, **Xem lịch dạy**) instead of reusing **Lịch học** (note: **Hồ sơ gia sư** omits a duplicate schedule link and relies directly on the **Lịch dạy** header tab).
- When switching modes manually via the header **Người học / Gia sư** toggle, guard against duplicate clicks and stale session/unmount responses, verify Tutor eligibility authoritatively with the server (opening the suspension or verification restriction dialog when blocked), and upon confirmed success always route to `/` so the user lands directly on their role-tailored homepage (tutor discovery for learners and the class board for tutors). Clicking an item in the **In-App Notification Bell** preserves its separate cross-mode deep-link contract: switch mode automatically when needed and navigate directly to `action_href` without overriding it with `/`.
- Applicants can open their application and verification status from the account menu without having Tutor Mode enabled. Private teaching actions require the role and permissions stated by the approved feature use case.
- The shared navigation configuration owns labels, destinations, visibility and active-state matching. Features must reuse it rather than copy a header or invent another path for the same screen.
- Mark the active link visually and with `aria-current="page"` by its actual destination, not a shared page renderer or a loosely matched URL. Account settings and verification status are separate destinations from public Tutor profiles and Learner requests; leave unrelated main navigation unselected. Use links for navigation and buttons for actions. Provide direct routes for notification destinations and pages needed later. On cross-role shared detail views (such as support ticket details), route the top back link dynamically to the active user's owning workspace (**Bảo hiểm & tranh chấp** for Admin, **Chi tiết giao dịch** / **Giao dịch** for Verified Tutor in Tutor Mode, and **Lịch học** for Learner Mode) instead of hardcoding a Learner-only route.
- On sign-out or a change of account, clear private in-memory form drafts, selected files, submission/decision states and account details; revoke temporary file-preview URLs and close private previews. Ignore late responses from the previous session. Preserving a draft across accounts is not a shared default; durable drafts follow the owning feature and authenticated account.
- Preserve filters, sorting and list scroll position when returning from details. Display applied filters and provide individual removal and clear-all controls.


**Visual reference**

![Session loading: identity placeholder and no private form.](../images/shared-ui-ux/02-session-loading.png)

![Unverified applicant: Learner mode and account access.](../images/shared-ui-ux/04-header-applicant.png)

![Verified Tutor: active Tutor mode and shared navigation.](../images/shared-ui-ux/05-header-tutor.png)

![Admin: one shared header and far-right account control without an area toggle.](../images/shared-ui-ux/06-header-admin.png)

![Account menu separates account information from Tutor profile and verification destinations.](../images/shared-ui-ux/31-account-menu.png)

![Private account information has its own destination and does not select an unrelated main navigation item.](../images/shared-ui-ux/32-account-info.png)

## 4. Layout Ownership and Page Structure
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- The root layout owns the document, Auth provider, shared Header, outer content container and Footer. A page must not recreate these elements, introduce a nested `<main>`, or apply a second set of outer gutters.
- Keep the global header full width and use the shared centered marketplace container. After authentication resolves, guests and learners see the illustrated desk hero and a single scrolling directory. On desktop, a 240 px rail of up to six portraits stays beside the six filters and two-column results as the page scrolls. Short screens use normal page scrolling. On narrow screens, the portraits wrap below the filters. Each link shows the entire 3:4 registration portrait or framed initials and exposes the tutor name. The featured heading shows **n/6** portraits, independent of search results. With an applied search or filter, **Gia sư phù hợp** shows the matching total separately after a successful response. Loading and errors never imply zero matches. Keep one **Đặt lại bộ lọc** action at the right of the applied criteria row. It clears the draft, filters and pagination, preserves unrelated URL parameters and returns focus to search. With no matches, **Điều chỉnh bộ lọc** returns to search without clearing anything. Tutor mode displays class cards directly below the raised panel. Changing any of the five class filters updates the cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header. Admin sees the banner without public listing requests.
- Admin and Auth may have dedicated inner layouts, but these must reuse the shared font, tokens and header contract. A wider Admin canvas or a standalone Auth shell requires a documented shared-layout exception; do not silently introduce a 1,280 px page container.
- Put status and decision-critical information near the relevant action. Place a back link or breadcrumb above the page title where needed.

| Page type | Illustrative inner content; composition remains with the feature owner |
|---|---|
| Discovery | Page title or introduction, one primary discovery action, then supporting content. |
| List/search | Title and optional create action, filters, applied filters, then results. Use cards for individual actions and tables for comparisons. On Tutor **Giao dịch**, display the **Giao dịch** title and **Làm mới** action directly above category tabs, search/filter controls, and list items without a top descriptive paragraph or four-card summary metric/skeleton grid. |
| Details | Title and status, key information, available actions, then secondary details/history. |
| Form | Title, labeled fields in logical groups, then form actions. Long tasks use a dedicated multi-step page. |
| Admin queue | Shared area navigation keeps **Giao dịch** (screen title **Quản trị giao dịch**) and **Tranh chấp và hoàn phí** (screen title **Bảo hiểm & tranh chấp**). Each screen shows only its matching page title alongside **Làm mới dữ liệu**—omitting an umbrella eyebrow line, shared multi-purpose description, and duplicate two-tab bar below the header without leaving empty spacing—followed directly by that screen's sub-tabs (such as **Danh sách dòng tiền & nghĩa vụ** and **Tài khoản nhận hoàn của gia sư** on **Giao dịch**), filters, and records with plain-text status. |


**Visual reference**

![Detail layout: shared gutters, breadcrumb, title and supporting panels.](../images/shared-ui-ux/13-detail-layout.png)

## 5. Design Tokens
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Define the values once as shared CSS tokens in `src/frontend/src/app/globals.css`, with Tailwind aliases in `src/frontend/tailwind.config.ts`. Components consume the tokens. Feature pages must not override root tokens or use slightly different literal colors, radii or shadows. Brand/provider artwork and approved data visualizations may use documented asset-specific colors.

| Token | Value | Purpose |
|---|---|---|
| `--paper` | `#fbf4e8` | Application background |
| `--surface` | `#ffffff` | Cards, menus, form surfaces |
| `--warm` / `--orbit` | `#f2dea0` / `#ebcf80` | Shared hero and decorative background |
| `--gold-line` | `#d5bf87` | Brand/decorative borders |
| `--ink` / `--muted` | `#1d2943` / `#46526a` | Primary/secondary text |
| `--accent` / `--accent-hover` | `#214aa5` / `#16387d` | Primary actions and hover |
| `--line` / `--soft` | `#d4dbe8` / `#edf0f8` | Neutral borders and subtle backgrounds |
| `--error` / `--error-bg` / `--error-line` | `#8a242b` / `#fff0ef` / `#edc6c2` | Errors and destructive feedback |
| `--success` / `--success-bg` / `--success-line` | `#21573f` / `#e9f5ed` / `#bbdecb` | Successful recorded actions and assigned classes (**Đã giao lớp**) |
| `--info` / `--info-bg` / `--info-line` | `#1d4ed8` / `#ebf3ff` / `#bfd7ff` | Active open recruitment status pills (**Đang tuyển**, visually distinct from green `--success` **Đã giao lớp**) |
| `--warning` / `--warning-bg` / `--warning-line` | `#805400` / `#fff7dc` / `#e8c76e` | Attention or pending follow-up |
| `--space-unit` | `4px` | Spacing grid; use multiples such as 8, 12, 16, 24 and 32 px |
| `--hero-gold` / `--market` | `#f8df91` / `#f6f8fc` | Discovery banner and listing background |
| `--radius-control` / `--radius-card` / `--radius-dialog` / `--radius-pill` | `10px` / `18px` / `24px` / `999px` | Controls, panels, dialogs and segmented/pill controls |
| `--shadow-search` | `0 12px 32px #18376812` | Marketplace search panel |
| `--shadow-panel` | `0 4px 16px #1930520b` | Raised panel |
| `--shadow-overlay` | `0 12px 32px #1d294326` | Menus and dialogs |
| `--focus-ring` | `0 0 0 3px #214aa559` | Visible keyboard focus; retain a contrasting outline |
| `--motion-fast` / `--motion-base` / `--motion-slow` | `150ms` / `200ms` / `280ms` | Micro-interaction durations (hover/press, enter/exit, progress transitions) |
| `--motion-micro` / `--motion-panel` | `160ms` / `240ms` | Button feedback, listboxes and alerts / panels and shared dialogs |
| `--ease-standard` | `cubic-bezier(0.22, 1, 0.36, 1)` | Shared deceleration easing curve for subtle UI motion |

Use a 3 px blue focus outline with a 2 px offset, independent of shadows. Keep status labels at least 14 px bold, with 4 × 12 px badge padding in lists and 2 × 10 px in class details. Check pauses before generic closure. Keep the admin label **Đã hủy lượt · Tạm dừng tuyển** distinct from a closed class.

| Recruitment state | Vietnamese label | Token |
| --- | --- | --- |
| Open | Đang tuyển | `--info` |
| Paused | Đang tạm dừng tuyển | `--warning` |
| Assignment confirmed | Đã giao lớp | `--success` |
| Closed without a pause | Đã đóng | Neutral border and text |

Color alone must not encode status. Use text and, where useful, an icon. Verify contrast for each actual foreground/background pairing, including disabled and warning variants.


**Visual reference**

![Shared color, spacing and surface reference board.](../images/shared-ui-ux/11-design-tokens.png)

## 6. Shared Component Contract
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Below 768 px, the desk illustration sits alongside the title and the supporting sentence spans the row below. The heading scales from 1.625 to 2.25 rem. Use **Tìm theo tên, mã số gia sư, trường học** as the muted hint on `/` and `/tutors`. Below 20 rem of field width, wrap the same text above the input. Keep entered text at full contrast. Let long filter values wrap without losing native selection, keyboard controls or visible focus. Below 16 rem in the hero, give the title the full row and hide the decorative desk. Desktop discovery keeps the larger illustration and a raised search panel. The desktop title scales from 2 to 4 rem, capped at 3 rem for tutors. For selection and transaction tabs, Left, Right, Home and End move focus. Enter or Space activates the focused tab and requests its data. The selected tab labels the results panel.

Shared buttons and main cards use 18 px corners, except for the 12 px corners on desktop tutor discovery panels. Use 8 px gaps in controls, 16 px card padding and 24 px section gaps. Profile panels use a 1 px neutral border on all sides. Blue identifies actions, links and focus, not a decorative top edge. Keep status pills distinct. Guest and learner discovery place the illustrated desk above the filters on small screens. When the viewport is at least 1024 px wide and the directory has 58 rem of space, use a 240 px white rail with a blue star heading and a two-column grid of up to three rows. The rail sticks 76 px from the top at viewport heights of 620 px or more and stops at the end of the directory. Otherwise it scrolls with the page. On narrower layouts, wrap the links below search. Use the full 3:4 registration portrait with 8 px corners, including the same frame for initials. The Tutor homepage uses the same illustrated banner and raised white panel, with shortcuts to applications and profile. The panel overlaps the yellow banner by 52 px. Keep the first row of class cards 16 px below it. Show the same tuition estimates and detail links as `/classes`. Use three columns on desktop: **Môn học**, **Trình độ / Lớp**, **Khu vực** above **Loại lịch học**, **Học phí/buổi** and **Đặt lại bộ lọc**. Below 640 px, **Bộ lọc khác** reveals the final three selectors and counts the active ones. Keep the reset visible. Results update immediately. Applied filters add removable labels, **Lớp học phù hợp** and a count. The admin selection list aligns class details, fees and actions in one row on wide screens and stacks them on mobile.

[Desktop discovery](../images/shared-ui-ux/learner-search-0.png) · [After scrolling](../images/shared-ui-ux/learner-rail-350.png) · [Applied filters](../images/shared-ui-ux/learner-search-filters.png) · [Mobile discovery](../images/shared-ui-ux/learner-search-mobile.png) · [Tutor home](../images/shared-ui-ux/market-tutor-home1440.png) · [Mobile tutor home](../images/shared-ui-ux/market-tutor-home390.png) · [Expanded mobile filters](../images/shared-ui-ux/market-tutor-home-expanded390.png) · [Filtered classes on home](../images/shared-ui-ux/market-tutor-home-filtered1440.png) · [Selection queue](../images/shared-ui-ux/market-admin1440.jpg) · [Class board](../images/shared-ui-ux/market-tutor-classes1440.png) · [Mobile class board](../images/shared-ui-ux/market-tutor-classes390.png)

The following paths are the canonical implementation targets. Existing matching components must be reused; missing primitives are implemented once in the shared layer, not independently in feature folders. Listing a target here does not mean it already exists.

| Shared element | Canonical location | Required contract |
|---|---|---|
| Header/navigation/account menu | `src/frontend/src/components/navigation/` | One Header and shared navigation configuration; apply sections 2, 3 and 7. |
| Button, Input, Select, Textarea | `src/frontend/src/components/ui/` | Common sizes, variants, labels, validation and loading/disabled behavior. |
| Dialog/Modal and sign-in-required prompt | `src/frontend/src/components/ui/` and `src/frontend/src/components/auth/` | One overlay/focus implementation; the Auth prompt supplies its content and return destination. |
| Card, Badge, Alert, Toast | `src/frontend/src/components/ui/` | Semantic variants and consistent spacing; one toast host in the shared layout. |
| Auth layout and account-creation toggle | `src/frontend/src/components/auth/` | Shared Auth shell; the sign-in/sign-up selector belongs in Auth page content, not the global header. |

- Buttons use `primary`, `secondary`, `ghost` or `destructive` variants. Use one primary action per action group. Below 768 px use at least 44 × 44 px with 8 × 16 px padding. From 768 px, shared buttons use a minimum height of 38 px and 7 × 14 px padding. Keep 48 px for large actions and reserve compact 36 px controls for dense desktop views. Disabled shared buttons use 65% opacity. Pill buttons use the pill radius, and text inputs use the control radius.
- Define default, hover, focus-visible, disabled and loading states in the component. Use `cursor: pointer` on enabled interactive buttons, `cursor: not-allowed` on disabled controls, `cursor: wait` while a submission is in flight, and always apply a visible high-contrast outline color (`>= 3:1`, e.g., `--accent`) rather than an alpha shadow token inside CSS `outline`. A loading action retains its width and height, communicates progress and prevents duplicate activation. Reserve space for both the resting and loading labels in the same grid cell (hide the inactive label visually and from assistive technology), or use an appropriate responsive minimum size; replacing text alone must not move adjacent controls. Do not change its appearance by copying utility-class strings into a page.
- Admin manual-disbursement and beneficiary inspection views should pair unmasked bank account numbers with a one-click **Sao chép số TK** action (`44 × 44 px` mobile target and inline confirmation feedback) to prevent transcription errors. Applied filter removal chips on queues and search views must render standardized Vietnamese status labels rather than raw backend enum codes and maintain at least `44 × 44 px` hit areas on mobile (`36 px` compact minimum only at `sm:`/`>= 640 px` desktop breakpoints).
- Give icon-only controls accessible names. Use **Lucide React** for application icons, normally 20 px; compact metadata icons may be 16 px. Brand and provider logos remain approved assets. Use initials or a default avatar when an image is missing or fails to load.
- Status badges, validation alerts, rejection/suspension reasons, and form labels use **at least 14 px**, including on mobile; 12 px is reserved strictly for nonessential secondary captions. Form text inputs, selects, and textareas use **16 px** on mobile viewports (`< 768 px`) to prevent automatic browser zoom.
- Badges describe the recorded business status using the approved feature's label mapping. Use distinct blue informational pill styling (`#1d4ed8` on `#ebf3ff` with `#bfd7ff` border) for active open recruitment states such as **Đang tuyển**, reserving green `--success` exclusively for confirmed outcomes such as **Đã giao lớp**; do not invent a shared backend enum or equate application approval, trial confirmation and class assignment merely because they share a palette.
- Feature-specific content may compose shared components. A genuinely new variant must be added to the shared component contract and reviewed before reuse across modules.


**Visual reference**

![Shared component reference: actions, focus, disabled/loading, inputs, badges and feedback.](../images/shared-ui-ux/12-components.png)

## 7. Responsive Behavior
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

| Viewport | Required behavior |
|---|---|
| Mobile: below 768 px | 16 px outer gutters; compact header, logo left and a labeled menu trigger right. Account and mode controls move into the menu. Stack form fields and action groups in reading order. |
| Tablet: 768 px to below 1,024 px | 24 px gutters and the same compact header/menu pattern; do not activate desktop navigation at 768 px. Use two-column content only when labels and controls fit. |
| Desktop: 1,024 px and above | 24 px gutters, desktop header with centered area navigation and the fixed right identity area. Content remains inside 1,200 px. |

- The compact menu contains the same permitted navigation and identity actions as desktop. A guest sees **Đăng nhập** in its identity area; a signed-in user sees mode controls and the account group. Close the menu after navigation, support Escape and keep `aria-expanded` accurate.
- Preserve logical DOM and keyboard order when actions stack. Do not use a fixed minimum page width that forces the whole viewport to scroll horizontally. Long names, labels, money values and filenames must wrap or truncate deliberately without hiding the main action.
- At desktop widths where translated labels or text zoom no longer fit, use the same compact navigation before controls collide. Do not shrink required text or move **Đăng nhập** or **Tài khoản** to an arbitrary location.
- Use a labeled, horizontally scrollable table region for comparisons on narrow screens; use stacked cards for record-specific actions. Horizontal scrolling must not affect the entire page.
- Verify at 390, 768, 1,024 and 1,440 px, and at 200% text zoom. Mobile standalone actions and menu triggers have at least 44 × 44 px hit areas.


**Visual reference**

![Guest mobile menu at 390 px, including the sign-in action.](../images/shared-ui-ux/07-header-guest-mobile.png)

![Tutor mobile menu at 390 px: mode controls and account group.](../images/shared-ui-ux/08-header-tutor-mobile.png)

![Tablet layout at 768 px: compact header, filters and responsive cards.](../images/shared-ui-ux/09-layout-tablet.png)

**Keyboard contract for navigation menus**

- Account and compact navigation use disclosure buttons and ordinary links, not an ARIA menu widget. Enter/Space opens or closes the focused trigger; opening focuses the first available item. Keep `aria-expanded` and `aria-controls` synchronized.
- Tab/Shift+Tab moves through visible links and buttons in DOM order; Enter activates a link and Enter/Space activates a button. Hidden items are not focusable. Arrow keys are not required by this disclosure pattern.
- Escape or explicitly closing with the trigger closes the menu and returns/keeps focus on its trigger. Tabbing outside closes it without pulling focus back; navigation moves focus to the destination content. Menus do not trap focus like modal dialogs.
- Reuse this contract on desktop and mobile. See the [W3C disclosure navigation pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/).

## 8. Dialogs, Menus and Overlay Layers
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

| Layer | Shared z-index |
|---|---|
| Page content | 0 |
| Sticky header | 40 |
| Navigation dropdown | 50 |
| Modal backdrop | 80 |
| Modal content | 90 |
| Toast host | 100 |

- Render application overlays in one shared portal attached to the document body so a page's transform, clipping or stacking context cannot restrict them. Backdrops cover the complete viewport, including the header, with `inset: 0` and background `#1d294399`.
- Use one active modal. Close an open navigation menu before opening it. A dialog transition replaces the active dialog rather than accumulating uncoordinated backdrops.
- Lock background scrolling while a modal is open and restore it on close. Use 20 px padding and a `#1d294399` backdrop. Keep 16 px viewport clearance; use a maximum dialog width of 560 px, or the approved wide variant of 720 px. Limit height to the viewport minus that clearance and scroll the dialog content, keeping its title and actions reachable.
- Give dialogs an accessible title, dialog semantics and modal state. Move focus inside, trap Tab navigation, support a labeled close control and Escape, and restore focus to the trigger or next logical element. Ask before discarding unsaved changes.
- Destructive confirmations identify the affected record and consequences. For a trial cancellation, show the date/time, offer **Giữ lịch** and **Hủy lịch học thử**, and initially focus **Giữ lịch**. For removing a registered Tutor payout bank account on `/account/settings`, open a confirmation `<Dialog>` naming the bank and last four account digits (`****1234`), warning that removing it disables new Postpaid selection until another account is verified, and initially focusing the safe **Giữ lại** action.
- Toasts use the shared host, must not block dialog controls, and are announced to assistive technology. Modal/overlay styling is never reimplemented per feature.


**Visual reference**

![Long modal: full-viewport backdrop and separately scrolling content.](../images/shared-ui-ux/17-long-modal.png)

## 9. Sign-in-Required Interaction
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Use the existing frontend's **Yêu cầu đăng nhập** modal interaction as the shared pattern for a guest attempting a protected action. Standardize it through the shared Auth prompt rather than copying the homepage implementation.

1. A guest selects an action requiring an account. Keep the current page visible and open the modal; do not immediately navigate to sign-in.
2. Show **Yêu cầu đăng nhập** and action-specific Vietnamese copy, for example **Bạn cần đăng nhập để đăng ký làm gia sư.** Do not perform the protected action or reveal private records.
3. Provide **Đăng nhập** as the primary action to the existing sign-in page, **Tạo tài khoản** as the secondary action, and **Quay lại** to close the modal. Use **Quay lại** consistently instead of **Để sau**.
4. **Quay lại**, the close control or Escape preserves the current page, filters, scroll position and safe existing input, and returns focus to the trigger.
5. Preserve a valid local return destination when opening sign-in or account creation. After authentication and any required email verification, recheck permissions and return to the relevant screen or safe action context. Do not automatically send an application, payment or destructive request after sign-in; let the user review and confirm it.

- A direct URL to a private screen must also check access. Withhold the form/private content and show the same sign-in-required prompt within the shared layout; **Quay lại** returns to a known safe public page rather than relying on a possibly external browser-history entry.
- Resolve a loading session before treating a user as a guest. For an expired session, explain that expiry, stop the pending private action and offer the same sign-in/return choices. Preserve safe form values in the current page when possible; do not persist passwords or private uploaded files solely for navigation recovery.
- Authentication is different from role eligibility. A signed-in user in the wrong permitted mode is offered a mode switch; an unverified Tutor applicant is offered application/status actions. A signed-in account without permission sees **Bạn không có quyền truy cập trang này** and a link to an accessible page, not another sign-in loop.
- This section standardizes the sign-in-required prompt, field errors, loading feedback and safe return behavior. It does not prescribe the Auth page's inner layout, field inventory, registration steps or OTP design; the Auth owner defines those. The prototype Auth screen is a simulated destination for checking the return interaction.
- UI prompts do not replace backend session, ownership and permission checks. Keep restricted records out of loading, error and unauthorized screens.


**Visual reference**

![Guest protected action opens the sign-in-required modal; desktop.](../images/shared-ui-ux/14-auth-required-desktop.png)

![The same sign-in-required modal and three choices at 390 px.](../images/shared-ui-ux/15-auth-required-mobile.png)

![Sign-in page retains the protected-action return context.](../images/shared-ui-ux/16-sign-in-return.png)

## 10. Forms, Uploads and Feedback States
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Use visible labels, a consistent required marker and associated hint/error text. Explain formats and size limits before file selection. Business validation, accepted files and limits come from the approved feature use case, not a universal limit copied across all uploads.
- Validate an edited field on blur and again on submit. After a field has failed validation, update its error as it is corrected. On failed submission, preserve safe values, mark fields, and focus an error summary linked to invalid fields for long forms. Never rely only on a toast for validation.
- Multi-step forms show step names and progress. **Quay lại** preserves the current in-page draft; **Tiếp tục** validates the current step. Do not allow navigation to bypass required validation. **Hủy** or leaving with unsaved edits requires confirmation. Do not assume a draft survives a browser restart unless that feature explicitly provides saved drafts.
- Desktop form actions place **Quay lại** on the left, **Hủy** before the primary save/send action on the right. On mobile, stack them in that same logical order with clear spacing. Destructive controls are separated from normal navigation and save actions.
- Show attachment names, progress, preview/removal controls and category-specific errors where applicable. Keep the last valid file if replacement fails or the picker is canceled. Private previews require the same access as their source record.
- Summarize important submissions and allow edits before confirmation. Include all decision-relevant values entered in previous steps, including free-text details, and let the user reopen selected attachments from the review step. The feature UC defines the actual fields and required documents. AI suggestions remain editable; manual input/search remains available if AI is unavailable. Never present generated placeholders as successful extraction from a real document.
- Reopening a processed record displays its current recorded status and saved feedback. Do not show an empty decision form or actionable review controls when the record is no longer eligible. Any reopening, supplementation or resubmission action must come from the approved feature UC.

| State | Required response |
|---|---|
| Ready | Current recorded data and authorized actions. |
| Loading | Stable page structure plus an indicator in the affected area, such as **Đang tải hồ sơ…**. Do not show a sample record as the user's real record. |
| Submitting | Context-specific **Đang gửi…** or **Đang lưu…** and duplicate-action protection. |
| Empty | Name the missing object, such as **Bạn chưa gửi hồ sơ gia sư**, **Bạn chưa có lịch học** (Learner) or **Bạn chưa có lịch dạy** (Tutor); offer an authorized next action. Do not use **Bạn chưa có yêu cầu nào** for every module. |
| No matching results | Keep filters visible and offer individual removal or clear-all. |
| Validation error | A specific correction next to the field; summary/focus behavior as described above. |
| Outcome unknown | Connection loss after sending does not prove failure. Show **Chưa xác định được kết quả gửi**, preserve safe input and the operation reference, and offer **Kiểm tra trạng thái** before another submission. Do not label this as failed or successful without evidence. |
| Request failed | Say what failed and offer **Thử lại** where safe. Keep safe edits; never convert API/database failure into simulated success. |
| Data changed | Show the latest recorded state and ask the user to review before retrying; do not silently overwrite another decision. |
| Session expired/access restricted | Follow section 9; withhold private data and inappropriate actions. |
| Success | Confirm only after the intended save/action is recorded successfully. Update the content and provide details/receipt where relevant. |
| Pending review/confirmation | Display the recorded submission and next actor, such as **Đã gửi hồ sơ · Chờ xét duyệt** with a link to **Trạng thái xác minh**. Keep this state visible after loading. |

**Reconcile before retrying an uncertain operation**

- An uncertain result blocks repeating the affected submission, not safe navigation to home, account information or other permitted pages. Keep the reference and safe draft in the current authenticated session and provide a visible way back to check the result. Navigating away must not discard that unresolved operation or send it again; sign-out still clears private session data. Refresh/restart recovery requires the owning feature's authenticated backend contract.
- If status lookup confirms an existing record/result, open that result instead of creating a new one. If the server confirms no operation was recorded, allow an explicit retry of the same intended operation. If still unknown, keep **Chưa xác định được kết quả gửi**, preserve the reference and offer another status check; do not blindly repeat the action.
- Backend contracts must provide an operation reference and duplicate-safe processing, such as an idempotency key reused for retries. A client existence check or disabling a button alone cannot prevent duplicate requests or payments. Feature owners define lookup, reconciliation and idempotency semantics; shared UI does not invent refund/payment API contracts.
- Example: a refund request may have been saved before the response was lost. Check its recorded status before allowing another send. The shared prototype simulates saved/not-saved/still-unknown outcomes only; it performs no refund or payment.

- Keep errors and required follow-up visible inline. Use a toast only for a short, nonblocking confirmation, normally 4 seconds. Never make a time-limited toast the sole location of a rejection reason or required action.


**Visual reference**

![Multi-step form: linked error summary and errors next to fields.](../images/shared-ui-ux/18-form-validation.png)

![Review step includes academic/professional details and attachment preview controls.](../images/shared-ui-ux/19-form-review.png)

![Mobile review keeps step labels at 14 px and lets the user reopen selected attachments.](../images/shared-ui-ux/30-form-review-mobile.png)

![Simulated save failure preserves the draft and does not show success.](../images/shared-ui-ux/20-form-save-failed.png)

**Outcome reconciliation examples (prototype simulation)**

![Response lost: outcome must be checked before another submission.](../images/shared-ui-ux/25-outcome-unknown.png)

![Lookup confirms no record; explicit retry retains the same operation reference.](../images/shared-ui-ux/26-outcome-not-recorded.png)

![Lookup is still inconclusive; another send remains unavailable.](../images/shared-ui-ux/27-outcome-still-unknown.png)

## 11. Vietnamese Copy, Status Labels and Formatting
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Customer-facing content uses clear Vietnamese: **Người học**, **Gia sư**, **Tài khoản**, **Đăng nhập**, **Đăng xuất**, **Lưu**, **Hủy**, **Xóa**, **Gửi**, **Xác nhận**, **Quay lại**, **Thử lại**. Replace **Learner Mode** and **Tutor Mode** with Vietnamese mode names on customer screens.
- Do not expose use-case IDs (`UC-07`, `UC-10`), module numbering such as **Phân hệ 2**, API paths, implementation notes or mock-state instructions in page content, labels, errors, dialogs or toasts. Keep those identifiers in developer documentation, comments and test reports. Reviewer-only prototype controls must remain separate from customer-facing screens.
- **Bị từ chối** and **Cần bổ sung** are distinct outcomes. `rejected` means **Bị từ chối** and uses the error variant, with a recorded reason; resubmission is available only when the feature UC permits it. **Cần bổ sung** uses the warning variant, identifies missing information and offers only the supplementation actions permitted by that UC. Do not infer either outcome from color alone.
- The component board illustrates **Cần bổ sung** as a distinct label/variant, without adding a backend status or supplementation workflow. The Tutor verification Admin specimen follows UC-08/UC-09: approval or rejection only. A feature with only approval/rejection must label its rejection action, badge and notification as rejection rather than disguising it as supplementation.
- Each feature documents a mapping from its actual business states to Vietnamese labels and shared semantic Badge variants. Use the same label across lists, details, notifications and Admin review. Approval, confirmation and assignment remain distinct concepts. Shared visual variants do not define backend status codes.
- Apply the approved billing unit, not a default unit copied from another screen. Format Vietnamese đồng with a period as the thousands separator and `₫`. Use dates `DD/MM/YYYY`, 24-hour `HH:mm`, and `Asia/Ho_Chi_Minh` (UTC+7); show the zone when it affects a decision.

| Value | Example |
|---|---|
| Date | `21/11/2026` |
| Time | `19:30` |
| Appointment | `21/11/2026 · 19:30 (UTC+7)` |
| Hourly or per-session amount | `250.000 ₫/giờ` or `250.000 ₫/buổi`, according to the feature |


**Visual reference**

![Object-specific loading message.](../images/shared-ui-ux/21-record-loading.png)

![Empty application state with an allowed next action.](../images/shared-ui-ux/22-record-empty.png)

![Load failure and retry action, with no sample decision shown as a real result.](../images/shared-ui-ux/23-record-error.png)

![Recorded pending-state illustration names the next actor.](../images/shared-ui-ux/24-pending-review.png)

**Recorded decision and generic status presentation**

![Reopened rejection displays its recorded status and feedback without another decision form.](../images/shared-ui-ux/28-decision-rejected.png)

![Component reference: Bị từ chối and Cần bổ sung have distinct labels and semantic variants; no additional Tutor workflow is defined.](../images/shared-ui-ux/29-status-labels.png)

## 12. Micro-Animations and Reduced Motion
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Micro-animations provide subtle state feedback and spatial continuity without slowing down tasks or introducing decorative distraction. Every feature must follow these shared motion rules and tokens (section 5):

| Interaction | Properties | Duration & easing | Guidance |
|---|---|---|---|
| Hover / focus-visible on buttons, nav links, segmented controls | `background-color`, `border-color`, `color`, `box-shadow` | `var(--motion-fast)` (`150ms`) `ease` | Crisp color/border feedback; never resize controls or shift neighbors. |
| Button press feedback (`:active:not(:disabled)`) | `transform: scale(0.98)` | `120ms`–`150ms` `var(--ease-standard)` | Subtle tactile acknowledgement; disabled and busy buttons do not scale. |
| Interactive card hover (listing/clickable cards) | `transform: translateY(-2px)`, `box-shadow`, `border-color` | `var(--motion-base)` (`200ms`) `var(--ease-standard)` | Apply only to clickable/interactive cards, not static containers or modal panels. |
| View, multi-step form, or list item entrance | `opacity`, `transform: translateY(6px..8px)` | `var(--motion-base)` (`180ms`–`210ms`) `var(--ease-standard)` | Enter immediately without blocking input, focus management, or navigation. |
| Dialog, dropdown, and toast entrance | `opacity`, subtle `transform` (`scale(0.98)` / `translateY(4px)`) | Listboxes 160 ms, backdrop 180 ms, toast 220 ms, shared dialog 240 ms | Never delay `Escape` dismissal, backdrop removal, or focus restoration. |
| Progress bar fill & loading states | `transform: scaleX(...)` (`--motion-slow` `280ms`); `spin` (`800ms linear infinite`); skeleton shimmer (`1.4s`–`1.8s ease-in-out infinite`) | Shared tokens | Keep loading button width/height fixed (section 6); avoid jarring flashes. |

- **GPU-composited properties only:** Animate only `transform`, `opacity`, color/border/shadow transitions, and skeleton `background-position`. Do not animate layout-triggering properties (`width`, `height`, `top`, `left`, `margin`, `padding`) or cause reflow during interaction.
- **No stacking-context traps:** Never leave a persistent `transform`, `filter`, or `backdrop-filter` on `<main>`, outer layout wrappers, or ancestor containers of fixed overlays; modals and toasts must remain in the root portal (section 8).
- **Mandatory `prefers-reduced-motion` support:** Wrap all animations and transitions with `@media (prefers-reduced-motion: reduce)` so keyframe animations are disabled (`animation: none !important`), transitions are removed (`transition: none !important`), hover/press transforms reset to `none`, and smooth scrolling falls back to `scroll-behavior: auto !important`.
- **Restraint and accessibility:** Keep functional UI transitions at or below `300ms`. Do not add infinite decorative bounces/pulses to static buttons or headings, and never rely on motion alone to convey errors, status changes, or required actions.

## 13. Shared Ownership and Merge Review
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Nguyễn Trần Trọng Nhân maintains the shared UI/UX contract; the reviewer named above reviews changes to it. Shared component/layout changes must be described and reviewed with their affected screens, rather than hidden inside an unrelated feature change.
- Keep this document, shared tokens, component contracts and approved shared prototypes aligned. When an existing implementation differs, record and migrate it explicitly; its current behavior is not automatically a new standard. Resolve a contradiction before introducing a feature-specific override.
- Before merging a UI feature, include screenshots of its relevant Guest, signed-in and loading/access states at mobile and desktop sizes. Include Admin views where applicable. Do not use private credentials or actual citizen identity documents in review screenshots.
- Verify the following against the shared reference: font and Vietnamese glyphs; header state/order; single layout and correct width/gutters; shared components/tokens; narrow-screen controls; full-viewport overlays and focus; sign-in modal/return flow; validation and recorded-success feedback; customer-facing copy.
- Check the 390/768/1,024/1,440 px viewports and text zoom rules where the feature changes layout. Confirm no private form flashes during session resolution, no duplicate submission, and no inaccessible action behind a modal or sticky header.
- Feature authors remain responsible for their UC's business behavior. Cross-module interactions require the relevant owners' agreed contract; shared UI work does not redefine those flows.
