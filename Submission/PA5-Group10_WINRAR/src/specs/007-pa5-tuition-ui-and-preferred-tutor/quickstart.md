# Quickstart & Validation Guide: PA5 Role-Tailored Tuition UI/UX & Preferred Tutor Nomination (Wave 007)

**Date**: 2026-12-10 | **Spec**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

> The current rules at the end of this document supersede earlier visual descriptions of the hero, trust bar, sidebar, counter and price filter. Other acceptance criteria still apply.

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
- `GET /api/classes` (`list_open_classes` / `_list_open_classes_fallback`): hides `is_direct_booking` requests from guests and non-targeted tutors, defaults `price_unit` to `"session"` when budget bounds are set without a unit, falls back only on missing RPC (`404`/`PGRST202`/`42883`), and returns `is_direct_booking`, `direct_booking_expires_at`, and `is_targeted_for_viewer=True` (pinned at the top of page 1) strictly for the intended verified non-owner tutor while open, unpaused, unexpired, and not yet accepted/engaged; never leaks `preferred_tutor_profile_id` on `GET /api/classes` or `GET /api/classes/{id}`.
- `GET /api/classes/{id}` (`get_open_class_detail`) & `GET /api/classes/{id}/viewer-state` (`_evaluate_tutor_eligibility`): returns `404` on direct-booking requests for anyone other than the targeted verified tutor, request owner, or Admin; sets `is_preferred_tutor=True` strictly for the nominated verified tutor (preserving `is_preferred_tutor`, `direct_engagement_id`, and the Tutor-mode switch message when in Learner mode; setting `can_accept_direct`/`can_decline_direct` when open and eligible).
- `POST /api/classes/{id}/accept-direct` (`accept_direct_class`) & `POST /api/classes/{id}/decline-direct` (`decline_direct_class`): enforce verified Tutor mode + targeted-tutor ownership (`403`/`409`), provide idempotent redirect to `/transactions/{engagement_id}/plans` on existing active engagement, cap decline reason to 300 chars, and best-effort enqueue `direct_booking_accepted` / `direct_booking_declined` learner notifications without failing on notification errors.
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
node scripts/verify-wizard-navigation.mjs
node scripts/verify-pa4-prototype.mjs
node scripts/verify-pa5-dev-overlay.mjs
```

Verify the following concrete journeys across **`320 px`**, **`390 px`**, **`768 px`**, **`1,024 px`**, **`1,280 × 720` (laptop)**, **`1,440 × 900` (desktop)** and **`1,920 px`** (plus `200%` text zoom), and visually inspect the captured screenshots before sign-off:

1. **Guest and Learner:** The featured heading shows **n/6** portraits, independent of search results. With an applied search or filter, **Gia sư phù hợp** shows the matching total separately after a successful response. Loading and errors never imply zero matches. Keep one **Đặt lại bộ lọc** action at the right of the applied criteria row. It clears the draft, filters and pagination, preserves unrelated URL parameters and returns focus to search. With no matches, **Điều chỉnh bộ lọc** returns to search without clearing anything. Use **Tìm theo tên, mã số gia sư, trường học** as the muted hint on `/` and `/tutors`. Below 20 rem of field width, wrap the same text above the input. Keep entered text at full contrast. Let long filter values wrap without losing native selection, keyboard controls or visible focus. Below 16 rem in the hero, give the title the full row and hide the decorative desk.
2. **Admin Homepage (`B1` + `D2`)**: Admin stays on `/` with compact full-width orphan-free banner + Admin header, zero discovery sections, zero public API calls, and clicking logo returns to `/`.
3. **Header Role Switch, Learner Nav & Account Dropdown (`B2` + `R4`, `R8`, `D1`)**: Desktop header height `<= 64 px` while mobile keeps `44 px` touch targets; Learner header shows `Trang chủ`, `Tìm gia sư`, `Bảng tin lớp`, `Yêu cầu học của tôi`, `Lịch học` (`/messages` stays hidden); Account dropdown hides **Hồ sơ gia sư** in Learner Mode and shows it only in Tutor Mode; manual **Người học ↔ Gia sư** switch routes to `/` (blocks double-click, ignores stale responses, preserves server-checked suspension modal); clicking a cross-mode Notification Bell item routes directly to its exact `action_href`.
4. **Tutor class search & applications:** On `/`, confirm the cards appear directly below search with no **Bảng tin lớp** heading. Choose **Toán**, **Lớp 12**, **Thủ Đức**, **Lịch cố định** and **200.000–300.000 ₫/buổi**. Check that each choice filters cards on `/` without a submit button. On mobile expand **Bộ lọc khác**, then collapse it to check the count of three active extra filters. Open a class, return to the same filtered cards, try a combination with no matches and reset. Use the **Bảng tin lớp** header link to open `/classes` and verify unfiltered four-week estimates for both schedule types. Legacy hourly classes keep their hourly unit. Class details restore the supplied local list URL and filters when available. Otherwise, the board link opens `/classes`, as it does in **Ứng tuyển của tôi**. In **Ứng tuyển của tôi**, verify 7 keyboard-navigable status tabs with counts, `"Đã có gia sư nhận"` badge when `closed_unselected` on an assigned class, re-apply links on withdrawn open classes, `hasFreshData`-gated engagement recovery, and withdrawal confirmation with 5xx reload recovery.
5. **15-Minute Bidirectional Schedule Picker (`B4`)**: Minute list shows `00/15/30/45`; `18:30` + `90` min → `20:00`; `20:15` − `90` min → `18:45`; `23:30` with `90` min disabled; changing duration preserves per-day last-edited anchor and clears + blocks on overflow.
6. **Class Detail & Secondary 2-Column Lists (`B5`, `B6`, `D6`)**: Class Detail removes duplicate summary line, labels **Lịch học cố định** vs **Giờ rảnh của người học**, and preserves simplified apply modal; `MyRequestsList` renders in a 2-column desktop grid with exactly 4 tabs and labels legacy `in_trial` items **Chờ cập nhật trạng thái** under **Tất cả**; all secondary pages (`/applications`, `/bookings`, `/transactions`, `/admin`, `/account/settings`, `/tutor/profile`, `/tutors/register`, `/requests/new`, `/tutor/ai-cv`) share compact desktop spacing without stretched single columns.
7. **Direct registration:** For a valid direct registration, show **Đăng ký học với gia sư [name]** and prefill only untouched compatible fields. At review, name the selected tutor, explain that the request stays off the public board and use **Gửi đăng ký trực tiếp**. The owner opens **Xem chi tiết đăng ký**, and while `available` with an expiry date `MyRequestsList` displays `Chỉ hiển thị riêng cho gia sư đã chọn · Hạn gia sư phản hồi: <date>` and links the tutor via `?returnTo=%2Frequests`. For the targeted verified tutor, the open, unpaused, unexpired, unaccepted invitation appears pinned at the top of page 1 on the Class Board (`class-board-direct-card`, `Đăng ký trực tiếp · Còn X ngày phản hồi`, `Dành riêng cho bạn · Ghim đầu trang`) and stays hidden from guests and other tutors; accepting (`accept_direct_class`) redirects to `/transactions/{id}/plans` and declining (`decline_direct_class`) cancels the request. Ordinary requests use **Đăng lên bảng tin** and **Xem tin công khai**. Check that legacy nominations still show the invited tutor and do not grant access to other accounts.

---

## 4. Documentation, Prototype & Hygiene Checks

- The prototype script refreshes the tuition PNGs and capture manifest using local fixtures. Run it after editing the prototype, not against the production server.
- Recapture affected screenshots in `docs/images/tuition_request_search/` and `docs/images/shared-ui-ux/` after updating `prototype_tuition_request_search.html` and `prototype-shared-ui-ux.html`, confirming zero broken image links.
- Verify byte-for-byte SHA-256 match between `docs/policies/learner-public-policy-catalogue.md` and `src/backend/data/learner-public-policy-catalogue.md`.
- Verify all `*-pa5.md` changelogs compare cleanly against `Submission/PA4-Group10_WINRAR/`, omit Spec Kit artifacts, and contain zero commit SHAs, PR numbers, or branch names in official `docs/` files.

## Current presentation rules

At 390 and 1440 px, verify the following, then switch roles and repeat. After authentication resolves, guests and learners see the illustrated desk hero and a single scrolling directory. On desktop, a 240 px rail of up to six portraits stays beside the six filters and two-column results as the page scrolls. Short screens use normal page scrolling. On narrow screens, the portraits wrap below the filters. Each link shows the entire 3:4 registration portrait or framed initials and exposes the tutor name. Featured portraits load independently of the filtered result count. Tutor mode displays class cards directly below the raised panel. Changing any of the five class filters updates the cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header. Admin sees the banner without public listing requests.

Tutor home and `/classes` share five filters: subject, grade, area, schedule and **Học phí/buổi**. Below 640 px, **Bộ lọc khác** reveals the last three controls and counts their active values even when collapsed. Price ranges apply to session rates only. The monthly estimate covers four weeks before fees. Legacy hourly rates keep their unit and use session duration. Loading and failures never imply zero classes. The class board waits for resolved auth, caches public summaries by viewer, role, and query without persisting private invitations (cleared on viewer change), keys scroll restoration by board location (`home`/`classes`, not viewer; cleared on viewer change), strips private items on bfcache restore or error retention, and pins open, unexpired, unaccepted targeted direct-booking invitations (`Đăng ký trực tiếp · Còn X ngày phản hồi` and `Dành riêng cho bạn · Ghim đầu trang`) at the top of page 1 strictly for the intended verified tutor. `MyApplicationsList` and `MyRequestsList` use 30 s in-memory `privateListCache` (never persisted) with `hasFreshData`-gated mutations, 7-tab vs 4-tab filters, pause/closure/withdrawal recovery states, and direct-booking expiry notices.
