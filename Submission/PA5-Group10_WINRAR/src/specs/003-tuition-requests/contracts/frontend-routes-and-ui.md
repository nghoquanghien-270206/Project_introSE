# Frontend Routes & UI Contract (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Route Map & Functional Ownership

| Route | Use Case | Access | Auth / Shared Chrome | Integration boundary |
|---|---|---|---|---|
| `/` | Public entry / featured preview | Public | Shared Header/layout/Auth/Dialog | Bounded public DTOs; real profile/class links; protected onboarding/request CTAs; no demo forms |
| `/tutors` | `UC-12` Tutor Search & Directory | Public | Shared `Header`, `navigation.ts` | Existing Tutor module, extended for public discovery (`PublicTutorDirectory.tsx`, single `<main>`, `q`, `subject`, 14 `grade_level`, `school`, `teaching_area`/`format`, `gender`, `12`/page, URL/scroll sync). **No Tutor price filter/sort** within the non-rate scope. |
| `/tutors/[id]` | `UC-13` Public Tutor Detail (`profile_id`) | Public | Shared `Header`, `navigation.ts` | Existing Tutor module, extended for public discovery (`PublicTutorDetail.tsx`, single `<main>`, URL, `/requests/[id]/applications`, and `/admin?view=selections&requestId=...` return context, neutral `approved_gender`, honest `Chưa có đánh giá xác thực`, **zero Tutor pricing** and **zero `/requests/new` CTA**). |
| `/requests/new` | `UC-14` Create Tuition Request (3-step wizard) | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | **Owner: Anh Võ** — collects official learning schedule (`UC-14`), in-memory React draft only across 3 steps. Zero server draft calls, zero trial-availability fields. |
| `/requests` | `UC-16` My Tuition Requests | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | Lists owned requests, official schedule/estimate preview, read-only external statuses (`in_trial`/`assigned`), close action (`Dialog.tsx`), link to applicants. |
| `/requests/[id]/applications` | `UC-16` Learner Read-Only Candidate Tracking | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | Read-only tracking view for the Learner owner showing applicant statuses, reserve pool, externally updated `UC-17a`/`UC-18` engagement state, and `get_released_engagement_contact` (zero candidate-selection, fee, payment, or schedule-reporting actions). |
| `/admin?view=selections` | `UC-16` Admin Candidate Selection Portal | Auth (Admin) | Edge `/admin*`, `PrivateArea` (`admin`), `Header`, `Dialog.tsx` | Lists open tuition requests (`GET /api/requests/admin/queue`), opens per-request candidate queue (`/admin?view=selections&requestId=...`) reusing `CandidateQueueView` (`isAdminMode`), links public tutor profiles preserving Admin return context, and confirms selection (`POST /api/requests/{id}/select`). Distinct from `/admin?view=verification` (`UC-09`). |
| `/classes` | `UC-15` Open Classes Discovery | Public browse / Auth apply | Shared `Header`, `navigation.ts` | Waits for session resolution, then restores cached **public** cards on return/reload scoped by `{viewer, mode, filters, page}` with background revalidation and `sessionStorage` scroll restoration; never caches private `is_direct_booking` invitations or leaks across accounts; mutations invalidate cache. Database-paginated backend over unchanged `/api/classes` contract. Each card renders all UC-15 public fields (omitting private addresses/contacts) and 4-week estimate. |
| `/classes/[id]` | `UC-15` Open Class Detail & Apply | Public read / Auth Tutor apply | Shared `Header`, `SignInRequired.tsx`, `Dialog.tsx` | Renders full public context (`additional_subjects`, `student_information`, `tutor_requirements`, `student_notes`, never `full_address`); uses shared `SignInRequired` for guest apply triggers (preserving `next=/classes/[id]`, `Đăng nhập`, `Tạo tài khoản`, `Quay lại`, `Escape`, and focus restoration); enforces `proposed_rate_unit` matching the class's stored unit (`"session"` for per-session classes, `"hour"` for legacy `'hour'` classes without silent conversion or auto-closing legacy classes). |
| `/applications` | UC-15 My Tutor Applications | Auth Tutor | SignInRequired / PrivateArea / Header | Preserve badges/withdrawal and offer only the eligible read-only engagement handoff below |

---

## 2. Mandatory UI Copy, Unit & Schedule Rules

- After publication fails or returns an uncertain outcome, focus the alert and bring it into view. Keep status lookup accessible and block duplicate publication while uncertain.
- The private address stays off the public board. The selected tutor can see it after contact release while the engagement is not cancelled.
- Publish the class count only after a successful load. Wrap names, locations, subjects, schedules and requirements on narrow cards or with larger text.
- Show the number of featured tutors actually displayed as n/6 in the portrait heading. Hide the application filters only when the tutor has no applications. Keep them when a filter has no matches.

1. **Learner & Class Billing Label (`Q3: A` & `F6`)**:
   - Always label new per-session tuition on `/requests*`, `/classes*`, `/applications` as **`Học phí/buổi`** (e.g., `200.000 ₫/buổi`).
   - Legacy `'hour'` data (on historical `tuition_requests` or `class_applications`) MUST display strictly as **`₫/giờ`** with an honest unit badge — NEVER converted numerically or relabeled as `₫/buổi`; applications match the target class's stored unit (`F6`).

2. **Simultaneous Fee + Duration Display (`Q1: B`)**:
   - Every Tuition Request card, detail page, and Step 3 confirmation summary displays BOTH **`Học phí/buổi`** AND **`Thời lượng/buổi`** (e.g., `90 phút/buổi`).
   - Step 2 (`/requests/new`):
     - User picks `fixed` (`Lịch cố định`) or `flexible` (`Lịch linh hoạt`), `sessions_per_week` (`1..7`, allowing from **1 ngày/tuần**), and one uniform **`Thời lượng/buổi`** (`session_minutes`).
     - In `fixed`: weekdays and start times may vary across selected days, **but end time automatically locks to `start_time + session_minutes`** (or validation rejects any slot whose duration != `session_minutes`).
     - In `flexible`: learner specifies intended `sessions_per_week` (`1..7`) + selectable time windows + uniform `session_minutes`. UI clearly states windows are scheduling availability, not extra payable sessions.

3. **4-Week Estimate Disclaimer (`Q2: B`)**:
   - Displayed total uses `Học phí/buổi × sessions/week × 4` for both `fixed` and `flexible`.
   - Always accompany the figure with explicit wording: **“Ước tính 4 tuần (không phải hóa đơn tháng thực tế)”**.

4. **Rate-Free Tutor Discovery on `/tutors` (`UC-12` — `2026-12-02` Decision)**:
   - `/tutors` and `/tutors/[id]` do not display Tutor rates or offer price filtering/sorting. No pricing or pricing-duration fields are added to the public Tutor projection.
   - Supported non-rate filters: `q`, `subject`, `grade_level` (14 options), `gender`, `school`, `teaching_area`, `teaching_format`, with removable chips, reset control, 12 cards per full page on `/tutors` and 10 on `/`, and preserved URL/scroll context.
   - Keep the typed keyword separate from the applied query until search submission. Changing a select resets pagination and retains the draft. Below 640 CSS pixels, keep subject and grade visible and show the number of applied secondary filters on the disclosure. Only announce totals after a successful response.
   - On `/` and `/tutors`, show one **Đặt lại bộ lọc** action at the right of the applied criteria, wrapping below them on small screens. Clear the draft and filters, reset the page, preserve unrelated parameters and return focus to search. **Điều chỉnh bộ lọc** in an empty result returns to the same field without clearing it.
   - A guest starting a request opens the sign-in dialog over the directory. Closing restores focus to the trigger. Authentication continues to `/requests/new`. Direct private routes keep their existing access checks.
   - Featured, directory and detail portraits use the initials of the last two name parts as a fallback. Use the first two letters for a single name and GS when there is no name.

5. **Honest Gender & Review Fallbacks**:
   - When `approved_gender` is missing or null, show "Chưa cung cấp"; for `prefer_not_to_say`, show "Không muốn chia sẻ" (and omit undisclosed values from explicit gender filter matches honestly).
   - Never display fake star ratings or review counts; show an honest notice (*"Chưa có đánh giá xác thực"*).

6. **HTML Structure & Shared Typography Compliance**:
   - Never render a `<main>` landmark inside pages when root `layout.tsx` already wraps children in `<main>` (`shared-ui-ux-guidelines.md` §4).
   - Use **Bridge Sans** (`400` Regular / `font-normal` and `700` Bold / `font-bold` only; avoid intermediate weights such as `font-medium` or `font-semibold`), and keep key field labels, prices, multi-step progress labels, action controls, and status badges at `>= 14 px` (`text-sm`).

## 3. Edited-Draft Exit Contract (FR-011 / SC-007)

Protect same-tab links from header, logo, account menu and form, plus same-document browser Back/Forward. On cancel/Escape retain URL, step, fields and publication/reconciliation state, restoring focus when the trigger remains connected. On confirmation discard and navigate exactly once to the requested destination. Do not add history sentinels/duplicates or lose forward entries.

Pristine forms, wizard step changes, modified/new-tab/download clicks and same-page anchors keep their normal behavior. Use native warning for reload, close and cross-document exits where supported. Sign-out/account replacement/expiry or loss of Learner access immediately clears private state and cancels pending navigation; no leave dialog can block auth revocation.

Successful publication/reconciliation has an explicit one-shot bypass. A leave attempt during submission or unknown result never resends or invents an outcome. History capability proof and actual shared-header/App Router regressions are required before this contract is marked implemented.

## 4. Read-Only Engagement Handoff

Offer one read-only “Xem kết nối lớp học” link to `/transactions/{engagementId}` only when the application is `selected`, `trial_scheduled` or `assigned`, has a nonblank server-returned engagement ID, and its server-returned engagement status is one of `selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`, `assigned`, `disputed`. Missing ID/status, `cancelled`, unknown status, or `pending`/`withdrawn`/`closed_unselected` applications receive no link. Application status or ID alone never establishes payment/report eligibility. Opening the link performs no financial, schedule, contact-release or engagement-creation mutation. The destination uses TutorAccessGuard and backend ownership/RLS and decides all available plan/payment/report actions.

Eligible applications without a usable handoff show “Chưa có kết nối lớp học khả dụng. Vui lòng tải lại danh sách để kiểm tra.” No disabled direct payment/report buttons. Re-read destination state after navigation; stale links grant no authorization.

## 5. Public Homepage

Wait for the session to resolve before issuing any discovery request or restoring cached public class cards. Guests and learners see the illustrated hero, tutor search and a paginated directory. Up to six featured portraits stay beside the directory on desktop or wrap below the filters on narrow screens. Tutor mode displays class cards directly below the raised panel, restoring cached public cards scoped by viewer/mode/filters/page on return/reload with background revalidation, preserved scroll, mutation invalidation, and zero cached private invitations or cross-account leaks. Changing any of the five class filters updates the database-paginated cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header. Administrators see their banner without public listing requests. No separate Trust Bar or discovery tabs appear. The featured heading shows **n/6** portraits, independent of search results. With an applied search or filter, **Gia sư phù hợp** shows the matching total separately after a successful response. Loading and errors never imply zero matches.

Keep the guest sign-in prompt and return destination for **Đăng yêu cầu học** and **Trở thành gia sư**. Profile and class links retain safe local return targets. Do not substitute sample data for a failed public query.

## PA5 interaction details

Step one groups class details, tuition and duration, location for in-person lessons, and learner and tutor requirements. The learner description and tutor requirements are required. Privacy guidance stays visible and is linked to the learner field alongside validation errors. After an uncertain publication, a failed lookup focuses the same alert. **Kiểm tra trạng thái** retries the lookup with the original key while publishing remains locked. Tutor home and `/classes` share five filters: subject, grade, area, schedule and **Học phí/buổi**. Below 640 px, **Bộ lọc khác** reveals the last three controls and counts their active values even when collapsed. Price ranges apply to session rates only. The monthly estimate covers four weeks before fees. Legacy hourly rates keep their unit and use session duration. Loading and failures never imply zero classes.

An unfiltered empty list shows “Chưa có lớp học nào”. An empty filtered list shows “Không có lớp phù hợp với bộ lọc”. The filter bar has the only reset button. After a failed publication lookup, keep the reference visible and advise saving it before checking again. The selection queue highlights the pending count without reordering classes. Earlier list and polling responses cannot replace a newer filter. For selection and transaction tabs, Left, Right, Home and End move focus. Enter or Space activates the focused tab and requests its data. The selected tab labels the results panel.

Step one requires a trimmed title of 5–200 characters and a whole session duration of 1–1,440 minutes. In-person requests require a city. Keep the duration through scheduling and show the title at review. For flexible lessons, sum the number of whole sessions that fit in each window; never combine fractional sessions across windows. **Sao chép mã** copies the publication reference only. When clipboard access fails, keep the reference selectable and explain manual copying.

Retain unsubmitted keywords when filters change and announce that search is pending until Enter or **Tìm kiếm**. Show only positive secondary filter counts. Display the session unit once per price chip, with Vietnamese thousands separators.

For a valid direct registration, show **Đăng ký học với gia sư [name]** and prefill only untouched compatible fields. At review, name the selected tutor, explain that the request stays off the public board and use **Gửi đăng ký trực tiếp**. The owner opens **Xem chi tiết đăng ký**. Ordinary requests use **Đăng lên bảng tin** and **Xem tin công khai**.

Use **Tìm theo tên, mã số gia sư, trường học** as the muted hint on `/` and `/tutors`. Below 20 rem of field width, wrap the same text above the input. Keep entered text at full contrast. Let long filter values wrap without losing native selection, keyboard controls or visible focus. Below 16 rem in the hero, give the title the full row and hide the decorative desk.
