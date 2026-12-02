# Implementation Plan: Tuition Request & Tutor Search (`003-tuition-requests`)

**Branch**: `feat/pa4-tuition-vo-clean` (integrated with `origin/main` `8450414`; Draft PR `#84`) | **Spec**: [spec.md](./spec.md)  
**Supporting Artifacts**: [research.md](./research.md) | [data-model.md](./data-model.md) | [contracts/README.md](./contracts/README.md) | [contracts/tuition-api.json](./contracts/tuition-api.json) | [contracts/frontend-routes-and-ui.md](./contracts/frontend-routes-and-ui.md) | [quickstart.md](./quickstart.md) | [demo-script-e6.md](./demo-script-e6.md)

---

## Summary

Deliver the end-to-end **Tuition Request & Tutor Search (`UC-12`–`UC-16`)** web flow on the **Next.js 15 → FastAPI (`httpx.AsyncClient` + forwarded user JWT) → Supabase RLS/RPC** stack, reusing the Authentication and Shared UI foundations on `origin/main` in strict alignment with all clarified decisions:

- **Per-Session Tuition (`Học phí/buổi`) & `Q3: A` + `F6`**: All new Tuition Requests (`UC-14`) explicitly persist `price_unit = "session"`. Legacy `'hour'` tuition/application rows are read and rendered strictly with their stored unit (`₫/giờ`) without numeric conversion, unit mixing in filters, or auto-closing open legacy `'hour'` classes; when a Tutor applies with a proposed rate (`UC-15`), `proposed_rate_unit` **MUST match the target class's stored `price_unit`** (`'hour'` for legacy `'hour'` classes, `'session'` for `'session'` classes). *(Note: `20261130100000_deprecate_tutor_desired_hourly_rate.sql` is merged on `origin/main` and dropped `hourly_rate_vnd` from `public.public_tutors`, so `public_tutors` no longer exposes or filters by Tutor pricing.)*
- **Uniform Session Duration (`Q1: B`)**: All official lessons in the same request share one uniform `session_minutes` (`Thời lượng/buổi`), even when weekdays and start times vary in `Lịch cố định`; unequal fixed slot durations are rejected (`422`), and both `Học phí/buổi` and `Thời lượng/buổi` are always displayed together.
- **4-Week Estimate & Non-Rate Tutor Search (`Q2: B` & `2026-12-02` Scope Decision Replacing `F1`)**: `four_week_estimate = Học phí/buổi × sessions_per_week × 4` for both `fixed` and `flexible` modes (never counting extra selectable availability windows in `flexible` as payable lessons), explicitly labeled as an **estimate** (*ước tính*). For Tutor discovery (`UC-12`/`UC-13`), **Tutor price filtering/sorting is permanently dropped** and pricing/pricing duration is **not** re-added to `public.public_tutors` (consistent with `20261130100000`), keeping per-session pricing strictly on Tuition Requests (`UC-14`) and Class Applications (`UC-15` + `F6`).
- **Scope Boundaries & Schedule Ownership**:
  - **Official request schedule input (`UC-14`, `/requests/new`)**: Owned by **Anh Võ** (`fixed`/`flexible` from `1` day/week; zero in-system trial availability capture or trial slot selection/confirmation).
  - **Class schedule reporting for accepted/selected classes (`UC-17a` *Thông báo lịch học* — flows, forms, and APIs)**: Owned by **Nguyễn Thúy Hiền**. Tuition NEVER recreates or modifies `UC-17a` forms/APIs; Tuition only (a) displays application status, (b) provides eligible navigation handoffs to Hiền's module per Hiền's contract, and (c) reads externally recorded status updates to refresh UI.
  - **Tutor Teaching Calendar (`UC-11`, `Lịch dạy` `/tutors/schedule`)**: Owned by **Nguyễn Trần Trọng Nhân** (preserved untouched outside Tuition scope).
  - Unsaved 3-step request drafts stay strictly in React client memory (zero server draft tables/RPCs); `UC-23` reviews are out of scope (zero synthetic reviews/ratings); commission rates, payment flows, and `contact_released_at` contact-unlock rules remain unmodified.

---

## Technical Context

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS (`src/frontend/src/`). Reuses `AuthContext`, `lib/supabase.ts`, `authReturn.ts`, `accountMutation.ts`, `middleware.ts`, `Header.tsx`, `navigation.ts`, `layout.tsx`, `globals.css`, `tailwind.config.ts`, `SignInRequired.tsx`, `PrivateArea.tsx`, and `components/ui/Dialog.tsx`. Uses **Bridge Sans** (`400` Regular / `700` Bold only) and `>= 14 px` labels/actions/statuses per `shared-ui-ux-guidelines.md`.
- **Backend**: Python FastAPI (`src/backend/`) using `dependencies/auth.py` and `httpx.AsyncClient` forwarding authenticated Bearer JWTs directly to Supabase PostgREST/RPCs with the anon/publishable key (zero `service_role` in backend runtime).
- **Database**: Shared Supabase migrations (`20261116090000` through `20261201090000` — ordered baseline on `origin/main`). Feature MUST NOT author competing DB migrations, bypass RLS, or read private `tutor_applications` fields.
- **Verification**: Split cleanly across Tier 1 (`unittest` + `httpx.MockTransport` / Vitest RTL + `tsc --noEmit` + `next build`), Tier 2 (isolated PGlite RLS replay across all 12 migrations), and Tier 3 (live preview deployment + `[TEST-PR84]` acceptance + browser comparison against `prototype_tuition_request_search.html` & `shared-ui-ux-guidelines.md`).

---

## Constitution Check & Proposed Amendment Draft

**Gate Status: `FAIL / BLOCKED ON GOVERNANCE ALIGNMENT`** *(Kept explicitly unresolved; this plan does not directly modify `.specify/memory/constitution.md` or claim team approval of an amendment.)*

| Principle | Constitution Text (`v1.0.0`) | Spec (`003-tuition-requests`) | Alignment Status |
|---|---|---|---|
| **Principle II** (`L38-39`) | Requires Learners to pick at least `2` free days/week and Tutors to select an in-system trial slot | Supports official `fixed`/`flexible` schedules from **`1` day/week**; drops in-system trial availability & slot booking | **FAIL / CONFLICT** |
| **Principle IV** (`L60-62`) | Defines `First Month Tuition = Fee per Session * Sessions per Week * 4`, `30%`/`35%` fee, 30-day insurance | Retains `Học phí/buổi × sessions_per_week × 4`, `30%`/`35%` fees, and insurance; clarifies per-session unit + uniform `Thời lượng/buổi` | **PARTIAL / ALIGN WITH PROPOSAL** |
| **Principle V** (`L73, L75`) | Mandates >= 2 learner free days, in-system tutor slot selection, and `Availability Posted -> Tutor Slot Selected -> Learner Confirmed -> Completed` | Uses official `fixed`/`flexible` schedule >= 1 day/week (uniform `Thời lượng/buổi`); trial dates arranged directly outside in-system slot booking | **FAIL / CONFLICT** |
| **Principles I, III, VI, VII** | 3-tier architecture, PII/RLS isolation, AI bounds, Review & DoD | Forwarded JWT + Supabase RLS, PII separation, zero fake reviews, reuses `Header`/`AuthContext`/`SignInRequired` | **PASS** |

### Basis for Gate `T001` & Local Branch vs. Official Merge Separation

1. **Clauses from `.specify/memory/constitution.md` (`v1.0.0`)**:
   - **Governance §1 (`L183–185`)**: *"This Constitution represents the supreme architectural and procedural authority for project TutorBridge... All Spec Kit plans (`plan.md`), task decompositions (`tasks.md`), and feature specifications (`spec.md`) MUST verify compliance with these principles at every quality gate."*
   - **Principle VII (`L94–96`) & Development Workflow §1 (`L163–167`)**: Direct commits to `main` are prohibited; development occurs on feature branches (`feat/*`); shared implementation code and governance artifacts require at least `1` approving peer review comment before merging into `main`; no individual may bypass review or unilaterally alter governance.
   - **Definition of Done (`L98–103`)**: A task counts as `Done` only after required peer review / PR approval and clean merge into `main`.
   - **Governance §2 (`L187–190`)**: Any change to `constitution.md` must be proposed in a dedicated PR editing that file, discussed in Scrum, and approved by **>= 3/4 member majority** (PM Nguyễn Thúy Hiền holds tie-breaker), incrementing `CONSTITUTION_VERSION` and `LAST_AMENDED_DATE`.
2. **Scope Impact of Gate `T001`**:
   - **Official DoD / Merge to `main`**: Because `spec.md`, `plan.md`, and `tasks.md` conflict with active Principles II & V of `constitution.md` (`v1.0.0`), **Gate `T001` MUST remain `FAIL`**. PR #84 MUST NOT clear official Governance DoD or merge into `main` until the team approves the separate `constitution.md` amendment PR (`>= 3/4` vote + `>= 1` review).
   - **Experimental Branch `feat/pa4-tuition-vo-clean`**: Local branch work proceeds solely under explicit owner scope authorization for review and local verification without marking `T001` cleared.

### Draft Text Proposed for Separate Constitution Sync PR *(DRAFT — NOT TEAM-APPROVED)*

> Prepared as input for a separate team PR against `.specify/memory/constitution.md`; PR #84 NEVER edits `.specify/memory/constitution.md` directly and does NOT treat this draft as approved.

1. **Principle II — Learners & Tutors (`L38–39`)**:
   - **Proposed replacement**: Allow Learners to search verified tutors, post tuition requests priced per session (`Học phí/buổi`) with uniform `Thời lượng/buổi` and an official weekly schedule (`fixed` or `flexible`, starting from `1` day/week), select a candidate from applicants, coordinate any trial date directly outside in-system slot booking, exchange messages, and submit post-lesson reviews; allow Tutors to apply and coordinate trial dates directly without in-system trial slot picking while keeping `30%`/`35%` fee plans and refund rules unchanged.
2. **Principle IV — Financial Consistency & Tuition Calculation (`L60–62`)**:
   - **Proposed clarification**: Retain `30%`/`35%` fee percentages, payment rules, contact-release rules, and 30-day insurance unchanged; clarify that new requests calculate the 4-week estimate as `Fee per Session (Học phí/buổi) × Sessions per Week × 4` paired with uniform `Thời lượng/buổi`, while preserving historical `'hour'` rows in their stored unit without silent conversion.
3. **Principle V — Official Class Schedule & Status Progression (`L73, L75`)**:
   - **Proposed replacement**: Replace `>= 2` free trial days and `Availability Posted -> Tutor Slot Selected -> Learner Confirmed` with official `fixed`/`flexible` class schedules from `1` to `7` days/week (uniform `Thời lượng/buổi`), direct trial-date arrangement, and deterministic matching progression (`Request Available -> Candidate Selected [reserve stays Pending] -> Trial Scheduled / Reported -> Assigned -> Completed / Rescheduled / Cancelled`).
4. **Financial Policies §3 — Standardized Trial Lesson Policy (`L138–140`)**:
   - **Proposed note**: Keep single-trial-lesson and `35%` Postpaid triggers intact, clarifying that trial dates are coordinated directly between Learner and Tutor rather than via an in-app trial-slot booking flow.

---

## Shared UI & Tutor Baseline Audit (`origin/main` `8450414` Integrated Into PR #84)

1. **Shared UI & Navigation (`PR #71`, `PR #77`, `PR #79`, `PR #82`, `PR #88`)**: **MERGED** onto `origin/main` and integrated into `feat/pa4-tuition-vo-clean` (`eb106f7`). `Header.tsx`, `navigation.ts` (`Bảng tin lớp` → `/classes`, Tutor Mode `"Lịch dạy"` → `/tutors/schedule`), `layout.tsx`, `globals.css` (`Bridge Sans` `400`/`700`), `tailwind.config.ts`, `SignInRequired.tsx`, `PrivateArea.tsx`, `Dialog.tsx`, and `ToastProvider` are active baseline components.
2. **Tutor Onboarding, Verification, Schedule & AI CV (`PR #68` / `PR #64` / `PR #81` / `PR #76` / `PR #88`)**: **MERGED** onto `origin/main` and inherited directly in `feat/pa4-tuition-vo-clean` — **zero competing `/tutors` or `/api/tutors` routes created**:
   - **Shared Backend/Frontend Files Extended Directly**:
     - Backend: `src/backend/main.py`, `src/backend/routers/tutor_profiles.py`, `src/backend/schemas/tutor_profiles.py`, `src/backend/services/tutor_profiles.py`.
     - Frontend: `src/frontend/src/app/tutors/page.tsx`, `src/frontend/src/app/tutors/[id]/page.tsx`, `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`, `src/frontend/src/components/tutors/PublicTutorDetail.tsx`, `src/frontend/src/components/tutors/StatusBadge.tsx`, `src/frontend/src/lib/tutors/api.ts`, `src/frontend/src/lib/tutors/types.ts`.
     - Baseline Migrations on `origin/main`:
       - `20261129100000_tutor_workflow_helpers_gender_and_guard.sql`: added `approved_gender` to `public.public_tutors`.
       - `20261129110000_create_insurance_payments_foundation.sql`: Insurance/Payments & `recruitment_paused_at`.
       - `20261130100000_deprecate_tutor_desired_hourly_rate.sql`: relaxed `NOT NULL` on `proposed_hourly_rate_vnd`/`hourly_rate_vnd` and removed `hourly_rate_vnd` from `public.public_tutors`.
       - `20261201090000_limit_tutor_cv_generations.sql`: `reserve_tutor_cv_generation` RPC for AI CV.
   - **Extensions Applied Over Baseline `/tutors`**: Removed nested `<main>` tags from `app/tutors/*`, added `school` / `grade_level` / `teaching_area` filters & `"TP. Thủ Đức"`/`"Thủ Đức"` alias normalization, `10` cards/page pagination + URL/scroll preservation, `/requests/[id]/applications` return context, `Chưa cung cấp` gender fallback, and `Chưa có đánh giá xác thực`. `candidate_queue.py` drops selecting `hourly_rate_vnd` from `public_tutors` after `20261130100000`.
3. **Scope Resolution of `F1` (`2026-12-02`)**:
   - Tutor rate removal is already on `origin/main` (`PR #76` + `20261130100000`).
   - **Finalized Decision (`2026-12-02`, superseding `F1`)**: **Drop Tutor price filtering/sorting in `UC-12`/`UC-13`** and **do NOT** restore pricing or pricing duration into `public_tutors`. Retain per-session tuition (`Học phí/buổi` / `'session'`) in Tuition Requests (`UC-14`) and Class Applications (`UC-15` + `F6`) without restoring Tutor pricing or fabricating ratings.
4. **Pending Deliverables from DB Owner (`Nguyễn Hồ Quang Hiển`) — NOT Marked Complete**:
   - **Separate Additive Migration PR (Hiển's deliverable — zero competing migration in PR #84)**: Patch column `DEFAULT 'session'`, **publish_tuition_request internal fallback** (`coalesce(nullif(trim(p_details->>'price_unit'), ''), 'session')`) plus missing-unit tests, uniform `fixed` duration + `session_minutes IS NOT NULL`, and `F6` rate-unit parity in `guard_tuition_application`, while preserving legacy `'hour'` rows.
   - **Preview Environment & `[TEST-PR84]` Protocol**: Frontend/Backend preview URLs serving PR #84 `HEAD`, plus agreed safe test accounts (**1 email-verified Learner + 2 verified Tutors**; all created test requests prefixed `[TEST-PR84]`).
   - **Separate Constitution PR (`T001`)**: Pending team Scrum review/vote.

---

## SQL / RPC Audit Across All 12 Migrations (`20261116090000` .. `20261201090000`)

1. **Verified Ready / Hardened on `origin/main`**:
   - `sessions_per_week between 1 and 7` (`tuition_requests` & `validate_tuition_schedule`): supports `>= 1` day/week.
   - `tuition_monthly_estimate(p_request)`: `when r.price_unit = 'session' then r.budget * 4 * r.sessions_per_week` matches `Q2: B` for both `fixed` and `flexible`.
   - `class_engagements.session_duration_minutes` (`20261126092000`): `NOT NULL (1..1440)`, aligned with uniform `session_minutes`.
   - `20261128090000_harden_x2_rls_policies.sql`: `slots_read` checks `(not r.needs_spec_review and r.status in ('available', 'in_trial'))`; `applications_insert` enforces `not needs_spec_review`; `get_released_engagement_contact()` hides PII on `'cancelled'` engagements; admin SELECT policies use `is_current_user_admin()`.
   - `20261129100000` & `20261130100000`: `public.public_tutors` exposes `approved_gender` and drops `hourly_rate_vnd`.
   - `20261129110000`: adds `recruitment_paused_at` and downstream payment/engagement fields.
2. **Remaining DB-Layer Gaps (`T009`, Unpatched Pending Hiển's Additive PR)**:
   - **Gap 1 — Uniform `fixed` Duration & Direct Grants**: `validate_tuition_schedule(p_request)` checks `n = r.sessions_per_week` in `fixed` mode but does **not** verify identical `(end_time - start_time)` across slots or `session_minutes IS NOT NULL`, while `authenticated` retains direct `GRANT INSERT/UPDATE` on `tuition_requests` and `availability_slots`.
   - **Gap 2 — Default `'hour'` Fallback in `publish_tuition_request` & Unchecked `proposed_rate_unit`**: Column `DEFAULT`s (`price_unit`, `proposed_rate_unit`) **and** `publish_tuition_request()`'s internal `coalesce(..., 'hour')` fallback still default to `'hour'`; `guard_tuition_application` does not enforce `proposed_rate_unit = tuition_requests.price_unit` (`F6`). *(Confirmed design plan by Hiển, PR NOT yet provided — NOT marked implemented.)*
   - **Gap 3 — Flexible Window Counting**: `validate_tuition_schedule` in `flexible` computes `sum(floor(slot_minutes / r.session_minutes)) >= r.sessions_per_week`; backend/UI stay compatible while pricing strictly follows `sessions_per_week`.
   - **Testing Boundary**: FastAPI + Frontend enforce `'session'` explicitly and reject invalid inputs (`422`); local PGlite tests (`T008`, `T018`, `T026`) measure these DB-layer gaps rather than fixing unpatched SQL constraints.

---

## Separation: Feature Gate vs. Module Blockers vs. Owner-Blocked Work

| Work Package | Prerequisite Gates | Blocking Dependency / Owner |
|---|---|---|
| **WP-1: Core Learner Request Flow (`UC-14`)** (`/requests/new`, `POST /api/requests`, `by-publication`, in-memory 3-step draft, uniform `session_minutes`, `>= 1` day/week `fixed`/`flexible`, `price_unit='session'`, Landing cleanup) | **Global Gate `T001`** governs DoD/merge | **Team (`>= 3/4`)**: approve Constitution PR (`T001`); DB hardening tracked in `T009` |
| **WP-2: Open Class Discovery, Apply & Candidate Selection (`UC-15`, `UC-16`)** (`/classes`, `/classes/[id]`, `/requests`, `/requests/[id]/applications`, `/applications`, public/private split, shared `SignInRequired` modal, `F6` class-unit parity on apply) | **Global Gate `T001`** governs DoD/merge | **Team (`T001`)**; `F6` unit parity confirmed (`proposed_rate_unit` matches class `price_unit`) |
| **WP-3: Tutor Directory Shell, Prototype Filters & Honest Fallbacks (`UC-12`, `UC-13`)** (`/tutors`, `/tutors/[id]`, `profile_id` vs `account_id`, single `<main>`, `grade_level`/`teaching_area`/`school`/alias normalization, `10`/page + URL/scroll sync, `Chưa có đánh giá xác thực`, `Đăng yêu cầu học` CTA) | **Baseline ready on `origin/main`**; `T001` governs DoD/merge | Built directly over merged `/tutors` & `routers/tutor_profiles.py` without restoring Tutor pricing |
| **WP-4A: Gender Filter & Display (`UC-12`, `UC-13`)** | **[UNBLOCKED ON DB/API]** (`20261129100000` merged on `origin/main`; `approved_gender` wired) | `"Chưa cung cấp"` rendering verified across unit/RTL/PGlite (`T045`) |
| **WP-4B: Filter & Sort by Tutor Pricing (`UC-12`, `UC-13`)** | **[SUPERSEDED / DROPPED BY SCOPE DECISION `2026-12-02`]** | **Resolved without implementation (`F1` replaced):** Tutor price filter/sort removed and zero pricing/duration added to `public_tutors`. |

---

## Project Structure

### Documentation (this feature)
```text
src/specs/003-tuition-requests/
├── spec.md                              # Feature specification (clarified)
├── checklists/requirements.md           # Spec quality checklist
├── plan.md                              # This file
├── research.md                          # Architecture, Tutor PR & SQL gap research
├── data-model.md                        # Entities, identity boundaries, Q1:B/Q2:B/Q3:A & F6 invariants
├── quickstart.md                        # Verification tiers, reproducible commands & [TEST-PR84] script
├── demo-script-e6.md                    # E6 demo script (marked [WAITING FOR ENVIRONMENT] for live steps)
└── contracts/
    ├── README.md
    ├── tuition-api.json                 # FastAPI OpenAPI / JSON Schema contract
    └── frontend-routes-and-ui.md        # Routes, shared UI typography/overlay rules & module boundaries
```

### Target Source Footprint
- **Backend (`src/backend/`)**: `routers/tuition_requests.py`, `routers/classes.py`, `routers/applications.py`, extended `routers/tutor_profiles.py`, corresponding `schemas/` and `services/`, shared `services/supabase_proxy.py` + `services/tuition_validation.py`, and `"DELETE"` in `main.py` CORS.
- **Frontend (`src/frontend/src/`)**: Reuses `Header.tsx`, `navigation.ts`, `layout.tsx`, `SignInRequired.tsx`, `PrivateArea.tsx`, `Dialog.tsx`; minimal Landing cleanup in `app/page.tsx` (`Đặt học thử` removed); owned pages under `app/classes/*`, `app/requests/*`, `app/applications/*`, and extended `app/tutors/*` + Tuition components obeying `>= 14 px` labels/actions/statuses and `400`/`700` `Bridge Sans` font weights.

---

## Testable Implementation Milestones

1. **M1 — Foundation & Request Creation (`UC-14`, Core MVP Slice)**:
   - Backend `POST /api/requests` (`price_unit='session'`, uniform `session_minutes`, explicit `publish_tuition_request` call), `GET /api/requests/mine`, `by-publication/{publication_key}`, `PATCH /api/requests/{id}/close`.
   - Frontend `/requests/new` 3-step in-memory wizard + `/requests` owned list + minimal Landing CTA cleanup.
   - **Verify**: Tier 1 unit/RTL + mocked contracts, TypeScript check, local browser E2E, and Tier 2 PGlite RLS replay.
2. **M2 — Class Board & Verified Tutor Application (`UC-15`)**:
   - Backend `GET /api/classes`, `GET /api/classes/{id}`, `POST /api/classes/{id}/apply` (`proposed_rate_unit` matches class `price_unit`, `422` on mismatch, preserves legacy `'hour'`).
   - Frontend `/classes`, `/classes/[id]` (reusing shared `SignInRequired.tsx` for guest apply actions), and `/applications`.
   - **Verify**: Tier 1 + Tier 2 PGlite replay for `guard_tuition_application` & `withdraw_tuition_application`.
3. **M3 — Candidate Review, Selection & Close (`UC-16`)**:
   - Backend `GET /api/requests/{id}/applications`, `POST /api/requests/{id}/select`.
   - Frontend `/requests/[id]/applications` confirmation dialog, reserve `'pending'` preservation, `candidate_selected` outbox event, and read-only `get_released_engagement_contact` / Hiền external state display (`UC-17a`/`UC-18` remain owned by Hiền).
4. **M4 — Public Tutor Search & Detail Non-Rate Reconciliation (`UC-12`, `UC-13`)**:
   - Extend merged `/tutors` & `routers/tutor_profiles.py` without nested `<main>`, with `school`/`grade_level`/`teaching_area`/alias normalization, `approved_gender` parity, URL/scroll preservation, `Chưa có đánh giá xác thực`, zero `Đặt học thử`, and zero Tutor pricing (`T046`/`F1` dropped).

---

## Governance & Cross-Team Reminders

1. **Governance Alignment (`T001`)**: Separate Constitution amendment PR awaits Scrum approval (`>= 3/4` majority + peer review) before merging PR #84.
2. **Shared Tutor Code Ownership**: PR #84 extends shared `/tutors` and `routers/tutor_profiles.py` directly on `origin/main` without duplicating routes or modifying `UC-11` (`/tutors/schedule`).
3. **Non-Rate `UC-12`/`UC-13` Scope (`2026-12-02`)**: Tutor pricing filter/sort is dropped; `T046`/`F1` is closed without implementation; per-session pricing (`Học phí/buổi`) remains enforced in `UC-14` & `UC-15` (`F6` preserving legacy `'hour'`).
4. **Hiển's Pending Deliverables (`T009`, `T049`, `T050`)**: PR #84 authors zero competing SQL migrations; awaits Hiển's separate additive migration PR (explicitly verifying BOTH `publish_tuition_request` internal fallback and column `DEFAULT 'session'`, uniform `fixed` duration, and `F6` trigger while preserving legacy `'hour'`), FE/BE preview URLs at PR #84 `HEAD`, and agreed `[TEST-PR84]` test accounts (`1` verified Learner + `2` verified Tutors).
5. **Audit Screenshot Hygiene**: The 9 local Playwright audit PNGs captured earlier during M4 verification were archived locally outside the PR #84 git diff so PR #84 stays strictly focused on code, tests, and specs.

## Complexity Tracking

No extra architectural tiers, draft tables, or custom auth subsystems introduced; complexity remains constrained within the existing Next.js → FastAPI → Supabase stack.
