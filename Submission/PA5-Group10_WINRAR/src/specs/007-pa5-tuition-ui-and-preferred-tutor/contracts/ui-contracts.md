# Frontend Routes, Role Layouts & UI/UX Contracts: Wave 007 (B1–B7)

**Date**: 2026-12-10 | **Spec**: [../spec.md](../spec.md) | **Plan**: [../plan.md](../plan.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

> The current rules at the end of this document supersede earlier visual descriptions of the hero, trust bar, sidebar, counter and price filter. Other acceptance criteria still apply.

## 1. Global Header & Role Navigation Contract (`B2`)

### 1.1. Main Navigation (`src/frontend/src/components/navigation/navigation.ts`)

| Role / Area | Main Navigation Items | Preserved Rules |
| :--- | :--- | :--- |
| **Guest** | `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`) | Public discovery only. |
| **Learner** | The three guest destinations, `Yêu cầu học của tôi` (`/requests`), `Lịch học` (`/bookings`) | Messaging opens from the chat dock, not the header. |
| **Tutor** | `Trang chủ` (`/`), `Ứng tuyển của tôi` (`/applications`), `Lịch dạy` (`/tutors/schedule`), `Giao dịch` (`/transactions`) | Replaces `Bảng tin lớp` with `Trang chủ`; `/messages` stays hidden; `Hồ sơ gia sư` stays in Account menu. |
| **Admin** | `Xác minh gia sư` (`/admin?view=verification`), `Chọn gia sư cho lớp` (`/admin?view=selections`), `Giao dịch` (`/admin?view=transactions`), `Tranh chấp và hoàn phí` (`/admin?view=disputes`) | Unchanged. Logo always links to `/`. |

### 1.2. Role Switching vs Notification Bell Contract (`src/frontend/src/components/navigation/Header.tsx`)

- **Logo**: Always links to `/` across Guest, Learner, Tutor, and Admin.
- **Active Nav State**: **Trang chủ** is active at `/`. **Bảng tin lớp** is active on `/classes`, including filtered board URLs.
- **Manual Mode Buttons (`Người học` / `Gia sư`)**:
  - Guarded by `busy` state (blocks duplicate clicks while in flight), `switchSeqRef` (monotonic request ID), `sessionKeyRef` (active user ID), and `mountedRef`.
  - Only short-circuit `!isTutor` when `!isSupabaseConfigured`; in live Supabase mode, ALWAYS invoke server-side `switchMode("tutor")` so newly approved Tutors succeed and suspended/unverified Tutors open the authoritative restriction dialog (`getVerificationStatus()`).
  - On `result.success === true` (if still latest request and same session): ALWAYS call `router.push("/")`.
  - On failure or restriction: remain on current page and render Vietnamese alert/dialog feedback.
- **In-App Notification Bell (`handleSelectNotification`)**:
  - MUST NOT trigger the manual mode-switch `/` redirect.
  - Marks notification read, switches mode (`tutor` or `learner`) when `item.target_area` differs from active `mode` (preserving `!isSupabaseConfigured && !isTutor` server-first guard), and navigates directly to `safeHref` (`item.action_href`, e.g., `/classes/{id}` for `preferred_tutor_invite`).
  - Preserves immediate state reset on sign-out or account switch (`A -> B`), desktop/mobile bell layout, `44 × 44 px` touch target, `Escape` focus restoration, and mutual exclusion with Account/Menu panels.

---

## 2. Homepage Role Layouts (`B1` & `B3` — `HomeMarketplace.tsx`)

### 2.1. Session-Loading Gate
- While `isLoading === true`: render a stable loading skeleton/status container without rendering Learner/Guest discovery grids, Tutor Class Board, or firing discovery API requests.

### 2.2. Guest & Learner Homepage (`!isAdmin && mode !== "tutor"`)
1. **Hero Banner**:
   - Retains title + primary **Đăng yêu cầu học** & secondary **Trở thành gia sư** buttons (Guest opens `SignInRequired` dialog).
   - **Removed**: Hero quick-search form (`home-subject`, `home-grade`, `home-area`, `home-format`), eyebrow/headings `"01 / Khám phá TutorBridge"`, `"Kết nối học tập"`, and the secondary `"Tìm gia sư"` link beside Featured Tutors.
2. **Discovery** (`#market`): A single page scroll contains the search panel, the featured portraits and the directory. Do not render a separate commitment strip or a second search in the banner.

### 2.3. Tutor Mode Homepage (`!isAdmin && mode === "tutor"`)
1. **Tutor banner**: **Tìm lớp phù hợp / với lịch dạy của bạn**. Link to **Ứng tuyển của tôi** and **Hồ sơ gia sư**. Use the shared learner hero layout without learner actions.
2. **Class filters**: Render the same five labelled controls as `/classes`: subject, grade, area, schedule and tuition per session. Use the same native selects and wrapping labels as the tutor directory. Display class cards 16 px below the panel without the standalone title or a second filter form. Do not load tutor listings.
3. **Navigation**: Every change updates the results on `/` immediately. Use `c_subject`, `c_grade`, `c_area`, `c_schedule_type` and `c_salary_range` without a separate submit step. Preserve the list URL, `c_page` and scroll position when returning from details. **Đặt lại bộ lọc** clears the criteria, resets the page and focuses the subject field. **Bảng tin lớp** in the header opens the standalone `/classes` board.

### 2.4. Administrator Homepage (`isAdmin`)
- Remains on `/` (no automatic redirect to `/admin`).
- Displays only the TutorBridge welcome banner (without Learner/Tutor action buttons) and standard Admin header navigation.
- Hides Trust Bar, Featured Tutors, Tutor Directory, and Class Board, and triggers **zero** `listPublicTutors` or `fetchPublicClasses` requests.

---

## 3. Embedded Tutor Directory & Public Tutor Detail (`B1` & `B7`)

### 3.1. `PublicTutorDirectory.tsx` (`embedded?: boolean`)
- When `embedded={true}`:
  - Uses base path `/` instead of `/tutors` when updating URL search params (`/?subject=...&page=...`), never navigating to `/tutors`.
  - Uses `<h2>` section heading instead of duplicate `<h1>`, omits any duplicate **Đăng yêu cầu học** button.
  - Preserves all 6 filters (`subject`, `grade`, `gender`, `school`, `area`, `format`), keyword search (`q`), active filter chips, reset button, 10 items/page pagination, and loading/empty/error/retry states.
  - Save the page scroll position. A profile opened from the directory returns to the same query and `#tutor-search`; a featured portrait uses `#market`.
- Standalone `/tutors` uses 12 profiles per page. This fills 4 rows of 3, 6 rows of 2 or 12 rows of 1 without changing the result range when resizing. Keep the actual remainder on the final page. The embedded homepage still uses 10.

### 3.2. `PublicTutorDetail.tsx` (`B1` returnTo + `B7` Nomination CTA)
- **Return Link (`resolveBackTarget`)**:
  - Preserves `from=admin-selections` and `from=applications`.
  - Accepts safe internal `returnTo` starting with `/` (including `/?...` and `/tutors...`, strictly rejecting `//` or protocol schemes); uses label `"Quay lại trang chủ"` when returning to `/` and `"Quay lại kết quả"` when returning to `/tutors`.
- **B7 Primary CTA — `Đăng ký học với gia sư này`**:
  - **Visible** when: NOT `isAdmin`, `from !== "admin-selections"`, AND NOT own profile (`!(currentUserId && tutor.account_id === currentUserId)`).
  - Explain that the registration is private and the chosen tutor has seven days to accept or decline.
  - **Guest click**: opens shared `<SignInRequired />` dialog with `next = "/requests/new?preferredTutorProfileId=" + encodeURIComponent(tutor.profile_id)` and clear Vietnamese action text.
  - **Learner Mode click**: navigates directly to `/requests/new?preferredTutorProfileId=<profile_id>`.
  - **Tutor Mode click** (viewing another tutor's profile): opens a clean confirmation/guidance dialog or inline action allowing one-step switch to Learner Mode (`switchMode("learner")`) then navigating to `/requests/new?preferredTutorProfileId=<profile_id>` (with loading/error state and no redirect if switch fails).

---

## 4. Class Board, Monthly Income, Class Detail & My Applications (`B3`, `B5`, `B7`)

### 4.1. `PublicClassBoard.tsx` & `src/app/classes/page.tsx` (`B3`)
- **Auth, Cache & Scroll**: Waits for `!authLoading` before fetching; scopes board state and `sessionStorage` `publicClassCache` by `viewer`, `role`, and `query` (`filters`, `page`, `pageSize`), never persisting private invitations (`sanitizePublicClassSummary` / `isSafePublicClassSummary`). Keys `sessionStorage` scroll (`tb:class-board-scroll:home` or `classes`) by board location (`home`/`classes`), not viewer, and clears both cache and scroll on viewer change. Revalidates in background on `focus`, `visibilitychange` (visible), and persisted `pageshow` (stripping private items on bfcache restore or error retention).
- **Filters & URL Sync**: 5 filters (`Môn học`, `Trình độ / Lớp`, `Khu vực`, `Loại lịch học` [`Lịch cố định` / `Lịch sắp xếp`], `Học phí/buổi` [`Dưới 200.000 ₫/buổi`, `200.000–300.000 ₫/buổi`, `300.000–400.000 ₫/buổi`, `Trên 400.000 ₫/buổi`]) + `Đặt lại bộ lọc` in a 3-column desktop grid (`sm:grid-cols-2 lg:grid-cols-3`). Below `640 px`, `Bộ lọc khác` / `Thu gọn bộ lọc` toggles secondary filters and counts active secondary values (`area`, `scheduleType`, `salaryRange`). Syncs embedded URL params (`c_subject`, `c_grade`, `c_area`, `c_schedule_type`, `c_salary_range`, `c_page`, `#market` return anchor) or standalone `/classes` params (`subject`, `grade`, `area`, `schedule_type`, `salary_range`, `page`) and supports `page_size` (`1`–`50`, default `12`).
- **Targeted Direct-Booking Pinned Cards (`B7`)**: When `item.is_direct_booking && item.is_targeted_for_viewer` (pinned to the top of page 1 by `list_open_classes`), renders `data-testid="class-board-direct-card"` with gold border/ring (`#d4a634` / `#f3de9c`), amber header (`#8a5a00`) showing `Pin` icon + `Đăng ký trực tiếp · Còn X ngày phản hồi` (fallback `Còn 7 ngày phản hồi` when null, `Sắp hết hạn phản hồi` when `<= 0`), and a sub-banner `Dành riêng cho bạn · Ghim đầu trang`.
- **Standard Cards & Tuition**: Cards on Tutor home and `/classes` (`data-testid="class-board-card"`) display the four-week estimate alongside the original unit rate (or unit rate only when `showMonthlyIncome={false}`). Do not show a calendar-month selector or a request creation button here. Displays `Lớp dạy`, `Địa chỉ`, `Học phí`, `Số buổi` (`formatDurationMinutes(cls.session_minutes)` once — e.g., `90 phút/buổi`), `Lịch học`, `Hình thức`, optional `Yêu cầu` (when non-empty), and `Xem chi tiết` link carrying `returnTo` and saving `window.scrollY`.

### 4.2. `PublicClassDetail.tsx` (`B5` & `B7` + Preserved Apply Modal)
- **Back link**: Class details restore the supplied local list URL and filters when available. Otherwise, the board link opens `/classes`, as it does in **Ứng tuyển của tôi**.
- **Schedule section (`B5`)**: removes the duplicated `formatScheduleSummary(detail.schedule_slots)` line above the slot tiles; renders heading **Lịch học cố định** for `schedule_type === "fixed"` and **Giờ rảnh của người học** for `schedule_type === "flexible"`.
- **B7 Invitation Banner**: when `viewerState?.is_preferred_tutor === true`, displays a prominent, high-contrast positive banner above the action card: `"Bạn được người học đề xuất cho lớp này"` explaining that the Learner invited them to apply and inviting them to review the schedule and submit an application (or switch to Tutor Mode if currently in Learner Mode). Never rendered when `is_preferred_tutor` is false/absent.
- **Preserved Wave 006 Apply Modal (`P5`)**: keeps `proposed_rate: null` (no proposed-rate input field), `DEFAULT_APPLY_NOTE`, and authoritative suspended-tutor notices unchanged.

### 4.3. `MyApplicationsList.tsx` (`B3` + Preserved Engagement Recovery)
- **Role Gate & Cache Freshness**: Requires `mode === "tutor" && isTutor` (offering one-click `Chuyển sang Gia sư` when `isTutor`, or `Trạng thái xác minh` + `Về bảng tin lớp` links). Uses 30 s in-memory `privateListCache` (never persisted) scoped by `{ accountId, role: "tutor", sessionGeneration }` with background refresh notice (`Đang cập nhật dữ liệu mới nhất…`), 401/403 cache invalidation, and `hasFreshData` gating on mutating actions (`Khởi tạo kết nối lớp học`, `Rút đơn ứng tuyển`, `Xác nhận rút đơn`).
- **Status Tabs & Cards**: Renders 7 keyboard-navigable (`ArrowLeft`/`ArrowRight`/`Home`/`End`) status tabs with live counts (`Tất cả`, `Đang chờ`, `Đã được chọn`, `Đang học thử`, `Đã nhận lớp`, `Đã đóng`, `Đã rút đơn`) and a 2-column desktop card grid (`lg:grid-cols-2`). Displays `"Đã có gia sư nhận"` (`danger`) when `status === "closed_unselected"` and `class_summary.status === "assigned"`. Shows `recruitment_paused` warning, `four_week_estimate_vnd`, `note`, and for `withdrawn` items on open unpaused classes shows re-apply guidance + `Xem lớp / Ứng tuyển lại` link (`/classes/{request_id}`).
- **Board Link & Recovery (`P4`)**: **Xem bảng tin lớp** opens `/classes`. Keeps `engagementHref` (`/transactions/{engagement_id}` when `status` in `selected`/`trial_scheduled`/`assigned` and `engagement_status` in `KNOWN_ACTIVE_ENGAGEMENT_STATUSES`), missing-engagement recovery button (`POST /api/transactions/from-application/{id}`) when `selected` lacks `engagement_id`, `provisioningId` loading state, per-application `provisionError` binding, and `Rút đơn ứng tuyển` confirmation modal with 5xx `withdrawUncertain` list-reload recovery.

---

## 5. Schedule Picker, Tuition Request Wizard, My Requests & Admin Selection (`B4`, `B6`, `B7`)

### 5.1. `TimePicker24h.tsx` (`B4`)
- Props: `{ id, value, disabled?, minMinutes?, maxMinutes?, placeholder?, onChange, className? }`.
- `BASE_MINUTES = ["00", "15", "30", "45"]`.
- When `value` is empty/unselected, trigger button renders `placeholder ?? "Chưa chọn"` (muted text, `min-h-[44px]`, `>= 14 px`).
- Inside picker popover, any hour that has zero valid minutes in `[minMinutes, maxMinutes]` and any minute that makes `hour * 60 + minute` fall outside `[minMinutes, maxMinutes]` is `disabled` (`cursor-not-allowed`, dimmed, non-selectable).
- Uses `>= 14 px` labels (replacing `text-[11px]`/`text-xs` on interactive buttons/headings per `P6` and `shared-ui-ux-guidelines.md`).

### 5.2. `TuitionRequestWizard.tsx` (`B4` + `B7`)
- **B4 Bidirectional Fixed Schedule**:
  - Start-time picker passes `minMinutes={0}` and `maxMinutes={Math.max(0, 1439 - duration)}` (when `duration` valid).
  - End-time picker passes `minMinutes={Math.min(1439, duration)}` and `maxMinutes={1439}`.
  - Editing start time stores `anchor = "start"` and computes `end_time = addMinutesToHhmm(start, duration)`.
  - Editing end time stores `anchor = "end"` and computes `start_time = subtractMinutesFromHhmm(end, duration)`.
  - Changing `sessionMinutes` recalculates every selected fixed weekday from its recorded anchor (`"start"` default if untouched): if the derived endpoint overflows `[0, 1439]`, sets that derived endpoint to `""`, displays an inline `role="alert"` Vietnamese overflow message for that weekday, and blocks advancing from Step 2.
  - Anchor state is local-only; `CreateTuitionRequestPayload.schedule_slots` format is unchanged.
- **B7 Preferred Tutor Summary & Prefill**:
  - Reads `preferredTutorProfileId` from URL query params.
  - Fetches `getPublicTutorDetail(preferredTutorProfileId)`:
    - If `tutor.account_id === currentUserId`: shows clear Vietnamese warning that self-nomination is not allowed and clears the nomination.
    - If fetch fails / 404: shows clear Vietnamese warning that the tutor is unavailable or no longer public and lets Learner continue without nomination.
    - If valid: use the selected tutor’s name in the heading, without a removable summary card.
    - Prefills only empty/untouched fields with compatible defaults from the tutor's approved profile (e.g., first approved subject if `subject === ""`, first approved grade if `grade === ""`, compatible `learningMode` if tutor only teaches `"online"` or `"in_person"`).
  - Shows nominated tutor on Step 3 Review before publishing; sends `preferred_tutor_profile_id: preferredTutor?.profile_id ?? null` in `POST /api/requests`.

### 5.3. `MyRequestsList.tsx` (`B6` + `B7`)
- **Role Gate, Cache & Freshness**: Requires `mode === "learner"` (offering `Chuyển sang Người học` + `Về trang chủ`). Uses 30 s in-memory `privateListCache` (never persisted) scoped by `{ accountId, role: "learner", sessionGeneration }`; `?published=` invalidates the cache, forces fresh fetch, and shows `"Yêu cầu học của bạn đã được ghi nhận."`. Gates `Đóng yêu cầu` and `Xác nhận đóng` on `hasFreshData`.
- **B6**: `FILTER_TABS` contains exactly 4 items: `Tất cả` (`all`), `Đang tuyển` (`available`), `Đã giao lớp` (`assigned`), `Đã đóng` (`cancelled`). Removes `Đang học thử` (`in_trial`).
- Any existing item with `item.status === "in_trial"` remains visible under `Tất cả` with badge label **Chờ cập nhật trạng thái** (warning badge) without mutating stored data. When `recruitment_paused_at` is set, the header badge displays **Đang tạm dừng tuyển** (`warning`) and the card links to `/bookings` (`Mở lại tuyển ở Lịch học`).
- **B7**: Show **Đăng ký trực tiếp:** for a direct request and **Gia sư đề xuất:** for a legacy nomination, linking to `/tutors/{profile_id}?returnTo=%2Frequests`. When `is_direct_booking && status === "available" && direct_booking_expires_at`, display `"Chỉ hiển thị riêng cho gia sư đã chọn · Hạn gia sư phản hồi: <date>"`. For a valid direct registration, show **Đăng ký học với gia sư [name]** and prefill only untouched compatible fields. At review, name the selected tutor, explain that the request stays off the public board and use **Gửi đăng ký trực tiếp**. The owner opens **Xem chi tiết đăng ký**. Ordinary requests use **Đăng lên bảng tin** and **Xem tin công khai**. Also renders private `in_person` address with unlock disclosure and `closure_reason` for `cancelled` requests.

### 5.4. `AdminCandidateSelectionPortal.tsx` & `CandidateQueueView.tsx` (`B7`)
- **`AdminCandidateSelectionPortal.tsx`**: On each open request card with `item.preferred_tutor`, shows a visible badge/meta line (`Người học đề xuất: {item.preferred_tutor.display_name}`).
- **`CandidateQueueView.tsx`**:
  - In the request header summary (visible to both Learner owner and Admin): displays `Gia sư người học đề xuất: {queue.preferred_tutor.display_name}` when present.
  - On any applicant row where `applicant.is_preferred_tutor === true`: displays a clear semantic badge **Người học đề xuất** (distinct icon + text + accessible contrast, never color-only) alongside the applicant's status badge.
  - Retains Administrator-only **Chọn gia sư này** button and all `UC-16` / `22-A5` behaviors strictly unchanged.

---

## 6. UI/UX & Accessibility Compliance Gate (`project-requirements/ui-ux-conventions.md` + `shared-ui-ux-guidelines.md`)

- **Typography**: Inter (`--font-ui`), body `>= 16 px`, labels/badges/buttons/alerts `>= 14 px`, mobile form inputs `16 px` (`< 768 px`).
- **Targets & Focus**: Minimum `44 × 44 px` touch targets on mobile (`< 768 px`) and compact `36–38 px` interactive controls on desktop (`>= 768 px`, per `FR-033` / Section 8), `3 px` high-contrast `:focus-visible` outlines, keyboard navigation (`Tab`, `Shift+Tab`, `Enter`, `Escape`) on discovery tabs, time picker, dialogs, and notification bell.
- **Viewports & Zoom**: Verified with `0` horizontal page overflow at `390 px`, `768 px`, `1,024 px`, `1,280 × 720`, `1,440 × 900`, and `200%` text zoom, honoring `prefers-reduced-motion: reduce`.
- **Feedback & Language**: All 6 control states + 4 boundary states (loading, empty, error with retry, long text); natural Vietnamese copy (`Chuyện gì xảy ra + Tại sao + Làm gì để sửa`); zero raw error codes, SQL messages, or UC identifiers.


---

## 7. Review Refinements (`R1`–`R8`)

- **R1 (Full-Width Fluid Layout)**: `<main>` (`layout.tsx`), `.header-row` & `.header-feedback` (`globals.css`), and primary page wrappers expand to `w-full max-w-none` with balanced edge padding (`px-4 sm:px-6 lg:px-8 xl:px-10`) and wider responsive grids (`xl:grid-cols-3`, `2xl:grid-cols-4`). Dialogs (`.shared-dialog`) and auth cards (`.auth-shell`) retain readable bounded widths.
- **R2, R3, R8 (Guest/Learner Homepage & Learner Header Navigation)**:
  - `navigation.ts` Learner items: `Trang chủ` (`/`), `Bảng tin lớp` (`/classes`), `Yêu cầu học của tôi` (`/requests`), `Lịch học` (`/bookings`); `/messages` remains hidden.
  - `HomeMarketplace.tsx` (Guest & Learner): Illustrated hero → **Tìm gia sư** (`<PublicTutorDirectory embedded />`) with up to six named, keyboard-accessible portrait links beside the directory on desktop or below the filters on narrow screens. **Bảng tin lớp** links to `/classes`.
- **R4 (Learner Account Dropdown)**: `Header.tsx` hides `<Link href="/tutor/profile">Hồ sơ gia sư</Link>` when `mode === "learner"` and displays it strictly when `mode === "tutor"` (desktop dropdown & mobile compact menu); keeps `Trạng thái xác minh`.
- **R5 (3×4 Tutor Card Portrait Crop & Upload)**: `AvatarCropModal` supports `aspectRatio?: "1:1" | "3:4"`. `TutorRegistrationWizard` (Step 1) mandates uploading a portrait photo auto-cropped to `3:4` (`360×480` JPEG) into Supabase Storage `avatars` bucket and submitted as `tutor_avatar_url`. `TutorProfileWorkspace` displays the `3:4` card photo + `Mã số` (`tutor_code`) and lets verified Tutors replace `tutor_avatar_url` immediately. `AdminVerificationPortal` displays submitted `tutor_avatar_url` (`3:4`) during `UC-09` review.
- **R6 (Structured `THÔNG TIN GIA SƯ` Card on `PublicTutorDetail.tsx`)**: Full-width blue card header (`THÔNG TIN GIA SƯ`), upper 2-column block (left `3:4` portrait photo with top-left `Đã xác minh` badge + right `Label: Value` rows for `Mã số`, `Tên gia sư`, `Hiện là`, `Giới tính`, `Trường`, `Học vấn / Chuyên môn`, `Hình thức dạy`, `Khu vực dạy`), middle stacked sections (`Giới thiệu bản thân`, `Phương pháp giảng dạy`, `Ưu điểm`, `Kinh nghiệm`, `Nhận dạy`, `Các môn`, review/privacy disclosure), and centered bottom B7 CTA button (**Đăng yêu cầu học cùng gia sư này**) preserving all visibility, Guest sign-in, Tutor switch race guards, and `returnTo` contracts.
- **R7 (Flexible-Schedule Monthly Income — 4-Week Equivalent)**: `calculateMonthlyIncomeEstimate` computes `sessions_per_week × 4` sessions/month for `schedule_type === "flexible"` (per-session or legacy hourly via `session_minutes / 60`), labeling the card clearly as a flexible-schedule estimate based on weekly sessions.

---

## 8. Visual Polish — Global Compact Density, 2×3 Featured Sidebar & Scannable Cards (`D1`–`D6`) (historical layout)

- **D1 — Responsive Density Scale (`globals.css`, `layout.tsx`, `Header.tsx`)**:
  - **Mobile (`< 768 px`)**: Strictly preserves `min-h-[44px]` touch targets on all interactive buttons/links/inputs/selects and `16 px` form inputs (zero iOS zoom, WCAG touch target compliance).
  - **Desktop (`>= 768 px`)**: Compact high-legibility density: `.header-row` `min-height: 60px` (`padding-block: 6px`), `.shared-button` / desktop controls `min-h-[44px] md:min-h-[38px]` (`padding: 7px 14px`), standard page outer spacing `py-4 sm:py-5`, card padding `p-3.5 sm:p-4`, section spacing `space-y-4`, subpage `h1` `text-xl sm:text-2xl` (`20–24 px`), minimum label/badge font `14 px` (`text-sm`).
- **D2 — Slim Orphan-Free Hero & Removal of Narrow Internal Clamps**:
  - `HomeMarketplace.tsx`: Remove `max-w-xl` / `max-w-2xl` inside Loading, Admin, Tutor, and Guest/Learner Hero banners and remove `lg:max-w-[960px]` on Featured Tutors. Tighten Hero `h1` to `text-2xl sm:text-3xl lg:text-[34px] leading-tight` and Hero padding to `py-5 sm:py-6 px-4 sm:px-6`, plus compact Trust Bar (`p-2.5 sm:p-3`) so Tutor Hero `"với lịch dạy của bạn"` and subtitle render on a single line each on `1,280 px` and `1,440 px` and discovery content starts above the fold on `1,280 × 720`.
  - Remove narrow internal text/panel clamps on `PublicTutorDetail.tsx` (`max-w-xl` CTA note), `ai-cv/page.tsx` (`max-w-3xl`), `MyRequestsList.tsx` (`max-w-md`), and `AdminVerificationPortal.tsx` (`max-w-[560px]` action panels). Keep bounded widths strictly for `(auth)/*`, `AuthShell`, `.shared-dialog`, and `AvatarCropModal` crop canvases.
- **D3 — Featured portraits.** With a viewport width of at least 1024 px and a directory width of at least 58 rem, show a 240 px left rail with a blue heading and up to six complete 3:4 portrait links in two columns. With 620 px of viewport height or more, keep it 76 px below the top while scrolling the directory. Otherwise let it scroll normally. Narrow layouts move the portraits below the filters.
- **D4 — High-Density Scannable Class Card & Balanced Filters (`PublicClassBoard.tsx`)**:
  - Filter panel: symmetrical 4-column desktop grid (`sm:grid-cols-2 lg:grid-cols-4 gap-3`), placing 7 filters + aligned `Đặt lại bộ lọc` button in the 8th slot so both rows are completely filled with zero trailing empty gap.
  - Shared single monthly-income disclaimer banner displayed **once** below/beside the `Tháng dự kiến` selector at the top of the board instead of repeated on every card.
  - Each class card (`md:grid-cols-2 xl:grid-cols-3 gap-4`):
    - **Slim Blue Header Bar** (`bg-accent text-white px-3.5 py-2 flex items-center justify-between gap-2`): `MS: REQ-XXXXXX` on left; concise status (`Đang tuyển` / `Đã giao`) + schedule pill (`Lịch cố định` / `Linh hoạt`) on right.
    - **Compact Inline Body** (`p-3.5 space-y-1.5 text-sm`): concise `Nhãn: Giá trị` lines with crisp `15 px` icons: `Lớp dạy` (accent bold subject + grade), `Địa chỉ` (`line-clamp-1`), merged `Học phí` (bold monthly estimate + parenthetical unit rate & session count on one line, or unit rate when `showMonthlyIncome=false`), `Số buổi` (`X buổi/tuần · Y phút/buổi`), `Lịch học` (`line-clamp-1`), `Hình thức`, and optional `Yêu cầu` (`line-clamp-1` rendered ONLY when non-empty; zero `"Chưa cung cấp."` / `"Chưa có yêu cầu bổ sung."` / `"Chưa có ghi chú bổ sung."` filler rows).
    - **Compact Footer** (`px-3.5 py-2.5 border-t border-line flex justify-end`): compact **`Xem chi tiết →`** CTA (omits repeated `"Chỉ hiển thị thông tin công khai"` note per card).
- **D5 — High-Density Scannable Tutor Card (`PublicTutorDirectory.tsx`)**:
  - Card grid (`sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4`, `p-3.5`):
    - Top row: `52 px` `aspect-[3/4]` portrait + `Tên gia sư` (`text-base font-bold line-clamp-1`), `Mã số: {tutor_code}` (`text-sm font-bold text-accent`), and `Trường` (`text-sm text-muted line-clamp-1`).
    - Body (`space-y-1 text-sm border-t border-line pt-2.5`): 4 compact inline rows — `Hiện là` (`{group} · {gender}` + inline `Đã xác minh` icon), `Môn dạy` (`line-clamp-1`), `Nhận dạy` (`line-clamp-1`), `Khu vực` (`line-clamp-1` including teaching formats). Omit long `bio` paragraphs from list cards (full bio/methods/strengths/experience display on `/tutors/[id]`).
    - Footer (`border-t border-line pt-2.5 flex items-center justify-between gap-2`): concise `Chưa có đánh giá xác thực` + compact **`Xem hồ sơ →`** button.
- **D6 — Secondary List & Form Compact Multi-Column Density**:
  - Card-list pages (`MyRequestsList`, `MyApplicationsList`, `AdminCandidateSelectionPortal`, `bookings/page.tsx`, `TransactionListView`) use `grid-cols-1 lg:grid-cols-2 gap-4` with compact `p-4` cards so cards never stretch across 1,400 px single columns.
  - Detail, form, and admin views (`PublicClassDetail`, `PublicTutorDetail`, `CandidateQueueView`, `TuitionRequestWizard`, `TutorRegistrationWizard`, `TutorProfileWorkspace`, `TutorScheduleCalendar`, `VerificationStatusView`, `AdminVerificationPortal`, `AdminDisputeDetail`, `account/settings`, `tutor/ai-cv`, `support/*`, `transactions/[id]/*`, `bookings/[id]/*`) standardize outer spacing `py-4 sm:py-5`, card padding `p-4 sm:p-5`, section gaps `space-y-4`, subpage `h1` `22–24 px`, desktop controls `38 px`, and balanced 2-column desktop grids where appropriate.

---

## 9. Layout Polish — Full-Bleed Header & Tall Hero, Centered 1,200 px Content, Trust Bar Removal & Header Navigation (`E1`–`E3`)

- **E1 — Full-Width Header, Full-Bleed Tall Homepage Hero & Centered `1,200 px` Content Shell**:
  - Global Header (`.header-row`, `.header-feedback` in `globals.css`): remains full viewport width (`width: 100%; max-width: none; padding-inline: clamp(16px, 2vw, 32px)`).
  - Route-aware `<MainShell>` (`src/frontend/src/components/layout/MainShell.tsx` mounted by `layout.tsx`): applies `flex-1 w-full focus:outline-none` on `/` so ONLY the homepage yellow Hero banner renders `100%` edge-to-edge full-bleed (`border-y border-gold-line bg-warm`, zero horizontal scrollbars), and applies `flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 focus:outline-none` on all other routes. `.form-shell` restores `max-width: 720px; width: 100%; margin-inline: auto;`.
  - Guest, Learner and Tutor discovery use a full-width gold hero with a decorative desk illustration beside the copy, stacked above it on mobile. Admin keeps a separate welcome banner.
  - Within the 1200 px container, place up to six uncropped 3:4 portrait links beside search and results on desktop or below the filters on narrow screens. Preserve all six filters, responsive disclosure, deep links and return position. Tutor mode displays class cards directly below the raised panel. Changing any of the five class filters updates the cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header.
- **E2 — Trust Bar Removal (`HomeMarketplace.tsx`)**:
  - Remove the 4-card *"Cam kết nền tảng TutorBridge"* Trust Bar completely from the homepage for both Guest and signed-in Learner; the centered `★ Gia sư tiêu biểu` + `Tìm kiếm gia sư đầy đủ` workspace renders directly beneath the full-bleed Hero banner.
- **E3 — Header Navigation Promotion & Homepage Tab Switcher Removal (`navigation.ts`, `HomeMarketplace.tsx`)**:
  - Remove the `[ Tìm gia sư | Bảng tin lớp ]` pill tab bar (and embedded Class Board tab) from `HomeMarketplace.tsx`.
  - Update `areaNavigation` in `src/frontend/src/components/navigation/navigation.ts`:
    - `guest`: `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`)
    - `learner`: `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`), `Yêu cầu học của tôi` (`/requests`), `Lịch học` (`/bookings`) (`/messages` strictly hidden; Learner Account dropdown continues hiding `Hồ sơ gia sư`)
    - `tutor` & `admin`: unchanged.

---

## 10. Final UI Streamlining (`F1`–`F6`)

- **F1 & F2 — Simplified 4-Week Class Board Tuition (`PublicClassBoard.tsx`, `monthlyIncome.ts`)**:
  - Remove both the **Tháng dự kiến** `<input type="month">` control and the top `class-board-income-disclaimer` banner on Tutor home and `/classes`.
  - Compute monthly tuition uniformly for both fixed and flexible schedules via `calculateFourWeekMonthlyTuition` (`sessions_per_week × 4 × budget`, or `× (session_minutes / 60)` for legacy hourly classes), displaying concisely on every class card as **`Học phí: <VND>/tháng ước tính cho 4 tuần, chưa trừ phí nhận lớp (<rate>)`** (or `Học phí: Chưa xác định (<rate>)` if budget/weekly sessions are invalid).
- **F3 — Flexible Schedule Label (`PublicClassBoard.tsx`)**:
  - Keep `schedule_type === "fixed"` labeled **`Lịch cố định`**, and relabel `schedule_type === "flexible"` on the class card blue header bar (and `Loại lịch học` filter option) to **`Lịch sắp xếp`**.
- **F4 — Tutor Profile Cleanup (`TutorProfileWorkspace.tsx`)**:
  - Remove the bottom `<Link href="/tutors/register">Cập nhật giấy tờ xác minh</Link>` button (keeping `Trạng thái xác minh`).
  - Omit `"Đang công khai trên danh sách"` on the left identity card (render `"Đang tạm ẩn khỏi danh sách"` only when `!prof.is_public`).
- **F5 — Flush Embedded Homepage Search (`PublicTutorDirectory.tsx`)**:
  - Embedded discovery places tutor filters above the portraits and preserves standalone navigation.
- **F6 — Featured Tutors 6-Portrait Cap without "Xem tất cả" Button (`HomeMarketplace.tsx`)**:
  - Show the actual positive count as “N gia sư” only after loading. Keep the links avatar-only with accessible names and an initials fallback.
- **F7 — Tuition filter.** **Học phí/buổi** keeps the original session ranges below 200,000, 200,000–300,000 inclusive, 300,000–400,000 inclusive and above 400,000 VND. The query names and endpoint are unchanged.
- **F8 — Admin-Moderated Tutor Card Avatar Updates (`Migration #22`, `tutor_profiles.py`, `TutorProfileWorkspace.tsx`, `AdminVerificationPortal.tsx`)**:
  - Moving `tutor_avatar_url` changes into `tutor_profile_revisions.proposed_tutor_avatar_url` ensures verified Tutors cannot bypass content moderation; the public portrait updates only when Admin approves the revision in `AdminVerificationPortal.tsx`.

## Current presentation rules

After authentication resolves, guests and learners see the illustrated desk hero and a single scrolling directory. On desktop, a 240 px rail of up to six portraits stays beside the six filters and two-column results as the page scrolls. Short screens use normal page scrolling. On narrow screens, the portraits wrap below the filters. Each link shows the entire 3:4 registration portrait or framed initials and exposes the tutor name. The featured heading shows **n/6** portraits, independent of search results. With an applied search or filter, **Gia sư phù hợp** shows the matching total separately after a successful response. Loading and errors never imply zero matches. Keep one **Đặt lại bộ lọc** action at the right of the applied criteria row. It clears the draft, filters and pagination, preserves unrelated URL parameters and returns focus to search. With no matches, **Điều chỉnh bộ lọc** returns to search without clearing anything. Tutor mode displays class cards directly below the raised panel. Changing any of the five class filters updates the cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header. Admin sees the banner without public listing requests.

Tutor home and `/classes` share five filters: subject, grade, area, schedule and **Học phí/buổi**. Below 640 px, **Bộ lọc khác** reveals the last three controls and counts their active values even when collapsed. Price ranges apply to session rates only. The monthly estimate covers four weeks before fees. Legacy hourly rates keep their unit and use session duration. Loading and failures never imply zero classes.

Below 768 px, the desk illustration sits alongside the title and the supporting sentence spans the row below. The heading scales from 1.625 to 2.25 rem. Use **Tìm theo tên, mã số gia sư, trường học** as the muted hint on `/` and `/tutors`. Below 20 rem of field width, wrap the same text above the input. Keep entered text at full contrast. Let long filter values wrap without losing native selection, keyboard controls or visible focus. Below 16 rem in the hero, give the title the full row and hide the decorative desk. Desktop discovery keeps the larger illustration and a raised search panel. An unfiltered empty list shows “Chưa có lớp học nào”. An empty filtered list shows “Không có lớp phù hợp với bộ lọc”. The filter bar has the only reset button. After a failed publication lookup, keep the reference visible and advise saving it before checking again.

Retain unsubmitted keywords when filters change and announce that search is pending until Enter or **Tìm kiếm**. Show only positive secondary filter counts. Display the session unit once per price chip, with Vietnamese thousands separators.

On the class board (`/` and `/classes`), wait for resolved auth, cache public summaries by viewer, role, and query without persisting private invitations (cleared on viewer change), key scroll restoration by board location (`home`/`classes`, not viewer; cleared on viewer change), strip private summaries on bfcache restore or error retention, and pin open, unexpired, unaccepted targeted direct-booking invitations (`Đăng ký trực tiếp · Còn X ngày phản hồi` and `Dành riêng cho bạn · Ghim đầu trang`) first on page 1 strictly for the intended verified tutor. `MyApplicationsList` and `MyRequestsList` use Tutor/Learner mode guards, 30 s in-memory `privateListCache` (never persisted) with `hasFreshData`-gated mutations, 7-tab vs 4-tab filtering, `"Đã có gia sư nhận"` / `"Đang tạm dừng tuyển"` badges, re-apply / recovery links, and direct-booking deadline notices.
