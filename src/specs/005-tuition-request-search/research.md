# Research & Technical Grounding: Tuition Request & Tutor Search (`005-tuition-request-search`)

**Feature Branch**: `feat/pa4-tuition-vo-clean` (base `origin/main` at `eae10c3`)  
**Spec Reference**: [spec.md](./spec.md) (clarified with billing unit = per-session `Học phí/buổi`, Q1: B uniform session duration, Q2: B 4-week session estimate & direct per-session search, Q3: A `'session'` for new writes & strict `'hour'` preservation for legacy reads)

---

## 1. Architecture Alignment (Next.js → FastAPI → Supabase)

1. **Three-tier architecture verified on `origin/main`**:
   - **Frontend (`src/frontend/`)**: Next.js 15 / React 19 / Tailwind CSS. Uses `AuthContext` (`context/AuthContext.tsx`), `lib/supabase.ts`, `authReturn.ts`, `accountMutation.ts`, `middleware.ts`, `Header.tsx`, `navigation.ts`, `SignInRequired.tsx`, `PrivateArea.tsx`, and `components/ui/Dialog.tsx`.
   - **Backend (`src/backend/`)**: FastAPI (`main.py`, `dependencies/auth.py`, `routers/auth.py`, `schemas/auth.py`). Uses `httpx.AsyncClient` calling Supabase PostgREST/RPC with the publishable/anon key + forwarded user Bearer JWT (no `service_role` key in `.env.example`), keeping Supabase RLS as the authoritative tenant/ownership boundary.
   - **Database (`src/supabase/migrations/`)**:
     - `20261126090000_create_tutor_foundation.sql` (`tutor_profiles`, `public.public_tutors`, admin RPCs)
     - `20261126091000_create_tuition_foundation.sql` (5 Tuition tables, `validate_tuition_schedule`, `tuition_monthly_estimate`, `guard_tuition_application`, `select_tuition_candidate`, `withdraw_tuition_application`, `close_tuition_request`, `publish_tuition_request`, RLS/grants)
     - `20261126092000_create_insurance_and_notifications_foundation.sql` (`class_engagements`, `schedule_reports`, `get_released_engagement_contact`, `tutor_schedule_overview`, `email_notifications`)
     - `20261128090000_harden_x2_rls_policies.sql` (X2 RLS hardening across 24 tables)

2. **Identity Distinction (`account_id` vs `profile_id`)**:
   - `public.public_tutors` exposes both `profile_id` (the public tutor profile UUID used by `/tutors/[id]` and `GET /api/tutors/{profile_id}`) and `account_id` (the underlying `accounts.id` auth/account UUID).
   - Tuition ownership and application records use `account_id` (`learner_id` / `tutor_id` / `accounts.id`). API DTOs and route handlers must never conflate `profile_id` with `account_id`.

---

## 2. Audit of Nhân's Shared UI & Tutor PRs (`git fetch origin` 2026-11-30)

Checked fetched git refs (`origin/main` at `eae10c3`, `origin/fix/shared-ui-ux-guidelines` at `771695c`, `origin/feat/tutor-onboarding-academic-verify-schedule` at `eced9d5`, `origin/pr-68` at `3ed2d39`, plus newly fetched unmerged docs branches `origin/docs/pa4-shared-ui-tutor-schedule-and-motion` and `origin/docs/pa4-tutor-spec-remove-rate-gencv`):

1. **Shared UI PR (`origin/fix/shared-ui-ux-guidelines`, commit `771695c`)**:
   - **Status**: **ALREADY MERGED** into `origin/main` (`eae10c3`).
   - **Baseline available immediately on `origin/main`**: Shared `Header.tsx`, `navigation.ts`, `layout.tsx`, `globals.css`, `tailwind.config.ts`, `SignInRequired.tsx`, `PrivateArea.tsx`, and `Dialog.tsx`.

2. **New Unmerged Shared UI Docs (`origin/docs/pa4-shared-ui-tutor-schedule-and-motion`)**:
   - **Status**: **UNMERGED** into `origin/main`.
   - Changes `shared-ui-ux-guidelines.md` (Tutor nav label `Lịch học` → `Lịch dạy`; Learner keeps `Lịch học`; adds Section 12 motion tokens `--motion-fast`, `--motion-base`, `--motion-slow`, `--ease-standard` + `prefers-reduced-motion`). No production code change yet on `origin/main`.

3. **Tutor PR #68 (`origin/feat/tutor-onboarding-academic-verify-schedule` `eced9d5` / `origin/pr-68` `3ed2d39`)**:
   - **Status**: **UNMERGED** into `origin/main`.
   - **Header / Navigation / Tokens**: Diff against `origin/main` confirms **0 changes** to `src/frontend/src/components/navigation/`, `globals.css`, `layout.tsx`, `tailwind.config.ts`, or `src/frontend/src/components/ui/`.
   - **Exact File & Endpoint Overlaps with `005-tuition-request-search`**:
     - Backend: `src/backend/main.py` (`include_router(tutor_profiles_router)`), `src/backend/routers/tutor_profiles.py` (`GET /api/tutors`, `GET /api/tutors/{profile_id}`), `src/backend/schemas/tutor_profiles.py` (`PublicTutorSummary`, `PublicTutorListResponse`), `src/backend/services/tutor_profiles.py`.
     - Frontend: `src/frontend/src/app/tutors/page.tsx`, `src/frontend/src/app/tutors/[id]/page.tsx`, `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`, `src/frontend/src/components/tutors/PublicTutorDetail.tsx`, `src/frontend/src/lib/tutors/api.ts`, `src/frontend/src/lib/tutors/types.ts`.
     - DB: `src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql` (adds `approved_gender` to `tutor_profiles` and `public.public_tutors`, still only exposing `hourly_rate_vnd`).
     - PR #68's `src/frontend/src/app/tutors/page.tsx` and `src/frontend/src/app/tutors/[id]/page.tsx` contain nested `<main>` tags inside the root layout, violating `docs/analysis-and-design/shared-ui-ux-guidelines.md` §4; this must be reconciled rather than building competing `/tutors` routes or `/api/tutors` endpoints.
     - Feature implementation must NOT touch `UC-11` (View Calendar) or auto-merge/rebase PR #68.

4. **New Unmerged Tutor Spec Docs (`origin/docs/pa4-tutor-spec-remove-rate-gencv`) & `F1` Decision**:
   - **Status**: `origin/docs/pa4-tutor-spec-remove-rate-gencv` is **UNMERGED** into `origin/main` (proposes removing `Học phí mong muốn` from `UC-07`–`UC-10` and deferring `PublicTutorDirectory`/`PublicTutorDetail`/`hourly_rate_vnd` updates).
   - **`F1` Decision Superseded (`2026-12-02`)**: Nhằm chốt phạm vi PR #84 phù hợp `20261130100000_deprecate_tutor_desired_hourly_rate.sql` (đã gỡ `hourly_rate_vnd` khỏi `public.public_tutors`), Anh Võ **chốt bỏ yêu cầu lọc/sắp xếp theo giá Tutor trong `UC-12`/`UC-13`** và **không** bổ sung lại giá hay thời lượng định giá vào `public_tutors`. Yêu cầu học (`UC-14`) và ứng tuyển lớp (`UC-15` + `F6`) giữ nguyên giá theo buổi (`Học phí/buổi`) và bảo toàn dữ liệu `'hour'` cũ.
   - **Coordination & Shared Ownership**: Nhân phụ trách Tutor onboarding, xét duyệt, profile/schedule (`UC-07`–`UC-11`); Anh Võ kế thừa `/tutors` & `routers/tutor_profiles.py` cho tìm kiếm công khai non-rate (`UC-12`/`UC-13`) và sở hữu `/classes`, `/requests*`, `/applications` (`UC-14`–`UC-16`); Hiền phụ trách `UC-17a` (`/bookings/*`), Thanh toán/Insurance (`/transactions/*`), PR migration bổ sung (vá cả fallback `publish_tuition_request`, thời lượng `fixed`, khớp đơn vị ứng tuyển `F6`, giữ `'hour'` cũ), preview và bộ tài khoản test `[TEST-PR84]`.

5. **Verification Caveat**:
   - `git fetch origin` succeeded cleanly (`2026-11-30`), updating all remote branch/ref pointers without modifying working branch `feat/pa4-tuition-vo-clean`; however, `gh` CLI is not installed locally, so live GitHub PR metadata (review comments, open/closed labels on GitHub UI) was not queried directly.

---

## 3. Billing Unit Change (`Học phí/buổi`) & Clarified Rules (Q1: B, Q2: B, Q3: A)

1. **Terminology & Strict Unit Semantics (`Q3: A` & Confirmed `F6`)**:
   - Learner UI must consistently label session fees on Tuition Requests & Class Board as **`Học phí/buổi`**.
   - All **new Tuition Requests (`UC-14`)** created through this feature MUST pass `price_unit = 'session'`.
   - **Application proposed-rate unit (`F6`, confirmed)**: When a Tutor applies with a proposed rate (`UC-15`), `proposed_rate_unit` MUST match the target class's stored `price_unit` (`'session'` for per-session classes; `'hour'` for pre-existing legacy `'hour'` classes). Legacy `'hour'` open classes MUST NOT be silently converted or closed automatically.
   - **Legacy `'hour'` data preservation**: Existing records with `price_unit = 'hour'` or `proposed_rate_unit = 'hour'` MUST be displayed strictly with their stored unit (`₫/giờ`) and MUST NEVER be auto-converted, re-labeled as `₫/buổi`, or mixed into per-session filtering/sorting.
   - **Rate-Free Tutor Discovery (`2026-12-02` Decision Replacing `F1`)**: `20261130100000_deprecate_tutor_desired_hourly_rate.sql` dropped `hourly_rate_vnd` from `public.public_tutors`, and the `2026-12-02` scope closure drops Tutor pricing filter/sort/display from `UC-12`/`UC-13` rather than re-adding rates to `public_tutors`.

2. **Uniform Session Duration (Q1: B)**:
   - All official sessions in the same Tuition Request share one uniform **`Thời lượng/buổi`** (`session_minutes`).
   - In **`Lịch cố định` (`fixed`)**, weekdays and start times may vary per day, **but every chosen slot's duration (`end_time - start_time`) MUST equal `session_minutes`**.
   - Reject mismatched slot durations cleanly via validation—never silently substitute first-session duration, average duration, or a hardcoded default.
   - Do not invent new minimum/maximum session duration caps/floors beyond DB positive integer constraints (`session_minutes > 0`, `1..1440` downstream in `class_engagements`).
   - UI cards and detail pages display both **`Học phí/buổi`** and **`Thời lượng/buổi`** simultaneously.

3. **4-Week Cost Estimate & Non-Rate Search (Q2: B)**:
   - **Estimate formula**: `4-week estimate = Học phí/buổi × sessions_per_week × 4` for BOTH `fixed` (count of selected official sessions per week) and `flexible` (intended `sessions_per_week`, NOT counting selectable availability time windows as payable sessions).
   - UI must explicitly mark the calculated total as an **estimate** (*ước tính 4 tuần, không phải hóa đơn tháng thực tế*).
   - **Tutor Search (`UC-12`)**: Non-rate search across `q`, `subject`, 14 `grade_level` choices, `gender`, `school`, `teaching_area`, `teaching_format` (zero Tutor pricing filter/sort).

---

## 4. SQL / RPC Audit Across All Migrations (`20261116090000` .. `20261129090000`)

Inspected all 8 migrations in order (`20261126090000_create_tutor_foundation.sql`, `20261126091000_create_tuition_foundation.sql`, `20261126092000_create_insurance_and_notifications_foundation.sql`, `20261128090000_harden_x2_rls_policies.sql`, and auth/storage migrations):

| DB Object / Rule | Effective Behavior After All 8 Migrations | Match / Exact Gap |
|---|---|---|
| `sessions_per_week` constraint | `between 1 and 7` (`20261126091000`) | **Matches**: allows `>= 1` day/week in both `fixed` and `flexible`. |
| `tuition_monthly_estimate(p_request)` | When `r.price_unit = 'session'`, returns `r.budget * 4 * r.sessions_per_week` (`20261126091000`) | **Matches Q2: B** for both `fixed` and `flexible`. |
| `slots_read` & `applications_insert` (`needs_spec_review`) & `get_released_engagement_contact` | Updated by `20261128090000_harden_x2_rls_policies.sql` to enforce `not r.needs_spec_review` and block Tutor PII reads on cancelled engagements | **Hardened in Migration #7**: closes the `slots_read` gap that existed in `20261126091000`. |
| `validate_tuition_schedule(p_request)` (`fixed`) & Direct Grants | Still checks only `n = r.sessions_per_week`; does NOT check equal `(end_time - start_time)` or non-null `session_minutes`, and `authenticated` still has direct `GRANT INSERT/UPDATE` on `tuition_requests` & `availability_slots` | **GAP 1 (Unpatched in DB)**: FastAPI enforces `422`; direct PostgREST writes remain unprotected unless DB owner approves a future additive migration. **Testing this gap does not fix it.** |
| `validate_tuition_schedule(p_request)` (`flexible`) | Checks `r.session_minutes IS NOT NULL` and `sum(floor(slot_minutes / r.session_minutes)) >= r.sessions_per_week` | **Matches capability check**, though 1 wide window can fit multiple sessions; estimate still uses `sessions_per_week` only. |
| Default `'hour'` & `guard_tuition_application` | `price_unit`, `proposed_rate_unit`, `publish_tuition_request` default to `'hour'`; `guard_tuition_application` does NOT check `proposed_rate_unit` matches class `price_unit` | **GAP 2 (Unpatched in DB)**: FastAPI must explicitly pass `'session'` on new requests and enforce `proposed_rate_unit == target.price_unit` on apply (`F6`), while direct PostgREST writes remain unguarded at SQL level unless patched via additive migration. |
| `class_engagements.session_duration_minutes` | `smallint not null check (1..1440)` in `20261126092000`; `select_tuition_candidate` returns `void` and writes `candidate_selected` outbox event | **Synergy**: uniform `session_minutes` supports downstream `UC-18` engagement creation cleanly. |

---

## 5. External Dependency Check: `gender`, Rate Removal & Reviews

1. **`gender` (`UC-12` / `UC-13`)**:
   - Exposed via `20261129100000` (`public.public_tutors.approved_gender`); must never read private `tutor_applications.gender`. Render `"Chưa cung cấp"` when null or `prefer_not_to_say`.
2. **Public Tutor Rates (`UC-12` / `UC-13` — `F1` Superseded `2026-12-02`)**:
   - `20261130100000_deprecate_tutor_desired_hourly_rate.sql` removed `hourly_rate_vnd` from `public.public_tutors`. Per the `2026-12-02` scope closure, Tutor rate filtering/sorting/display is permanently dropped from `UC-12`/`UC-13` rather than re-adding pricing fields to `public_tutors`.
3. **Reviews / Ratings**:
   - Zero review/rating schema or RPC exists in `src/supabase/migrations/`.
   - Do not implement `UC-23` or fabricate scores/counts/reviews. Display `"Chưa có đánh giá xác thực"` and keep default ordering stable (`profile_id.asc` after `verified_at` / `updated_at`).
4. **Pending Additive DB Hardening PR (`Hiển`)**:
   - Awaits DB owner PR patching `publish_tuition_request` fallback (not just column `DEFAULT 'session'`), `fixed` equal duration / non-null `session_minutes`, and `guard_tuition_application` rate-unit parity (`F6`), preserving legacy `'hour'` rows without writing a competing migration.

---

## 6. Subject & Area/District Normalization

- Observed in PR #68 `src/frontend/src/lib/tutors/types.ts`: shared constants `COMMON_SUBJECT_OPTIONS` and `COMMON_TEACHING_AREAS` exist, with minor string naming divergence (`"TP. Thủ Đức"` vs `"Thủ Đức"` in prototype/docs).
- Normalize comparison/filter canonicalization cleanly in UI/backend helpers so Tutor Directory (`UC-12`), Request Creation (`UC-14`), and Open Class Discovery (`UC-15`) share consistent subject/area labels without mutating stored Tutor profile strings unexpectedly.

---

## 7. Ephemeral Draft & No In-System Trial Availability

- **3-step form draft (`UC-14`)**: Stored strictly in React in-memory state when navigating between steps 1, 2, and 3. No `localStorage` persistence requirement unless desired strictly as optional UI polish, and **zero** backend draft tables, draft statuses, or draft RPCs.
- **No learner trial availability or slot booking**: Completely omitted from schema payloads, API endpoints, forms, and Landing (`/`) CTAs (`Đặt học thử` entry point removed cleanly while keeping shared Landing structure intact). Trial dates are coordinated off-system via direct contact after engagement release.
