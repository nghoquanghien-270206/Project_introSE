# Research Decisions: PA5 Role-Tailored Tuition UI/UX & Preferred Tutor Nomination (Wave 007)

**Date**: 2026-12-10 | **Feature**: [spec.md](spec.md) | **Plan**: [plan.md](plan.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## R1. Forward-Only Migration `#21` Ordering & Historical Immutability

- **Decision**: Consolidate all database schema, trigger, index, and RPC changes for Preferred Tutor Nomination (`B7`) into a single forward-only SQL migration file: `src/supabase/migrations/20261210120000_add_preferred_tutor_nomination.sql` (**Migration `#21`**), leaving Migrations `#1`–`#20` strictly untouched and keeping `T5-08` (`UC-20` & `UC-23`) reserved at **Migration `#22`** per `docs/management/project_plan.md`.
- **Rationale**: Shared Supabase environments already track Migrations `#1`–`#20`. Adding a clean forward-only `#21` ensures deterministic `supabase db push` and 21-step PGlite replay without invalidating earlier migration checksums. Keeping `publish_tuition_request(uuid, jsonb, jsonb, text)` with its existing 4-parameter signature (reading optional `p_details->>'preferred_tutor_profile_id'`) maintains 100% backward compatibility with all existing callers and database tests.
- **Alternatives considered**:
  - Adding a 5th SQL parameter to `publish_tuition_request` — rejected because overloading or altering the parameter signature risks breaking PostgREST RPC resolution or existing SQL test harnesses.
  - Creating a separate join table `tuition_request_preferred_tutors` — rejected because Level-2 scope supports at most one optional preferred tutor per tuition request; a nullable foreign key column on `public.tuition_requests` with a partial index is simpler, faster, and enforces single-nomination cardinality at the schema level.

## R2. Privacy, X2 RLS & Post-Publication Suspension Resilience for `preferred_tutor_profile_id`

- **Decision**:
  1. Never include `preferred_tutor_profile_id` in public `GET /api/classes` or `GET /api/classes/{id}` payloads (`PublicClassSummary` and `PublicClassDetail` keep `ConfigDict(extra="forbid")`).
  2. Expose strictly a boolean `is_preferred_tutor: bool = False` inside authenticated `GET /api/classes/{id}/viewer-state`, evaluated server-side by comparing `tuition_requests.preferred_tutor_profile_id` against the caller's own `tutor_profiles.id`.
  3. Return `preferred_tutor_profile_id` and a PII-free `preferred_tutor` summary (`profile_id`, `display_name`, `avatar_url`) strictly on owner/Admin endpoints (`GET /api/requests/mine`, `GET /api/requests/by-publication/{key}`, `POST /api/requests`, `PATCH /api/requests/{id}/close`, `GET /api/requests/admin/queue`, `GET /api/requests/{id}/applications`), plus a derived `is_preferred_tutor: bool` flag on each `CandidateQueueApplicant`.
  4. Resolve `preferred_tutor` summaries primarily via `public.public_tutors`, with a safe fallback to `public.public_tutor_identities` / `tutor_profiles` (for Admin and owning Learner when a tutor nominated earlier is later suspended or hidden) so historical request cards never fail or expose private PII.
  5. Enforce immutability after publication via both missing `UPDATE (preferred_tutor_profile_id)` column grants for `authenticated` and a `BEFORE INSERT OR UPDATE` trigger on `public.tuition_requests`.
- **Rationale**: Satisfies Constitution Principles II & III and X2 RLS isolation—other competing tutors and guests cannot see whether a class has a preferred tutor, no private contact info is exposed, and direct PostgREST writes cannot bypass verified/public/non-self validation or mutate nominations post-publication.
- **Alternatives considered**:
  - Exposing `preferred_tutor_profile_id` directly on `PublicClassDetail` — rejected because it would discourage other qualified tutors from applying and leak learner preference publicly.

## R3. Dual-Channel Direct Invitation (`preferred_tutor_invite`) & Deduplication with `class_match_alert`

- **Decision**:
  1. Add a new Vietnamese notification template `preferred_tutor_invite` in `src/backend/services/notifications.py` (`title`: `"Người học đề xuất mời bạn ứng tuyển lớp mới"`, `target_area`: `"tutor"`, `action_href`: `"/classes/{request_id}"`, zero Learner PII).
  2. Inside the background task `_dispatch_class_match_alerts` triggered by `POST /api/requests`, when `preferred_tutor_profile_id` is set, first resolve the nominated tutor's `account_id` (verifying `verification_status == "verified"` and `is_public is True` and `account_id != user_id`) and enqueue `preferred_tutor_invite` via `enqueue_notification(..., source_event_type="preferred_tutor_invite", source_event_id=request_id, recipient_id=preferred_account_id, recipient_email="", template_key="preferred_tutor_invite", deliver_now=False)`.
  3. Pass `exclude_account_ids={preferred_account_id}` into `notify_matching_tutors(...)` so the nominated tutor receives **exactly one** dedicated invitation instead of a duplicate `class_match_alert`, while all other matching verified public tutors still receive `class_match_alert`.
  4. Keep all notification dispatches wrapped in `try/except` inside FastAPI `BackgroundTasks` so missing `SUPABASE_SERVICE_ROLE_KEY` or transient delivery failures never fail or roll back `POST /api/requests`.
- **Rationale**: Honors the confirmed deduplication requirement, reuses `public.user_notifications` (Migration `#18`) + `public.email_notifications` (`X5`) with zero extra tables, preserves `.local` email blocking (`FR-029`), and guarantees fault isolation.
- **Alternatives considered**:
  - Sending both `preferred_tutor_invite` and `class_match_alert` to the same tutor — rejected by user confirmation because it spams both the Notification Bell and email inbox for a single class.

## R4. Role-Tailored Homepage (30/70 Dual Column, Tutor Board, Admin Banner) & Auth-Resolution Gating

- **Decision**:
  1. Gate role-specific homepage bodies behind `if (isLoading)` with a stable loading skeleton/status container so Administrators and Tutors never see a brief flash of Learner/Guest discovery sections before auth resolves.
  2. For Guests and Learners (`!isAdmin && mode !== "tutor"`): keep hero banner with **Đăng yêu cầu học** & **Trở thành gia sư**, remove banner search form and redundant headings (**01 / Khám phá TutorBridge**, **Kết nối học tập**, secondary **Tìm gia sư** link), keep the gold-bordered **Trust Bar** with the 4th item updated to remove `"lịch học thử"` (e.g., `"Theo dõi lịch học đã chốt và hỗ trợ đồng hành trong tháng đầu nhận lớp"`), and render a responsive grid (`lg:grid-cols-12`: 30% / ~4 cols left **Gia sư tiêu biểu** capped at 6 profiles + 70% / ~8 cols right `<PublicTutorDirectory embedded />`).
  3. Extend `PublicTutorDirectory` with an `embedded?: boolean` prop (default `false` so `/tutors` remains intact): when `embedded` is true, read/write URL query params on `/` (`/?subject=...&page=...`), omit duplicate page `<h1>` and duplicate **Đăng yêu cầu học** button, use `lg:max-h` independent scroll container with `tabIndex={0}` and accessible region label on desktop, persist filter + scroll position in `sessionStorage`, and pass `returnTo` to `/tutors/[id]` so `PublicTutorDetail.resolveBackTarget` accepts `/` (including `/?...` and `/#...`) safely (still blocking `//` open redirects).
  4. For Administrators (`isAdmin`): render only the hero banner (without Learner/Tutor CTAs) while skipping all `listPublicTutors` and `fetchPublicClasses` calls, and never auto-redirect `/` to `/admin`.
- **Rationale**: Directly fulfills B1 requirements and `PA5_local_changes_AV_2026-12-07.md` while strictly preserving the original Inter typography, `>= 14 px` labels, `44 × 44 px` touch targets, and focus rings.
- **Alternatives considered**:
  - Keeping two switchable tabs on the homepage — rejected because the finalized PA5 UX requires simultaneous 30/70 visibility on desktop and vertical stacking on mobile.

## R5. Manual Role-Switch Redirect vs In-App Notification Bell Deep Links & Server Permission Checks

- **Decision**:
  1. In `src/frontend/src/components/navigation/navigation.ts`:
     - `guest`: `Trang chủ (/)`, `Bảng tin lớp (/classes)`
     - `learner`: `Yêu cầu học của tôi (/requests)`, `Lịch học (/bookings)`
     - `tutor`: `Trang chủ (/)`, `Ứng tuyển của tôi (/applications)`, `Lịch dạy (/tutors/schedule)`, `Giao dịch (/transactions)`
     - `admin`: unchanged (`Xác minh gia sư`, `Chọn gia sư cho lớp`, `Giao dịch`, `Tranh chấp và hoàn phí`)
     - Keep `/messages` hidden across all areas.
  2. In `src/frontend/src/components/navigation/Header.tsx`:
     - Track a monotonically increasing `switchSeqRef` and current `sessionKeyRef` (`user?.id ?? profile?.id ?? "guest"`) plus `mountedRef` inside `chooseMode(target)` so duplicate clicks while `busy` are ignored, and late responses after unmount or account change never navigate or overwrite state.
     - Upon `result.success === true` in `chooseMode`, always call `router.push("/")` (consistent for both `learner` and `tutor` manual toggles).
     - Keep `handleSelectNotification(item)` completely separate from `chooseMode`'s `/` redirect: clicking a notification still performs cross-mode `switchMode(...)` when needed and calls `router.push(safeHref)` to open the exact notification destination (including `/classes/{id}` for `preferred_tutor_invite`).
     - Preserve the authoritative server-side `switchMode("tutor")` check (only short-circuit `!isTutor` when `!isSupabaseConfigured`) and `getVerificationStatus()` lookup in the restricted dialog to distinguish suspended tutors from unverified applicants.
- **Rationale**: Eliminates stale-response navigation bugs and unifies manual mode-switch destination without breaking the `NotificationBell` or newly approved / suspended tutor server checks.

## R6. Class search and estimated tuition (`monthlyIncome.ts`)

**Current decision:** Tutor mode displays class cards directly below the raised panel. Changing any of the five class filters updates the cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header. Class cards in both views show a four-week estimate before fees together with the recorded rate. There is no month selector.

**Earlier calendar-month approach (superseded):**

- **Decision**: Create pure TypeScript helper `src/frontend/src/lib/tuition/monthlyIncome.ts` providing:
  - `getCurrentVietnamMonth(now?: Date): { year: number; month: number }` using `Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit" })` (deterministic `UTC+7` regardless of browser timezone).
  - `countWeekdayOccurrencesInMonth(year: number, month: number, dayOfWeek: DayOfWeek): number` counting exact calendar dates in that month (`month` 1–12, handling 28/29/30/31-day months via UTC calendar math so DST never shifts dates).
  - `calculateMonthlyIncomeEstimate(cls, year, month)`:
    - Returns `{ status: "determined", year, month, monthLabel, sessionCount, estimatedVnd, isLegacyHourly }` or `{ status: "undetermined", year, month, monthLabel, reason }`.
    - For `schedule_type !== "fixed"` or empty/invalid `schedule_slots` or invalid `budget <= 0`: returns `"undetermined"` (rendered as **Chưa xác định**).
    - For `price_unit === "session"`: sums `countWeekdayOccurrencesInMonth(year, month, slot.day_of_week)` across valid slots (`sessionCount`), multiplies by `budget` (`Math.round(sessionCount * budget)`).
    - For legacy `price_unit === "hour"`: for each valid slot, computes slot duration in hours `(endMin - startMin) / 60` × `countWeekdayOccurrencesInMonth(...)` × `budget`, summing without converting the unit to per-session.
  - Enable the month selector and monthly income display on `PublicClassBoard` (used both embedded on Tutor homepage and on `/classes/page.tsx`) while removing the **Đăng yêu cầu học** button from `PublicClassBoard`.
- **Rationale**: Pure, timezone-safe, easily unit-tested in `tuitionValidation.test.mts`, fixes the duplicated `phút/buổi / buổi` label by reusing `PublicClassBoard` cards, and keeps backend brokerage-fee & 30-day insurance 4-week calculations strictly untouched.

## R7. 15-Minute Bidirectional Time Picker & Same-Day Validation

- **Decision**:
  1. Update `TimePicker24h.tsx`:
     - Set `BASE_MINUTES = ["00", "15", "30", "45"]` (still preserving any non-15-minute value if already present in `value` so derived endpoints from non-15-minute durations like `75` or `100` minutes display cleanly without snapping).
     - Support optional `minMinutes?: number`, `maxMinutes?: number`, and `placeholder?: string` (e.g., `"--:--"`) props: disable hour/minute buttons whose resulting `HH:mm` falls outside `[minMinutes, maxMinutes]` and render `"Chưa chọn"` / `"--:--"` cleanly when `value === ""`.
  2. Update `src/frontend/src/lib/tuition/formatters.ts`:
     - Replace clamping behavior in `addMinutesToHhmm` (which currently returns `"23:59"` when `end >= 24 * 60`) with strict same-day bounds (`end > 23 * 59` or `end >= 24 * 60` returns `""`), and add `subtractMinutesFromHhmm(endHhmm, durationMinutes)` returning `""` when `start < 0`, plus `computeSameDayTimeBounds(durationMinutes)` returning valid `[minStart, maxStart]` and `[minEnd, maxEnd]` bounds.
  3. Update `TuitionRequestWizard.tsx`:
     - Keep a local draft-only map `fixedSlotAnchors: Partial<Record<DayOfWeek, "start" | "end">>` (never sent in `CreateTuitionRequestPayload`).
     - Editing start time sets anchor to `"start"` and computes `end_time = addMinutesToHhmm(nextStart, duration)`.
     - Editing end time sets anchor to `"end"` and computes `start_time = subtractMinutesFromHhmm(nextEnd, duration)`.
     - Changing `sessionMinutes` iterates selected fixed weekdays, retains each day's anchored endpoint, recomputes the opposite endpoint, and if the recomputed endpoint is `""` (overflows same day), clears that endpoint to `""` and surfaces an inline Vietnamese overflow warning that blocks advancing past Step 2.
- **Rationale**: Completely eliminates silent `23:59` truncation while keeping full support for arbitrary positive `sessionMinutes` (45, 60, 75, 90, 100, 120, etc.) and unchanged API payloads.

## R8. Documentation, Prototype HTML, Screenshots & PA5 Changelog Alignment

- **Decision**:
  - Follow `project-requirements/git-naming-conventions.md`, `project-requirements/commit-conventions.md` (atomic Conventional Commits 1.0.0), and `project-requirements/ui-ux-conventions.md` (20 Nielsen/Norman/Gestalt/Fitts/WCAG AA checks, deferring font token to `shared-ui-ux-guidelines.md` PA5 Inter standard).
  - Update official specs, C4 architecture (`architecture_system_context.md`, `architecture_container_and_component.md`, `architecture_deployment.md`), `x1_shared_database_schema.md`, `x2_rls_access_control_audit.md`, `docs/management/project_plan.md` (21 migrations, `T5-08` stays at `#22`), and both synchronized `learner-public-policy-catalogue.md` files (`docs/policies/` and `src/backend/data/`).
  - Update `prototype_tuition_request_search.html` & `prototype-shared-ui-ux.html` and recapture affected PNG screenshots in `docs/images/tuition_request_search/` and `docs/images/shared-ui-ux/`.
  - Record PA4-to-PA5 diffs anchored against `Submission/PA4-Group10_WINRAR/` in the corresponding `*-pa5.md` changelogs (`changes-use-case-model-pa5.md`, `changes-tuition-request-search-specifications-pa5.md`, `change-shared-ui-ux-pa5.md`, `changes-architecture-x1-x2-pa5.md`, `changes-project-plan-pa5.md`), strictly excluding Spec Kit files from changelogs and keeping commit SHAs, PR numbers, and branch names out of official documents.
- **Rationale**: Preserves complete audit traceability for PA5 submission standards and automated doc/policy checks.
