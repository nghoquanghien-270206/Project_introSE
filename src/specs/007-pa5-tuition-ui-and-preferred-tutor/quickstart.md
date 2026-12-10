# Quickstart & Validation Guide: PA5 Role-Tailored Tuition UI/UX & Preferred Tutor Nomination (Wave 007)

**Date**: 2026-12-10 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Prerequisites & Environment

- **Node.js 20+** and **npm** (for `src/frontend/` and `src/supabase/tests/` PGlite suites).
- **Python 3.11+** with `src/backend/.venv` activated or referenced directly (`src/backend/.venv/Scripts/python.exe` on Windows).
- **Browser runtime** (Playwright Chromium / local Edge) for prototype screenshot capture and multi-viewport verification scripts.
- All commands below assume workspace root `d:\1-Project_introSE` unless noted otherwise.

---

## 2. Automated Verification Gates

### 2.1. Database & RLS Replay (Migrations `#1`–`#22` in PGlite)

Run from `src/`:

```powershell
node --test supabase/tests/*.test.mjs
```

**Expected outcome**: All **11** PGlite suites pass (including `rls_x2_audit.test.mjs` replaying Migrations `1`–`22`, `pa5_migration_21.test.mjs`, and `pa5_migration_22.test.mjs` verifying `tutor_avatar_url`, sequential immutable `tutor_code` `100001+`, approval sync trigger, updated RPCs, and `public_tutors` fallback).

### 2.2. Backend Unit & Contract Tests

Run from `src/`:

```powershell
backend\.venv\Scripts\python.exe -m unittest discover -s backend/tests -t backend -p "test_*.py" -v
```

**Expected outcome**: All backend suites pass, including new Wave 007 assertions covering:
- `POST /api/requests` with valid/invalid/self `preferred_tutor_profile_id` and Vietnamese `422`/`409` translations.
- `preferred_tutor_invite` template & deduplication (`exclude_account_ids` suppresses duplicate `class_match_alert` for the nominated tutor while other matching tutors still receive `class_match_alert`).
- `GET /api/classes/{id}/viewer-state` returning `is_preferred_tutor=True` strictly to the nominated verified tutor and `False` to all others; zero `preferred_tutor_profile_id` leakage on `GET /api/classes` and `GET /api/classes/{id}`.
- `GET /api/requests/mine`, `GET /api/requests/admin/queue`, and `GET /api/requests/{id}/applications` returning `preferred_tutor` summaries (including post-suspension fallback) and `is_preferred_tutor` on matching applicant rows.
- Policy catalogue parity between `docs/policies/learner-public-policy-catalogue.md` and `src/backend/data/learner-public-policy-catalogue.md`.

### 2.3. Frontend TypeScript, ESLint, Component, Unit, Script & Production Build Gates

Run from `src/frontend/`:

```powershell
npx tsc --noEmit --incremental false
npm run lint
npm run test:components
npm run test:unit
node --test scripts/*.test.mjs
npm run build
```

**Expected outcome**:
- `0` TypeScript errors, `0` ESLint errors/warnings.
- All Vitest component suites pass, including `HomePage.test.tsx`, `Header.test.tsx`, `NotificationBell.test.tsx`, `PublicTutorSearch.test.tsx`, `ClassBoard.test.tsx`, `MyApplications.test.tsx`, `RequestWizard.test.tsx`, and `CandidateQueue.test.tsx`.
- `tuitionValidation.test.mts` verifies `monthlyIncome.ts` (`12/2026` = 9 sessions, `02/2027` = 8 sessions, leap year `02/2028`, legacy hourly, flexible 4-week equivalent `sessions_per_week × 4`, and undetermined fallback on invalid/missing data) and strict same-day `addMinutesToHhmm` / `subtractMinutesFromHhmm` / `computeSameDayTimeBounds` (zero `23:59` truncation).
- Production `next build` completes cleanly.

---

## 3. End-to-End & Multi-Viewport Browser Validation Scenarios

Run from `src/frontend/`:

```powershell
node scripts/verify-home-role-layout.mjs
node scripts/verify-home-integration.mjs
node scripts/verify-pa5-dev-overlay.mjs
```

Verify the following concrete journeys across **`390 px`**, **`768 px`**, **`1,024 px`**, **`1,280 × 720` (laptop)**, and **`1,440 × 900` (desktop)** (plus `200%` text zoom), and visually inspect the captured screenshots before sign-off:

1. **Guest & Learner Compact Full-Width Homepage (`B1` + `R1`–`R3`, `R8`, `D1`–`D5`)**: Fluid full-width shell with compact desktop density (header `<= 64 px`, slim Hero & Trust Bar so discovery starts above the fold on `1,280 × 720`, zero orphan Hero wrapping); no banner search form, no `"01 / Khám phá TutorBridge"`, `"Kết nối học tập"`, or extra `"Tìm gia sư"` link; Trust Bar renders 4 commitments without `"học thử"`; sticky left **`★ Gia sư tiêu biểu`** `2×3` avatar-only sidebar (`<= 6` verified tutors, zero text metadata, `Xem tất cả →` footer button) beside the full-width page-scrolling 2-tab workspace (**Tìm gia sư** default with compact scannable tutor cards / **Bảng tin lớp** with compact blue-header class cards, 1 shared disclaimer, and balanced 4×2 filters); filtering updates `/?subject=...&page=...`; opening `/tutors/[id]` renders the structured **THÔNG TIN GIA SƯ** card (`R6`) with `Mã số` & `3:4` portrait and clicking back restores filters, page, and `window.scrollY`.
2. **Admin Homepage (`B1` + `D2`)**: Admin stays on `/` with compact full-width orphan-free banner + Admin header, zero discovery sections, zero public API calls, and clicking logo returns to `/`.
3. **Header Role Switch, Learner Nav & Account Dropdown (`B2` + `R4`, `R8`, `D1`)**: Desktop header height `<= 64 px` while mobile keeps `44 px` touch targets; Learner header shows `Trang chủ`, `Bảng tin lớp`, `Yêu cầu học của tôi`, `Lịch học` (`/messages` stays hidden); Account dropdown hides **Hồ sơ gia sư** in Learner Mode and shows it only in Tutor Mode; manual **Người học ↔ Gia sư** switch routes to `/` (blocks double-click, ignores stale responses, preserves server-checked suspension modal); clicking a cross-mode Notification Bell item routes directly to its exact `action_href`.
4. **Tutor Homepage, Compact Class Board & Monthly Income (`B3` + `D1`, `D2`, `D4`, `R7`)**: Tutor `/` shows slim Tutor banner with `"Đồng hành cùng người học"` and subtitle each on 1 unbroken line at `1,280 px` & `1,440 px`, followed above-the-fold by the compact `PublicClassBoard` (no **Đăng yêu cầu học**, balanced 4×2 filter bar, single board-level monthly-income disclaimer, slim blue-header cards merging monthly estimate + unit rate); month selector defaults to current Vietnam month and updates fixed & flexible 4-week-equivalent estimates accurately; `/classes` shows the same compact board; Tutor back links from `/classes/[id]` and `/applications` point to `/#market`; `MyApplicationsList` renders in a 2-column desktop grid preserving missing-engagement recovery.
5. **15-Minute Bidirectional Schedule Picker (`B4`)**: Minute list shows `00/15/30/45`; `18:30` + `90` min → `20:00`; `20:15` − `90` min → `18:45`; `23:30` with `90` min disabled; changing duration preserves per-day last-edited anchor and clears + blocks on overflow.
6. **Class Detail & Secondary 2-Column Lists (`B5`, `B6`, `D6`)**: Class Detail removes duplicate summary line, labels **Lịch học cố định** vs **Giờ rảnh của người học**, and preserves simplified apply modal; `MyRequestsList` renders in a 2-column desktop grid with exactly 4 tabs and labels legacy `in_trial` items **Chờ cập nhật trạng thái** under **Tất cả**; all secondary pages (`/applications`, `/bookings`, `/transactions`, `/admin`, `/account/settings`, `/tutor/profile`, `/tutors/register`, `/requests/new`, `/tutor/ai-cv`) share compact desktop spacing without stretched single columns.
7. **Preferred Tutor Nomination (`B7`)**: Public tutor profile shows **Đăng yêu cầu học cùng gia sư này** (hidden for Admin / `from=admin-selections` / self-profile) → Guest preserves query across login → Tutor Mode prompts switch to Learner Mode → Wizard shows removable summary card + prefilled defaults → Published request shows nominated tutor on `MyRequestsList` and Admin queues, triggers single `preferred_tutor_invite` (no duplicate `class_match_alert`), shows private invitation banner on `/classes/[id]` strictly to the nominated tutor, and displays **Người học đề xuất** badge on Admin `UC-16` queue & applicant row.

---

## 4. Documentation, Prototype & Hygiene Checks

- Recapture affected screenshots in `docs/images/tuition_request_search/` and `docs/images/shared-ui-ux/` after updating `prototype_tuition_request_search.html` and `prototype-shared-ui-ux.html`, confirming zero broken image links.
- Verify byte-for-byte SHA-256 match between `docs/policies/learner-public-policy-catalogue.md` and `src/backend/data/learner-public-policy-catalogue.md`.
- Verify all `*-pa5.md` changelogs compare cleanly against `Submission/PA4-Group10_WINRAR/`, omit Spec Kit artifacts, and contain zero commit SHAs, PR numbers, or branch names in official `docs/` files.
