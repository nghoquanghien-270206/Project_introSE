# Frontend Routes & UI Contract (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Route Map & Functional Ownership

| Route | Use Case | Access | Auth / Shared Chrome | Integration boundary |
|---|---|---|---|---|
| `/` | Public entry / featured preview | Public | Shared Header/layout/Auth/Dialog | Bounded public DTOs; real profile/class links; protected onboarding/request CTAs; no demo forms |
| `/tutors` | `UC-12` Tutor Search & Directory | Public | Shared `Header`, `navigation.ts` | Existing Tutor module, extended for public discovery (`PublicTutorDirectory.tsx`, single `<main>`, `q`, `subject`, 14 `grade_level`, `school`, `teaching_area`/`format`, `gender`, `10`/page, URL/scroll sync). **No Tutor price filter/sort** within the non-rate scope. |
| `/tutors/[id]` | `UC-13` Public Tutor Detail (`profile_id`) | Public | Shared `Header`, `navigation.ts` | Existing Tutor module, extended for public discovery (`PublicTutorDetail.tsx`, single `<main>`, URL, `/requests/[id]/applications`, and `/admin?view=selections&requestId=...` return context, neutral `approved_gender`, honest `Chưa có đánh giá xác thực`, **zero Tutor pricing** and **zero `/requests/new` CTA**). |
| `/requests/new` | `UC-14` Create Tuition Request (3-step wizard) | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | **Owner: Anh Võ** — collects official learning schedule (`UC-14`), in-memory React draft only across 3 steps. Zero server draft calls, zero trial-availability fields. |
| `/requests` | `UC-16` My Tuition Requests | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | Lists owned requests, official schedule/estimate preview, read-only external statuses (`in_trial`/`assigned`), close action (`Dialog.tsx`), link to applicants. |
| `/requests/[id]/applications` | `UC-16` Learner Read-Only Candidate Tracking | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | Read-only tracking view for the Learner owner showing applicant statuses, reserve pool, externally updated `UC-17a`/`UC-18` engagement state, and `get_released_engagement_contact` (zero candidate-selection, fee, payment, or schedule-reporting actions). |
| `/admin?view=selections` | `UC-16` Admin Candidate Selection Portal | Auth (Admin) | Edge `/admin*`, `PrivateArea` (`admin`), `Header`, `Dialog.tsx` | Lists open tuition requests (`GET /api/requests/admin/queue`), opens per-request candidate queue (`/admin?view=selections&requestId=...`) reusing `CandidateQueueView` (`isAdminMode`), links public tutor profiles preserving Admin return context, and confirms selection (`POST /api/requests/{id}/select`). Distinct from `/admin?view=verification` (`UC-09`). |
| `/classes` | `UC-15` Open Classes Discovery | Public browse / Auth apply | Shared `Header`, `navigation.ts` | Filters open requests. Each card renders all UC-15 public fields: subjects/grade, public location/format, exact tuition unit, frequency/duration, fixed or flexible day/time ranges, student learning context, tutor requirements, goals, and the four-week estimate. Empty optional descriptions use explicit fallbacks. Never requests or renders private addresses or contact fields. |
| `/classes/[id]` | `UC-15` Open Class Detail & Apply | Public read / Auth Tutor apply | Shared `Header`, `SignInRequired.tsx`, `Dialog.tsx` | Renders full public context (`additional_subjects`, `student_information`, `tutor_requirements`, `student_notes`, never `full_address`); uses shared `SignInRequired` for guest apply triggers (preserving `next=/classes/[id]`, `Đăng nhập`, `Tạo tài khoản`, `Quay lại`, `Escape`, and focus restoration); enforces `proposed_rate_unit` matching the class's stored unit (`"session"` for per-session classes, `"hour"` for legacy `'hour'` classes without silent conversion or auto-closing legacy classes). |
| `/applications` | UC-15 My Tutor Applications | Auth Tutor | SignInRequired / PrivateArea / Header | Preserve badges/withdrawal and offer only the eligible read-only engagement handoff below |

---

## 2. Mandatory UI Copy, Unit & Schedule Rules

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
   - Supported non-rate filters: `q`, `subject`, `grade_level` (14 options), `gender`, `school`, `teaching_area`, `teaching_format`, with removable chips, reset control, `10` cards/page, and preserved URL/scroll context.

5. **Honest Gender & Review Fallbacks**:
   - When `approved_gender` is missing or null, show "Chưa cung cấp"; for `prefer_not_to_say`, show "Không muốn chia sẻ" (and omit undisclosed values from explicit gender filter matches honestly).
   - Never display fake star ratings or review counts; show an honest notice (*Chưa có đánh giá xác thực*).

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

The homepage uses bounded public API previews: `listPublicTutors({limit: 3, offset: 0})` and `fetchPublicClasses({page: 1, page_size: 3})`, rendering at most three of each public DTO. Cards link to `/tutors/[profile_id]` and `/classes/[id]`; applications occur only on class detail after its existing authorization/confirmation. Loading, empty, and independent error/retry states never substitute fixtures. Public browse remains available while authentication loads; protected CTAs wait for resolution. Guests use shared SignInRequired preserving `/tutor/profile` or `/requests/new`; authenticated users navigate to those routes with destination authorization. School and university students may apply; Admin approval precedes public profile/Tutor Mode. No local onboarding, rate field, synthetic people/reviews, Tutor prices or trial booking. Legacy `view=tutors/classes` navigates to the real board; `action=post-class/tutor-onboard` uses the same protected destinations and never submits; `action=apply-class` goes to `/classes`, ignoring old fake IDs. Retain warm yellow/blue styling, shared Header/layout/Auth/Dialog, one root main landmark, >=44px controls and >=14px actions/statuses.

The homepage includes a responsive, noninteractive Trust Bar with four commitments: identity/credential verification using evidence appropriate to each applicant group; 30-day class insurance based on delivered lessons; one account with Learner/Tutor roles after Tutor approval; and Smart AI assistance. All summary text is at least 14px. This is product commitment copy, not evidence of live AI uptime or payouts; it adds no AI call, external link or workflow. Eligibility includes school/university students, teachers, working professionals and other qualified applicants.
