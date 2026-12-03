# Feature Specification: Tuition Request, Tutor Search & Class Applications

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ
**Created:** 2026-11-29
**Status:** Clarified; design/task review and consistency analysis pending

## Scope & Functional Rules

This feature covers tutor discovery and public profiles (UC-12/UC-13), owned tuition requests and their official schedules (UC-14/UC-14a/UC-14b), class discovery and applications (UC-15), and candidate selection with reserve retention (UC-16).

- Public tutor profiles expose approved gender. Undisclosed values use a neutral label. Private applicant gender, credentials and contact details must never be queried for discovery.
- Tutor discovery excludes pricing filters, price sorting and public tutor rates. Until a verified review source is integrated, display “Chưa có đánh giá xác thực”; do not invent scores, counts or review text.
- New tuition requests use per-session tuition (“Học phí/buổi”) and one uniform session duration. Both fixed and flexible schedules allow 1–7 weekly sessions. Flexible availability is evaluated by total capacity; an availability window is not itself a purchased lesson.
- Four-week estimates equal per-session tuition × intended sessions per week × 4 and are explicitly estimates, not actual monthly invoices.
- Historical hourly requests remain readable in their original unit without numeric conversion or automatic closure. Proposed application rates must use the target class's stored unit.
- Public class cards and details show all UC-15 public fields, including day/time ranges, public learning context, tutor requirements and goals. Full addresses and private contacts remain excluded.
- Drafts stay in memory across the three wizard steps. An edited draft must not be discarded by internal navigation without confirmation. Canceling the leave dialog preserves the URL, current step and all fields; confirming leave discards the draft and continues to the intended destination. Reload or tab close uses the browser's native warning where supported; proceeding clears the draft. There is no durable or cross-device draft recovery.
- Signing out, account changes and session expiry preserve authentication boundaries; draft warnings must not prevent session revocation or expose a prior account's private draft.
- Publishing requires explicit confirmation and duplicate-safe reconciliation of uncertain results. A leave confirmation must not publish, resend, or mark an unresolved publication as failed.
- Selected applications display disabled “Thông báo lịch học” and “Thanh toán” placeholders with a clear not-yet-integrated explanation. These controls do not navigate, including when an engagement identifier exists. Future integration requires the owning module's destination and eligibility contract; selected status alone never authorizes payment, contact release or assignment.
- Schedule reporting and payments (UC-17a/UC-18) belong to Nguyễn Thúy Hiền. Tutor verification and teaching calendar (UC-07–UC-11) belong to Nguyễn Trần Trọng Nhân. Tuition reads external states and records its own domain events without implementing those workflows.
- Reuse one shared header, layout, authentication and navigation configuration. Limit the correction to protecting exits from the active request wizard; do not redesign unrelated modules.

## Integration & Verification Limits

- Request creation, public discovery, applications and candidate selection have local test evidence. Live authenticated acceptance remains unverified.
- Direct database enforcement of uniform fixed-session duration and application rate-unit parity has known gaps in the tested baseline. A database update has been reported applied but has not been independently verified in live acceptance; do not declare those gaps closed from application tests.
- Governance alignment with the constitution's two-day/trial-slot requirements remains unresolved. Existing constitution rules are not amended by this specification.
- Schedule/payment navigation integration is not implemented. Displaying the placeholders is distinct from completing that integration.
- The HTML prototype uses local fixture data and may simulate fewer flexible-scheduling cases than the implementation. It is not evidence of live authentication, persistence, payment or notification delivery.

## Clarifications

### Confirmed Functional Decisions

- Q: Should unsaved requests persist after reload or across devices? → A: No. Preserve drafts only during the active three-step wizard; warn before leaving an edited draft and clear it after confirmed leave, reload, tab close or sign-out.
- Q: How are new and legacy tuition units handled? → A: New requests use per-session tuition with uniform duration. Preserve historical hourly values; an application's proposed unit must match its class.
- Q: Does tutor discovery show prices or synthetic reviews? → A: No. Use public non-rate filters and an honest empty-review state.
- Q: Are schedule/payment handoffs already integrated? → A: No. The current scope displays disabled placeholders and keeps navigation integration incomplete; it does not implement another module's workflows.

### Session 2026-12-03

- Q: Should guarded wizard exits include browser Back/Forward in addition to links inside the website? → A: Yes. Protect same-tab header, logo, account-menu and form links and browser Back/Forward. Cancel retains the current URL, wizard step and fields; confirm discards the draft and completes the requested navigation once, without duplicate history entries or a Back/Forward loop.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Search Verified Tutors & View Public Profile (Priority: P1)

A Guest or signed-in Learner opens the dedicated Tutor Search page (`/tutors`), applies combined non-rate filters (`q`, subject, individual grade/level, gender via `approved_gender`, school/training institution, area/district or Online, and teaching format; per `2026-12-02` decision replacing `F1`, Tutor price filtering/sorting is removed), paginates results (`10` cards/page), opens a tutor's public profile (`/tutors/[id]`) to inspect public qualifications, subjects, teaching areas, and verified reviews (or an honest unrated state when absent), and returns to the search list with filters and scroll/page context intact. From the profile, a Learner can proceed to create a new tuition request without booking a trial lesson in the system.

**Why this priority**: Tutor discovery and public profile verification are the primary entry point for Visitors and Learners on TutorBridge and replace the current mocked homepage tutor grid and prohibited trial-booking modal.

**Independent Test**: Can be tested independently by loading `/tutors` as both Guest and Learner against real public verified tutor records, applying multiple non-rate filter combinations across the 14 distinct levels, opening `/tutors/[id]`, returning to verify preserved filter/page context, and confirming no private tutor documents, unapproved gender/contact details, fabricated ratings, Tutor pricing fields, or trial-booking controls appear.

**Acceptance Scenarios**:

1. **Given** a Guest or signed-in Learner opens `/tutors`, **When** verified, publicly listed tutors exist, **Then** the system displays only publicly authorized verified tutors (up to 10 per page), total matching count, active filter controls, and zero private credentials, phone numbers, emails, Tutor pricing, or `Đặt học thử` actions.
2. **Given** a user selects filters across Keyword (`q`), Subject, Grade/Level (any individual option from `Lớp 1` through `Lớp 12`, `Đại học`, or `Khác — Người đi làm / Học thêm`), Gender (`approved_gender`), School/Institution, Area/District, and Teaching Format (`Online` / `Trực tiếp`), **When** filters change, **Then** matching tutors display public attributes (without Tutor price fields), applied filter chips appear with individual removal (`×`) and `Đặt lại bộ lọc` controls, and `Khác` returns relevant tutors without merging into K–12 or University.
3. **Given** search results render with deterministic default ordering (`verified_at`, `updated_at`, `profile_id.asc`), **When** verified review scores are absent, **Then** cards remain deterministically ordered over persisted public attributes without inventing a rating/price ranking algorithm or synthesizing scores.
4. **Given** filter criteria match zero tutors, **When** results update, **Then** all filter controls remain visible with an empty-match recovery prompt (`Không tìm thấy gia sư phù hợp`) and reset actions, without falling back to private applicant data.
5. **Given** a user opens a tutor's public profile (`/tutors/[id]`) from search results (or from a Learner's candidate queue), **When** the profile renders, **Then** it displays public identity, school/academic details, verification badge (`Hồ sơ đã xác minh`), subjects, exact supported levels, teaching areas/formats, public gender if authorized and disclosed (`Chưa cung cấp` if null or `prefer_not_to_say`), biography/teaching methods, and either existing verified reviews or an honest empty/unrated state (`Chưa có đánh giá xác thực`) with zero fabricated scores/reviews or Tutor pricing; clicking `← Quay lại kết quả` restores the prior filters, page, and list position.
6. **Given** an unverified, hidden, suspended, or nonexistent tutor profile URL is opened, **When** loading finishes, **Then** the system displays a clear unavailable-profile state with navigation back to Tutor Search and leaks no private application or suspended profile fields.
7. **Given** a Guest on a public profile or homepage CTA triggers a protected Learner action (`Đăng yêu cầu học`), **When** clicked, **Then** the shared `Yêu cầu đăng nhập` modal opens in place preserving the return destination without auto-submitting any request after sign-in.
8. **Given** the tutor data request fails, **When** loading ends, **Then** the system renders a recoverable error state with `Thử lại` and never substitutes hardcoded sample tutors as real records.

---

### User Story 2 - Create, Publish & Manage Owned Tuition Requests with Official Schedule (Priority: P1)

An authenticated user in `Người học` (Learner) mode views `Yêu cầu học của tôi`, creates a new tuition request via the 3-step form (1: Class info & privacy-separated address, 2: Official weekly learning schedule using either `Lịch cố định` or `Giờ rảnh linh hoạt` starting from 1 day/week, 3: Full review & explicit publish), publishes it durably to the Class Board, or closes an eligible open request with a mandatory reason.

**Why this priority**: Request creation and official schedule declaration (`UC-14` / `UC-14a–b`) supply the live demand data for the Class Board (`UC-15`) and candidate queue (`UC-16`) and establish the 4-week monthly tuition basis used downstream.

**Independent Test**: Can be tested independently by signing in as a Learner, completing both a 1-day/week `Lịch cố định` request (with uniform `Thời lượng/buổi` across selected days) and a `Giờ rảnh linh hoạt` request priced with **`Học phí/buổi`** (`₫/buổi`), verifying both `Học phí/buổi` and `Thời lượng/buổi` plus the 4-week estimate notice, verifying private address exclusion from the public board, testing validation/discard/unknown-outcome recovery, and closing an open request.

**Acceptance Scenarios**:

1. **Given** an unauthenticated visitor or a signed-in user in `Gia sư` mode navigates to `Yêu cầu học của tôi` or `Đăng yêu cầu học`, **When** session checks finish, **Then** Guests see the `Yêu cầu đăng nhập` prompt preserving return destination (never flashing private forms while session is loading), and Tutor-mode users are prompted to switch to `Người học` mode without mutating private data.
2. **Given** a signed-in Learner opens `Yêu cầu học của tôi`, **When** owned requests exist (or none exist), **Then** the system lists only the Learner's own requests with request ID, subject/level, schedule summary, **`Học phí/buổi`** (`₫/buổi`, or preserved stored `₫/giờ` without silent conversion for any legacy record) alongside **`Thời lượng/buổi`**, current status, and candidate count/link—or displays `Bạn chưa có yêu cầu học nào` with a `Đăng yêu cầu học` action.
3. **Given** a Learner fills Step 1 (`Thông tin lớp học`), **When** entering subject, optional additional subjects, one of the 14 distinct levels, positive **`Học phí/buổi`** (`₫/buổi`, `> 0` with no 100,000 ₫ minimum floor), format (`Tại nhà` or `Online`), and optional public notes, **Then** in-person requests require public `Tên đường` + `Quận / Huyện` (optional `Khu vực`) separately from private `Địa chỉ học riêng tư`, whereas `Online` hides physical address fields and records online delivery.
4. **Given** a Learner is on Step 2 (`Lịch học mong muốn`) and chooses `Lịch cố định` (Fixed Official Schedule), **When** selecting **at least 1 day/week** (`1` to `7`) with 24-hour `HH:mm` start/end times (`end > start`) whose weekdays and start times may differ across days while **all sessions in the same request share the exact same `Thời lượng/buổi`**, **Then** the system derives `sessions_per_week` and `Thời lượng/buổi` directly from the actual slots (without substituting first-session, average, or default durations, and rejecting unequal fixed daily durations with inline validation), computes the 4-week estimate (`Học phí/buổi × sessions/week × 4`) clearly labeled as an estimate rather than an actual monthly invoice, and collects no trial-lesson availability or trial booking date.
5. **Given** a Learner is on Step 2 and chooses `Giờ rảnh linh hoạt` (Flexible Official Schedule Preferences), **When** selecting **at least 1** available weekly window (`HH:mm`, `end > start`, non-overlapping) and entering intended `Số buổi học mỗi tuần` (`1`–`7`) and **`Thời lượng/buổi`**, **Then** the system verifies that available windows can accommodate all intended sessions of that uniform duration, keeps unused windows distinct from payable lessons, and calculates the 4-week estimate strictly from intended sessions (`Học phí/buổi × sessions/week × 4`, never counting selectable windows as payable sessions) clearly labeled as an estimate rather than an actual monthly invoice.
6. **Given** Step 1 or Step 2 contains missing required fields, non-positive tuition, invalid `HH:mm` or `end <= start` time ranges, or insufficient flexible window capacity, **When** validated on blur or `Tiếp tục`, **Then** progression is blocked, invalid fields are highlighted inline alongside a focusable error summary linked to each affected control, and all valid inputs remain preserved.
7. **Given** a Learner reaches Step 3 (`Kiểm tra & đăng`), **When** reviewing all class, tuition, 4-week estimate, public notes, official schedule ranges, and private address fields, **Then** nothing is published until explicit confirmation (`Đăng lên bảng tin`); navigating back across Steps 1–3 preserves the in-memory form draft, leaving through same-tab links (including the header, logo and account menu) or clicking `Hủy` with unsaved changes prompts confirmation (`Tiếp tục chỉnh sửa` / `Bỏ thay đổi`), and confirming leave, reloading, closing the tab, or signing out clears the in-memory draft (no cross-reload or cross-device draft recovery).
8. **Given** publishing encounters a confirmed failure or an uncertain/lost response (`Outcome unknown`), **When** handled, **Then** confirmed failures show an error with `Thử lại` keeping safe inputs; lost responses display `Chưa xác định được kết quả gửi` with the operation reference, block duplicate submission, and allow `Kiểm tra trạng thái` (which opens the recorded request if already saved, unlocks explicit retry with the same reference if confirmed absent, or keeps the outcome unknown if inconclusive).
9. **Given** a Learner closes an open (`available`) request that has no active selected/in-trial/assigned candidate, **When** confirming closure with a mandatory reason, **Then** the request transitions to closed/cancelled, pending applications are closed, an outbox notification event is recorded, and no payment or refund is triggered.

---

### User Story 3 - Browse Public Class Board, Inspect Public Details & Apply as Verified Tutor (Priority: P1)

Any visitor or user browses the public Class Board (`Bảng tin lớp`) and opens class detail pages adhering strictly to the public privacy field contract (no private full address, no learner contact information). An authenticated, verified Tutor in `Gia sư` mode submits at most one application per eligible open request after explicit confirmation.

**Why this priority**: Connects published Learner demand to verified Tutor supply (`UC-15` / `CLASS-01`) while enforcing strict PII boundaries and role/verification isolation.

**Independent Test**: Can be tested independently by viewing the Class Board as Guest, Learner, unverified Applicant, and Verified Tutor (in both Learner and Tutor modes), verifying exact public fields (including multi-subject, explicit `₫/buổi` tuition—or preserved `₫/giờ` on legacy records without conversion—together with `Thời lượng/buổi`, fixed and flexible schedules), verifying private address/contact omission, and submitting/blocking duplicate/self applications.

**Acceptance Scenarios**:

1. **Given** a Guest, Learner, or Tutor opens `Bảng tin lớp` or a public class detail page, **When** open requests load, **Then** both board cards and detail views display the exact Public Class Listing Field Contract: recruitment status, request ID, primary + all additional subjects, grade/level (14 distinct levels), public location (`street, district, area` for in-person; `Online` for online), exact tuition and stored unit (`₫/buổi` for per-session requests, or preserved `₫/giờ` if legacy without silent conversion) **displayed together with `Thời lượng/buổi`**, sessions/week, explicit schedule mode label (`Lịch cố định` or `Giờ rảnh linh hoạt`) and time ranges, public student information, tutor requirements, learning goals, and teaching format—and **never** display private house numbers, full addresses, phone numbers, emails, or contact/trial-booking buttons.
2. **Given** a verified Tutor in `Gia sư` mode opens an eligible `available` class posted by another user and selects `Ứng tuyển nhận lớp` (optionally proposing a rate using the exact billing unit stored on that class—`'session'` for per-session classes and `'hour'` for legacy hourly classes—without silent conversion), **When** confirming in the dialog (which explicitly states that applying does not assign the class or initiate payment), **Then** one `pending` application is durably created for that `(request, tutor)` pair.
3. **Given** the same verified Tutor reopens that class after applying, **When** the detail screen loads, **Then** the system indicates that the application already exists and prevents duplicate submission.
4. **Given** an unverified Tutor applicant, a verified Tutor currently in `Người học` mode, a Guest, or the Learner owner of the request attempts to apply, **When** accessing the apply action, **Then** Guests see `Yêu cầu đăng nhập`, Learner-mode users are guided to switch to `Gia sư` mode (if verified) or verification status (if unverified), and the request owner is blocked from applying to their own request.
5. **Given** the Class Board has no eligible open requests or fails to load, **When** rendered, **Then** an object-specific empty state (`Chưa có lớp học nào`) or recoverable error state (`Thử lại`) is displayed without fabricating mock classes.

---

### User Story 4 - Manage My Applications & Withdraw Pending Applications (Priority: P2)

A verified Tutor in `Gia sư` mode opens `Ứng tuyển của tôi` to track all submitted applications with mutually exclusive status labels, inspect linked class details, withdraw eligible `pending` applications after confirmation, read externally updated statuses (`trial_scheduled`, `assigned`), and see disabled, explicitly unintegrated placeholders for `Thông báo lịch học` (UC-17a) and `Thanh toán` (UC-18) on selected applications.

**Why this priority**: Completes the Tutor side of `UC-15` (`CLASS-01`) so Tutors can track outcomes clearly without confusing waiting, selected, and taken-by-another-tutor states.

**Independent Test**: Can be tested independently by signing in as a verified Tutor in `Gia sư` mode with applications in `pending`, `selected`, `closed_unselected`, and `withdrawn` states, verifying badge exclusivity, withdrawing a `pending` application, and confirming mode/role protection when switching back to `Người học`.

**Acceptance Scenarios**:

1. **Given** an authenticated user opens `Ứng tuyển của tôi`, **When** verified and in `Gia sư` mode, **Then** each submitted application appears once with class title/ID, public location, link to `Xem lớp học`, and **exactly one** distinct status badge (`>= 14 px` text + semantic variant): `Đang chờ` (warning), `Đã được chọn` (success), `Đã có gia sư nhận` (error, for requests assigned to another tutor), `Đã đóng` (neutral/error, when request closed without assignment), `Đã rút đơn` (neutral), or `Đã nhận lớp` (success, when assigned to this tutor).
2. **Given** an application has status `Đã được chọn` (`selected`), **When** displayed in `Ứng tuyển của tôi`, **Then** it states that the Learner selected the Tutor (class not yet officially assigned) and displays disabled `Thông báo lịch học` (UC-17a) and `Thanh toán` (UC-18) placeholders alongside `Xem lớp học`, clearly explaining that navigation is not integrated, even if an engagement identifier is present — without implementing or altering any `UC-17a`/`UC-18` workflow inside Tuition; `Đang chờ` and `Đã có gia sư nhận` applications do not show payment or schedule-reporting handoffs.
3. **Given** a verified Tutor selects to withdraw a `pending` application and confirms in the dialog, **When** persisted, **Then** the application transitions to `withdrawn` (`Đã rút đơn`), emits an outbox event, and updates the Learner's candidate queue; non-pending applications cannot be withdrawn.
4. **Given** a verified Tutor has submitted zero applications, **When** opening `Ứng tuyển của tôi`, **Then** the empty state `Bạn chưa gửi đơn ứng tuyển` is shown with a link to `Bảng tin lớp`.

---

### User Story 5 - Manage Candidate Applications Queue & Reserve Pool (Priority: P2)

A signed-in Learner in `Người học` mode opens the candidate queue for an owned tuition request (`UC-16` / `UC-REQ-03`), inspects each applicant's public profile (`UC-13` with preserved queue return context), selects one eligible `pending` candidate after confirmation (keeping all other `pending` applicants in reserve), and views read-only externally recorded trial/assignment outcomes when updated by downstream workflows.

**Why this priority**: Completes the matching loop between `UC-14` and `UC-15` while upholding the critical business rule that candidate selection never bypasses fee settlement to mark a class `Assigned` or expose private contacts.

**Independent Test**: Can be tested independently by having multiple verified Tutors apply to a Learner's request, inspecting an applicant profile and returning to the queue, confirming selection of one candidate, verifying all remaining applicants stay `Pending`, testing concurrent selection conflict handling, and verifying read-only display of externally recorded `in_trial` / `assigned` states.

**Acceptance Scenarios**:

1. **Given** a Learner owns a request with applications and opens its candidate queue, **When** loaded, **Then** it displays applicant public names, verified qualifications summary, rates, status badges, `Xem hồ sơ` links (preserving return path to the queue), and `Chọn gia sư` on eligible `pending` applicants only when the request is `available` and has no active selected/in-trial/assigned candidate.
2. **Given** a Learner clicks `Chọn gia sư` and confirms in the dialog (which explicitly explains that selection keeps reserve applicants waiting and does not assign the class, release contact details, or schedule a trial), **When** confirmed, **Then** that application becomes `selected` (`Chờ gia sư xác nhận` / `Đã được chọn`), remaining `pending` applications stay `Pending` in reserve, a `candidate_selected` event with tuition basis/monthly estimate is queued for downstream notification/payment, and no `Assigned` status or contact release occurs.
3. **Given** a Learner cancels the selection confirmation dialog, **When** closed, **Then** the queue remains unchanged.
4. **Given** another process or concurrent action already selected a candidate, withdrew the applicant, or assigned/closed the request, **When** the Learner confirms selection, **Then** the system rejects stale selection, refreshes the latest recorded queue status, and informs the Learner to review before acting.
5. **Given** downstream workflows record `in_trial`, `assigned`, or recruitment reopening on the request, **When** the Learner reopens the queue, **Then** `in_trial` shows the active candidate in trial while reserve applicants remain `Pending`; `assigned` shows the assigned tutor, closed reserve applications (`closed_unselected`), and assignment notification outcome; and reopened recruitment restores `Chọn gia sư` on remaining `Pending` reserve applicants—all with zero payment or assignment-confirmation buttons inside this feature.

---

### Edge Cases

- **Edited-draft navigation**: A pristine form leaves without a warning. Back/Next between wizard steps retains data without an exit prompt. Modified clicks, new-tab links and same-page anchors do not discard the current draft and must retain their normal behavior. Canceling the custom leave dialog or pressing Escape preserves the URL, step and all draft fields and restores focus to the initiating control. A confirmed leave proceeds once; repeated clicks must not open stacked dialogs. Browser Back/Forward uses the same guard: cancel restores the current URL without losing fields, confirm continues the requested history traversal once.
- **Publication in progress or outcome unknown**: Leaving must not trigger another publish or turn an uncertain result into a confirmed failure. Preserve existing reconciliation behavior and prohibit duplicate sending; forced session revocation still clears private client state.
- **Session resolution & expiry**: While session state is loading on private routes (`/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`), private forms and owned records MUST NOT flash before resolution. If a session expires before or during submission, private actions stop, in-memory form data is not auto-submitted upon re-authentication, and signing out clears all in-memory drafts and modal state.
- **Role/mode mismatch & dual-role isolation**: A verified Tutor in `Người học` mode cannot create/withdraw applications or view Tutor-only application mutations; in `Gia sư` mode, they cannot create, edit, select candidates on, or close Learner tuition requests. Signing out clears all in-memory drafts, selection/apply modals, and stale async responses from the prior session.
- **Self-application prevention**: A verified Tutor cannot apply to a tuition request they posted under their own account (`Learner` mode).
- **1-day/week & uniform session duration**: Both `fixed` and `flexible` requests MUST accept `sessions_per_week = 1` (up to `7`). Within a single `fixed` request, weekdays and start times may differ, but all selected sessions MUST have the exact same duration (`Thời lượng/buổi`); unequal daily durations MUST be rejected by validation rather than substituted with a first-session, average, or default duration.
- **Legacy hourly records & unit separation**: Historical `'hour'` tuition requests and applications MUST NOT be silently re-labeled, mathematically converted into `₫/buổi`, or auto-closed; applications proposing a rate against a legacy `'hour'` request MUST keep the `'hour'` unit (`'session'` requests MUST keep `'session'`, per `F6`), and Class Board budget filtering MUST NEVER mix `'hour'` and `'session'` units. On `/tutors` (`UC-12`/`UC-13`), Tutor discovery has no pricing fields, price filters or price sorting.
- **Flexible capacity check**: A `flexible` request declaring `3` sessions/week at `2` hours/session cannot pass validation if the chosen windows only fit `2` sessions of `2` hours (e.g., two 2-hour windows or one 3-hour window that only yields 1 two-hour session).
- **Privacy boundary**: House/apartment numbers (`full_address`), learner `contact_phone`, tutor CCCD/student cards, and `email` MUST NEVER appear in public search results, public tutor profiles, Class Board cards, public class details, or unauthenticated responses.
- **Viewport & accessibility**: All pages and dialogs MUST remain usable without page-level horizontal scrolling at `390 px`, `768 px`, `1,024 px`, and `1,440 px`, and at `200%` text zoom, with `>= 44 × 44 px` touch targets on mobile and `>= 14 px` status badges.

---

## Requirements *(mandatory)*

### Functional Requirements

#### Discovery & Public Tutor Profiles (`UC-12`, `UC-13`)
- **FR-001**: System MUST allow Guests and Learners to search and filter publicly visible, verified tutor profiles (`/tutors`) using live persisted data across keyword (`q`), subject (normalized alias matching), 14 distinct grade/level options (`Lớp 1`–`Lớp 12` individually, `Đại học`, `Khác — Người đi làm / Học thêm`), public gender (`approved_gender`), school/training institution (`approved_institution`), teaching area/district (with `"TP. Thủ Đức"`/`"Thủ Đức"` normalization), and teaching format (`in_person` / `online`), without Tutor rate filtering/sorting (outside the current scope).
- **FR-002**: System MUST maintain deterministic default sorting over persisted public profile attributes when verified rating data is absent (without inventing ranking algorithms or fabricated scores), display at most 10 tutor cards per page with pagination and live result counts, and provide removable active-filter chips plus a reset control.
- **FR-003**: System MUST preserve active filters, pagination, and list scroll position when opening a public tutor profile (`/tutors/[id]`) and returning to `/tutors`, and preserve queue return context when opening a profile from `/requests/[id]/applications`.
- **FR-004**: System MUST display on `/tutors/[id]` only publicly approved tutor profile attributes (display name, avatar/initials, school, verification badge, public gender or `"Chưa cung cấp"` when undisclosed, biography, teaching methods, experience/strengths if declared, subjects, supported levels, teaching areas/formats — zero Tutor pricing) and existing verified reviews when available, or `"Chưa có đánh giá xác thực"` when absent; unavailable/unverified/suspended profiles MUST render a clear unavailable state.
- **FR-005**: System MUST expose ONLY publicly authorized verified tutor profiles (`is_public` and `verified`), MUST NOT read private applicant gender fields or change data ownership rules in the Tutor module, MUST NOT re-add pricing/duration back into `public_tutors`, MUST preserve stored legacy `'hour'` vs `'session'` units cleanly within `tuition_requests` & `class_applications` (`Q3: A` & `F6`) without silent conversion, MUST NOT fabricate dummy ratings/reviews, and MUST treat `UC-23` reviews as out of scope.
- **FR-006**: System MUST omit all `Đặt học thử` (trial-lesson booking) buttons, trial-slot selectors, and trial-booking dialogs from tutor search cards, public tutor profiles, and the landing page; eligible Learners on a profile may navigate to request creation (`/requests/new`) without auto-submitting.

#### Tuition Request Creation, Official Schedule & Request Management (`UC-14`, `UC-14a–b`)
- **FR-007**: System MUST restrict `Yêu cầu học của tôi`, request creation, candidate queue management, and request closure strictly to authenticated users with active `Người học` (Learner) context; Guests MUST receive the shared `Yêu cầu đăng nhập` prompt with preserved return path, and users in `Gia sư` mode MUST be instructed to switch modes without mutating private data.
- **FR-008**: System MUST collect and validate request fields in Step 1: primary subject, optional additional subjects, one of the 14 distinct levels, positive **`Học phí/buổi`** (`> 0`, no fixed minimum floor, strictly using the per-session `'session'` / `₫/buổi` unit for all new requests without offering an hourly option), teaching format (`in-person` or `online`), public location (street name, district, optional general area) separated from private full address for in-person requests, and optional public context fields (student information, tutor requirements, learning goals).
- **FR-009**: System MUST support exactly two **official** learning schedule modes in Step 2, both permitting **from 1 to 7 days/week** (at least 1 weekly session), enforcing a **uniform `Thời lượng/buổi`** across all sessions within the same request without adding new duration floors/caps beyond valid positive durations, never substituting first-session, average, or default durations for actual scheduled slots, and **excluding** any trial-lesson availability or trial booking fields:
  - **Fixed Schedule** (`Lịch cố định`): >= 1 selected weekly day with non-overlapping 24-hour `HH:mm` start/end ranges (`end > start`), where weekdays and start times may differ across days while every selected session has the **exact same duration** (`Thời lượng/buổi`), deriving `sessions_per_week` and `Thời lượng/buổi` directly from the scheduled slots and rejecting unequal session durations with inline validation.
  - **Flexible Schedule Preferences** (`Giờ rảnh linh hoạt`): >= 1 non-overlapping preferred weekly window (`HH:mm`, `end > start`) plus explicit intended sessions per week (`1`–`7`) and uniform **`Thời lượng/buổi`**, enforcing that available windows have sufficient capacity to fit all intended weekly sessions without treating unused windows as payable lessons.
- **FR-010**: System MUST calculate and display the 4-week estimate for new per-session requests using `Học phí/buổi × sessions per week × 4` across both `Lịch cố định` (counting selected sessions) and `Giờ rảnh linh hoạt` (using intended sessions per week, never counting selectable windows as payable sessions), MUST display **`Học phí/buổi`** and **`Thời lượng/buổi`** together, and MUST label the 4-week figure explicitly as an estimate (*ước tính*) rather than an actual monthly invoice.
- **FR-011**: System MUST validate edited fields on blur and on step submission, display inline errors alongside a focusable error summary linked to invalid fields, keep unsaved 3-step drafts strictly in-memory within the active form session (preserved across Steps 1–3; prompt before discarding through same-tab header, logo, account-menu and form links; cancel preserves URL, step and fields, confirm proceeds once to the intended destination; browser Back/Forward is guarded with the same cancel/confirm behavior, without duplicate history entries or a navigation loop; cleared on confirmed discard, tab close, reload, or sign-out; no reload/cross-device recovery and no persistent draft recovery), require explicit user confirmation on Step 3 (`Kiểm tra & đăng`) before publishing, and enforce duplicate-safe publication with `Outcome unknown` reconciliation (`Chưa xác định được kết quả gửi` + `Kiểm tra trạng thái`).
- **FR-012**: System MUST allow a Learner owner to close an open (`available`) request that has no active selected, in-trial, or assigned application after explicit confirmation and a mandatory closure reason, closing pending applications and recording a closure notification event without triggering payments or refunds.

#### Class Board, Applications & Candidate Queue (`UC-15`, `UC-16`)
- **FR-013**: System MUST publish and render on `Bảng tin lớp` and public class detail views only public request fields matching the Public Class Listing Field Contract (excluding hidden/review-flagged or closed requests from public search, displaying **`Học phí/buổi`** / `₫/buổi` alongside **`Thời lượng/buổi`** for per-session requests and preserved `₫/giờ` without silent conversion for any legacy hourly record, and never exposing private full address, learner phone, or learner email).
- **FR-014**: System MUST allow only authenticated, verified Tutors in active `Gia sư` mode to submit or withdraw applications, enforcing that any proposed rate unit (`'hour'` or `'session'`) strictly matches the target class's stored `price_unit` (legacy `'hour'` classes use `'hour'`, new `'session'` classes use `'session'`, without silent conversion or auto-closing legacy `'hour'` classes), enforcing at most one application per `(request, tutor)` pair, preventing self-application on one's own request, requiring explicit confirmation that applying does not assign the class, and blocking duplicate submissions.
- **FR-015**: System MUST display on `Ứng tuyển của tôi` each submitted application with a single mutually exclusive status badge (`Đang chờ`, `Đã được chọn`, `Đã có gia sư nhận`, `Đã đóng`, `Đã rút đơn`, or `Đã nhận lớp`), allow withdrawal of `pending` applications after confirmation, read externally updated schedule/engagement states to refresh the UI, and show disabled schedule-reporting/payment placeholders on selected applications with a clear not-yet-integrated explanation. Navigation integration remains incomplete and is not enabled by an engagement identifier or selected status alone — without creating, reimplementing, or modifying Hiền's schedule-reporting or payment workflows.
- **FR-016**: System MUST allow the Learner owner (in `Người học` mode) of a request to view its candidate queue, inspect applicant public profiles, and confirm selection of at most one eligible `pending` candidate per request (`available` status, no active candidate), atomically marking that candidate `selected`, keeping all other `pending` applicants in reserve, recording a `candidate_selected` notification outbox event, and guarding against concurrent state changes.
- **FR-017**: System MUST display externally updated request/application states (`in_trial`/`trial_scheduled`, `assigned`, `closed_unselected`, reopened recruitment) accurately in the candidate queue and application list without granting Learners any payment, contact-release, or assignment-confirmation action inside this feature.

#### Shared Shell, Navigation & Landing Handoff
- **FR-018**: All owned screens MUST use dedicated routes matching the prototype (`/tutors`, `/tutors/[id]`, `/classes`, `/classes/[id]`, `/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications`), reuse the single shared root layout, font tokens, semantic UI components, overlay/toast portal, and shared navigation header, and synchronize the single shared navigation configuration without creating a second navigation bar; Landing page (`/`) adjustments MUST be limited strictly to updating Tuition entry links/actions to lead into these routes/live data and removing the mock `Đặt học thử` workflow without rebuilding Home or Authentication.
- **FR-019**: All customer-facing UI text MUST use clear Vietnamese consistent with the shared UI/UX guidelines, exposing zero internal use-case IDs, requirement IDs, API paths, or developer mock notes, while maintaining `>= 14 px` status badges and responsive usability at `390 px`, `768 px`, `1,024 px`, `1,440 px`, and `200%` text zoom.

---

### Key Entities *(include if feature involves data)*

- **Public Tutor Profile**: Read-only public projection of an administratively verified, publicly listed Tutor (`profile_id`, `account_id`, display name, avatar, institution, academic summary, verification status, supported subjects, 14-level grades, teaching formats, teaching areas, biography, teaching methods, experience summary, plus publicly approved gender). Rates and tutor pricing duration are excluded. Excludes identity documents, credentials, phone, email, and any unapproved private fields.
- **Tuition Request**: Learner-owned class posting (primary and additional subjects, grade/level, tuition amount and billing unit—new requests use per-session `'session'` / **`Học phí/buổi`**, while stored records still support `'hour'` and `'session'` for legacy compatibility—teaching format, official schedule mode [`fixed` or `flexible`], weekly sessions [`1`–`7`], session duration, public location fields, optional public context notes, lifecycle status [`available`, `in_trial`, `assigned`, `cancelled`], duplicate-safe publication reference, and closure reason when closed).
- **Tuition Request Private Details**: Strictly separated owner/admin/post-release record holding the full physical address for in-person requests, never projected to public Class Board or unselected/unpaid tutors.
- **Official Schedule Slot / Preferred Window**: Learner-owned weekly time intervals (day of week, start time, end time) attached to a `Tuition Request`. Represents recurring lessons in `fixed` mode or negotiable official schedule options in `flexible` mode—never trial-lesson availability.
- **Class Application**: Tutor-owned candidacy linking one verified Tutor to one `Tuition Request` (lifecycle status [`pending`, `selected`, `trial_scheduled`, `assigned`, `closed_unselected`, `withdrawn`], optional proposed rate/note, applied timestamp, selection timestamp), constrained to one application per Tutor per request and at most one active (`selected`, `trial_scheduled`, or `assigned`) application per request.
- **Tuition Request Event**: Durable domain event record capturing lifecycle transitions (`candidate_selected`, `class_assigned`, `request_closed`, `application_withdrawn`, `recruitment_reopened`) for downstream notification and payment workflows.

---

### Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Unauthenticated Guests and Learners can navigate via dedicated search/profile routes (`/tutors`, `/tutors/[id]`), search verified public tutors across `q`, `subject`, all 14 distinct `grade_level` choices, `gender` (`approved_gender`), `school`, `teaching_area`, and `teaching_format` (without Tutor rate filtering/sorting), open a public profile showing honest unrated state (`Chưa có đánh giá xác thực`) and zero fabricated pricing, and return with 100% preservation of filter and page state—with zero exposure of private credentials/contact PII and zero in-system trial-booking actions.
- **SC-002**: Signed-in Learners can complete and durably publish both a `1 day/week` fixed-schedule request (with uniform `Thời lượng/buổi`) and a flexible-schedule request priced with **`Học phí/buổi`** (`₫/buổi`) in under 3 minutes, displaying both `Học phí/buổi` and `Thời lượng/buổi` alongside a 100% accurate 4-week estimate (`Học phí/buổi × sessions/week × 4`, clearly labeled as an estimate) and 0% leakage of private full addresses or private contact fields on the public Class Board.
- **SC-003**: 100% of simulated network-loss / uncertain submission attempts block duplicate request creation. Status verification distinguishes an existing result, confirmed absence, and a still-unknown outcome; an inconclusive check remains unresolved and never enables an automatic resend.
- **SC-004**: Verified Tutors in `Gia sư` mode can apply to eligible public classes once per class, withdraw `pending` applications, and see strictly one accurate status label (`Đang chờ`, `Đã được chọn`, or `Đã có gia sư nhận`) with 0% self-applications, 0% duplicate applications, and 0% access from `Người học` mode or unverified accounts.
- **SC-005**: Learner candidate selection succeeds for at most 1 candidate per request under concurrent attempts, keeps 100% of remaining `pending` applicants in reserve, and never transitions a class directly to `Assigned` or releases private contacts prior to downstream payment verification.
- **SC-007**: Every guarded edited-draft exit shows one confirmation. Cancel retains 100% of the current URL, step and input; confirm navigates exactly once and the next wizard visit begins with an empty draft. Pristine forms and in-wizard step changes do not show a discard prompt. The same outcomes apply to browser Back/Forward, without history duplication or navigation loops.
- **SC-006**: Every owned screen passes layout, keyboard/focus, overlay, and Vietnamese copy checks at `390 px`, `768 px`, `1,024 px`, `1,440 px`, and `200%` text zoom with zero page-level horizontal scroll and zero unapproved mock fallback data shown as persisted user records.

---

## Assumptions & External Dependencies

- Authentication, private-route access, account profiles, role switching and the shared shell are existing dependencies. Reuse their authorization rules and preserve sign-out/session-expiry cleanup.
- Public discovery reads only authorized public tutor fields. Approved gender is available; undisclosed values remain neutral. No private applicant fields or public tutor rate fields are added.
- Shared database hardening and governance alignment remain incomplete until separately verified. Application validation and mocked tests do not prove direct database enforcement.
- Live acceptance requires the agreed test identities and environment, isolated test data, and evidence of persistence and authorization. Read-only checks and local fixtures do not satisfy live acceptance.
- Schedule reporting (UC-17a), payments (UC-18), teaching calendar (UC-11), messaging, review submission, notification delivery and insurance/disputes remain external. Schedule/payment navigation integration is explicitly incomplete.
- Trial dates are coordinated outside the Tuition request wizard; no trial-slot booking form is introduced here.

## Screen & Acceptance Navigation

| Artifact | Purpose |
| --- | --- |
| [HTML prototype](../../../docs/analysis-and-design/prototype_tuition_request_search.html) | Local screen flow and interaction examples; fixture-only evidence. |
| [Desktop/mobile screen illustrations](../../../docs/analysis-and-design/tuition_request_search_specifications.md#4-desktop--mobile-ui-evidence) | Visual comparison of the owned screens. |
| [UI routes and states](contracts/frontend-routes-and-ui.md) | Public/private routes, visible states and integration boundaries. |
| [Verification quickstart](quickstart.md) | Runnable checks and live-acceptance prerequisites. |
