# Frontend Routes & UI Contract (`005-tuition-request-search`)

Bám sát `docs/analysis-and-design/shared-ui-ux-guidelines.md`, `prototype_tuition_request_search.html`, `Header.tsx`, `navigation.ts`, và các quyết định đã Clarify (Q1: B, Q2: B, Q3: A).

---

## 1. Route Map & PR #68 Coordination

| Route | Use Case | Access | Auth / Shared Chrome | PR #68 Overlap & Coordination |
|---|---|---|---|---|
| `/` | Landing CTA cleanup | Public | Shared `Header`, `layout.tsx` | Minimal diff ONLY: remove `Đặt học thử` CTA while keeping existing shared Landing structure. Do NOT expand into `UC-11`. |
| `/tutors` | `UC-12` Tutor Search & Directory | Public | Shared `Header`, `navigation.ts` | PR #68 (`origin/pr-68`, unmerged) creates `src/app/tutors/page.tsx` + `PublicTutorDirectory.tsx`. If PR #68 merges, extend in place and **fix nested `<main>`** (`shared-ui-ux-guidelines.md` §4). Otherwise implement per this contract cleanly. |
| `/tutors/[id]` | `UC-13` Public Tutor Detail (`profile_id`) | Public | Shared `Header`, `navigation.ts` | PR #68 creates `src/app/tutors/[id]/page.tsx` + `PublicTutorDetail.tsx` with nested `<main>`; normalize single `<main>` and add honest `Học phí/buổi` + unrated notice. |
| `/requests/new` | `UC-14` Create Tuition Request (3-step wizard) | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | **Owner: Anh Võ** — collects official learning schedule (`UC-14`), in-memory React draft only across 3 steps. Zero server draft calls, zero trial-availability fields. |
| `/requests` | `UC-16` My Tuition Requests | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | Lists owned requests, official schedule/estimate preview, read-only external statuses (`in_trial`/`assigned`), close action (`Dialog.tsx`), link to applicants. |
| `/requests/[id]/applications` | `UC-16` Candidate Review & Selection | Auth (Learner) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header`, `Dialog.tsx` | Shows applicants + proposed rates with exact stored unit + confirm-select modal + read-only display of externally updated `UC-17a`/`UC-18` engagement state and `get_released_engagement_contact` (no fee/payment/schedule-reporting forms inside Tuition). |
| `/classes` | `UC-15` Open Classes Discovery | Public browse / Auth apply | Shared `Header`, `navigation.ts` | Filters open requests, renders `Học phí/buổi`, `Thời lượng/buổi`, and `ước tính 4 tuần` honestly. |
| `/classes/[id]` | `UC-15` Open Class Detail & Apply | Public read / Auth Tutor apply | Shared `Header`, `Dialog.tsx` | Renders full public context (`additional_subjects`, `student_information`, `tutor_requirements`, `student_notes`, never `full_address`); enforces `proposed_rate_unit` matching the class's stored unit (`"session"` for per-session classes, `"hour"` for legacy `'hour'` classes without silent conversion or auto-closing legacy classes). |
| `/applications` | `UC-15` My Tutor Applications | Auth (Tutor) | `SignInRequired.tsx`, `PrivateArea.tsx`, `Header` | Displays application status (`pending`/`selected`/`trial_scheduled`/`assigned`/`closed_unselected`/`withdrawn`), reads externally persisted state to update UI, provides withdraw action (`Dialog.tsx`), and renders eligible handoffs toward **Hiền's** `UC-17a` (`Thông báo lịch học`) & `UC-18` (`Thanh toán`) modules per Hiền's contract (without recreating or modifying `UC-17a` forms/APIs; Tutor calendar `UC-11` `/tutors/schedule` remains **Nhân's** module). |

---

## 2. Mandatory UI Copy, Unit & Schedule Rules

1. **Learner Label (`Q3: A`)**:
   - Always label per-session tuition as **`Học phí/buổi`** (e.g., `200.000 ₫/buổi`).
   - Legacy `'hour'` data (on historical `tuition_requests`, `class_applications`, or `public_tutors.hourly_rate_vnd`) MUST display strictly as **`₫/giờ`** with an honest unit badge — NEVER converted numerically or relabeled as `₫/buổi`.

2. **Simultaneous Fee + Duration Display (`Q1: B` & `F1` Tutor Contract)**:
   - Every Tuition Request card, detail page, and Step 3 confirmation summary displays BOTH **`Học phí/buổi`** AND **`Thời lượng/buổi`** (e.g., `90 phút/buổi`).
   - On `/tutors` and `/tutors/[id]`, once the coordinated `public_tutors` contract confirms and exposes per-session pricing (`session_rate_vnd` + `session_minutes`), cards and detail profiles likewise display **`Học phí/buổi`** accompanied by **`Thời lượng/buổi`** (never converting or relabeling `hourly_rate_vnd`).
   - Step 2 (`/requests/new`):
     - User picks `fixed` (`Lịch cố định`) or `flexible` (`Lịch linh hoạt`), `sessions_per_week` (`1..7`, allowing from **1 ngày/tuần**), and one uniform **`Thời lượng/buổi`** (`session_minutes`).
     - In `fixed`: weekdays and start times may vary across selected days, **but end time automatically locks to `start_time + session_minutes`** (or validation rejects any slot whose duration != `session_minutes`).
     - In `flexible`: learner specifies intended `sessions_per_week` (`1..7`) + selectable time windows + uniform `session_minutes`. UI clearly states windows are scheduling availability, not extra payable sessions.

3. **4-Week Estimate Disclaimer (`Q2: B`)**:
   - Displayed total uses `Học phí/buổi × số buổi/tuần × 4` for both `fixed` and `flexible`.
   - Always accompany the figure with explicit wording: **“Ước tính 4 tuần (không phải hóa đơn tháng thực tế)”**.

4. **Direct `Học phí/buổi` Filter on `/tutors` (`UC-12`)**:
   - Render direct minimum/maximum VND per-session inputs (`min_session_rate_vnd` / `max_session_rate_vnd`) or explicit resettable presets — **do NOT use `8 buổi/tháng` / `8 hours/month` conversions** and **do NOT hardcode unrequested `150.000` / `250.000` tier assumptions**.
   - Tutor profiles lacking a public per-session rate (`session_rate_vnd == null`) show their stored `hourly_rate_vnd` as `₫/giờ` (or “Chưa có học phí/buổi công khai”) and **do not appear** in results when a `Học phí/buổi` filter is active.

5. **Honest Gender & Review Fallbacks**:
   - When `approved_gender` is missing or null (e.g., before PR #68 merges or undisclosed), show a neutral label (*Chưa công khai* / omit filter match honestly).
   - Never display fake star ratings or review counts; show an honest notice (*Chưa có đánh giá xác thực*).

6. **HTML Structure Compliance**:
   - Never render a `<main>` landmark inside pages when root `layout.tsx` already wraps children in `<main>` (`shared-ui-ux-guidelines.md` §4).
