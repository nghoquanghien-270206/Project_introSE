# Changes Log: Shared UI/UX Standards (PA4)

> **Course:** CSC13002 - Introduction to Software Engineering  
> **Project:** TutorBridge (Group 10)  
> **Deliverable:** PA4 — Part A (Revised Shared UI/UX Standards Change Log)  
> **Author:** Nguyễn Trần Trọng Nhân · **Reviewer:** Nguyễn Thúy Hiền · **Editor:** Nguyễn Trần Trọng Nhân

---

## 1. Overview

This document records the PA4 revisions made to [shared-ui-ux-guidelines.md](shared-ui-ux-guidelines.md) and its synchronized shared prototype assets ([prototype-shared-ui-ux.html](prototype-shared-ui-ux.html), [shared.css](shared-ui/shared.css), [shared.js](shared-ui/shared.js), [shared-ui/README.md](shared-ui/README.md), and [capture-and-check.cjs](shared-ui/capture-and-check.cjs)) relative to the [PA3 submission baseline](../../Submission/PA3-Group10_WINRAR/share-ui-ux-guidelines/shared-ui-ux-guidelines.md).

Two shared presentation & navigation standards are updated in this revision:

1. **Role-Aware Schedule Label (`Lịch học` vs `Lịch dạy`):** Fix the shared navigation rule so switching to Tutor Mode updates the main schedule item from **Lịch học** (Learner context) to **Lịch dạy** (Tutor teaching calendar context), and require any secondary Tutor link that opens the teaching calendar to use matching **Xem lịch dạy** wording *(note: `UC-10` Tutor Profile removed its duplicate schedule link altogether so Tutors open **Lịch dạy** directly from the header tab)*.
2. **Micro-Animations and Reduced-Motion Standard (Section 12 + Section 5 Tokens):** Establish shared CSS motion tokens (`--motion-fast`, `--motion-base`, `--motion-slow`, `--ease-standard`), GPU-composited micro-interaction guidelines, stacking-context safety rules, and mandatory `prefers-reduced-motion: reduce` support across the shared contract and `shared.css`.

---

## 2. Summary of Major Changes

1. **Fixed Tutor Navigation & Empty-State Schedule Terminology (`Section 3` & `Section 10`):** Updated Tutor main navigation from **Lịch học** to **Lịch dạy** while keeping Learner navigation as **Lịch học**, added an explicit role-adaptation rule for secondary Tutor links, and added the **Bạn chưa có lịch dạy** empty-state example.
2. **Added Shared Motion Design Tokens (`Section 5` & `shared.css`):** Added `--motion-fast` (`150ms`), `--motion-base` (`200ms`), `--motion-slow` (`280ms`), and `--ease-standard` (`cubic-bezier(0.22, 1, 0.36, 1)`) to the shared token table and `:root`.
3. **Added Section 12 — Micro-Animations and Reduced Motion (renumbering Ownership to `Section 13`):** Standardized hover/focus transitions, subtle button press scale (`0.98`), interactive card lift (`translateY(-2px)`), entrance durations (`<= 300ms`), GPU-only properties, overlay stacking-context safety, and mandatory `@media (prefers-reduced-motion: reduce)` fallbacks.
4. **Retained `shared-ui/` Shared Assets:** Kept `shared-ui/shared.css`, `shared-ui/fonts/`, `shared-ui/README.md`, and `shared-ui/capture-and-check.cjs` in place (updating `shared.css`, `shared.js`, `README.md`, and `capture-and-check.cjs`) because five teammate/feature prototypes (`prototype-insurance.html`, `prototype-schedule-report.html`, `prototype_authentication.html`, `prototype-tutor-profile-academic-verification-and-schedule.html`, and `prototype-ai-tutor-cv.html`) directly import `shared-ui/shared.css` or `shared-ui/fonts/`.
5. **Regenerated & Verified Shared Screenshots (`docs/images/shared-ui-ux/`):** Re-ran headless Chrome verification across all 32 shared screenshots, confirming **Lịch dạy** on Tutor desktop (`05-header-tutor.png`) and mobile (`08-header-tutor-mobile.png`) while Learner keeps **Lịch học** (`03-header-learner.png`).

---

## 3. Itemized Change Log

| No. | Section / Artifact | Previous Standard (PA3) | Revised Standard (PA4) | Rationale & Impact |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Section 3 · Header States and Navigation (`shared-ui-ux-guidelines.md`, `shared.js`)** | Both Learner and Tutor main navigation listed **Lịch học**; Admin main navigation listed 3 tabs (**Xác minh gia sư**, **Giao dịch**, **Tranh chấp và hoàn phí**). | Learner keeps **Lịch học**; Tutor uses **Lịch dạy**. Added a rule requiring any secondary Tutor link opening the teaching calendar to use consistent **Xem lịch dạy** terminology (noting that `UC-10` removed its duplicate schedule link from Tutor Profile). Added the 4th Admin tab **Chọn gia sư cho lớp** (`/admin?view=selections`, reflecting `UC-16` transfer to Admin) to `shared-ui-ux-guidelines.md` and production `navigation.ts`. | Prevents role-switching confusion when a verified Tutor navigates to their teaching schedule and aligns shared Admin navigation with the 4-tab Admin Portal. |
| **2** | **Section 10 · Empty Feedback States (`shared-ui-ux-guidelines.md`, `shared.js`)** | Empty schedule example listed only **Bạn chưa có lịch học**. | Added **Bạn chưa có lịch dạy** for Tutor empty-state context alongside **Bạn chưa có lịch học** for Learner. | Keeps page titles and empty-state messages consistent with the active role's navigation label. |
| **3** | **Section 5 · Design Tokens (`shared-ui-ux-guidelines.md`, `shared.css`)** | Tokens stopped at `--focus-ring` with no shared motion duration or easing tokens. | Added `--motion-fast` (`150ms`), `--motion-base` (`200ms`), `--motion-slow` (`280ms`), and `--ease-standard` (`cubic-bezier(0.22, 1, 0.36, 1)`). | Gives all feature modules consistent timing and easing tokens instead of ad-hoc durations. |
| **4** | **Section 12 · Micro-Animations and Reduced Motion (`shared-ui-ux-guidelines.md`, `shared.css`)** | No dedicated micro-animation section existed; `shared.css` only disabled `animation` under `prefers-reduced-motion: reduce`. | Added full Section 12 specification (interaction table, GPU-only properties, no stacking-context traps, `<= 300ms` restraint, mandatory `prefers-reduced-motion: reduce`) and implemented tokens/transitions/reduced-motion reset in `shared.css`. | Ensures subtle, responsive feedback across the platform without layout thrashing, modal portal clipping, or accessibility regressions. |
| **5** | **Section 13 · Shared Ownership and Merge Review & `shared-ui/README.md`** | Previous `Section 12`; coverage table had 12 rows. | Renumbered to `Section 13`; updated `shared-ui/README.md` to 13 rows reflecting `Lịch dạy`, motion tokens, and Section 12. | Maintains 1:1 traceability between guideline sections and the reviewer guide. |
| **6** | **Automated Shared QA (`shared-ui/capture-and-check.cjs`)** | Verified 32 screenshots and header/modal/form/a11y checks without role-specific `Lịch dạy` or motion-token assertions. | Added assertions confirming Learner shows `Lịch học` (not `Lịch dạy`), Tutor desktop/mobile show `Lịch dạy` (not `Lịch học`), clicking `Lịch dạy` opens `Bạn chưa có lịch dạy`, and `:root` exposes `--motion-*` / `--ease-standard`. | Prevents regressions on role-aware navigation labels and shared motion tokens. |
| **7** | **Shared Screenshot Path Normalization (`shared-ui-ux-guidelines.md`)** | Referenced all 32 shared screenshots under `../images/prototypes/shared-ui-ux/`. | Normalized all 32 shared screenshot links in [shared-ui-ux-guidelines.md](shared-ui-ux-guidelines.md) to `../images/shared-ui-ux/`. | Aligns documentation image links with the finalized `docs/images/shared-ui-ux/` directory layout. |

---

## 4. Detailed Change Descriptions

### 4.1. Role-Aware Schedule Terminology (`Lịch học` vs `Lịch dạy`)
- **Affected sections:** `Section 3` (Area navigation table + role-adaptation rule), `Section 10` (Empty state table), `shared.js` (`navItems()` and `contexts`), and Tutor header screenshots (`05-header-tutor.png`, `08-header-tutor-mobile.png`).
- **Previous behavior:** Switching from Learner Mode to Tutor Mode kept the exact same **Lịch học** label in the top navigation bar even though the Tutor route manages teaching sessions and schedule comparisons.
- **Revised behavior:**
  - `Learner`: **Tìm gia sư**, **Yêu cầu học của tôi**, **Lịch học**, **Tin nhắn**.
  - `Tutor`: **Bảng tin lớp**, **Ứng tuyển của tôi**, **Lịch dạy**, **Tin nhắn**, **Giao dịch**.
  - `Admin` (production `navigation.ts` and `shared-ui-ux-guidelines.md`): **Xác minh gia sư** (`/admin?view=verification`), **Chọn gia sư cho lớp** (`/admin?view=selections`, added when `UC-16` candidate selection transferred to Admin), **Giao dịch** (`/admin?view=transactions`), **Tranh chấp và hoàn phí** (`/admin?view=disputes`). *(Standalone `shared-ui/shared.js` retains the 3-tab baseline specimen; production Admin header enforces all 4 tabs.)*
  - Any secondary entry button/link inside Tutor screens that navigates to the teaching calendar must use **Xem lịch dạy** (matching the Tutor header label); **Hồ sơ gia sư** (`UC-10`) does not duplicate this link and relies directly on the **Lịch dạy** header tab.
  - *Deferred runtime note:* **Tin nhắn** (`/messages`, `UC-20`) remains reserved in the shared navigation bar and prototype empty state; live `/messages` runtime pages and backend chat endpoints are deferred beyond PA4.
- **Rationale:** Aligns navigation copy with the user's active role so dual-role accounts clearly distinguish their learning schedule from their teaching schedule.

### 4.2. Micro-Animations and Reduced Motion (`Section 12`)
- **Affected sections:** `Section 5` (Design Tokens), new `Section 12` (renumbering Ownership to `Section 13`), `shared.css`, `shared-ui/README.md`, and `shared-ui/capture-and-check.cjs`.
- **Previous behavior:** Feature modules had no shared motion guidelines or CSS tokens, while `shared.css` only included `@keyframes spin` and `@keyframes pulse` without transition rules or `transition: none !important` under `prefers-reduced-motion: reduce`.
- **Revised behavior:**
  - Shared tokens `--motion-fast` (`150ms`), `--motion-base` (`200ms`), `--motion-slow` (`280ms`), and `--ease-standard` (`cubic-bezier(0.22, 1, 0.36, 1)`).
  - Concrete rules for hover/focus-visible, `:active:not(:disabled)` press (`scale(0.98)`), interactive card lift (`translateY(-2px)`), view/step/item entrance, dialog/toast entrance, and progress/loading indicators.
  - Strict guardrails: GPU-composited properties only (`transform`, `opacity`, color/border/shadow, shimmer `background-position`), zero persistent `transform`/`filter` on overlay ancestors (`<main>`), and comprehensive `@media (prefers-reduced-motion: reduce)` reset.
- **Rationale:** Standardizes subtle micro-interactions across all modules while protecting fixed modal portals and users sensitive to motion.

### 4.3. Retention of `shared-ui/` Assets
- **Decision:** `docs/analysis-and-design/shared-ui/` is retained rather than deleted/inlined because `shared-ui/shared.css` and `shared-ui/fonts/` are directly referenced by `prototype-insurance.html`, `prototype-schedule-report.html`, `prototype_authentication.html`, `prototype-tutor-profile-academic-verification-and-schedule.html`, and `prototype-ai-tutor-cv.html`.

---

## 5. Cross-Module Alignment Scope

Per `Section 13` (Shared Ownership and Merge Review) and module boundaries, this changelog covers the Shared UI/UX guidelines, shared prototype assets, and shared screenshots. Owning modules align with these shared conventions within their respective deliverables:

1. **Shared Production Navigation (`src/frontend/src/components/navigation/navigation.ts`):** Uses `Lịch dạy` (`/tutors/schedule`) for Tutor Mode alongside `Lịch học` (`/bookings`) for Learner Mode, exposes all **4 Admin tabs** (`Xác minh gia sư`, `Chọn gia sư cho lớp`, `Giao dịch`, `Tranh chấp và hoàn phí`) reflecting the `UC-16` Admin candidate-selection transfer, retains the reserved `Tin nhắn` (`/messages`) slot while `UC-20` live messaging remains deferred beyond PA4, and implements shared motion tokens (`--motion-fast/base/slow`, `--ease-standard`) and `prefers-reduced-motion: reduce` in `src/frontend/src/app/globals.css`.
2. **Tutor Specifications & Prototype (`UC-10` / `UC-11`):** Aligns Tutor Mode header navigation and `UC-11` labels with `Lịch dạy` across [tutor-profile-academic-verification-and-schedule-specifications.md](tutor-profile-academic-verification-and-schedule-specifications.md), [prototype-tutor-profile-academic-verification-and-schedule.html](prototype-tutor-profile-academic-verification-and-schedule.html), and [change-tutor-profile-academic-verification-and-schedule-specifications.md](change-tutor-profile-academic-verification-and-schedule-specifications.md).
3. **Insurance & Schedule-Report Prototypes (`UC-17`–`UC-22`):** Coordinates shared Tutor header schedule labeling (`Lịch dạy`) across [prototype-insurance.html](prototype-insurance.html) and [prototype-schedule-report.html](prototype-schedule-report.html).
