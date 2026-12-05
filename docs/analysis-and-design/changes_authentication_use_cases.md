# Changes Log: Authentication & Public Landing Use-Case Specification (PA4 Update)

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Overview

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

This document records all changes made to the **Subsystem 1 Use-Case Specification** ([authentication_use_cases.md](authentication_use_cases.md), covering `HOME-01` / `UC-26` and `AUTH-01`–`AUTH-06` / `UC-01`–`UC-06`) in **Project Assignment 4 (PA4)** compared to the submitted **PA3 baseline** (`Submission/PA3-Group10_WINRAR/use_cases/authentication_use_cases.md`).

- **Filename Continuity Note:** The filename `authentication_use_cases.md` is intentionally retained from the PA3 submission to preserve all cross-references across [use_case_model.md](use_case_model.md), `src/specs/001-authentication/`, and prior sprint reports; a canonical file-identification comment has been added on line 1 of `authentication_use_cases.md`.
- **Primary Objective:** Align Subsystem 1 specifications with the finalized PA4 [Vision Document](../requirements/vision_document.md#511-authentication--dual-role-switching), [Use-Case Model](use_case_model.md), live integrated `HomeMarketplace` and authentication UI, Administrator portal routing, and actual backend/database contracts.

---

## 2. Itemized Change Log (`authentication_use_cases.md`: PA3 -> PA4)

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

| No. | Section / Use Case | PA3 Baseline | PA4 Revised Version | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Header & Baseline References** | Linked to PA2 Vision (`../../Submission/PA2-Group10/...`), referenced internal `PR #30`, and had no canonical filename header comment. | Added canonical file comment on line 1 (`authentication_use_cases.md`), updated baseline reference to the current PA4 [Vision Document](../requirements/vision_document.md#511-authentication--dual-role-switching), and removed the internal `PR #30` reference. | Aligns document lineage to PA4 SSoT and removes internal PR-number noise from formal documentation. |
| **2** | **Shared Auth Presentation & Navigation** | Listed Tutor calendar label as **Lịch học** and documented only Guest, Learner, and Tutor header/account controls. | Updated Tutor navigation label to **Lịch dạy**; added Administrator area navigation (**Xác minh gia sư**, **Chọn gia sư cho lớp**, **Giao dịch**, **Tranh chấp và hoàn phí**) and clarified that Administrators omit the `[ Người học | Gia sư ]` switcher and see **Quản trị viên** / **Quản trị** (`/admin`) in the account menu. | Matches production `Header.tsx` and `navigation.ts` (including the 4th Admin tab `/admin?view=selections` for `UC-16`) and completes RBAC navigation coverage across all authenticated roles. |
| **3** | **Shared Extension · Sign-In Required & Image Paths** | Cited `booking a trial` as an example protected guest action and referenced screenshot paths under `../images/prototypes/authentication/`. | Replaced `booking a trial` with `applying to teach a class` and normalized all screenshot paths to `../images/authentication/`. | Removes deprecated in-app trial-booking wording per PA4 Vision and matches actual repository image directory layout. |
| **4** | **Use-Case Summary Table (`AUTH-02`, `AUTH-03`)** | Listed only Returning user / first-time Google user (`AUTH-02`) and generic Signed-in user (`AUTH-03`) without Administrator portal routing. | Added `Administrator` explicitly to `AUTH-02` and `AUTH-03` actors and noted `Admin redirect to /admin` in `AUTH-02` Vision coverage. | Synchronizes summary table with `use_case_model.md` §3 and §5.1. |
| **5** | **`HOME-01` · Public Landing & Role-Based Entry** | Placed **Trở thành gia sư** as Primary Blue CTA and **Đăng yêu cầu học** as Secondary White CTA; included a 4-card Trust Commitments bar; showed curated/static preview copy; `4a` intercepted **"Đặt học thử"** on tutor cards. | Reordered Hero CTAs (Primary Blue: **Đăng yêu cầu học** -> `/requests/new`; Secondary White: **Trở thành gia sư** -> `/tutor/profile`), removed the 4-card Trust Bar, added the Hero quick-search bar routing to `/tutors?...`, documented the live-data 2-tab `HomeMarketplace` (**Gia sư tiêu biểu** & **Lớp học đang tuyển** backed by `/api/tutors` & `/api/classes` with no demo fixtures, fake ratings, or tutor pricing), and updated `4a` to direct detail links (`/tutors/[profile_id]`, `/classes/[id]`). | Matches production `HomeMarketplace.tsx` (`HomePage.test.tsx` 14/14 PASS) and PA4 Vision §5.1.2–§5.1.3 (the implemented landing layout supersedes the earlier 4-card Trust Bar draft in Vision §5.1.1 with an integrated Hero quick-search stage). |
| **6** | **`AUTH-01`, `AUTH-02`, `AUTH-04` · Password Input & OAuth Layout** | Did not specify shared password-visibility toggle behavior, **Quên mật khẩu?** placement, or stacked Google OAuth layout. | Documented the shared accessible `PasswordInput` visibility toggle (suppressing browser-native duplicate reveal icons) across `/register`, `/sign-in`, and `/reset-password`; documented **Quên mật khẩu?** directly below the password field on `/sign-in` and the stacked two-tier Google OAuth layout (`Hoặc` -> full-width **Tiếp tục với Google** -> centered link) on `/sign-in` and `/register`. | Reflects implemented UI/UX polish in `PasswordInput.tsx`, `/sign-in`, `/register`, and `/reset-password` (`PasswordInput.test.tsx` PASS). |
| **7** | **`AUTH-02` & `AUTH-03` · Administrator Actor & `/admin` Redirect / Guard** | Omitted `Administrator` from actors and lacked an alternative flow describing Admin redirect to `/admin` or `/admin/*` protection. | Added `Administrator` to `AUTH-02` and `AUTH-03` actors, updated `AUTH-02` Basic Flow step 3 and branch `3b`, and added Alternative Flow **`3c · Authenticated administrator («extend» Redirect to Admin Portal)`**: email/password sign-in (and authenticated `/sign-in` or `/register` visits) without an explicit `next` path route `is_admin = true` accounts directly to `/admin`, while non-admin/guest requests to `/admin/*` redirect to `/` (`307`) via middleware and are withheld client-side. | Closes the `use_case_model.md` §2.1, §3, §5.1 specification gap and matches production `sign-in/page.tsx`, `middleware.ts`, `Header.tsx`, and `PrivateArea`. |
| **8** | **`AUTH-05` · Switch Active Mode (`2a` Guidance)** | Referenced reviewing *"qualifications and student card"* and separate **Nộp hồ sơ gia sư** / **Trạng thái xác minh** labels. | Updated `2a` to reference identity document (CCCD) plus applicant-group credentials (student card, degree, or teaching/employment confirmation) and the unified **Hồ sơ và trạng thái xác minh** (`/verification-status`) route. | Aligns with PA4 multi-group tutor verification rules (`UC-07`/`UC-08`) and live frontend routes. |
| **9** | **`AUTH-06` · Manage Account Details (`3a` & Special Requirements)** | Enforced a `2 MB` PNG/JPEG avatar upload limit from the PA3 prototype. | Updated the PNG/JPEG avatar upload limit to `10 MB` in branch `3a` and Special Requirements. | Matches `src/frontend/src/app/account/settings/page.tsx` and Supabase `avatars` bucket policy (Migration `20261129090000`). |
| **10** | **`Review before PA4 packaging`** | Recorded PA3 packaging review, shorter route list, and `tsc`/`next build` checks only. | Updated heading and summary to PA4 packaging review, expanded confirmed destinations (`/admin`, `/applications`, `/classes`, `/tutors`, `/tutors/schedule`, `/transactions`), and recorded Vitest suites (`PasswordInput.test.tsx`, `HomePage.test.tsx`). | Keeps sign-off checklist accurate for PA4 release verification. |

---

## 3. Companion Spec Kit Reconciliation (`src/specs/001-authentication/`)

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

To prevent cross-artifact drift between Subsystem 1 Use-Case documentation and the legacy PA3 Spec Kit folder (`src/specs/001-authentication/`), the following companion updates were reconciled against PA4 Vision and production source code without altering runtime behavior:

- **`spec.md`:** Synced `User Story 0` (`HomeMarketplace` + quick-search bar, removed 4 Trust Commitments), `User Story 2` + `FR-017` (`Administrator` sign-in redirect to `/admin` and `/admin/*` guards), and `Assumptions` (PA4 UI polish, Admin header navigation, 10 MB avatar limit).
- **`plan.md`, `research.md`, `contracts/README.md`:** Replaced flat PA3 backend paths (`backend/auth.py`, `test_auth.py`) with modular PA4 paths (`src/backend/dependencies/auth.py`, `routers/auth.py`, `tests/test_auth.py`), replaced `shadcn/ui` with `lucide-react` + shared CSS tokens, aligned Principle II to 5 RBAC roles + `suspended`, and updated downstream terminology (`Class Managing / Payments & 30-Day Insurance`, `class_engagements`).
- **`data-model.md`:** Added `avatar_url` on `public_tutor_identities` (Migration `20261123180000`) and corrected §7 downstream references (`tuition_requests.user_id`, `class_engagements.learner_id/tutor_id`).
- **`tasks.md` & `quickstart.md`:** Synced `T022`, `T033`, `FR-017` coverage, expanded Tier 1 unit-test matrix to all **12/12** passing tests in `src/backend/tests/test_auth.py`, updated Tier 3 status to **Completed (`T008`–`T018`)** while explicitly preserving `T007` and `T028` as **Pending**, and synced `SUPABASE_PUBLISHABLE_KEY`.

---

## 4. PA4 Consolidation Note

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

This standalone revision log follows the team's conflict-free per-subsystem authoring convention. During final PA4 packaging (`PA4-Group10.zip`), its contents will be consolidated as a dedicated section inside the single submission `Changes.md` file required by PA4 Section A.
