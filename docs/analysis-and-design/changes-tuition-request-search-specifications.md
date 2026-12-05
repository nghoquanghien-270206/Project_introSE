# Changes Log: Tuition Request, Tutor Search & Class Board Use-Case Specifications (PA4)

> **Course:** CSC13002 - Introduction to Software Engineering  
> **Project:** TutorBridge (Group 10)  
> **Deliverable:** PA4 — Part A (Revised Use-Case Specification Change Log)  
> **Author:** Ức Nguyễn Anh Võ · **Reviewer:** Nguyễn Hồ Quang Hiển · **Editor:** Ức Nguyễn Anh Võ

---

## 1. Overview

This document records the PA4 revisions made to [tuition_request_search_specifications.md](tuition_request_search_specifications.md) and its synchronized Spec Kit artifacts (`src/specs/003-tuition-requests/spec.md` and `src/specs/003-tuition-requests/contracts/frontend-routes-and-ui.md`) compared with the PA3 submission.

Seven product, governance, and presentation refinements are covered in this PA4 revision:

1. **Per-Session Tuition Basis (`₫/buổi`) & Uniform Lesson Duration (`UC-14`, `UC-14a`, `UC-14b`, `UC-15`):** Standardize new tuition requests on per-session pricing (`price_unit = 'session'`) with uniform `Thời lượng/buổi` across all weekly slots, supporting `1`–`7` sessions per week with no artificial 100,000 VND minimum floor, while preserving legacy hourly (`₫/giờ`) records read-only without silent conversion and enforcing exact billing-unit matching on Tutor applications.
2. **Non-Rate Tutor Discovery & Approved Public Gender (`UC-12`, `UC-13`):** Remove Tutor desired hourly tuition display, price filters, and price sorting from public Tutor search and detail views; add approved public gender (`approved_gender`) filtering with neutral Vietnamese display labels (`"Chưa cung cấp"` / `"Không muốn chia sẻ"`) and honest verified-review fallback copy.
3. **Remove Request-Creation CTA from Public Tutor Profile (`UC-13`):** Remove the `Đăng yêu cầu học` button from `/tutors/[id]` so public Tutor profiles serve strictly as read-only reference views while request creation remains accessible from `/tutors`, the homepage, and navigation.
4. **Transfer Candidate Selection Authority to Administrator (`UC-16`):** Reassign candidate selection from Learner to Administrator (`is_admin = true`) inside the Admin Portal (`/admin?view=selections`), establishing an explicit boundary vs. `UC-09`, converting Learner `/requests/[id]/applications` to read-only status tracking, and recording `candidate_selected` internally in `tuition_request_events` without business email delivery in PA4 runtime.
5. **Class Board, Application Lifecycle & Transaction Handoff Contract (`UC-15`):** Align public class listing contracts, Guest `SignInRequired` guidance, mutually exclusive application status badges, pending withdrawal eligibility, and the conditional read-only `Xem kết nối lớp học` handoff link to `/transactions/{engagementId}`.
6. **In-Memory Draft Protection Across Shared Navigation (`UC-14`):** Specify leave-confirmation guards and explicit discard dialogs when leaving an edited tuition request draft via header links or browser history traversal.
7. **Documentation Hygiene & Spec Kit Synchronization:** Remove temporary drafting notes, standardize punctuation and relative image paths, and keep the PA4 specification synchronized with the functional Spec Kit and `use_case_model.md`.

---

## 2. Summary of Major Changes

1. **Standardized New Tuition Requests on `₫/buổi` with Uniform `Thời lượng/buổi`:** Updated `UC-14`, `UC-14a`, `UC-14b`, and `UC-15` so new requests record per-session tuition and uniform lesson duration per session (rejecting unequal fixed slot durations), display the 4-week estimate with an explicit non-invoice disclaimer (`Ước tính 4 tuần (không phải hóa đơn tháng thực tế)`), and preserve legacy hourly classes without silent unit conversion.
2. **Dropped Tutor Pricing and Published Approved Gender on `UC-12`/`UC-13`:** Removed desired hourly rate fields, filters, and sorting from Tutor Search and Public Tutor Detail; added public `approved_gender` filtering and neutral fallback labels while isolating private applicant gender; enforced honest `"Chưa có đánh giá xác thực"` fallback copy.
3. **Made Public Tutor Profile Strictly Read-Only (`UC-13`):** Removed the `Đăng yêu cầu học` CTA from `/tutors/[id]` across the specification, Spec Kit contracts, and frontend UI so public profiles do not initiate request creation directly.
4. **Transferred `UC-16` Candidate Selection to Administrator:** Updated `UC-REQ-03` (`UC-16`) so only authenticated Administrators (`is_admin = true`) review open class queues and select one verified, non-suspended Tutor candidate via `/admin?view=selections`; Learners retain request ownership (`user_id`) and read-only outcome tracking; reserve applicants remain `Pending` until verified full fee settlement; selection records an internal `candidate_selected` audit event in `tuition_request_events` without adding business email delivery in PA4 runtime.
5. **Aligned `UC-15` Class Board & My Applications Handoff:** Clarified the conditional read-only `Xem kết nối lớp học` navigation link to `/transactions/{engagementId}` for active engagements, preserved strict separation from payment/reporting forms, and enforced matching billing units on Tutor proposed rates.
6. **Synchronized Spec Kit & Cleaned Specification Prose:** Aligned `src/specs/003-tuition-requests/spec.md` and `src/specs/003-tuition-requests/contracts/frontend-routes-and-ui.md` with the revised PA4 specification and removed obsolete drafting commentary.

---

## 3. Itemized Change Log

| No. | Section / Use Case | Previous Specification (PA3) | Revised Specification (PA4) | Rationale & Impact |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **UC-REQ-01 / UC-REQ-02 (`UC-14`, `UC-14a`, `UC-14b`) · Pricing Unit & Schedule Rules** | Permitted hourly tuition selection on new requests and did not strictly lock uniform `session_minutes` across differing fixed-schedule slots; 4-week estimate disclaimer was less explicit. | New requests use `₫/buổi` (`session`) with uniform `Thời lượng/buổi` across all fixed slots (`1`–`7` days/week) and no 100,000 VND floor; legacy `₫/giờ` records remain preserved read-only without silent conversion; 4-week estimate carries explicit non-invoice wording. | Eliminates unit ambiguity between hourly and per-session pricing and ensures consistent fee calculations downstream. |
| **2** | **UC-REQ-01 (`UC-14`) · Draft Navigation & Discard Guard** | Draft persistence was described briefly without explicit navigation-interception behavior across shared shell links or browser traversal. | Explicitly requires in-memory draft protection across shared header links and browser back/forward traversal, prompting with a discard confirmation dialog and resetting cleanly on discard or unmount. | Prevents accidental loss of multi-step form input while keeping unsaved drafts strictly in memory. |
| **3** | **UC-REQ-03 (`UC-16`) · Primary Actor & Admin Portal Queue** | Learner was the primary actor directly selecting a Tutor candidate from My Tuition Requests. | Administrator (`is_admin = true`) is the primary actor selecting one verified, non-suspended Tutor candidate via `/admin?view=selections` (explicitly bounded from `UC-09`); Learner remains request owner (`user_id`) with read-only tracking on `/requests/[id]/applications`; Guest/Learner/Tutor selection calls are rejected at API and database RPC levels. | Centralizes candidate matching under platform governance while preserving Learner ownership, Pending reserve pools, and `Selected` vs. `Assigned` semantics. |
| **4** | **UC-REQ-03 (`UC-16`) · Audit Logging & Business Email Scope** | Described selection triggering outbound payment-request emails and an independent email outbox retry flow. | Selection records an internal `candidate_selected` audit event (including `selected_by_admin_id`) in `tuition_request_events` without adding business email delivery in PA4 runtime (only Auth OTP and password-reset emails remain active). | Aligns the specification with the finalized PA4 email scope and avoids undocumented runtime dependencies. |
| **5** | **UC-SRCH-01 (`UC-12`) · Non-Rate Search & Approved Gender** | Included Tutor hourly rate display, price range filtering, and price sorting; did not include approved public gender filtering. | Dropped all Tutor pricing display, filters, and sorting; added `approved_gender` filter with neutral labels (`"Chưa cung cấp"`, `"Không muốn chia sẻ"`) without reading private applicant gender; preserved `<= 10` results per page and 14 distinct grade levels. | Matches deprecation of Tutor desired hourly rate and keeps public discovery aligned with approved Tutor profile attributes. |
| **6** | **UC-SRCH-02 (`UC-13`) · Read-Only Public Profile & Review Fallback** | Public Tutor profile included a `Đăng yêu cầu học` CTA button and did not explicitly standardize neutral gender/review fallback wording. | Removed the `Đăng yêu cầu học` CTA from `/tutors/[id]` (retaining request-creation entry on `/tutors`, homepage, and navigation); standardized neutral gender display and honest `"Chưa có đánh giá xác thực"` review fallback. | Keeps public Tutor profiles focused as read-only reference views and avoids misleading empty-state or CTA clutter. |
| **7** | **CLASS-01 (`UC-15`) · Unit Lock, Guest Guard & Transaction Handoff** | Proposed-rate unit matching was not explicitly locked to class billing unit; My Applications showed disabled placeholders for Schedule Reporting and Payment. | Enforces exact unit match (`₫/buổi` or legacy `₫/giờ`) on Tutor applications; guides Guests via shared `SignInRequired` dialog preserving return path; replaces disabled placeholders in production with one conditional read-only `Xem kết nối lớp học` link to `/transactions/{engagementId}`. | Prevents cross-unit pricing mismatches and cleanly delegates payment and schedule-reporting flows to owning modules. |
| **8** | **Section 3 & Spec Kit · Screen Flow & Contract Sync** | Screen flow diagram and `src/specs/003-tuition-requests/` still modeled Learner candidate selection and profile-page request CTA. | Updated the Mermaid screen flow diagram, `spec.md`, and `contracts/frontend-routes-and-ui.md` to reflect `/admin?view=selections`, Learner read-only tracking, and read-only `/tutors/[id]`. | Keeps high-level analysis docs, Spec Kit contracts, and implemented code consistent. |

---

## 4. Detailed Change Descriptions

### 4.1. Per-Session Tuition Basis & Uniform Duration (`UC-14`, `UC-14a`, `UC-14b`, `UC-15`)
- **Affected sections:** `2.1 UC-REQ-01`, `2.2 UC-REQ-02`, `2.6 CLASS-01`, `4.2 My Tuition Requests`, `4.3 Class Board`.
- **What changed:** New requests record `price_unit = 'session'` (`₫/buổi`) alongside `sessions_per_week` (`1`–`7`) and uniform `session_minutes`. Fixed schedules allow differing start times per weekday but reject unequal lesson durations. Legacy `₫/giờ` records remain readable without unit conversion. Tutor applications must match the target class's stored billing unit.

### 4.2. Non-Rate Tutor Search, Approved Gender & Read-Only Public Profile (`UC-12`, `UC-13`)
- **Affected sections:** `2.4 UC-SRCH-01`, `2.5 UC-SRCH-02`.
- **What changed:** Removed desired hourly tuition display, price filters, and price sorting from Tutor discovery. Added public `approved_gender` filtering and neutral display labels (`"Chưa cung cấp"` when absent, `"Không muốn chia sẻ"` for `prefer_not_to_say`), strictly isolating private onboarding gender. Removed the `Đăng yêu cầu học` CTA from `/tutors/[id]` and standardized the honest `"Chưa có đánh giá xác thực"` review notice.

### 4.3. Administrator Candidate Selection Transfer & Audit Logging (`UC-16`)
- **Affected sections:** `2.3 UC-REQ-03`, `3. Screen Flow & Scoped Prototype`, `src/specs/003-tuition-requests/spec.md`, `src/specs/003-tuition-requests/contracts/frontend-routes-and-ui.md`.
- **What changed:** Transferred candidate selection execution to Administrators (`is_admin = true`) inside `/admin?view=selections`, explicitly bounded from `UC-09` (credential verification and suspension). Learners retain request ownership (`user_id`) and read-only tracking on `/requests/[id]/applications`. Candidate selection enforces Admin authorization across API, service, and database RPC, rejects paused requests and unverified/suspended Tutors, keeps reserve candidates `Pending`, and writes `candidate_selected` (with `selected_by_admin_id`) to `tuition_request_events` without business email delivery in PA4 runtime.

### 4.4. Class Board & My Applications Handoff Contract (`UC-15`)
- **Affected sections:** `2.6 CLASS-01`, `4.4 My Applications`.
- **What changed:** Clarified Guest `SignInRequired` redirection preserving the class return path, mutually exclusive application status badges (`Waiting`, `Selected`, `Class Taken by Another Tutor`), and the single conditional read-only `Xem kết nối lớp học` link to `/transactions/{engagementId}` for active engagements without duplicating payment or reporting logic inside Tuition.
