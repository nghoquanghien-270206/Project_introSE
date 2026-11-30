# Changes Log: Tutor Profile, Academic Verification & Schedule Use-Case Specifications (PA4)

> **Course:** CSC13002 - Introduction to Software Engineering  
> **Project:** TutorBridge (Group 10)  
> **Deliverable:** PA4 — Part A (Revised Use-Case Specification Change Log)  
> **Author:** Nguyễn Trần Trọng Nhân · **Reviewer:** Nguyễn Thúy Hiền · **Editor:** Nguyễn Trần Trọng Nhân

---

## 1. Overview

This document records the PA4 revisions made to [tutor-profile-academic-verification-and-schedule-specifications.md](tutor-profile-academic-verification-and-schedule-specifications.md) and its synchronized interactive HTML prototype ([prototype-tutor-profile-academic-verification-and-schedule.html](prototype-tutor-profile-academic-verification-and-schedule.html)) relative to the PA3 / `main` baseline (`eae10c3`).

Four product and Shared-UI alignment refinements are covered in this revision (including synchronization with merged Shared UI **PR #77** / [change-shared-ui-ux.md](change-shared-ui-ux.md)):

1. **Remove Tutor Desired Hourly Tuition (`Học phí mong muốn`):** Eliminate input and display of desired hourly tuition (`₫/giờ`) across Tutor onboarding (`UC-07`), verification receipts (`UC-08`), Admin review (`UC-09`), and Tutor teaching-profile management (`UC-10`), while preserving read-only class brokerage fee plan metadata (`30%` / `35%`, `prepaid` / `postpaid`) in `UC-11`.
2. **Pre-wire the AI CV Generator Entry Point (`Tạo CV bằng AI` — `UC-25` / `AI-02`) on Tutor Profile (`UC-10`):** Add a standard shared-UI action button on **Hồ sơ gia sư** as an explicit integration boundary so the teammate implementing AI CV generation can attach their route or modal directly without redesigning `UC-10`, matching how other unintegrated feature entry points are scaffolded across the platform.
3. **Align Tutor Schedule Terminology (`Lịch dạy` / `Xem lịch dạy`):** Adopt the updated Shared UI Section 3 role-aware schedule rule so Tutor Mode navigation uses **Lịch dạy** (keeping **Lịch học** for Learner Mode), **Hồ sơ gia sư** links via **Xem lịch dạy**, and `UC-11` uses **Lịch dạy**.
4. **Adopt Shared Micro-Animations & Reduced-Motion Rules (`Section 12`):** Reference Shared UI Section 5 motion tokens (`--motion-fast`, `--motion-base`, `--motion-slow`, `--ease-standard`) and Section 12 GPU-only / `prefers-reduced-motion: reduce` requirements in the Tutor specification and prototype CSS.

---

## 2. Summary of Major Changes

1. **Removed `Học phí mong muốn` from Tutor forms, summaries, and profiles:** Dropped desired hourly tuition from `UC-07` (Step 2/5 input and Step 5/5 final review), `UC-08` (submitted application receipt), `UC-09` (Admin comparison/review panel), `UC-10` (profile card, Step 2/3 editor, Step 3/3 review, and immediate-save feedback), and `Tutor-owned form and profile presentation`.
2. **Updated Authoritative UC-10 Field-Publication Table & Examples:** Narrowed immediate-publication fields from `(rate, formats, areas)` to `(formats, areas)` while keeping all six reviewed fields (`subjects`, `levels`, `experience`, `introduction`, `methods`, `strengths`) plus applicant-group updates unchanged. Rewrote the mixed-save and continue-editing examples around teaching formats and teaching areas.
3. **Added Pre-Wired `Tạo CV bằng AI` Entry Button to `UC-10`:** Specified the button placement on **Hồ sơ gia sư**, added Alternative Flow `1c` (delegation to `UC-25` / `AI-02` with a clean Vietnamese integration-pending dialog in the prototype until wired), and documented strict ownership separation (no Gemini calls, AI generation logic, or developer/UC IDs in customer-facing UI).
4. **Adopted Shared UI Role-Aware Schedule Labels (`Lịch dạy` / `Xem lịch dạy`) & Micro-Animation Rules:** Updated `Shared Requirements`, `UC-10`, `UC-11`, `Tutor-owned form and profile presentation`, and the HTML prototype to match merged **PR #77** ([shared-ui-ux-guidelines.md](shared-ui-ux-guidelines.md) Sections 3, 5, 10, and 12).
5. **Synchronized HTML Prototype & Real Screenshots:** Updated [prototype-tutor-profile-academic-verification-and-schedule.html](prototype-tutor-profile-academic-verification-and-schedule.html) to match every specification change and refreshed affected desktop (`1,440 px`) and mobile (`390 px`) screenshots under `docs/images/tutor-profile-and-schedule/`.

---

## 3. Itemized Change Log

| No. | Section / Use Case | Previous Specification (PA3 / `main` Baseline) | Revised Specification (PA4) | Rationale & Impact |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Shared Requirements — Typography & User-Facing Language** | Mixed-update copy example read: *“Học phí đã được cập nhật. Thay đổi môn dạy đang chờ xét duyệt.”* | Updated example copy to: *“Hình thức và khu vực giảng dạy đã được cập nhật. Thay đổi môn dạy đang chờ xét duyệt.”* | Keeps shared copy examples consistent after removing Tutor desired hourly tuition. |
| **2** | **UC-07 · Step 2/5 & Step 5/5 (Registration & Review)** | Step 2 collected **Học phí mong muốn (`₫/giờ`)** as a required positive integer; Step 5 displayed it in the final review summary. | Removed the desired hourly tuition input from Step 2 and its review row from Step 5; updated Step 2/5 and Step 5/5 desktop and mobile screenshots. | Lesson pricing is defined per class on Learner tuition requests (`UC-14`), avoiding conflicting or redundant price declarations on Tutor profiles. |
| **3** | **UC-08 · Track Verification Status (Step 3 Receipt)** | Submitted receipt displayed *“Học phí tại lần gửi”* alongside teaching fields. | Removed *“Học phí tại lần gửi”* from the receipt specification and prototype view. | Keeps recorded submission receipts aligned with the fields actually collected in `UC-07`. |
| **4** | **UC-09 · Review & Audit Tutor Credentials** | Admin review panel displayed *“Học phí mong muốn”* inside proposed teaching details. | Removed *“Học phí mong muốn”* from the Admin teaching-detail summary in the prototype; kept all identity, credential, subject, format, area, experience, and bio review checks intact. | Simplifies Admin audit to verification-relevant fields without changing RBAC or approval/rejection semantics. |
| **5** | **UC-10 · Description, Basic Flow & Field-Publication Table** | Immediate fields were `rate`, `formats`, `areas`; profile card displayed prominent `₫/giờ` price; Step 2 editor was titled **Học phí và kinh nghiệm** with required numeric `rate` input; special requirements mandated `200.000 ₫/giờ` formatting; mixed-save and continue-editing examples used rate changes (`200.000` → `250.000` → `280.000 ₫/giờ`). | Immediate fields are now `formats` and `areas` only; removed price block from profile card; renamed Step 2 editor to **Giới thiệu và kinh nghiệm** without any tuition input; rewrote mixed-save and continue-editing examples around teaching formats and areas; added new desktop/mobile screenshots of `#/profile` and `#/profile/edit`. | Preserves the authoritative immediate-vs-reviewed mixed-save contract while completely eliminating desired hourly tuition from Tutor profiles. |
| **6** | **UC-10 · Pre-Wired `Tạo CV bằng AI` Entry Point (`UC-25` / `AI-02`)** | **Hồ sơ gia sư** had no entry button for AI CV generation. | Added a pre-wired **Tạo CV bằng AI** action button on **Hồ sơ gia sư** (Basic Flow Step 1, new Alternative Flow `1c`, Special Requirements, and prototype `data-feature-slot="ai-tutor-cv"`). Activating the button in the prototype opens a clean Vietnamese integration-pending dialog without mutating profile data. | Provides a consistent, shared-UI handoff slot so the teammate owning `UC-25` / `AI-02` can attach their flow directly, matching how other unintegrated features are scaffolded in TutorBridge. |
| **7** | **UC-11 · View Calendar (Explicitly Unchanged)** | Displays stored class brokerage fee plan and rate (`30%` / `35%`, `prepaid` / `postpaid`) read-only from `UC-14` / `UC-18`. | **Unchanged.** | Brokerage fee plans belong to class matching and fee settlement (`UC-14` / `UC-18`), not Tutor desired hourly tuition. |
| **8** | **Tutor-Owned Form & Profile Presentation** | Required collecting `desired tuition (₫/hour)` and formatting **Học phí mong muốn** in `₫/giờ`. | Explicitly states that desired hourly tuition is neither collected nor displayed in Tutor screens, while documenting the pre-wired **Tạo CV bằng AI** entry button boundary, **Lịch dạy** / **Xem lịch dạy** terminology, and shared Section 12 motion rules. | Keeps the summary rules synchronized with `UC-07` through `UC-11`, Shared UI PR #77, and the updated HTML prototype. |
| **9** | **Shared Requirements & `UC-10` / `UC-11` · Role-Aware Schedule Label (`Lịch dạy`)** | Tutor Mode header, Tutor Profile secondary link, and `UC-11` page title used **Lịch học** / **Xem lịch học**. | Updated Tutor Mode navigation to **Lịch dạy** (Learner keeps **Lịch học**), **Hồ sơ gia sư** button to **Xem lịch dạy**, and `UC-11` page banner/walkthrough to **Lịch dạy**. | Aligns Tutor specification & prototype with merged Shared UI PR #77 (`shared-ui-ux-guidelines.md` Section 3). |
| **10** | **Shared Requirements & Prototype CSS · Micro-Animations & Reduced Motion** | Tutor spec did not cite shared motion rules; prototype inline CSS used legacy `.16s` `button,a` transition before `shared.css`. | Added Shared UI Section 5 (`--motion-fast/base/slow`, `--ease-standard`) and Section 12 (`GPU-only`, no stacking-context traps, `<= 300ms`, `prefers-reduced-motion: reduce`) adoption; updated `.btn` in prototype to consume `--motion-*` / `--ease-standard`. | Eliminates competing inline motion rules and enforces accessible reduced-motion behavior across Tutor screens. |

---

## 4. Detailed Change Descriptions

### 4.1. Removal of Tutor Desired Hourly Tuition (`Học phí mong muốn`)
- **Affected sections:** Shared Requirements, `UC-07` (Steps 2 & 5), `UC-08` (Step 3), `UC-09`, `UC-10` (Description, Basic Flow, Special Requirements, Authoritative Field-Publication Table, Mixed-Save & Continue-Editing Examples, Prototype Walkthrough), and `Tutor-owned form and profile presentation`.
- **Previous behavior:** Tutor applicants and verified tutors had to input a desired hourly tuition (`₫/giờ`), which was validated as a positive integer, shown on the Tutor profile card, shown in verification receipts and Admin review, and published immediately alongside teaching formats and areas.
- **Revised behavior:**
  - Desired hourly tuition is removed from all Tutor inputs, validation rules, receipts, Admin teaching summaries, and Tutor profile displays.
  - Immediate-publication fields in `UC-10` are now strictly **Hình thức dạy (`formats`)** and **Khu vực giảng dạy hiệu lực (`areas`)**.
  - Reviewed fields (`subjects`, `levels`, `experience`, `introduction`, `methods`, `strengths`, plus applicant group via credential update) and single-pending-revision rules remain completely unchanged.
  - `UC-11` continues rendering stored class brokerage fee plans (`30%`/`35%`, prepaid/postpaid) read-only because those values come from `UC-14` / `UC-18` rather than Tutor desired tuition.
- **Rationale:** In TutorBridge's marketplace workflow, Learners declare class tuition budgets and session pricing in tuition requests (`UC-14`). Keeping a separate Tutor-level hourly rate caused duplicate pricing expectations and unnecessary friction during onboarding and profile updates.

### 4.2. Pre-Wired `Tạo CV bằng AI` Entry Button (`UC-25` / `AI-02`) on Tutor Profile
- **Affected sections:** `UC-10` (Description, Basic Flow Step 1, Alternative Flow `1c`, Special Requirements, Prototype Walkthrough) and `Tutor-owned form and profile presentation`.
- **Previous behavior:** `UC-10` exposed **Chỉnh sửa hồ sơ**, **Xem lịch học**, **Cập nhật giấy tờ xác minh**, and **Trạng thái xác minh**, with no pre-wired entry button on **Hồ sơ gia sư** for AI CV generation.
- **Revised behavior:**
  - **Hồ sơ gia sư** (`#/profile`) now displays a standard shared-UI button labeled **Tạo CV bằng AI** (annotated with `data-feature-slot="ai-tutor-cv"` in the prototype for developer traceability without exposing UC IDs in user-facing text).
  - Until the `UC-25` / `AI-02` feature is connected in production, activating the button opens a clear Vietnamese placeholder dialog informing the user that the AI CV feature will be integrated at this entry point and letting them return to their profile without changing saved data.
  - `UC-10` retains strict module boundaries: it does not invoke Gemini, store AI drafts, or redefine `UC-25` contracts.
- **Rationale:** Matches the platform pattern of scaffolding entry points for features under parallel development so another team member can connect `UC-25` / `AI-02` directly into the approved Tutor Profile layout.

### 4.3. Role-Aware Schedule Terminology (`Lịch dạy` / `Xem lịch dạy`)
- **Affected sections:** `Shared Requirements`, `UC-10` (Basic Flow Step 1), `UC-11` (Basic Flow Step 1, Prototype Walkthrough, and UC-11 screenshots), `Tutor-owned form and profile presentation`, and prototype (`renderHeader`, `profilePage`, `calendarPage`, `permissionResponse`).
- **Previous behavior:** Tutor Mode header, the schedule button on **Hồ sơ gia sư**, and the `UC-11` calendar page banner used **Lịch học** / **Xem lịch học**, identical to Learner Mode.
- **Revised behavior:** Following merged Shared UI **PR #77** ([shared-ui-ux-guidelines.md](shared-ui-ux-guidelines.md) Section 3 & Section 10), Tutor Mode header navigation uses **Lịch dạy**, the profile button uses **Xem lịch dạy**, and the `UC-11` calendar banner displays **Lịch dạy**, while Learner Mode retains **Lịch học**.
- **Rationale:** Clearly distinguishes a verified Tutor's teaching schedule from a Learner's study schedule when switching modes on the same account.

### 4.4. Adoption of Shared Micro-Animations and Reduced Motion (`Section 12`)
- **Affected sections:** `Shared Requirements`, `UC-11` (Special Requirements), `Tutor-owned form and profile presentation`, and prototype inline CSS.
- **Previous behavior:** Tutor specifications did not reference shared motion tokens or reduced-motion constraints, and the Tutor prototype contained a legacy `.16s` transition rule ahead of `shared.css`.
- **Revised behavior:** Adopted [shared-ui-ux-guidelines.md](shared-ui-ux-guidelines.md) Section 5 & Section 12 (`--motion-fast: 150ms`, `--motion-base: 200ms`, `--motion-slow: 280ms`, `--ease-standard: cubic-bezier(0.22, 1, 0.36, 1)`), GPU-composited properties only, no persistent `transform`/`filter` stacking-context traps on `<main>` or overlay ancestors, `<= 300ms` functional transitions, and mandatory `@media (prefers-reduced-motion: reduce)` reset. Updated `.btn` in the Tutor prototype to consume these shared tokens cleanly.
- **Rationale:** Ensures Tutor screens stay visually cohesive with the shared motion contract without breaking modal portals or accessibility preferences.

---

## 5. Prototype & Screenshot Synchronization

Updated files in this specification PR:
- [tutor-profile-academic-verification-and-schedule-specifications.md](tutor-profile-academic-verification-and-schedule-specifications.md)
- [prototype-tutor-profile-academic-verification-and-schedule.html](prototype-tutor-profile-academic-verification-and-schedule.html)
- Updated real Chrome screenshots under `docs/images/tutor-profile-and-schedule/`:
  - `uc07-step-02-desktop.png` & `uc07-step-02-mobile.png` (Step 2/5 without desired hourly tuition)
  - `uc07-step-05-desktop.png` & `uc07-step-05-mobile.png` (Step 5/5 review without desired hourly tuition)
  - `uc10-profile-gencv-desktop.png` & `uc10-profile-gencv-mobile.png` (Verified Tutor profile without desired hourly tuition, with **Tạo CV bằng AI**, **Xem lịch dạy**, and **Lịch dạy** header)
  - `uc10-edit-profile-no-rate-desktop.png` (UC-10 Step 2/3 editor without desired hourly tuition and with **Lịch dạy** header)
  - `uc11-view-calendar-overview-desktop.png`, `uc11-view-calendar-overlay-desktop.png`, `uc11-view-calendar-list-desktop.png`, `uc11-view-calendar-overlay-mobile.png`, `uc11-view-calendar-ended.png`, `uc11-view-calendar-empty.png`, `uc11-view-calendar-loading.png`, `uc11-view-calendar-load-error.png`, `uc11-view-calendar-forbidden.png` (refreshed with **Lịch dạy** header/banner)

Historical screenshots inside `<details>` in `UC-10` remain clearly labeled as superseded historical artifacts.

---

## 6. Out-of-Scope Follow-Up Alignment (Separate PRs)

Per team module ownership and phased review boundaries, this PR updates only Tutor specifications, the PA4 change log, the Tutor HTML prototype, and affected screenshots. The following items are intentionally deferred to follow-up PRs after this specification revision is reviewed and approved:

1. **Production Code & Spec Kit (`002-tutor-profiles`):** Update `src/specs/002-tutor-profiles/*`, backend schemas/services/tests (`src/backend/`), and Next.js Tutor components (`PublicTutorDirectory`, `PublicTutorDetail`, `TutorRegistrationWizard`, `TutorProfileWorkspace`, `VerificationStatusView`, `AdminVerificationPortal`) to remove desired hourly tuition display/input, render the pre-wired **Tạo CV bằng AI** entry button, and align Tutor motion classes with `shared-ui-ux-guidelines.md` Section 12 (`--motion-*` tokens).
2. **Database Schema Coordination (`X1` / `X2`):** Coordinate with the database owner (`@nghoquanghien-270206`) on whether `hourly_rate_vnd` / `proposed_hourly_rate_vnd` becomes nullable/deprecated via an additive migration (without modifying merged X1/X2 files).
3. **Cross-Module Document Sync:** Sync the `UC-10` summary row in `docs/analysis-and-design/use_case_model.md` (currently *"Configure subjects, rates, locations"*) in a dedicated coordination step with the document owner.
