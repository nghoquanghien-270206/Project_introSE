# Frontend Routes, Role Layouts & UI/UX Contracts: Wave 007 (B1–B7)

**Date**: 2026-12-10 | **Spec**: [../spec.md](../spec.md) | **Plan**: [../plan.md](../plan.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Global Header & Role Navigation Contract (`B2`)

### 1.1. Main Navigation (`src/frontend/src/components/navigation/navigation.ts`)

| Role / Area | Main Navigation Items | Preserved Rules |
| :--- | :--- | :--- |
| **Guest** | `Trang chủ` (`/`), `Bảng tin lớp` (`/classes`) | Keeps public access to Class Board; `/tutors` route remains directly reachable. |
| **Learner** | `Yêu cầu học của tôi` (`/requests`), `Lịch học` (`/bookings`) | Removes standalone `Tìm gia sư` and `Bảng tin lớp`; `/messages` stays hidden. |
| **Tutor** | `Trang chủ` (`/`), `Ứng tuyển của tôi` (`/applications`), `Lịch dạy` (`/tutors/schedule`), `Giao dịch` (`/transactions`) | Replaces `Bảng tin lớp` with `Trang chủ`; `/messages` stays hidden; `Hồ sơ gia sư` stays in Account menu. |
| **Admin** | `Xác minh gia sư` (`/admin?view=verification`), `Chọn gia sư cho lớp` (`/admin?view=selections`), `Giao dịch` (`/admin?view=transactions`), `Tranh chấp và hoàn phí` (`/admin?view=disputes`) | Unchanged. Logo always links to `/`. |

### 1.2. Role Switching vs Notification Bell Contract (`src/frontend/src/components/navigation/Header.tsx`)

- **Logo**: Always links to `/` across Guest, Learner, Tutor, and Admin.
- **Active Nav State**: `isNavItemActive` strips hash fragments so Tutor `Trang chủ` (`/`) remains active when navigating to `/#market`.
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
2. **Trust Bar (*Cam kết nền tảng TutorBridge*)** — **Preserved from Wave 006**:
   - Retains the 4-card gold-bordered commitment strip.
   - Retains item 4 title `"Báo cáo tiến độ 30 ngày đầu"` and updates its detail copy to omit `"lịch học thử"`:
     - Title: `"Báo cáo tiến độ 30 ngày đầu"`
     - Detail: `"Theo dõi lịch dạy cố định và tiến độ lớp học trong tháng đầu nhận lớp"` *(zero `"học thử"` substring)*.
3. **Simultaneous 30/70 Dual-Column Discovery Grid (`id="market"`)**:
   - Desktop (`lg` `>= 1024px`): 12-column grid — left `lg:col-span-4` (~30%) **Gia sư tiêu biểu** (up to 6 tutors from `listPublicTutors({ limit: 6, offset: 0 })`, independent of right-column filters) + right `lg:col-span-8` (~70%) `<PublicTutorDirectory embedded />`.
   - Both columns on desktop support independent vertical scrolling (`lg:max-h-[...]` + `lg:overflow-y-auto`) with `tabIndex={0}` and accessible region labels (`aria-label="Danh sách gia sư tiêu biểu"`, `aria-label="Tìm kiếm gia sư đầy đủ"`) and visible `3 px` `:focus-visible` ring.
   - Mobile (`< 1024px`): columns stack vertically with zero horizontal overflow.

### 2.3. Tutor Mode Homepage (`!isAdmin && mode === "tutor"`)
1. **Tutor Hero Banner**:
   - Headline: **Tìm lớp phù hợp** / **Đồng hành cùng người học**.
   - Action links: jump to `#market` (Class Board) and `/tutor/profile` (**Hồ sơ gia sư**).
   - No Learner **Đăng yêu cầu học** or **Trở thành gia sư** buttons, and no Learner Trust Bar clutter.
2. **Embedded Full Class Board (`id="market"`)**:
   - Renders `<PublicClassBoard embedded showMonthlyIncome />` directly on `/`.
   - Zero `listPublicTutors` requests triggered in Tutor Mode.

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
  - Saves & restores scroll position of the embedded scrollable container (and passes `returnTo` pointing to current `/?...#tutor-search` into `/tutors/[id]` links).
- Standalone `/tutors` page renders `<PublicTutorDirectory />` (`embedded={false}`) unchanged for direct links.

### 3.2. `PublicTutorDetail.tsx` (`B1` returnTo + `B7` Nomination CTA)
- **Return Link (`resolveBackTarget`)**:
  - Preserves `from=admin-selections` and `from=applications`.
  - Accepts safe internal `returnTo` starting with `/` (including `/?...` and `/tutors...`, strictly rejecting `//` or protocol schemes); uses label `"Quay lại trang chủ"` when returning to `/` and `"Quay lại kết quả"` when returning to `/tutors`.
- **B7 Primary CTA — `Đăng yêu cầu học cùng gia sư này`**:
  - **Visible** when: NOT `isAdmin`, `from !== "admin-selections"`, AND NOT own profile (`!(currentUserId && tutor.account_id === currentUserId)`).
  - Displays short Vietnamese note underneath/beside the button: `"Gia sư sẽ nhận lời mời ứng tuyển lớp của bạn. Quản trị viên sẽ xem xét và chọn gia sư phù hợp."`
  - **Guest click**: opens shared `<SignInRequired />` dialog with `next = "/requests/new?preferredTutorProfileId=" + encodeURIComponent(tutor.profile_id)` and clear Vietnamese action text.
  - **Learner Mode click**: navigates directly to `/requests/new?preferredTutorProfileId=<profile_id>`.
  - **Tutor Mode click** (viewing another tutor's profile): opens a clean confirmation/guidance dialog or inline action allowing one-step switch to Learner Mode (`switchMode("learner")`) then navigating to `/requests/new?preferredTutorProfileId=<profile_id>` (with loading/error state and no redirect if switch fails).

---

## 4. Class Board, Monthly Income, Class Detail & My Applications (`B3`, `B5`, `B7`)

### 4.1. `PublicClassBoard.tsx` & `src/app/classes/page.tsx` (`B3`)
- Supports `embedded?: boolean` and `showMonthlyIncome?: boolean` (enabled both on Tutor homepage and on `/classes/page.tsx`).
- **Removes** the **Đăng yêu cầu học** button from `PublicClassBoard`.
- Adds a labeled month selector (`<input type="month">` or accessible month/year selector defaulting to `getCurrentVietnamMonth()`, `min-h-[44px]`, `16 px` mobile text) with clear label `"Tháng dự kiến"`.
- Replaces four-week estimate text on each class card with **Lương tháng MM/YYYY dự kiến**:
  - Fixed per-session / legacy hourly: displays formatted VND + expected session count (`"(9 buổi trong tháng 12/2026)"`) + concise note (`"Ước tính khi dạy đủ lịch cả tháng, chưa trừ phí nhận lớp; thu nhập thực tế phụ thuộc số buổi đã dạy."`).
  - Flexible / missing / invalid slots: displays **Chưa xác định** with concise reason (`"Lịch linh hoạt chưa chốt ngày học cố định"`).
- Displays session duration once (`formatDurationMinutes(cls.session_minutes)` — e.g., `90 phút/buổi`, never `90 phút/buổi / buổi`).

### 4.2. `PublicClassDetail.tsx` (`B5` & `B7` + Preserved Apply Modal)
- **Back link**: in Tutor Mode (`mode === "tutor"`), navigates to `/#market`; in Guest/Learner modes, keeps `/classes`.
- **Schedule section (`B5`)**: removes the duplicated `formatScheduleSummary(detail.schedule_slots)` line above the slot tiles; renders heading **Lịch học cố định** for `schedule_type === "fixed"` and **Giờ rảnh của người học** for `schedule_type === "flexible"`.
- **B7 Invitation Banner**: when `viewerState?.is_preferred_tutor === true`, displays a prominent, high-contrast positive banner above the action card: `"Bạn được người học đề xuất cho lớp này"` explaining that the Learner invited them to apply and inviting them to review the schedule and submit an application (or switch to Tutor Mode if currently in Learner Mode). Never rendered when `is_preferred_tutor` is false/absent.
- **Preserved Wave 006 Apply Modal (`P5`)**: keeps `proposed_rate: null` (no proposed-rate input field), `DEFAULT_APPLY_NOTE`, and authoritative suspended-tutor notices unchanged.

### 4.3. `MyApplicationsList.tsx` (`B3` + Preserved Engagement Recovery)
- Updates `"Tìm lớp trên Bảng tin"` / `"Khám phá bảng tin lớp"` links in Tutor Mode to `/#market`.
- **Preserved (`P4`)**: keeps `engagementHref`, missing-engagement recovery button (`POST /api/transactions/from-application/{id}`), `provisioningId` loading state, and per-application `provisionError` binding strictly untouched.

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
    - If valid: displays a summary card (avatar, `display_name`, institution, verified badge, note about Admin `UC-16` selection, and **Bỏ đề xuất** button `min-h-[44px]`).
    - Prefills only empty/untouched fields with compatible defaults from the tutor's approved profile (e.g., first approved subject if `subject === ""`, first approved grade if `grade === ""`, compatible `learningMode` if tutor only teaches `"online"` or `"in_person"`).
  - Shows nominated tutor on Step 3 Review before publishing; sends `preferred_tutor_profile_id: preferredTutor?.profile_id ?? null` in `POST /api/requests`.

### 5.3. `MyRequestsList.tsx` (`B6` + `B7`)
- **B6**: `FILTER_TABS` contains exactly 4 items: `Tất cả` (`all`), `Đang tuyển` (`available`), `Đã giao lớp` (`assigned`), `Đã đóng` (`cancelled`). Removes `Đang học thử` (`in_trial`).
- Any existing item with `item.status === "in_trial"` remains visible under `Tất cả` with badge label **Chờ cập nhật trạng thái** (neutral/warning badge) without mutating stored data.
- **B7**: If `item.preferred_tutor` is present, renders a clear pill/row (`Gia sư đề xuất: {item.preferred_tutor.display_name}` linking to `/tutors/{profile_id}`) on the request card.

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

## 7. PR #141 Review Refinements (`R1`–`R8`)

- **R1 (Full-Width Fluid Layout)**: `<main>` (`layout.tsx`), `.header-row` & `.header-feedback` (`globals.css`), and primary page wrappers expand to `w-full max-w-none` with balanced edge padding (`px-4 sm:px-6 lg:px-8 xl:px-10`) and wider responsive grids (`xl:grid-cols-3`, `2xl:grid-cols-4`). Dialogs (`.shared-dialog`) and auth cards (`.auth-shell`) retain readable bounded widths.
- **R2, R3, R8 (Guest/Learner Homepage & Learner Header Navigation)**:
  - `navigation.ts` Learner items: `Trang chủ` (`/`), `Bảng tin lớp` (`/classes`), `Yêu cầu học của tôi` (`/requests`), `Lịch học` (`/bookings`); `/messages` remains hidden.
  - `HomeMarketplace.tsx` (Guest & Learner): Hero Banner → Trust Bar → **Gia sư tiêu biểu** avatar-only strip (up to 6 clickable `aspect-[3/4]` portrait cards with accessible `aria-label` + tooltip, zero text lines) → 2-tab full-width **page-scrolling** (no inner fixed-height scroll box) workspace: **Tìm gia sư** (default, `<PublicTutorDirectory embedded />`) and **Bảng tin lớp** (`<PublicClassBoard embedded showMonthlyIncome />`).
- **R4 (Learner Account Dropdown)**: `Header.tsx` hides `<Link href="/tutor/profile">Hồ sơ gia sư</Link>` when `mode === "learner"` and displays it strictly when `mode === "tutor"` (desktop dropdown & mobile compact menu); keeps `Trạng thái xác minh`.
- **R5 (3×4 Tutor Card Portrait Crop & Upload)**: `AvatarCropModal` supports `aspectRatio?: "1:1" | "3:4"`. `TutorRegistrationWizard` (Step 1) mandates uploading a portrait photo auto-cropped to `3:4` (`360×480` JPEG) into Supabase Storage `avatars` bucket and submitted as `tutor_avatar_url`. `TutorProfileWorkspace` displays the `3:4` card photo + `Mã số` (`tutor_code`) and lets verified Tutors replace `tutor_avatar_url` immediately. `AdminVerificationPortal` displays submitted `tutor_avatar_url` (`3:4`) during `UC-09` review.
- **R6 (Structured `THÔNG TIN GIA SƯ` Card on `PublicTutorDetail.tsx`)**: Full-width blue card header (`THÔNG TIN GIA SƯ`), upper 2-column block (left `3:4` portrait photo with top-left `Đã xác minh` badge + right `Label: Value` rows for `Mã số`, `Tên gia sư`, `Hiện là`, `Giới tính`, `Trường`, `Học vấn / Chuyên môn`, `Hình thức dạy`, `Khu vực dạy`), middle stacked sections (`Giới thiệu bản thân`, `Phương pháp giảng dạy`, `Ưu điểm`, `Kinh nghiệm`, `Nhận dạy`, `Các môn`, review/privacy disclosure), and centered bottom B7 CTA button (**Đăng yêu cầu học cùng gia sư này**) preserving all visibility, Guest sign-in, Tutor switch race guards, and `returnTo` contracts.
- **R7 (Flexible-Schedule Monthly Income — 4-Week Equivalent)**: `calculateMonthlyIncomeEstimate` computes `sessions_per_week × 4` sessions/month for `schedule_type === "flexible"` (per-session or legacy hourly via `session_minutes / 60`), labeling the card clearly as a flexible-schedule estimate based on weekly sessions.

---

## 8. PR #141 Visual Polish — Global Compact Density, 2×3 Featured Sidebar & Scannable Cards (`D1`–`D6`)

- **D1 — Responsive Density Scale (`globals.css`, `layout.tsx`, `Header.tsx`)**:
  - **Mobile (`< 768 px`)**: Strictly preserves `min-h-[44px]` touch targets on all interactive buttons/links/inputs/selects and `16 px` form inputs (zero iOS zoom, WCAG touch target compliance).
  - **Desktop (`>= 768 px`)**: Compact high-legibility density: `.header-row` `min-height: 60px` (`padding-block: 6px`), `.shared-button` / desktop controls `min-h-[44px] md:min-h-[38px]` (`padding: 7px 14px`), standard page outer spacing `py-4 sm:py-5`, card padding `p-3.5 sm:p-4`, section spacing `space-y-4`, subpage `h1` `text-xl sm:text-2xl` (`20–24 px`), minimum label/badge font `14 px` (`text-sm`).
- **D2 — Slim Orphan-Free Hero & Removal of Narrow Internal Clamps**:
  - `HomeMarketplace.tsx`: Remove `max-w-xl` / `max-w-2xl` inside Loading, Admin, Tutor, and Guest/Learner Hero banners and remove `lg:max-w-[960px]` on Featured Tutors. Tighten Hero `h1` to `text-2xl sm:text-3xl lg:text-[34px] leading-tight` and Hero padding to `py-5 sm:py-6 px-4 sm:px-6`, plus compact Trust Bar (`p-2.5 sm:p-3`) so Tutor Hero `"Đồng hành cùng người học"` and subtitle render on a single line each on `1,280 px` and `1,440 px` and discovery content starts above the fold on `1,280 × 720`.
  - Remove narrow internal text/panel clamps on `PublicTutorDetail.tsx` (`max-w-xl` CTA note), `ai-cv/page.tsx` (`max-w-3xl`), `MyRequestsList.tsx` (`max-w-md`), and `AdminVerificationPortal.tsx` (`max-w-[560px]` action panels). Keep bounded widths strictly for `(auth)/*`, `AuthShell`, `.shared-dialog`, and `AvatarCropModal` crop canvases.
- **D3 — Sticky Left `★ Gia sư tiêu biểu` `2×3` Sidebar (`HomeMarketplace.tsx`)**:
  - Guest & Learner desktop (`>= 1,024 px`): `grid grid-cols-1 gap-5 lg:grid-cols-[248px_minmax(0,1fr)] items-start`.
  - Left column (`data-testid="home-featured-tutors-strip"`, `lg:sticky lg:top-20`): card with blue header bar (`bg-accent text-white px-3.5 py-2.5`) titled `★ Gia sư tiêu biểu` + count badge (`{n}/6`), tight **`grid-cols-3 sm:grid-cols-6 lg:grid-cols-2 gap-2 p-2.5`** holding up to 6 `aspect-[3/4]` avatar-only portrait links (`aria-label`, `title`, zero visible text metadata), and compact footer button **`Xem tất cả →`** (switches to Tutor tab & scrolls/focuses `#market`).
  - Right column: full-width page-scrolling discovery workspace with **Tìm gia sư** (default) / **Bảng tin lớp** tab switcher, balanced compact filter bar, and compact 3-column card grid.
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

## 9. PR #141 Layout Polish — Full-Bleed Header & Tall Hero, Centered 1,200 px Content, Trust Bar Removal & Header Navigation (`E1`–`E3`)

- **E1 — Full-Width Header, Full-Bleed Tall Homepage Hero & Centered `1,200 px` Content Shell**:
  - Global Header (`.header-row`, `.header-feedback` in `globals.css`): remains full viewport width (`width: 100%; max-width: none; padding-inline: clamp(16px, 2vw, 32px)`).
  - Route-aware `<MainShell>` (`src/frontend/src/components/layout/MainShell.tsx` mounted by `layout.tsx`): applies `flex-1 w-full focus:outline-none` on `/` so ONLY the homepage yellow Hero banner renders `100%` edge-to-edge full-bleed (`border-y border-gold-line bg-warm`, zero horizontal scrollbars), and applies `flex-1 w-full max-w-[1200px] mx-auto px-4 md:px-6 focus:outline-none` on all other routes. `.form-shell` restores `max-width: 720px; width: 100%; margin-inline: auto;`.
  - Homepage Yellow Hero (`HomeMarketplace.tsx` for Loading, Admin, Tutor, Guest/Learner): restores original tall display proportions (`py-8 sm:py-10` Guest/Learner/Tutor, `py-10 sm:py-14` Admin, `h1` `text-3xl sm:text-5xl lg:text-[56px] font-bold leading-[1.08] tracking-tight`, 2 stacked lines `"Đúng gia sư"` / `"Vững từng bước"` and `"Tìm lớp phù hợp"` / `"Đồng hành cùng người học"` without any narrow `max-w-2xl` clamp so `"Đồng hành cùng người học"` and subtitles never orphan-wrap).
  - Homepage Content Below Hero (`HomeMarketplace.tsx`): wrapped inside `w-full max-w-[1200px] mx-auto px-4 md:px-6` — preserving the sticky left `2×3` `★ Gia sư tiêu biểu` sidebar (`lg:grid-cols-[240px_minmax(0,1fr)] gap-5`), compact blue-header `PublicClassBoard` cards, and compact `PublicTutorDirectory` cards (using `sm:grid-cols-2 lg:grid-cols-3` filters & `sm:grid-cols-2` embedded cards beside the sidebar, and `sm:grid-cols-2 lg:grid-cols-3` on standalone `/tutors`).
- **E2 — Trust Bar Removal (`HomeMarketplace.tsx`)**:
  - Remove the 4-card *Cam kết nền tảng TutorBridge* Trust Bar completely from the homepage for both Guest and signed-in Learner; the centered `★ Gia sư tiêu biểu` + `Tìm kiếm gia sư đầy đủ` workspace renders directly beneath the full-bleed Hero banner.
- **E3 — Header Navigation Promotion & Homepage Tab Switcher Removal (`navigation.ts`, `HomeMarketplace.tsx`)**:
  - Remove the `[ Tìm gia sư | Bảng tin lớp ]` pill tab bar (and embedded Class Board tab) from `HomeMarketplace.tsx`.
  - Update `areaNavigation` in `src/frontend/src/components/navigation/navigation.ts`:
    - `guest`: `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`)
    - `learner`: `Trang chủ` (`/`), `Tìm gia sư` (`/tutors`), `Bảng tin lớp` (`/classes`), `Yêu cầu học của tôi` (`/requests`), `Lịch học` (`/bookings`) (`/messages` strictly hidden; Learner Account dropdown continues hiding `Hồ sơ gia sư`)
    - `tutor` & `admin`: unchanged.

---

## 10. PR #141 Final UI Streamlining (`F1`–`F6`)

- **F1 & F2 — Simplified 4-Week Class Board Tuition (`PublicClassBoard.tsx`, `monthlyIncome.ts`)**:
  - Remove both the **Tháng dự kiến** `<input type="month">` control and the top `class-board-income-disclaimer` banner across both Tutor homepage (`/#market`) and standalone `/classes`.
  - Compute monthly tuition uniformly for both fixed and flexible schedules via `calculateFourWeekMonthlyTuition` (`sessions_per_week × 4 × budget`, or `× (session_minutes / 60)` for legacy hourly classes), displaying concisely on every class card as **`Học phí: <VND>/tháng (<rate>)`** (or `Học phí: Chưa xác định (<rate>)` if budget/weekly sessions are invalid).
- **F3 — Flexible Schedule Label (`PublicClassBoard.tsx`)**:
  - Keep `schedule_type === "fixed"` labeled **`Lịch cố định`**, and relabel `schedule_type === "flexible"` on the class card blue header bar (and `Loại lịch học` filter option) to **`Lịch sắp xếp`**.
- **F4 — Tutor Profile Cleanup (`TutorProfileWorkspace.tsx`)**:
  - Remove the bottom `<Link href="/tutors/register">Cập nhật giấy tờ xác minh</Link>` button (keeping `Trạng thái xác minh`).
  - Omit `"Đang công khai trên danh sách"` on the left identity card (render `"Đang tạm ẩn khỏi danh sách"` only when `!prof.is_public`).
- **F5 — Flush Embedded Homepage Search (`PublicTutorDirectory.tsx`)**:
  - When `embedded={true}`, omit the top `"Tìm kiếm gia sư đầy đủ"` heading, filter subtitle, and `"{total} kết quả"` counter so the search/filter card aligns flush with the top of the left `★ Gia sư tiêu biểu` sidebar (preserving `<h1>Tìm gia sư</h1>` on standalone `/tutors`).
- **F6 — Featured Tutors 6-Portrait Cap without "Xem tất cả" Button (`HomeMarketplace.tsx`)**:
  - Inside `data-testid="home-featured-tutors-strip"`, keep strictly the blue header bar (`★ Gia sư tiêu biểu` + `{n}/6`) and the tight `2×3` grid of up to `6` clickable `3:4` avatar-only portrait links, removing the bottom **`→ Xem tất cả`** button (`handleViewAllTutors` and unused `ArrowRight` import).
- **F7 — Unified `Mức lương` Class Board Filter (`PublicClassBoard.tsx`)**:
  - Replace the 3 separate controls (`Đơn vị học phí`, `Học phí/buổi tối thiểu (₫)`, `Học phí/buổi tối đa (₫)`) with 1 **`Mức lương`** `<select>` (`Mức lương`, `Dưới 200k/buổi`, `Từ 200k - 300k/buổi`, `Từ 300k - 400k/buổi`, `Trên 400k/buổi`) inside a balanced `3×2` desktop filter grid (`sm:grid-cols-2 lg:grid-cols-3`, 5 filters + `Đặt lại bộ lọc`).
- **F8 — Admin-Moderated Tutor Card Avatar Updates (`Migration #22`, `tutor_profiles.py`, `TutorProfileWorkspace.tsx`, `AdminVerificationPortal.tsx`)**:
  - Moving `tutor_avatar_url` changes into `tutor_profile_revisions.proposed_tutor_avatar_url` ensures verified Tutors cannot bypass content moderation; the public portrait updates only when Admin approves the revision in `AdminVerificationPortal.tsx`.
