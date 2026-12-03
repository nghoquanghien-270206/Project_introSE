# Frontend Routes & UI Contract (`003-tuition-requests`)

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Route Map & Functional Ownership

| Route | Use Case | Access | Auth / Shared Chrome | Integration boundary |
|---|---|---|---|---|
| `/` | Landing CTA cleanup | Public | Shared `Header`, `layout.tsx` | Minimal diff ONLY: remove `Đặt học thử` CTA while keeping existing shared Landing structure. Do NOT expand into `UC-11`. |
| `/tutors` | `UC-12` Tutor Search & Directory | Public | Shared `Header`, `navigation.ts` | Existing Tutor module, extended for public discovery (`PublicTutorDirectory.tsx`, single `<main>`, `q`, `subject`, 14 `grade_level`, `school`, `teaching_area`/`format`, `gender`, `10`/page, URL/scroll sync). **No Tutor price filter/sort** within the non-rate scope. |
| `/tutors/[id]` | `UC-13` Public Tutor Detail (`profile_id`) | Public | Shared `Header`, `navigation.ts` | Existing Tutor module, extended for public discovery (`PublicTutorDetail.tsx`, single `<main>`, URL & `/requests/[id]/applications` return context, neutral `approved_gender`, honest `Chưa có đánh giá xác thực`, **zero Tutor pricing** within the non-rate scope). |
| `/requests/new` | `UC-14` Create Tuition Request (3-step wizard) | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | **Owner: Anh Võ** — collects official learning schedule (`UC-14`), in-memory React draft only across 3 steps. Zero server draft calls, zero trial-availability fields. |
| `/requests` | `UC-16` My Tuition Requests | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | Lists owned requests, official schedule/estimate preview, read-only external statuses (`in_trial`/`assigned`), close action (`Dialog.tsx`), link to applicants. |
| `/requests/[id]/applications` | `UC-16` Candidate Review & Selection | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header`, `Dialog.tsx` | Shows applicants + proposed rates with exact stored unit + confirm-select modal + read-only display of externally updated `UC-17a`/`UC-18` engagement state and `get_released_engagement_contact` (no fee/payment/schedule-reporting forms inside Tuition). |
| `/classes` | `UC-15` Open Classes Discovery | Public browse / Auth apply | Shared `Header`, `navigation.ts` | Filters open requests. Each card renders all UC-15 public fields: subjects/grade, public location/format, exact tuition unit, frequency/duration, fixed or flexible day/time ranges, student learning context, tutor requirements, goals, and the four-week estimate. Empty optional descriptions use explicit fallbacks. Never requests or renders private addresses or contact fields. |
| `/classes/[id]` | `UC-15` Open Class Detail & Apply | Public read / Auth Tutor apply | Shared `Header`, `SignInRequired.tsx`, `Dialog.tsx` | Renders full public context (`additional_subjects`, `student_information`, `tutor_requirements`, `student_notes`, never `full_address`); uses shared `SignInRequired` for guest apply triggers (preserving `next=/classes/[id]`, `Đăng nhập`, `Tạo tài khoản`, `Quay lại`, `Escape`, and focus restoration); enforces `proposed_rate_unit` matching the class's stored unit (`"session"` for per-session classes, `"hour"` for legacy `'hour'` classes without silent conversion or auto-closing legacy classes). |
| `/applications` | `UC-15` My Tutor Applications | Auth (Tutor) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | Displays application status (`pending`/`selected`/`trial_scheduled`/`assigned`/`closed_unselected`/`withdrawn`), reads externally persisted state to update UI, provides withdraw action (`Dialog.tsx`), and renders disabled, explicitly unintegrated `Thông báo lịch học` / `Thanh toán` placeholders on selected applications, even with `engagement_id` (without recreating or modifying `UC-17a` forms/APIs; Tutor calendar `UC-11` `/tutors/schedule` remains **Nhân's** module). |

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
   - When `approved_gender` is missing, null or undisclosed, show a neutral label (*Chưa công khai* / omit filter match honestly).
   - Never display fake star ratings or review counts; show an honest notice (*Chưa có đánh giá xác thực*).

6. **HTML Structure & Shared Typography Compliance**:
   - Never render a `<main>` landmark inside pages when root `layout.tsx` already wraps children in `<main>` (`shared-ui-ux-guidelines.md` §4).
   - Use **Bridge Sans** (`400` Regular / `font-normal` and `700` Bold / `font-bold` only; avoid intermediate weights such as `font-medium` or `font-semibold`), and keep key field labels, prices, multi-step progress labels, action controls, and status badges at `>= 14 px` (`text-sm`).

## 3. Edited-Draft Exit Contract (FR-011 / SC-007)

Protect same-tab links from header, logo, account menu and form, plus same-document browser Back/Forward. On cancel/Escape retain URL, step, fields and publication/reconciliation state, restoring focus when the trigger remains connected. On confirmation discard and navigate exactly once to the requested destination. Do not add history sentinels/duplicates or lose forward entries.

Pristine forms, wizard step changes, modified/new-tab/download clicks and same-page anchors keep their normal behavior. Use native warning for reload, close and cross-document exits where supported. Sign-out/account replacement/expiry or loss of Learner access immediately clears private state and cancels pending navigation; no leave dialog can block auth revocation.

Successful publication/reconciliation has an explicit one-shot bypass. A leave attempt during submission or unknown result never resends or invents an outcome. History capability proof and actual shared-header/App Router regressions are required before this contract is marked implemented.

## 4. Schedule/Payment Integration Status

Current behavior is disabled placeholders with a not-yet-integrated explanation, including for selected applications carrying engagement_id. No schedule/payment navigation is implemented; T031 remains incomplete. Future destinations and eligibility must be supplied by the owning modules. No payment, schedule-reporting form/API or private-contact unlock is implemented by these controls.
