# Implementation Plan: PA5 Role-Tailored Tuition UI/UX & Preferred Tutor Nomination (Wave 007)

**Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)  
**Author:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển  
**Input**: Feature specification from [specs/007-pa5-tuition-ui-and-preferred-tutor/spec.md](spec.md) covering clusters `B1`–`B6` (role-tailored UI/UX) and `B7` (Level-2 Preferred Tutor Nomination & Direct Application Invitation).

---

> The current rules at the end of this document supersede earlier visual descriptions of the hero, trust bar, sidebar, counter and price filter. Other acceptance criteria still apply.

## Summary

Deliver TutorBridge's finalized PA5 role-tailored tuition UI/UX (`B1`–`B6`) together with full-stack Level-2 **Preferred Tutor Nomination & Direct Application Invitation** (`B7`) on top of the stabilized Wave 006 baseline:

- **Database (Forward-Only Migrations `#21` & `#22`)**: Migration `#21` adds nullable `preferred_tutor_profile_id` (`ON DELETE SET NULL`) + partial index + immutability & verified/public/non-self trigger guard on `public.tuition_requests` and extends `public.publish_tuition_request(uuid, jsonb, jsonb, text)`. Migration `#22` (`20261211120000_add_tutor_card_avatar_and_code.sql`, per review `R5`/`R6`) adds dedicated 3×4 `tutor_avatar_url` on `tutor_applications` & `tutor_profiles`, sequential unique `tutor_code` (`100001+`) on `tutor_profiles`, sync trigger on approval, updated `submit_tutor_application` / `save_tutor_profile_changes`, and refreshed `public.public_tutors` view — keeping Migrations `#1`–`#21` strictly unmodified and reserving `T5-08` (`UC-20`/`UC-23`) at **Migration `#23`**.
- **Backend (FastAPI)**: Accept/validate `preferred_tutor_profile_id` in `POST /api/requests`, hydrate PII-safe `preferred_tutor` summaries on Learner owner and Admin queue/application endpoints, expose private `is_preferred_tutor` strictly on authenticated `GET /api/classes/{id}/viewer-state`, dispatch deduplicated dual-channel `preferred_tutor_invite`, validate/expose `tutor_avatar_url` & `tutor_code` on tutor application/profile/public endpoints (`R5`/`R6`), and pass explicit PostgREST `on_conflict` query params in `notifications.py` & `payments.py` (`R9`).
- **Earlier presentation.** **Frontend (Next.js 15 / React 19)**: Deliver fluid full-width layouts (`R1`) upgraded with a **Desktop Compact / Mobile Touch-Safe** density scale (`D1`–`D6`: `58–60 px` desktop header, slim orphan-free Hero & Trust Bar visible above the fold on `1,280 × 720`, `36–38 px` desktop controls preserving `44 px` mobile touch targets & `16 px` mobile inputs), sticky left **`★ Gia sư tiêu biểu` `2×3` avatar-only sidebar** (`D3`/`R3`) beside the full-width page-scrolling discovery workspace (**Tìm gia sư** / **Bảng tin lớp**, `R2`/`R8`), scannable **Class Cards** (slim blue header bar, inline `Nhãn: Giá trị` rows merging monthly + per-session tuition, single board-level disclaimer, balanced filter grid, `D4`/`R7`) and **Tutor Cards** (`3:4` portrait + `Mã số` + 4 compact inline rows omitting long `bio` text, `D5`), 2-column desktop density for secondary list/form screens (`D6`), Admin banner-only homepage without public fetches, Learner Account dropdown hiding **Hồ sơ gia sư** (`R4`), manual header mode-switch navigation to `/` with stale-response guards, 3×4 `AvatarCropModal` + mandatory portrait photo upload in `TutorRegistrationWizard` & `TutorProfileWorkspace` (`R5`), structured **THÔNG TIN GIA SƯ** profile card on `PublicTutorDetail` (`R6`), 15-minute bidirectional same-day `TimePicker24h` / `TuitionRequestWizard`, deduplicated `PublicClassDetail` schedule, 4-tab `MyRequestsList`, and end-to-end `B7` UI.
- **100% Preservation of Wave 006 Invariants**: Preserve hidden `/messages`, `NotificationBell` cross-mode deep links, server-authoritative newly approved / suspended tutor permission checks, `MyApplicationsList` engagement recovery, `PublicClassDetail` simplified application form (`proposed_rate: null` + prefilled note), Inter typography & WCAG AA accessibility, Trust Bar (with trial-schedule phrase removed), and general `class_match_alert`.

---

## Technical Context

**Language/Version**: Python 3.11+ (FastAPI Backend), TypeScript 5.6 / Node.js 20+ (Next.js 15.5.29 / React 19 Frontend), PostgreSQL 15+ (Supabase Managed Cloud & `@electric-sql/pglite` replay harness)

**Primary Dependencies**:
- *Backend*: `fastapi`, `httpx`, `pydantic` v2, `python-dotenv`, `uvicorn` (zero new PyPI dependencies)
- *Frontend*: `next@15.5.29`, `react@19`, `tailwindcss`, `lucide-react`, `zod`, `react-hook-form`, `@hookform/resolvers`, `@supabase/ssr`, `@supabase/supabase-js`; *Dev/Test*: `eslint` / `eslint-config-next`, `vitest`, `@testing-library/react`, `playwright`, `@electric-sql/pglite` (zero new npm dependencies)

**Storage**: Supabase PostgreSQL (`28` base tables, `3` security-barrier views, `3` Storage buckets; **22** forward-only migrations adding Migration `#21` `20261210120000_add_preferred_tutor_nomination.sql` and Migration `#22` `20261211120000_add_tutor_card_avatar_and_code.sql`; Migrations `#1`–`#21` strictly unmodified; `T5-08` reserved at Migration `#23`)

**Testing**:
- *Database / RLS (22-step replay)*: `node --test supabase/tests/*.test.mjs` (11 suites including updated `rls_x2_audit.test.mjs`, `pa5_migration_21.test.mjs`, and new `pa5_migration_22.test.mjs`)
- *Backend*: `python -m unittest discover -s backend/tests -t backend -p "test_*.py" -v`
- *Frontend*: `npx tsc --noEmit --incremental false`, `npm run lint`, `npm run test:components` (Vitest), `npm run test:unit`, `node --test scripts/*.test.mjs`, `npm run build`
- *Browser Multi-Viewport*: `node scripts/verify-home-role-layout.mjs`, `node scripts/verify-home-integration.mjs`, `node scripts/verify-pa5-dev-overlay.mjs` across `390`, `768`, `1,024`, and `1,440 px`

**Target Platform**: Dual Vercel staging projects (`tutorbridge-web` + `tutorbridge-api`) + Supabase Cloud + local Windows/macOS/Linux environments

**Project Type**: Decoupled multi-tier web application (`src/supabase/` + `src/backend/` + `src/frontend/` + `docs/`)

**Performance Goals**: Homepage and directory reads `< 2s` (`NFR-03`, `NFR-04`); Admin homepage executes `0` public tutor/class API requests; `preferred_tutor_invite` and `class_match_alert` execute non-blocking in FastAPI `BackgroundTasks`; partial index `tuition_requests_preferred_tutor_idx` prevents sequential scans on nominated-request lookups.

**Constraints**:
- **Forward-Only Migration Rule**: Never modify Migrations `#1`–`#21`; introduce Migration `#21` for `B7`, Migration `#22` for `R5`/`R6` (`tutor_avatar_url` + `tutor_code`), and preserve Migration `#23` for `T5-08` (`UC-20` & `UC-23`).
- **Wave 006 / Shared UI Preservation**: All 8 mandatory Wave 006 preservation invariants (below) are enforced by automated unit, component, contract, and browser tests.
- **No Unwanted Leakage in Official Docs**: Official `docs/` specs, architecture inventories, and `*-pa5.md` changelogs MUST compare against `Submission/PA4-Group10_WINRAR/`, omit Spec Kit internal files from changelogs, and contain zero commit SHAs, PR numbers, or branch names.

**Scale/Scope**: 2 forward-only SQL migrations (`#21` & `#22`), backend services/routers/schemas + regression tests, frontend full-width/avatar/profile/discovery/income refinements + test & multi-viewport verification suites, 2 updated HTML prototypes + recaptured PNGs, and synchronized specs/architecture/policy/changelog docs.

---

## Constitution Check

*GATE: Verified pre-design and re-confirmed post-design against [constitution.md](../../.specify/memory/constitution.md) (`v1.1.0`) and `project-requirements/*.md`.*

| Principle | Constitution Requirement | Wave 007 Plan Compliance | Status |
| :--- | :--- | :--- | :---: |
| **I. Decoupled Multi-Tier Architecture** | Strict Frontend / Backend / Data+RLS / server-only AI boundaries; zero client service keys. | Frontend calls FastAPI REST endpoints only (`lib/tuition/api.ts`, `lib/tutors/api.ts`); FastAPI enforces validation and delegates atomic writes to `publish_tuition_request()` RPC via User JWT; `service_role` remains strictly server-isolated inside background notification fan-out. | **PASS** |
| **II. RBAC & Dual-Role Context Isolation** | Strict isolation across `Guest`, `Learner`, `Tutor`, `Applicant`, `Admin`; approval gate & suspension isolation. | Enforces Learner-only request creation and blocks Admin/self-nomination at UI, FastAPI, and PostgreSQL trigger layers; hides `is_preferred_tutor` from other tutors and guests; preserves Admin-only `UC-16` selection and server-authoritative suspended/newly-approved Tutor checks in `Header.tsx` and `PublicClassDetail.tsx`; gates homepage rendering on auth resolution so Admin never sees or fetches Learner/Tutor marketplace data. | **PASS** |
| **III. Credential, PII & Secrets Protection** | Private storage isolation; contact privacy; zero secrets in Git. | `preferred_tutor` summaries expose strictly public `profile_id`, `display_name`, and `avatar_url`; `preferred_tutor_invite` notifications contain zero Learner phone/address/email PII; no secrets or `.env` files touched. | **PASS** |
| **IV. Financial Consistency & Class Insurance** | Exact Vision fee/pilot/insurance formulas; immutable ledger; separated refunds. | Calendar-month estimated income (`monthlyIncome.ts`) is strictly a display helper on Class Board cards with an explicit pre-fee disclaimer; backend 4-week tuition estimates, brokerage fee quotes, deposits, and 30-day insurance calculations remain completely unmodified. | **PASS** |
| **V. Deterministic Assignment & Schedule Sync** | Contention-safe `Assigned`-gated selection; deterministic state transitions; schedule consistency. | Nomination is strictly advisory and immutable post-publication; `select_tuition_candidate` (`UC-16`) remains Administrator-only and atomic; 15-minute bidirectional time selection eliminates `23:59` truncation and preserves backend `validate_tuition_schedule` invariants without modifying stored `in_trial` statuses. | **PASS** |
| **VI. Bounded AI Assistance** | Server-only Gemini calls; schema-validated outputs; human override; graceful degradation. | Synchronizes both copies of `learner-public-policy-catalogue.md` so the AI Policy Assistant (`UC-24`) explains preferred tutor nomination & Admin-only `UC-16` accurately; AI remains strictly read-only and advisory. | **PASS** |
| **VII. Test-Driven Verification & DoD** | Automated DB/BE/FE tests, PR review workflow, `Author \| Reviewer \| Editor` metadata, clean English Markdown. | Adds PGlite Migration `#21` + `rls_x2_audit` coverage, Backend `unittest`, Vitest (`Header.test.tsx`, `HomePage.test.tsx`, `RequestWizard.test.tsx`, `ClassBoard.test.tsx`, `PublicTutorSearch.test.tsx`, `CandidateQueue.test.tsx`, `NotificationBell.test.tsx`), `test:unit`, `scripts/*.test.mjs`, `next build`, and multi-viewport browser verification; follows `project-requirements/` branch, commit, and UI/UX conventions. | **PASS** |

---

## Mandatory Wave 006 Preservation Matrix

Every item below MUST remain 100% functional after Wave 007 implementation and MUST be covered by automated regression assertions:

| # | Preserved Capability | Anchor Files | Verification Gate |
| :---: | :--- | :--- | :--- |
| **P1** | Hide `/messages` across Learner & Tutor nav menus (`UC-20` deferred to Migration `#23`) | `navigation.ts`, `Header.test.tsx` | Assert zero `Tin nhắn` / `/messages` links in rendered navigation for all roles |
| **P2** | `NotificationBell` unread counts, mark-read, mobile panel & cross-mode deep-link navigation | `Header.tsx`, `NotificationBell.tsx`, `NotificationBell.test.tsx`, `Header.test.tsx` | Manual mode switch → `/`; Notification click → cross-mode switch + exact `item.action_href` |
| **P3** | Authoritative server-side Tutor permission check distinguishing newly approved, unverified, and suspended tutors | `Header.tsx`, `PublicClassDetail.tsx`, `Header.test.tsx`, `ClassBoard.test.tsx` | Keep `!isSupabaseConfigured` guard before `!isTutor` shortcut and keep `getVerificationStatus()` suspension modal/banner |
| **P4** | Missing-engagement recovery (`POST /api/transactions/from-application/{id}`) & per-card error state on `MyApplicationsList` | `MyApplicationsList.tsx`, `MyApplications.test.tsx` | Only update Tutor back-to-board links to `/classes`; preserve recovery button & error binding |
| **P5** | Simplified application modal on `PublicClassDetail` (`proposed_rate: null`, prefilled note, suspended notice) | `PublicClassDetail.tsx`, `ClassBoard.test.tsx` | Only remove duplicate schedule summary, refine headings, update back link & add private `B7` banner |
| **P6** | Inter font (`400`–`800`), `>= 14 px` labels/badges, `16 px` mobile inputs, `44 × 44 px` mobile touch targets (`36–38 px` compact desktop controls per `FR-033`), `3 px` focus ring, Dialog/a11y | `globals.css`, `Header.tsx`, `HomeMarketplace.tsx`, `PublicTutorDirectory.tsx`, `PublicClassBoard.tsx`, `TimePicker24h.tsx`, `TuitionRequestWizard.tsx` | Zero `text-xs` regression on required labels/badges; `eslint`, `tsc`, multi-viewport (`390/768/1024/1280/1440 px`) + `200%` zoom + visual screenshot checks |
| **P7** | Landing **Trust Bar** (*"Cam kết nền tảng TutorBridge"*) — originally retained with `"lịch học thử"` removed in Wave 007, then **explicitly removed** from Guest/Learner homepage per stakeholder review `FR-038` (`E2`) | `HomeMarketplace.tsx`, `HomePage.test.tsx` | Assert zero Trust Bar section and zero `"học thử"` substring across all homepage roles |
| **P8** | General `class_match_alert` dual-channel delivery & tuition specs preservation | `class_match_notifications.py`, `test_tuition_requests.py`, `tuition_request_search_specifications.md` | Nominated tutor gets `preferred_tutor_invite` only; other matching tutors still get `class_match_alert` |

---

## Project Structure

### Documentation (this feature — excluded from `*-pa5.md` changelogs)

```text
src/specs/007-pa5-tuition-ui-and-preferred-tutor/
├── spec.md                      # Stakeholder specification (US1–US6, FR-001–FR-025, SC-001–SC-008)
├── plan.md                      # This implementation plan
├── research.md                  # Phase 0 architectural & UX decisions (R1–R8)
├── data-model.md                # Phase 1 Migration #21 schema, triggers, RPC, DTOs & frontend models
├── quickstart.md                # Phase 1 runnable verification guide (DB, BE, FE, browser, docs)
├── tasks.md                     # Phased dependency-ordered implementation checklist
├── checklists/
│   └── requirements.md          # Validated 16/16 Spec Quality Checklist
└── contracts/
    ├── api-contracts.md         # FastAPI REST, viewer-state, error translation & notification contracts
    └── ui-contracts.md          # Next.js 15 routes, component props, UX states & a11y contracts
```

### Exact Code & Documentation File Targets

```text
src/supabase/
├── migrations/
│   ├── ... (Migrations #1–#20: STRICTLY UNMODIFIED)
│   ├── 20261210120000_add_preferred_tutor_nomination.sql   [NEW: Migration #21]
│   └── README.md                                           [MODIFY: document 21 migrations]
└── tests/
    ├── rls_x2_audit.test.mjs                               [MODIFY: include Migration #21 + X2 checks]
    └── pa5_migration_21.test.mjs                           [NEW: PGlite regression suite for #21]

src/backend/
├── schemas/
│   ├── tuition_requests.py                                 [MODIFY: PreferredTutorSummary, preferred_tutor_profile_id]
│   ├── candidate_queue.py                                  [MODIFY: preferred_tutor on Admin/Queue + is_preferred_tutor on applicant]
│   └── classes.py                                          [MODIFY: is_preferred_tutor on ClassViewerState]
├── services/
│   ├── supabase_proxy.py                                   [MODIFY: Vietnamese error mappings for B7 SQL guards]
│   ├── tuition_requests.py                                 [MODIFY: pass preferred_tutor_profile_id to RPC + hydrate summary]
│   ├── candidate_queue.py                                  [MODIFY: hydrate preferred_tutor summary + applicant badge flag]
│   ├── classes.py                                          [MODIFY: compute is_preferred_tutor in _evaluate_tutor_eligibility]
│   ├── notifications.py                                    [MODIFY: add preferred_tutor_invite template (19 templates total)]
│   └── class_match_notifications.py                        [MODIFY: send preferred_tutor_invite + deduplicate class_match_alert]
├── routers/
│   └── tuition_requests.py                                 [MODIFY: include preferred_tutor_profile_id in background alert snapshot]
├── data/
│   └── learner-public-policy-catalogue.md                  [MODIFY: sync B7 nomination + Admin UC-16 policy]
└── tests/
    ├── test_tuition_requests.py                            [MODIFY: B7 create/reject/hydrate/dedup tests]
    ├── test_classes_and_apply.py                           [MODIFY: viewer-state is_preferred_tutor isolation tests]
    ├── test_candidate_selection.py                         [MODIFY: admin queue & candidate queue preferred tutor tests]
    └── test_notifications.py                               [MODIFY: preferred_tutor_invite template & deduplication tests]

src/frontend/
├── src/
│   ├── app/
│   │   └── classes/page.tsx                                [MODIFY: enable calendar-month income on /classes]
│   ├── components/
│   │   ├── home/
│   │   │   ├── HomeMarketplace.tsx                         [MODIFY: B1 30/70, B3 Tutor board, Admin banner, Trust Bar copy, auth gate]
│   │   │   └── __tests__/HomePage.test.tsx                 [MODIFY: role layouts, embedded search, Trust Bar, Admin zero-fetch]
│   │   ├── navigation/
│   │   │   ├── navigation.ts                               [MODIFY: B2 role menus preserving hidden /messages]
│   │   │   ├── Header.tsx                                  [MODIFY: B2 manual mode switch -> /, race guards, preserve Bell & server checks]
│   │   │   └── __tests__/
│   │   │       ├── Header.test.tsx                         [NEW: mode switch, stale-response, Admin logo, Bell deep-link preservation]
│   │   │       └── NotificationBell.test.tsx               [VERIFY: zero regression]
│   │   ├── tutors/
│   │   │   ├── PublicTutorDirectory.tsx                    [MODIFY: B1 embedded mode, /? URL sync, independent scroll, returnTo]
│   │   │   ├── PublicTutorDetail.tsx                       [MODIFY: B1 home returnTo + B7 nomination CTA & role guards]
│   │   │   └── __tests__/PublicTutorSearch.test.tsx        [MODIFY: home return & B7 CTA tests]
│   │   ├── classes/
│   │   │   ├── PublicClassBoard.tsx                        [MODIFY: B3 standalone board and four-week estimate]
│   │   │   ├── PublicClassDetail.tsx                       [MODIFY: B5 remove duplicate summary + headings + /classes + B7 invite banner; preserve apply modal]
│   │   │   └── __tests__/ClassBoard.test.tsx               [MODIFY: monthly income, B5 schedule, B7 banner, preserved apply modal]
│   │   ├── applications/
│   │   │   ├── MyApplicationsList.tsx                      [MODIFY: B3 Tutor return links -> /classes; preserve engagement recovery]
│   │   │   └── __tests__/MyApplications.test.tsx           [MODIFY: verify /classes + preserved recovery]
│   │   ├── requests/
│   │   │   ├── TimePicker24h.tsx                           [MODIFY: B4 15-min step, min/max bounds, empty placeholder]
│   │   │   ├── TuitionRequestWizard.tsx                    [MODIFY: B4 bidirectional same-day + B7 preferred tutor card/prefill/remove]
│   │   │   ├── MyRequestsList.tsx                          [MODIFY: B6 4 tabs + legacy in_trial label + B7 preferred tutor badge]
│   │   │   ├── CandidateQueueView.tsx                      [MODIFY: B7 preferred tutor header summary + applicant badge]
│   │   │   └── __tests__/
│   │   │       ├── RequestWizard.test.tsx                  [MODIFY: B4 15-min/bidirectional/overflow + B6 tabs + B7 prefill/remove]
│   │   │       └── CandidateQueue.test.tsx                 [MODIFY: B7 preferred tutor badge tests]
│   │   └── admin/selections/
│   │       └── AdminCandidateSelectionPortal.tsx           [MODIFY: B7 preferred tutor badge on Admin queue cards]
│   └── lib/tuition/
│       ├── constants.ts                                    [MODIFY: PreferredTutorSummary & B7 optional DTO fields]
│       ├── formatters.ts                                   [MODIFY: B4 strict same-day add/subtract & bounds helpers]
│       ├── monthlyIncome.ts                                [NEW: B3 Vietnam calendar-month session & income calculator]
│       └── __tests__/tuitionValidation.test.mts            [MODIFY: B4 same-day bounds + B3 monthly income unit tests]
└── scripts/
    ├── verify-home-integration.mjs                         [MODIFY: align with 30/70 homepage]
    └── verify-home-role-layout.mjs                         [NEW: multi-viewport browser QA for B1–B7]

docs/
├── policies/learner-public-policy-catalogue.md             [MODIFY: byte-for-byte sync with src/backend/data/]
├── management/
│   ├── project_plan.md                                     [MODIFY: 21 migrations; keep T5-08 at Migration #22]
│   └── changes-project-plan-pa5.md                         [MODIFY: record PA4->PA5 delta]
└── analysis-and-design/
    ├── use_case_model.md                                   [MODIFY: UC-13/14/15/16 B7 updates]
    ├── changes-use-case-model-pa5.md                       [MODIFY: PA4->PA5 delta]
    ├── tuition_request_search_specifications.md            [MODIFY: B1–B7 specs + §6.4 rewrite]
    ├── changes-tuition-request-search-specifications-pa5.md [MODIFY: PA4->PA5 delta]
    ├── shared-ui-ux-guidelines.md                          [MODIFY: B1/B2/B3 header & role-switch standards]
    ├── change-shared-ui-ux-pa5.md                          [MODIFY: update PA5-UI-05 & add Wave 007 items]
    ├── prototype_tuition_request_search.html               [MODIFY: reflect B1, B3–B7 screens]
    ├── prototype-shared-ui-ux.html                         [MODIFY: reflect B2 header & role-switch standards]
    └── architecture/
        ├── architecture_system_context.md                  [MODIFY: 21 migrations & Wave 007 metrics]
        ├── architecture_container_and_component.md         [MODIFY: 21 migrations, monthlyIncome, B7 flow]
        ├── architecture_deployment.md                      [MODIFY: 21 migrations & test-suite counts]
        ├── x1_shared_database_schema.md                    [MODIFY: preferred_tutor_profile_id, index, Migration #21]
        ├── x2_rls_access_control_audit.md                  [MODIFY: Migration #21 guard & viewer-state isolation]
        └── changes-architecture-x1-x2-pa5.md               [MODIFY: PA4->PA5 delta]
docs/images/
├── tuition_request_search/*.png                            [RECAPTURE: affected B1/B3–B7 screens]
└── shared-ui-ux/*.png                                      [RECAPTURE: affected B2 header/nav screens]
```

---

## Implementation Workstreams (for `/speckit-tasks`)

1. **Phase 1 — Setup & Foundational DB / Shared Types (Migration `#21`)**: Create `20261210120000_add_preferred_tutor_nomination.sql`, update `migrations/README.md`, add `pa5_migration_21.test.mjs` & extend `rls_x2_audit.test.mjs`, update backend/frontend shared DTO types and `supabase_proxy.py` error translations.
2. **Phase 2 — US2 (B7 Full-Stack Preferred Tutor Nomination & Direct Invitation)**: Implement Backend APIs (`tuition_requests.py`, `candidate_queue.py`, `classes.py`, `notifications.py`, `class_match_notifications.py`, router) + Backend unit tests, followed by Frontend B7 integration (`PublicTutorDetail.tsx`, `TuitionRequestWizard.tsx`, `MyRequestsList.tsx`, `PublicClassDetail.tsx`, `AdminCandidateSelectionPortal.tsx`, `CandidateQueueView.tsx`).
3. **Phase 3 — US1 & US3 (B1 Homepage 30/70 & Admin Banner + B2 Header Navigation & Role Switch)**: Implement `navigation.ts`, `Header.tsx`, `PublicTutorDirectory.tsx`, `PublicTutorDetail.tsx` (`returnTo` to `/`), `HomeMarketplace.tsx` (30/70, Trust Bar copy update, Admin landing, auth gate) + `Header.test.tsx`, `HomePage.test.tsx`, `PublicTutorSearch.test.tsx`.
4. **Phase 4 — US4 (B3 Tutor Home Search & Four-Week Estimates)**: Implement `monthlyIncome.ts`, update `PublicClassBoard.tsx`, `app/classes/page.tsx`, `HomeMarketplace.tsx` (Tutor mode), `MyApplicationsList.tsx` (`/classes`, preserving recovery) + unit & component tests.
5. **Phase 5 — US5 (B4 15-Minute Bidirectional Time Picker & Same-Day Validation)**: Update `formatters.ts`, `TimePicker24h.tsx`, `TuitionRequestWizard.tsx` + `tuitionValidation.test.mts` & `RequestWizard.test.tsx`.
6. **Phase 6 — US6 (B5 Class Detail Schedule Deduplication & B6 My Requests 4-Tab Filter)**: Update `PublicClassDetail.tsx` (remove duplicate summary, Fixed vs Flexible headings, `/classes`, preserving simplified apply modal) and `MyRequestsList.tsx` (4 tabs + `in_trial` fallback label) + tests.
7. **Phase 7 — Docs, Policy Catalogue, Prototypes, Screenshots & PA5 Changelogs**: Sync all official `docs/` specs, C4 + `x1` + `x2`, `project_plan.md`, both `learner-public-policy-catalogue.md` files (SHA-256 identical), update both HTML prototypes, recapture affected PNGs, and update `*-pa5.md` changelogs against `Submission/PA4-Group10_WINRAR/`.
8. **Phase 8 — Final Verification Gates & Multi-Viewport Browser QA**: Execute PGlite (`1`–`22`), Backend `unittest`, Frontend `tsc` / `eslint` / Vitest / `test:unit` / `scripts/*.test.mjs` / `next build`, browser verification (`verify-home-role-layout.mjs`, `verify-home-integration.mjs`, `verify-pa5-dev-overlay.mjs` across `390/768/1024/1280/1440 px`), doc hygiene check (zero SHAs/PRs/branch names), and Graphify update.
**Earlier presentation.** 9. **Phase 13 — Global Compact UI, 2×3 Featured Sidebar & Scannable Cards (`D1`–`D6`, Frontend & Docs Only)**: Zero database or backend mutations. Tighten global desktop density (`globals.css`, `layout.tsx`, `Header.tsx`), remove narrow internal `max-w-*` text clamps and slim Hero/Trust Bar (`HomeMarketplace.tsx`), convert Featured Tutors to a sticky left `2×3` avatar-only sidebar (`HomeMarketplace.tsx`), redesign Class Board cards (`PublicClassBoard.tsx`) and Tutor Directory cards (`PublicTutorDirectory.tsx`) into high-density scannable cards, bring all secondary list/form/detail/admin routes (`MyRequestsList`, `MyApplicationsList`, `AdminCandidateSelectionPortal`, `bookings/*`, `transactions/*`, `support/*`, `PublicClassDetail`, `PublicTutorDetail`, `CandidateQueueView`, `TuitionRequestWizard`, `TutorRegistrationWizard`, `TutorProfileWorkspace`, `TutorScheduleCalendar`, `VerificationStatusView`, `AdminVerificationPortal`, `AdminDisputeDetail`, `account/settings`, `tutor/ai-cv`) onto the same compact rhythm with 2-column desktop layouts, run automated laptop (`1,280 × 720`) + desktop (`1,440 × 900`) screenshot inspection & Visual Review Gate, sync `shared-ui-ux-guidelines.md`, `tuition_request_search_specifications.md`, changelogs, and both HTML prototypes + PNGs.
10. **Phase 15 — Full-Bleed Header & Tall Hero, Centered `1,200 px` Content Shell, Trust Bar Removal & Header Navigation (`E1`–`E3`, Frontend & Docs Only)**: Zero database or backend mutations. Keep global Header (`.header-row`, `.header-feedback`) full viewport width, add a route-aware `<MainShell>` in `layout.tsx` centering all subpages and homepage body content inside `max-w-[1200px] mx-auto px-4 md:px-6` (and `.form-shell` `max-width: 720px`) while rendering ONLY the homepage yellow Hero banner (`HomeMarketplace.tsx` for Guest/Learner, Tutor, Admin, Loading) full-bleed (`100%` viewport width) at original tall proportions (`h1` `56 px`, 2 stacked lines, zero orphan wrap); remove the 4-card Trust Bar and `[ Tìm gia sư | Bảng tin lớp ]` homepage tab switcher from `HomeMarketplace.tsx`; promote `Tìm gia sư` (`/tutors`) and `Bảng tin lớp` (`/classes`) to Guest (`3` items) and Learner (`5` items) Header navigation (`navigation.ts`, keeping `/messages` hidden); adapt embedded `PublicTutorDirectory` grid breakpoints inside the `1,200 px` column (`3`-col filters, `2`-col embedded cards, `3`-col standalone `/tutors` cards); update unit/component/Playwright suites, execute Live Visual Review Gate, sync docs/prototypes/PNGs, and run `/speckit-converge` to `0` findings.
11. **Phase 16 — Final UI Streamlining: 4-Week Class Tuition, "Lịch sắp xếp", Tutor Profile Cleanup, Flush Homepage Search & Featured CTA Removal (`F1`–`F6`, Frontend & Docs Only)**: Zero database or backend mutations. Remove the **Tháng dự kiến** month picker and monthly-income disclaimer banner from `PublicClassBoard.tsx` (on Tutor home and `/classes`), compute monthly tuition uniformly via 4-week equivalent (`sessions_per_week × 4` via `calculateFourWeekMonthlyTuition` in `monthlyIncome.ts`) displayed as **`Học phí: X ₫/tháng (Y ₫/buổi)`**, relabel flexible schedule cards & filter option to **`Lịch sắp xếp`** (keeping fixed as **`Lịch cố định`**), remove **`Cập nhật giấy tờ xác minh`** and **`Đang công khai trên danh sách`** from `TutorProfileWorkspace.tsx`, remove the embedded `"Tìm kiếm gia sư đầy đủ"` / subtitle / count header block from `PublicTutorDirectory.tsx` so the homepage search panel aligns flush with the left `★ Gia sư tiêu biểu` sidebar, remove the non-navigating **`→ Xem tất cả`** footer button (and unused `handleViewAllTutors` / `ArrowRight`) from `★ Gia sư tiêu biểu` in `HomeMarketplace.tsx` so the sidebar strictly displays up to 6 featured tutor portraits, update tests + docs + tuition prototype/PNGs, run Live Visual Review Gate, and verify `/speckit-converge` = `0` findings.

---

## Complexity Tracking

No Constitution violations or architectural exceptions are required. All changes remain strictly within existing monorepo layers with zero new runtime dependencies and a single minimal forward-only migration (`#21`).

## Current presentation rules

After authentication resolves, guests and learners see the illustrated desk hero and a single scrolling directory. On desktop, a 240 px rail of up to six portraits stays beside the six filters and two-column results as the page scrolls. Short screens use normal page scrolling. On narrow screens, the portraits wrap below the filters. Each link shows the entire 3:4 registration portrait or framed initials and exposes the tutor name. Featured portraits load independently of the filtered result count. Tutor mode displays class cards directly below the raised panel. Changing any of the five class filters updates the cards on `/` immediately. The **Bảng tin lớp** heading belongs only on `/classes`, reached from the header. Admin sees the banner without public listing requests.

Tutor home and `/classes` share five filters: subject, grade, area, schedule and **Học phí/buổi**. Below 640 px, **Bộ lọc khác** reveals the last three controls and counts their active values even when collapsed. Price ranges apply to session rates only. The monthly estimate covers four weeks before fees. Legacy hourly rates keep their unit and use session duration. Loading and failures never imply zero classes.
