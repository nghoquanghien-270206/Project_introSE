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

### 2.1. Database & RLS Replay (Migrations `#1`–`#21` in PGlite)

Run from `src/`:

```powershell
node --test supabase/tests/*.test.mjs
```

**Expected outcome**: All **10** PGlite suites pass (including `rls_x2_audit.test.mjs` replaying Migrations `1`–`21` and new `pa5_migration_21.test.mjs` verifying valid nomination, self-nomination rejection, unverified/suspended/non-public tutor rejection, post-publication immutability, `ON DELETE SET NULL`, and idempotent `publish_tuition_request` replay).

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
- `tuitionValidation.test.mts` verifies `monthlyIncome.ts` (`12/2026` = 9 sessions, `02/2027` = 8 sessions, leap year `02/2028`, legacy hourly, flexible undetermined) and strict same-day `addMinutesToHhmm` / `subtractMinutesFromHhmm` / `computeSameDayTimeBounds` (zero `23:59` truncation).
- Production `next build` completes cleanly.

---

## 3. End-to-End & Multi-Viewport Browser Validation Scenarios

Run from `src/frontend/`:

```powershell
node scripts/verify-home-role-layout.mjs
node scripts/verify-home-integration.mjs
node scripts/verify-pa5-dev-overlay.mjs
```

Verify the following concrete journeys across **`390 px`**, **`768 px`**, **`1,024 px`**, and **`1,440 px`** (plus `200%` text zoom):

1. **Guest & Learner 30/70 Homepage (`B1`)**: No banner search form, no `"01 / Khám phá TutorBridge"`, `"Kết nối học tập"`, or extra `"Tìm gia sư"` link; Trust Bar renders 4 commitments without `"học thử"`; left 30% Featured Tutors (<= 6) + right 70% full Tutor Directory scroll independently on desktop and stack vertically on `390 px`; filtering updates `/?subject=...&page=...`; opening `/tutors/[id]` and clicking back restores filters, page, and search-column scroll position.
2. **Admin Homepage (`B1`)**: Admin stays on `/` with banner + Admin header, zero discovery sections, zero public API calls, and clicking logo returns to `/`.
3. **Header Role Switch & Notification Bell (`B2`)**: Manual **Người học ↔ Gia sư** switch routes to `/` (blocks double-click, ignores stale responses, preserves server-checked suspension modal); clicking a cross-mode Notification Bell item routes directly to its exact `action_href` (`/classes/{id}`, `/transactions/...`, etc.); `/messages` remains hidden.
4. **Tutor Homepage & Monthly Income (`B3`)**: Tutor `/` shows Tutor banner + full `PublicClassBoard` without **Đăng yêu cầu học**; month selector defaults to current Vietnam month and updates **Lương tháng MM/YYYY dự kiến** accurately; `/classes` shows the same selector; Tutor back links from `/classes/[id]` and `/applications` point to `/#market`; `MyApplicationsList` preserves missing-engagement recovery.
5. **15-Minute Bidirectional Schedule Picker (`B4`)**: Minute list shows `00/15/30/45`; `18:30` + `90` min → `20:00`; `20:15` − `90` min → `18:45`; `23:30` with `90` min disabled; changing duration preserves per-day last-edited anchor and clears + blocks on overflow.
6. **Class Detail & My Requests (`B5`, `B6`)**: Class Detail removes duplicate summary line, labels **Lịch học cố định** vs **Giờ rảnh của người học**, and preserves simplified apply modal; `MyRequestsList` shows exactly 4 tabs and labels legacy `in_trial` items **Chờ cập nhật trạng thái** under **Tất cả**.
7. **Preferred Tutor Nomination (`B7`)**: Public tutor profile shows **Đăng yêu cầu học cùng gia sư này** (hidden for Admin / `from=admin-selections` / self-profile) → Guest preserves query across login → Tutor Mode prompts switch to Learner Mode → Wizard shows removable summary card + prefilled defaults → Published request shows nominated tutor on `MyRequestsList` and Admin queues, triggers single `preferred_tutor_invite` (no duplicate `class_match_alert`), shows private invitation banner on `/classes/[id]` strictly to the nominated tutor, and displays **Người học đề xuất** badge on Admin `UC-16` queue & applicant row.

---

## 4. Documentation, Prototype & Hygiene Checks

- Recapture affected screenshots in `docs/images/tuition_request_search/` and `docs/images/shared-ui-ux/` after updating `prototype_tuition_request_search.html` and `prototype-shared-ui-ux.html`, confirming zero broken image links.
- Verify byte-for-byte SHA-256 match between `docs/policies/learner-public-policy-catalogue.md` and `src/backend/data/learner-public-policy-catalogue.md`.
- Verify all `*-pa5.md` changelogs compare cleanly against `Submission/PA4-Group10_WINRAR/`, omit Spec Kit artifacts, and contain zero commit SHAs, PR numbers, or branch names in official `docs/` files.
