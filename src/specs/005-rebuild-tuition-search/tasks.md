# Tasks: Rebuild Tuition Request & Tutor Search
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Date:** 2026-11-28 | **Branch:** `codex/tuition-speckit-rebuild`

**Input:** [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md), [data-model.md](data-model.md), [API contract](contracts/api.md), [UI/integration contract](contracts/ui-and-integrations.md), [quickstart](quickstart.md).

**Prerequisites:** Existing combined frontend/backend baseline `4993cd2`; preserve working authentication, atomic publication and X1/X2 constraints. Tests are included because FR-040 and the seven acceptance journeys explicitly require them. Write new behavioral tests first and establish the expected baseline failure before changing behavior; existing passing regressions remain protected.

**Organization:** All seven stories have P1 priority. US4 precedes US3 because regular schedule validation/tuition feeds publication. No implementation task is completed merely by generating this document. Every checkbox starts unchecked; no package installation, migration application, real writes, deployment or push occurs during Tasks generation.

## Format: `[ID] [P?] [Story] Description`
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Delivery reporting now follows [milestones.md](milestones.md) at Anh Võ's request (2026-11-29). Keep these66 tasks for internal traceability; work through integrated review/persistence/live acceptance/delivery milestones without requiring a new "continue" after small task batches. Milestone status never substitutes for task evidence or removes an unmet requirement.

`[P]` denotes independent files within the stated phase after its prerequisites, not permission to run dependent mutations concurrently. Story labels map exactly to the specification. Source paths below are relative to the repository's `src/`; `specs/005-rebuild-tuition-search/` is also under `src/`. New filenames are planned targets, not claims that files already exist. Reserve final additive migration timestamps against the latest migration list before implementation; do not edit applied X1/X2 migrations.

## Phase 1: Setup
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Purpose:** Establish a reproducible local baseline and evidence locations without disturbing the user's preview worktrees.

- [ ] T001 Record actual branch/commit, runtime versions, lockfile and migration baseline, plus existing test/build outcomes in `specs/005-rebuild-tuition-search/evidence/baseline.md`; configure ignored local environments from `backend/.env.example` and `frontend/.env.example` only when absent, and never copy secrets into evidence.
- [X] T002 [P] Create the US/FR/SC evidence matrix and fixture/live labeling convention in `specs/005-rebuild-tuition-search/evidence/acceptance.md`, including redaction, screenshot route/viewport/state and unresolved owning-source status.
- [X] T003 [P] Map each prototype composition and shared-token requirement to the current route/component in `specs/005-rebuild-tuition-search/evidence/layout-map.md`, including all three form steps and the no-trial-slot exception; reference the prototype instead of importing its demo data.

## Phase 2: Foundational Boundaries
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Purpose:** Shared protection, presentation and test infrastructure used by every story. Reuse working infrastructure; do not rebuild Auth or introduce a second shell.

- [X] T004 Add shared behavioral regressions in `backend/tests/test_tuition_boundaries.py` for direct wrong-owner/mode/verification calls, public/private field exclusion, safe401/403/404/409/422/503 semantics and existing publication-route compatibility.
- [X] T005 Add shared UI panels, cards, feedback and confirmation primitives in `frontend/src/components/requests/presentation.tsx` and `frontend/src/components/requests/tuition.css`, consuming existing root tokens and Bridge Sans400/700; preserve 1200px outer/720px form limits, 44px targets and14px status text without another Header/main/footer.
- [X] T006 Harden/reuse private transport and session cancellation in `frontend/src/components/requests/shared.tsx` and `frontend/src/lib/tuition.ts`: withhold stale private state after account/mode changes, ignore late replies, distinguish definitive rejection from uncertain write outcome, accept safe legacy string/new structured errors and never blind-retry writes.
- [X] T007 Enforce explicit public projections, caller JWT/RLS and no-store protected responses in `backend/routers/requests.py`, `backend/routers/tutors.py` and `backend/services/tuition.py`; preserve owner-only business actions even for Admin, redact raw upstream errors and avoid logging drafts/tokens.
- [X] T008 Define isolated test-account/source setup and opt-in live-run safeguards in `backend/tests/integration/README.md` and `frontend/scripts/tuition-live-support.mjs`; record required approved fixtures and cleanup ownership, never default to the shared development dataset or confuse mock Auth with a real session.

**Checkpoint:** T004-T008 pass their relevant baseline checks. External source approval is tracked per affected story, not treated as supplied by the shared foundation.

## Phase 3: US1 - Find a Suitable Verified Tutor (P1, Discovery MVP)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Goal:** Prototype search composition backed by correct server-side discovery and approved public sources.

**Independent Test:** Search seeded approved/hidden profiles without creating a request. Verify combined filters, rating/price order, all budget boundaries, count/page and return context.

### Tests first

- [X] T009 [P] [US1] Add search contract tests in `backend/tests/test_tutor_search.py` for approved-only visibility, exact grade/institution filtering, null prices/ratings last, stable profile-UUID ties, limit<=10 and all six exact Decimal budget bands before pagination/count, including intersection with legacy hourly bounds.
- [X] T010 [P] [US1] Add fixture browser assertions in `frontend/scripts/test-tuition-search-browser.mjs` for the title/filter/chip/count/sort/three-column-card composition, URL restoration, delayed-response cancellation, empty/error states and profile return scroll; label screenshots fixture-only.

### Implementation

- [ ] T011 [US1] Prepare and record owner-reviewed public gender/reputation projection agreement in `specs/005-rebuild-tuition-search/contracts/public-discovery-source.md`; proposed gender vocabulary is `male`, `female`, `other`, `prefer_not_to_say`, plus null, published only through the approved Tutor process; require verified-review eligibility/moderation source from UC-23 and never extract private application fields as a fallback.
- [ ] T012 [US1] Implement the agreed additive public projection/index adapter in `supabase/migrations/20261128100000_extend_public_tutor_discovery.sql` after T011 source/owner agreement; preserve hidden-profile exclusion, nullable rating/rate and private credential isolation, and record a dependency rather than inventing a review table outside the owning module if that source has not landed.
- [ ] T013 [US1] Extend `backend/routers/tutors.py` with real rating-default search, approved gender and budget_tier while retaining name/price orders and old hourly filters; compare rate*8 against <1m, [1m,2m], (2m,3m], (3m,4m], (4m,5m], >5m exactly, exclude null price under budget, and compute filters/order/count before page slicing.
- [ ] T014 [US1] Update typed search transport/filter parsing in `frontend/src/lib/tuition.ts` for approved source fields, six labeled eight-hours/month tiers, exact grade choices and stable page resets; never describe comparison budget as actual tuition/commission.
- [X] T015 [US1] Recompose search in `frontend/src/components/requests/TutorViews.tsx` and `frontend/src/app/tutors/page.tsx` using shared panels/cards, filters/chips/clear/count/sort/pagination, route-preserved criteria and profile-UUID links; retain shared shell/navigation ownership.
- [ ] T016 [US1] Run approved-source integration checks and record real filtered results/counts, hidden-profile rejection and missing-value behavior in `specs/005-rebuild-tuition-search/evidence/us1.md`; leave FR-009/012 delivery visibly incomplete if the real reputation source is unavailable.

**Checkpoint:** US1 is an MVP only after T011-T016 have real source evidence. Visual fixtures can be demonstrated earlier but are not a completed discovery feature.

## Phase 4: US2 - Inspect a Public Tutor Profile (P1)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Goal:** Public profile layout and verified reviews with consistent profile identity and no credential leakage.

**Independent Test:** Open a known profile directly and from a seeded search/queue; hidden/missing profile404, review absence honest, protected CTA preserves context.

### Tests first

- [ ] T017 [P] [US2] Add profile/review contract tests in `backend/tests/test_tutor_profiles.py` for profile-vs-account UUID, hidden profile404, public-only review fields, empty published reviews, page default10/max20 and accurate total.
- [X] T018 [P] [US2] Add profile browser states in `frontend/scripts/test-tuition-profile-browser.mjs` covering intro/sidebar/qualification/review composition, missing avatar/rate, return context, Guest sign-in modal and focus restoration.

### Implementation

- [ ] T019 [US2] Add the read-only public review adapter and typed response in `backend/routers/tutors.py`, using T011/T012 approved source with profile UUID, nullable rating, integer review_count and public review UUID/label/score/text/date; do not add review-write or verification authority.
- [ ] T020 [US2] Build the profile intro/information sidebar and verified review list in `frontend/src/components/requests/TutorViews.tsx`, including honest unavailable/empty states and the safe protected request CTA; no trial booking action or credential images.
- [X] T021 [US2] Wire `frontend/src/app/tutors/[id]/page.tsx` to the profile-UUID API contract and shared return context; keep account lookup compatibility separate and prevent account/profile ID substitution from queue links.
- [ ] T022 [US2] Record real public-source reads and denied hidden-profile/credential cases in `specs/005-rebuild-tuition-search/evidence/us2.md`, distinguishing fixture screenshots from live review evidence.

## Phase 5: US4 - Official Fixed/Flexible Schedules and Tuition (P1)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Goal:** Reusable official schedule editing and authoritative tuition rules before finalizing publication. No trial availability or appointment is collected.

**Independent Test:** Exercise schedule components and schemas with request fixtures; one weekday passes, empty completed schedule fails, fixed unequal lengths and flexible capacity yield exact four-week tuition.

### Tests first

- [X] T023 [P] [US4] Add schedule/tuition tests in `backend/tests/test_tuition_schedules.py` for one-to-seven distinct weekdays, no overlap/overnight, HH:mm precision, fixed one-to-seven ranges, flexible up to100 ranges and one-to-seven intended lessons, plus exact hourly/session estimates and unavailable legacy duration.
- [X] T024 [P] [US4] Add client schedule parity tests in `frontend/scripts/test-tuition-schedule.test.mjs` for same-day multiple non-overlapping ranges, unequal fixed lengths, insufficient flexible capacity, empty numeric input and absence of trial-slot fields/actions.

### Implementation

- [X] T025 [US4] Align validation/estimate code in `backend/schemas/requests.py` and `backend/services/tuition.py` with the confirmed one-day minimum, positive 1-1440-minute duration, fixed derived frequency/duration and flexible intended frequency/duration; preserve existing SQL enforcement and add a reviewed additive correction only if parity tests expose a real database gap.
- [X] T026 [US4] Update canonical client validation and tuition basis in `frontend/src/lib/tuition.ts`: session price*intended sessions*4, fixed hourly price*sum weekly minutes/60*4, flexible hourly price*intended sessions*minutes/60*4; do not bill all flexible window hours or guess incomplete legacy duration.
- [X] T027 [US4] Implement controlled fixed/flexible schedule input and summary in `frontend/src/components/requests/ScheduleEditor.tsx`, using prototype scheduleMarkup layout, visible one-day guidance, range errors and preserved mode values; no learner trial dates, trial-slot selection or calendar writes.
- [ ] T028 [US4] Verify client/API/actual persistence parity for the schedule matrix and record results in `specs/005-rebuild-tuition-search/evidence/us4.md`; regular schedule insertion must not create a trial, calendar event, contact release or assignment.

## Phase 6: US3 - Prepare, Recover and Publish a Request (P1)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Goal:** Three-step form and private durable drafts with atomic publication and safe unknown-result recovery. Uses US4's completed schedule component/rules.

**Independent Test:** Owner saves progress and recovers it in another browser; another Learner cannot read it. Publish/replay survives reload with one request and a non-resumable published draft.

### Tests first

- [ ] T029 [P] [US3] Add draft API/CAS/publication tests in `backend/tests/test_tuition_drafts.py` for partial saved versus publish-ready, stale revision409, same-mutation replay/changed-body rejection, owner/mode/RLS, published/discarded recovery and atomic rollback/replay.
- [ ] T030 [P] [US3] Add form fixture states in `frontend/scripts/test-tuition-draft-browser.mjs` for three-step progression/back, incomplete/saving/saved/failure/conflict/uncertain/reconciled states, public/private review labels, focus-linked errors and no automatic publication after sign-in.

### Implementation

- [ ] T031 [US3] Finalize the proposed private draft/CAS/publication contract with shared schema owners in `specs/005-rebuild-tuition-search/contracts/api.md` and `specs/005-rebuild-tuition-search/data-model.md`; record actual review/version status, including immutable owner/ID/publication_key, no silent retention expiry and the partial-draft validation boundary.
- [ ] T032 [US3] Add reviewed draft table/RLS/RPC migration in `supabase/migrations/20261128101000_add_tuition_request_drafts.sql`: “Client-generated UUID PK, stable across retries”, “Positive bigint; create expects revision 0, first saved revision 1”, “Integer, initially 1”, “Integer 1..3”, private allowlisted payload “Bounded request size 64 KiB”, mutation UUID, immutable owner-scoped publication UUID, state `editing`/`published`/`discarded`, nullable published-request FK and server timestamps; apply owner Learner Mode RLS and one-row-lock CAS for save/discard/publish, calling existing atomic publication and associating request in the same transaction.
- [X] T033 [US3] Define partial-save/full-publication models in `backend/schemas/drafts.py` and align `backend/schemas/requests.py` with existing title5-200, subject2-100, <=20 distinct additional subjects, text/location<=1000, positive price/unit and online removal of four address fields; reject unknown/trial fields and public text contact/private-address leakage without treating an unfinished stage as publish-ready.
- [ ] T034 [US3] Implement caller-authorized draft list/detail/save/discard/publish services and endpoints in `backend/services/drafts.py`, `backend/routers/drafts.py` and `backend/main.py`; list editing summaries limit<=50/no private payload, detail owner-only/no-store, preserve immutable publication key and original authoritative result on replay, and keep existing POST publication compatible.
- [ ] T035 [US3] Add draft revision/mutation transport and reconciliation in `frontend/src/lib/tuition.ts` and `frontend/src/components/requests/useTuitionDraft.ts`; distinguish confirmed saved snapshot from local edits, recover by draft UUID/key, never label newer edits published, and never generate a new key while a prior write outcome is uncertain.
- [ ] T036 [US3] Rebuild `frontend/src/components/requests/TuitionRequestForm.tsx` as details -> official ScheduleEditor -> review, max720px, single final publish, linked errors and discard/exit confirmation; support restored controlled values and online normalization, without overwriting confirmed saved progress or exposing private fields publicly.
- [ ] T037 [US3] Integrate create alias and owner draft/resume/detail cards in `frontend/src/app/requests/new/page.tsx`, `frontend/src/app/requests/create/page.tsx` and `frontend/src/components/requests/RequestViews.tsx`; published/discarded recovery references must not appear as resumable editing drafts.
- [ ] T038 [US3] Run isolated real-RLS two-browser draft recovery and simultaneous save/publish/discard/lost-response tests in `backend/tests/integration/test_tuition_draft_persistence.py` and `frontend/scripts/test-tuition-draft-live.mjs`; record row counts, both participant views and original payload evidence in `specs/005-rebuild-tuition-search/evidence/us3.md`.

## Phase 7: US5 - Browse Classes and Apply Once (P1)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Goal:** Complete public board/detail composition and confirmed Tutor applications with real persistence.

**Independent Test:** Use a seeded published request, approved Tutor and wrong-mode/unverified accounts; a confirmed application creates one logical pair and survives reload.

### Tests first

- [X] T039 [P] [US5] Add board/detail/application regressions in `backend/tests/test_tuition_board.py` for full public fields, primary/additional-subject filters, review/status visibility, public privacy, unique Tutor/request pair even after withdrawal and direct eligibility denial.
- [ ] T040 [P] [US5] Add board/detail/application confirmation and unknown-response browser cases in `frontend/scripts/test-tuition-board-browser.mjs`, including Guest modal, wrong-mode/unverified recovery, all public schedule/context fields and distinct loading/empty/error/success.

### Implementation

- [ ] T041 [US5] Complete public board/detail projections and filters in `backend/routers/requests.py` and `backend/services/tuition.py`; preserve X2 legacy review exclusions, available/in-trial visibility and non-applicable in-trial state, original price/unit and nullable monthly estimate without private addresses/owner keys.
- [X] T042 [US5] Recompose board filters/cards and public detail/application columns in `frontend/src/components/requests/RequestViews.tsx`, reusing schedule summaries and full public context, optional fallbacks, chips/clear and preserved list return context.
- [X] T043 [US5] Implement explicit application confirmation, optional positive proposal/unit and non-contact note in `frontend/src/components/requests/RequestViews.tsx` and `frontend/src/lib/tuition.ts`; use recorded pair/history for uncertain-result reconciliation, existing duplicates and declined eligibility rather than blind resubmission.
- [X] T044 [US5] Wire public board/detail routes in `frontend/src/app/classes/page.tsx` and `frontend/src/app/classes/[id]/page.tsx`, with shared sign-in/mode guard and no owner-only controls or trial booking.
- [ ] T045 [US5] Run actual caller-RLS duplicate/concurrent/lost-response application cases and record confirmed row count, public privacy and Tutor reload in `backend/tests/integration/test_tuition_applications.py` and `specs/005-rebuild-tuition-search/evidence/us5.md`.

## Phase 8: US6 - Select One Candidate and Retain Reserves (P1)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Goal:** Prototype candidate rows and whole-request selection eligibility, with truthful external outcome/event boundaries.

**Independent Test:** Seed owned requests/candidates, including selected candidate on another page; race two selections, verify one active choice and reserves retained during externally recorded trial.

### Tests first

- [X] T046 [P] [US6] Add queue/context/selection/closure tests in `backend/tests/test_tuition_queue.py` for owner-only access, cross-page active selection, request-wide eligibility, concurrent one-active invariant, closure reason and authoritative external trial/assignment/reopening boundaries.
- [ ] T047 [P] [US6] Add candidate-row/status/confirmation/browser recovery coverage in `frontend/scripts/test-tuition-queue-browser.mjs` for stale409 refresh, pending reserves, ordinary closure versus assigned elsewhere and profile-UUID return links; verify returning from candidate details restores the owner request, queue filters/page and scroll position, including a selected candidate on another page.

### Implementation

- [X] T048 [US6] Add owner selection-context endpoint and batch candidate public metadata in `backend/routers/requests.py` and `backend/services/tuition.py`; return request state/active_application_id/can_select/reason for the whole request, preserve existing paged list shape and authoritative locking RPC.
- [X] T049 [US6] Recompose queue rows and owner selection/closure feedback in `frontend/src/components/requests/RequestViews.tsx` with approved name/avatar/qualification/rate/proposal/note, shared dialogs, cross-page context refresh and account-scoped queue filter/page/scroll restoration after candidate-profile navigation; no local Assigned/trial/payment mutation.
- [X] T050 [US6] Record versioned notification handoff agreement and legacy event interpretation in `specs/005-rebuild-tuition-search/contracts/notification-handoff.md`: original budget unit price is not monthly tuition; financial owner supplies plan/fee/deadline, selection/closure/assignment target appropriate recipients, and delivery failure must not replay a committed business action.
- [ ] T051 [US6] Implement agreed additive event enrichment only where needed in `supabase/migrations/20261128102000_enrich_tuition_selection_events.sql` and `backend/services/tuition.py`, preserving old payload semantics and transaction/event identity; coordinate with notification owner, do not implement email sender or infer delivered status from an event row.
- [ ] T052 [US6] Run actual competing-selection/closure/reserve tests in `backend/tests/integration/test_tuition_selection.py` and record committed winner, reserve outcomes and owning notification delivery evidence separately in `specs/005-rebuild-tuition-search/evidence/us6.md`; no simulated external outcome counts as a real owning workflow run.

## Phase 9: US7 - Track and Withdraw My Applications (P1)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Goal:** Useful private application history, accurate parent outcomes, eligible withdrawal and honest reporting/payment entries.

**Independent Test:** Seed all relevant application/parent outcomes and compare two Tutor identities; only eligible pending records withdraw, and ordinary closure is never labeled assigned elsewhere without assignment evidence.

### Tests first

- [X] T053 [P] [US7] Add history/outcome/withdrawal authorization tests in `backend/tests/test_tuition_history.py` for batched parent summaries, retained public-only detail, unavailable inconsistent evidence, pending-only withdrawal, pair uniqueness after withdrawal and another Tutor's404/denial.
- [ ] T054 [P] [US7] Add history card/detail browser tests in `frontend/scripts/test-tuition-history-browser.mjs` for named classes, all outcome labels, confirmation/reconciliation, account switching and selected-only reporting/payment entries with correct unavailable explanations.

### Implementation

- [X] T055 [US7] Extend own application schemas/read models in `backend/schemas/requests.py` and `backend/routers/requests.py` with authoritative parent request_status and outcome `waiting`/`selected`/`withdrawn`/`recruitment_closed`/`assigned_to_you`/`assigned_elsewhere`/`trial`; use batch reads, preserve historical trial_scheduled compatibility and reject client-forged trial/assignment transitions.
- [X] T056 [US7] Recompose own history and retained details in `frontend/src/components/requests/RequestViews.tsx`, `frontend/src/app/applications/page.tsx` and `frontend/src/app/applications/[id]/page.tsx`; implement eligible withdrawal confirmation, recorded result refresh and safe unknown-result reconciliation with no private contact leakage.
- [X] T057 [US7] Implement selected-only integration entries via `frontend/src/components/requests/integrationLinks.ts` and `frontend/src/components/requests/RequestViews.tsx`, recording actual authorized owning routes and ID semantics in `specs/005-rebuild-tuition-search/contracts/ui-and-integrations.md`; until supplied, disable with explanation beside View Class, never invent routes or claim full handoff completion.
- [ ] T058 [US7] Verify real own/other-Tutor history, withdrawal persistence and available owning handoffs in `frontend/scripts/test-tuition-history-live.mjs`; record fixture versus live/external-dependent results in `specs/005-rebuild-tuition-search/evidence/us7.md`.

## Phase 10: Polish and Cross-Cutting Evidence
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Purpose:** Close integration, visual, privacy and performance gaps across all seven stories; do not replace missing delivery evidence with checked mock tests.

- [X] T059 Audit nested-route active matching and shared Guest/mode/session return behavior in `frontend/src/components/navigation/navigation.ts`, `frontend/src/components/requests/shared.tsx` and `frontend/src/components/auth/SignInRequired.tsx`; make only necessary shared fixes and preserve other modules' route ownership.
- [X] T060 Complete 390/768/1024/1440px and200% text layout/font/keyboard/focus checks in `frontend/scripts/test-tuition-layout-browser.mjs`, capture the contract screenshot-state matrix, and index redacted prototype-versus-rebuild/fixture-versus-live evidence in `specs/005-rebuild-tuition-search/evidence/layout-map.md`.
- [ ] T061 Run real PostgREST/RLS privacy and direct-route regression suite with owner/other Learner, approved/unverified/suspended Tutor, Admin and Guest in `backend/tests/integration/test_tuition_access.py`; inspect nested response fields and direct storage access, preserve keys/credentials out of logs and record outcomes in `specs/005-rebuild-tuition-search/evidence/security.md`.
- [ ] T062 Add and run a bounded reproducible performance/concurrency runner in `frontend/scripts/test-tuition-performance.mjs` against isolated approved1000-profile data; record runtime/network/seed and >=95% search<=2s/page<=3s results plus separate100-concurrent-user outcomes in `specs/005-rebuild-tuition-search/evidence/performance.md`.
- [ ] T063 Run existing backend unittest, Node tuition tests, relevant new fixture/live checks and production build per `specs/005-rebuild-tuition-search/quickstart.md`; fix actual failures, record passed/failed/skipped with commit/schema versions in `specs/005-rebuild-tuition-search/evidence/acceptance.md`, and do not repeat broad checks without a change/failure reason.
- [ ] T064 Reconcile G01-G10 and all FR/SC outcomes against actual artifacts in `specs/005-rebuild-tuition-search/current-contracts-and-gaps.md` and `specs/005-rebuild-tuition-search/evidence/acceptance.md`; keep unavailable reviews, unapproved schemas, disabled integrations and undelivered notifications visible as incomplete rather than silently deferring scope.
- [X] T065 Prepare the shared-document reconciliation proposal for the one-day official schedule/private trial-coordination decisions in `specs/005-rebuild-tuition-search/evidence/governance-alignment.md`, linking constitution II/V and the current Vision; do not assert team ratification or edit unrelated financial/contact policies, and route any formal shared-document amendment through its required review.
- [ ] T066 Update implementation/run documentation in `backend/README.md`, `frontend/README.md` and `specs/005-rebuild-tuition-search/quickstart.md` to the actual shipped routes/scripts/migrations; record peer-review/merge and remaining delivery status in `specs/005-rebuild-tuition-search/evidence/acceptance.md` without marking deployment, merge or Notion completion unless observed and authorized.

## Dependencies and Execution Order
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Setup T001-T003 -> foundation T004-T008 -> story work. Tests marked[P] can run as independent authoring work within a story after its prerequisites. Implementation changes/tests sharing files must serialize, including `tuition.ts`, `RequestViews.tsx`, `TutorViews.tsx`, `routers/requests.py` and migrations touching shared projections. Test authoring can precede owning-source delivery, but live acceptance cannot.

```mermaid
flowchart TD
  A[Setup] --> B[Foundation]
  B --> U1[US1 search]
  U1 --> U2[US2 profile]
  B --> U4[US4 official schedule]
  U4 --> U3[US3 draft and publication]
  B --> U5[US5 board and application]
  U5 --> U6[US6 selection]
  U5 --> U7[US7 history]
  U2 --> F[Integrated evidence and delivery]
  U3 --> F
  U6 --> F
  U7 --> F
```

US2 consumes US1's approved public sources/identity contract. US3 consumes US4; its draft tests/schema preparation may begin earlier but final form/publication acceptance follows US4. US5-US7 can be independently tested with seeded authoritative requests/applications rather than waiting on the creation UI. US6 and US7 integration require agreed status/outcome semantics; test fixtures do not grant financial or trial transition authority.

Owner gates: T012/T013/T019 depend on T011 source agreement and actual supplied public sources; T032-T034 depend on T031 shared draft review; T051 depends on T050 event agreement. T057 can implement honest disabled entries immediately after its story prerequisites; enabled/live acceptance waits for real routes. These gates do not block unrelated schedule/layout work. No task authorizes messaging teammates, applying shared live migrations or merging a PR during generation.

## Parallel Examples by Story
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Story | Independent work after prerequisites | Integration boundary |
| --- | --- | --- |
| US1 | T009 backend contract tests and T010 browser fixture tests | T013/T014/T015 serialize API/type/view integration after public-source gate. |
| US2 | T017 profile contract tests and T018 browser tests | T019-T021 share Tutor route/view files with US1; serialize those edits. |
| US4 | T023 server schedule tests and T024 client parity tests | T025/T026 establish common rules before T027/T028 acceptance. |
| US3 | T029 draft API tests and T030 form fixture tests | T032-T037 integrate reviewed data/API/editor; do not race schema/service mutations. |
| US5 | T039 board API tests and T040 browser cases | T041-T044 share request files; serialize with US3/US6/US7 edits. |
| US6 | T046 queue API tests and T047 browser cases | T048/T049 consume authoritative context; event implementation waits for T050. |
| US7 | T053 history API tests and T054 browser cases | T055-T057 share request files and require one agreed outcome/route contract. |

This describes future execution options; it does not dispatch parallel agents now.

## Implementation Strategy
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Suggested first demonstrable increment: foundation + US1 discovery, with approved real sources and its independent acceptance. If external review/reputation source is not ready, advance US4 schedule and US3 draft work while keeping discovery completion open; do not relabel a partial UI as the full MVP. Then add US2, board/application, owner selection and private history in the dependency order above. Validate each story at its checkpoint and preserve working prior stories; finish with integrated evidence across all seven.

Use small reviewable frontend/backend slices together under the combined feature branch; do not merge/rewrite the old backend PR or unfinished UI worktree as a shortcut. Generate a separate analysis/review before implementation if cross-document inconsistencies emerge. No scope reduction or new API behavior should be inferred from a missing owner source.

## Coverage and Completion Rules
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Scope | Tasks | Acceptance |
| --- | --- | --- |
| FR-001-007 | T002-T008, T010/T018/T030/T040/T047/T054, T059/T060 | SC-001/002/005 and navigation/feedback states |
| FR-008-012 | T009-T022 | US1/2, SC-001-003/005 |
| FR-013-021 and FR-031a | T023-T038 | US3/4, SC-004/006/007 |
| FR-022-028 | T039-T045, T053-T058 | US5/7, SC-001/004/005 |
| FR-029-035 | T046-T058 | US6/7, SC-004/008 |
| FR-036-039 | T004/T006/T007, each story's recovery tests, T038/T045/T052/T058/T061 | SC-004/005/007/008 |
| FR-040 | T001-T003, T016/T022/T028/T038/T045/T052/T058, T060-T066 | All SC-001-008 with source and fixture/live provenance |

Mark a task complete only with its observed artifact/check result; record blocked owning dependencies without checking the box. Repository DoD (peer review, merge, verified documentation and recorded team task completion) is separate from locally passing tests. None is asserted by this generated checklist. Extension hooks: `.specify/extensions.yml` is absent at generation, so no before/after Tasks hooks were dispatched.
