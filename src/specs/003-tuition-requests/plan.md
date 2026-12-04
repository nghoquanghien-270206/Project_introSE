# Implementation Plan: Tuition Request, Tutor Search & Class Applications

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**Specification:** [spec.md](spec.md)

## Summary

Maintain UC-12–UC-16: non-rate public tutor discovery, three-step tuition request creation, public class cards, applications, and candidate selection with reserve retention. Preserve the completed edited-draft/homepage/handoff corrections. Plan the new per-lesson publication and snapshot contract, with minimal duration-only adaptations to existing quote/plan/report consumers; shared authentication, financial policy and calendar ownership remain unchanged.

The correction protects same-tab header/logo/account/form links and browser Back/Forward. Cancel preserves URL, step, input and reconciliation state. Confirm discards the draft and continues the intended navigation once. Pristine forms and wizard step changes do not prompt. The local integration replaces placeholders with a conditional read-only transaction link and replaces homepage demo data with public API previews.

## Technical Context

- **Frontend:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS. Use the existing AuthContext, root layout, Header, PrivateArea, SignInRequired and Dialog. Keep one main landmark, Bridge Sans 400/700, and labels/actions/statuses at least 14 px.
- **Backend:** FastAPI with httpx and forwarded user JWTs. Public/private DTOs and RLS remain authoritative. No persistent draft or new authorization mechanism is introduced. Existing HTTP routes gain additive duration fields and one named compatibility RPC is planned; no new financial workflow.
- **Data:** Plan an additive flexible duration vector and engagement lesson-terms snapshot, preserving all existing columns, legacy units and four-week formulas. Per-session variable durations require a forward migration after migration 13; no runtime/migration edits are made in this design turn.
- **Verification:** unittest/mock transport, Vitest/RTL, validation tests, TypeScript, build, isolated local browser fixtures, and a separate live-acceptance tier. Browser-history acceptance uses the project's installed Edge/Chromium environment; other engines, real mobile browser prompts and unavailable browser capabilities are not claimed verified.
- **Scope footprint:** Wizard component and a Tuition-local leave-guard helper; existing unit/browser test files and feature documents. No unrelated Header, AuthContext, root-router or external module redesign. The new duration work additionally touches the explicitly audited surfaces below; it does not enlarge the history tracker or shared auth scope.

## Constitution Check

**Constitution alignment: verified against v1.1.0.** Local implementation is authorized; peer review, merge, board updates, document rendering and live acceptance remain separate DoD requirements.

| Principle | Check | Status |
| --- | --- | --- |
| I: separated tiers | UI owns transient draft/dialog state; backend and RLS own persisted data | Aligned |
| II and V: eligibility and scheduling | Admin approval isolates applicants; one-day official schedules and external trial coordination follow Vision; reserve closure remains Assigned-gated | Aligned |
| III: private data | No extra public fields, keys, cross-account drafts or contact release | Aligned |
| IV: financial consistency | Preserve per-session estimates, legacy units, commission/insurance and contact-release rules | Aligned within Tuition; downstream unchanged |
| VI: AI boundaries | No AI workflow changes | Aligned |
| VII: verification and review | New regressions must precede fix completion; approval and governance resolution are not inferred from local tests | Open until verified |

The former frequency/trial-slot conflicts are removed in the governing constitution. Do not edit shared governance in this feature. T009 is reclassified to per-lesson integrity, compatibility and live readiness; T049–T050 remain open.

## Phase 0: Research Decisions

See [research.md](research.md) for decisions and rejected alternatives. The earlier wizard correction addressed the gap between document beforeunload warnings and same-document Next Link/history exits; its local evidence and browser limits are retained.

1. Capture same-origin, same-tab anchor clicks while the active wizard draft is dirty, before Next's Link handling. Route form cancellation through the same coordinator. Ignore modified/non-primary clicks, downloads, new targets and same-document anchors.
2. Use one pending-intent state machine: idle, restoring-history, confirming, or allowing-once. Pending intent is either an href or a browser traversal target; store the initiating focus target. Dirty/auth/submission state must be read from current refs, avoiding stale closures.
3. Browser traversal cannot be canceled by preventDefault on popstate. The isolated browser proof establishes usable Navigation API entry keys/indexes and pre-commit cancellation in installed Edge. Cancel navigate traversals when possible and check defaultPrevented; confirm traverses to the saved key with a one-shot bypass. The post-traversal recovery adapter captures popstate, restores the original entry and delays confirmation until recovery completes; failed recovery stays blocked. Preserve history length and forward entries without sentinels or overwriting Next state. Genuine noncancelable browser-UI recovery is not covered by the local browser evidence; see research limits.
4. T052 is a mandatory browser-design proof before T053. It must cover missing/unusable entry metadata, failed restoration and rapid repeated traversal. If safe restoration cannot be demonstrated, report the unsupported case and return to planning; do not ship a partial browser-history guard or silently enlarge shared-root scope.
5. Keep native beforeunload for reload, tab close and cross-document navigation where the browser supports it. Do not promise custom text or guaranteed mobile prompts. These transitions differ from same-document Back/Forward.

## Phase 1: Data & Interaction Design

### Wizard-local state

The [data model](data-model.md) gains only transient navigation intent/state descriptions. No persisted domain entity changes. A single pending intent retains the destination/history entry and initiating element without copying private draft values to history, URLs or browser storage.

### Exit behavior

| Action | Guard behavior | Required result |
| --- | --- | --- |
| Dirty same-tab header/logo/account/form link | Prevent current Link navigation; show shared Dialog | Cancel retains URL, step and values; confirm clears draft and routes once to the original destination |
| Dirty same-document Back/Forward | Cancel before commit where supported; recovery adapter for post-traversal events | Tested Edge retains wizard on cancel, history length and forward stack; other engines and genuinely noncancelable traversal are unverified |
| Pristine exit or internal Next/Back step | No discard dialog | Normal navigation or step change |
| Modified click, new tab, download, same-page anchor | Preserve browser behavior | Current wizard data remains intact |
| Reload, tab close, cross-document exit | Native beforeunload where supported | Cancel retains document; proceeding clears in-memory draft |
| Successful publish or reconciliation finding existing record | Explicit one-shot bypass | Open recorded result without a discard prompt or duplicate publish |
| Publishing or outcome unknown | Do not resend or invent a result; keep native warning active | Cancel retains operation reference and reconciliation state; an intentional confirmed exit remains a discard, not a failed/successful publication |
| Sign-out, account replacement, expiry, or loss of Learner access | Immediately revoke pending intent and clean listeners/private state | Authentication revocation is never blocked; no previous-account draft/focus target is restored |

Role-mode changes that remove Learner access follow the authorization row; a navigation warning must not become an authorization barrier. Repeated clicks/traversals while restoring/confirming must resolve a single intent or safely remain at the original entry. Escape behaves as cancel and restores focus when its element is still connected.

### Existing feature architecture

- UC-12/UC-13 extend the existing tutor directory/detail with public-only non-rate filters, public approved gender, stable ordering, ten cards/page, URL/scroll preservation and honest empty reviews. Profile routes use profile_id; ownership uses account_id.
- UC-14 uses explicit per-session publication, independent fixed ranges or explicitly sized intended flexible lessons with exact contiguous packing, private-address separation and duplicate-safe publication reference. No trial-slot form or durable draft storage.
- UC-15 list/detail return all public class context and schedule ranges. Verified Tutor application preserves the target class unit and rejects duplicates, self-application and ineligible roles.
- UC-16 atomically selects one candidate, retains pending reserves, and reads external trial/assignment/contact-release state. Selection never performs payment, assignment or premature private-contact release.
- UC-15 My Applications retains badges/withdrawal and adds only the read-only engagement handoff specified below.

### Interfaces & document navigation

- [UI routes and states](contracts/frontend-routes-and-ui.md): guarded exits, read-only handoff and homepage visible states.
- [API contract](contracts/tuition-api.json): unchanged by the leave-guard correction.
- [Data model](data-model.md): persisted invariants plus transient guard state.
- [Quickstart](quickstart.md): reproducible local checks, browser regression matrix and separate live acceptance.
- [Prototype and images](../../../docs/analysis-and-design/tuition_request_search_specifications.md#4-desktop--mobile-ui-evidence): fixture illustrations, not live integration evidence.

## Verification & Task Order

Keep T001–T050 and their technical dependencies. Preserve verified wizard behavior; mark the narrow read-only handoff locally complete only after its regressions pass. Live and official DoD gates remain separate.

Correction order: T051 (unit regression) and T052 (browser-history design proof), then T053 (scoped guard), T054 (real App Router/header browser regressions), and T057 (validation/build). T055 retains missing-state safety regressions under the revised handoff; T056 covers documentation consistency; T058 covers native warning, keyboard and auth cleanup. See [tasks.md](tasks.md).

Required browser matrix: desktop/mobile navigation and account links, logo, form cancel, Back and Forward from a middle entry, cancel/confirm, unchanged history length, preserved future entry, rapid repeat, Escape/focus, pristine draft, step navigation, new-tab/hash behavior, publish/reconciliation, sign-out/account change/expiry. Run local fixtures without shared DB writes. Local browser success is distinct from Supabase live acceptance.

## Post-Design Gate & Complexity

The earlier navigation slice added no persisted data or shared workflow. The new duration slice requires the additive data contract below; no third-party routing library, shared authentication change or new financial workflow is introduced. Browser restoration complexity is constrained to a tested wizard-local adapter. The capability proof is required; the design does not label browser behavior verified before that test runs.

Constitution alignment is verified; local checks do not establish official DoD or live acceptance.

## PA4 Local Integration Slice

Offer one read-only “Xem kết nối lớp học” link to `/transactions/{engagementId}` only when the application is `selected`, `trial_scheduled` or `assigned`, has a nonblank server-returned engagement ID, and its server-returned engagement status is one of `selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`, `assigned`, `disputed`. Missing ID/status, `cancelled`, unknown status, or `pending`/`withdrawn`/`closed_unselected` applications receive no link. Application status or ID alone never establishes payment/report eligibility. Opening the link performs no financial, schedule, contact-release or engagement-creation mutation. The destination uses TutorAccessGuard and backend ownership/RLS and decides all available plan/payment/report actions.

The homepage uses bounded public API previews: `listPublicTutors({limit: 3, offset: 0})` and `fetchPublicClasses({page: 1, page_size: 3})`, rendering at most three of each public DTO. Cards link to `/tutors/[profile_id]` and `/classes/[id]`; applications occur only on class detail after its existing authorization/confirmation. Loading, empty, and independent error/retry states never substitute fixtures. Public browse remains available while authentication loads; protected CTAs wait for resolution. Guests use shared SignInRequired preserving `/tutor/profile` or `/requests/new`; authenticated users navigate to those routes with destination authorization. School and university students may apply; Admin approval precedes public profile/Tutor Mode. No local onboarding, rate field, synthetic people/reviews, Tutor prices or trial booking. Legacy `view=tutors/classes` navigates to the real board; `action=post-class/tutor-onboard` uses the same protected destinations and never submits; `action=apply-class` goes to `/classes`, ignoring old fake IDs. Retain warm yellow/blue styling, shared Header/layout/Auth/Dialog, one root main landmark, >=44px controls and >=14px actions/statuses.

Order: define contracts/tasks, add failing regressions, implement the two scoped UI corrections, then run targeted and complete local checks. No API, data framework, shared auth, calendar or financial workflow changes. Scope footprint additionally includes `app/page.tsx`, a small home component and `MyApplicationsList.tsx`.

### Historical Database Evidence Boundary (Old Uniform Policy)

The recorded migration-13 replay and null-scalar probes are old-policy evidence only. The new objective is not a non-null common scalar. A new forward migration, cross-module contract tests, clean replay and live verification are pending.

## Variable-Lesson Implementation Design (Not Yet Implemented)

See [data-model.md](data-model.md#5-planned-compatibility-contract) for the complete wire/storage, packing and reporting rules. This design adopts slot-derived fixed durations, a flexible intended duration vector, versioned `lesson_terms`, truthful nullable common summaries and a duration-aware plan-commit adapter retaining the old RPC signature. One class price per session and count-based four-week estimates remain unchanged.

### End-to-end dependency audit

| Surface | Current scalar assumption / required change | Scope limit |
| --- | --- | --- |
| `backend/schemas/tuition_requests.py`, `services/tuition_validation.py` | Required scalar, fixed equality and floor(window/common) capacity become optional truthful summary + per-lesson validation/exact subset packing | Preserve payload bounds, explicit session unit, privacy, publication key and no new duration minimum |
| `backend/services/tuition_requests.py`, `classes.py`, `applications.py`, `candidate_queue.py`; schemas `classes.py`, `applications.py` | Propagate vector on all DTOs and selects; applications currently fetch slots only for fixed hourly estimates and must fetch fixed slots for per-session duration summaries too | Public allowlists expand only by schedule data; no private address/contact fields |
| `frontend/src/lib/tuition/constants.ts`, `formatters.ts`, `api.ts` | Add typed per-lesson fields, common-summary resolver and exact packing; validation currently lives in formatters, not a separate validation file | No new data framework or altered monetary formatter |
| `TuitionRequestWizard.tsx` | Remove common end-time lock/default-90 agreement; independent fixed start/end rows and explicit flexible expected duration entries | Preserve all step/back/leave/auth/outcome-unknown/idempotency behavior |
| `MyRequestsList`, `PublicClassBoard`, `PublicClassDetail`, `MyApplicationsList`, `CandidateQueueView`, `HomeMarketplace` | Render actual fixed or expected flexible durations, e.g. “60, 90 phút”; do not interpret null common summary as missing valid data | Retain homepage public APIs/Trust Bar, status badges/withdrawal, links, UI size and unit/PII boundaries |
| `backend/services/money.py` | Isolate legacy-hourly `derive_session_duration_minutes` average from new per-session agreements; count-based calculation already accepts null duration | Do not change rates, dates, deposit, insurance, integer rounding or historical hourly estimate behavior |
| `backend/routers/transactions.py`, `schemas/insurance.py`; `FeePlanSelector.tsx` | Quote currently falls back to CE scalar; return complete live terms, nullable common and structural term changes; explicit commit sends expected terms | There are no corresponding transactions/bookings service files. Preserve ownership, payout gate, plan choices/deadlines, operation IDs and settled/open locks |
| `backend/routers/bookings.py`, `schemas/insurance.py`; `ScheduleReportForm.tsx` / preview fixtures | Remove int(null)/scalar equality assumptions, collect indexed per-lesson actual times and first-trial lesson selection; normalize weekday keys | Preserve contact-release/role/status gates, unique submitted report, time grid and reporting deadlines; historical uniform/hourly adapter remains |
| SQL snapshots and `tutor_schedule_overview`; `backend/services/tutor_schedule.py` contracts/tests | Replace per-session averaging/90 fallback; carry actual terms coherently; keep reader's `day_of_week`, real slot arrays and nullable scalar compatible | Preserve view column order/security barrier/verified-Tutor predicate and read-only calendar behavior; no calendar redesign |

### Minimal downstream compatibility and pending reporting work

The inspected pending reporting change adds `weekly_slots[].weekday`, 15-minute weekly/trial choices and scalar-equality checks. It remains pending and is not imported. Plan a small duration adapter in the existing report schema/router/form, not a replacement reporting workflow: actual indexed ranges match expected per-lesson durations; same-day non-overlapping lessons are allowed; persist/project `day_of_week` for the calendar reader and accept its historical alias. Keep quarter-hour controls and all current financial/contact/deadline locks.

Old valid uniform create/plan clients remain accepted; a legacy uniform weekday-only report is not silently upgraded into fabricated actual times. New variable reports require actual ranges plus a trial lesson index when postpaid. Non-quarter-hour-compatible terms remain an explicitly disclosed limit, not a reason to force a publication duration minimum or round agreements. No claim of complete integration is made until T073/T075/T076 run; PR103 compatibility requires subsequent independent review.

### Forward migration plan

Reserve an ordered migration such as `20261204120000_support_variable_lesson_durations.sql` after the current latest migration (verify order again before writing). This design creates no SQL file. Execute its DDL/function replacement transactionally; do not edit migration 13 or earlier files.

| SQL object | Planned action / invariant |
| --- | --- |
| `tuition_requests.lesson_durations_minutes integer[] NULL` | Add flexible expected durations; preserve old rows/defaults and scalar column. Shape/positive/count checks plus deferred cross-table validation; no global scalar NOT NULL. Column-level authenticated INSERT/UPDATE grant only for this new request field, under existing owner RLS. |
| `class_engagements.lesson_terms jsonb NULL`, `session_duration_minutes` | Add versioned terms; drop scalar NOT NULL only. New per-session inserts require coherent terms/common/count; legacy null-term rows remain readable and unchanged. No direct authenticated CE mutation grant. |
| `schedule_reports.first_trial_lesson_index smallint NULL` | Add bounded 0..6 index and grant only this new insert column under existing Tutor/report RLS; preserve trial-window/kind checks and one-submitted-report index. |
| `tuition_lesson_durations(uuid)`, `tuition_lesson_terms(uuid)`, `tuition_windows_fit_lessons(integer[],jsonb)` | New canonical/packing helpers. Restrict search_path, validate input bounds, revoke PUBLIC/anon/authenticated direct execution; use from approved entry points, not privileged frontend calls. |
| `validate_tuition_schedule(uuid)` | Replace per-session equality/common division with exact per-lesson rules; preserve address, slot count, time/overlap/review-state gates and legacy-hourly behavior. Keep signature and existing execute restrictions. |
| `publish_tuition_request(uuid,jsonb,jsonb,text)` | Keep signature and parameter defaults; accept vector via existing details JSON, normalize old uniform clients, persist/check new terms atomically. Keep explicit session defaults, publication idempotency, address split, event behavior and grants. |
| Existing `tuition_schedule_request`, `tuition_schedule_slots`, `tuition_private_required` and `check_tuition_schedule_change()` | Preserve deferred final-state validation. Add a narrowly scoped slot BEFORE trigger that acquires parent request locks (deterministic order for old/new parents) so concurrent slot edits cannot produce mixed snapshots. Audit lock interactions with select/reopen/commit. |
| New CE/report guards | Enforce versioned terms coherence and variable report range/index rules on direct writes as well as HTTP. Retain historical compatibility branches and RLS; do not turn scalar null into permission to bypass validation. |
| `ensure_engagement_for_application(uuid)` | Keep signature/auth/application and request locks/idempotency. New per-session CE stores complete terms and truthful nullable scalar; no new 90/average fallback. Legacy hourly money branch unchanged. |
| `commit_engagement_plan(uuid,uuid,text,bigint,bigint)` | Preserve existing callable signature/grants; delegate to shared guarded implementation with a legacy-uniform/hourly compatibility path. No change to monetary expectations, pilot dates, payout gate, 24h opening limit, obligation/operation-id locks or settlement behavior. |
| `commit_engagement_plan_with_terms(uuid,uuid,text,bigint,bigint,jsonb)` | New distinctly named entry point accepts canonical expected terms, compares them inside the locked transaction, updates CE plus obligation `plan_snapshot.lesson_terms` coherently or rolls back. Authenticated/service_role execute only, with identical caller/ownership guards; all internal helpers remain revoked. Missing expected terms cannot commit a variable per-session agreement. |
| `tutor_schedule_overview` | Retain all existing columns/types/order and security predicates/grants; preserve true availability/range arrays, normalize legacy `weekday`/`day_of_week` report keys, append optional terms only if needed. Nullable scalar is not a fabricated calendar duration. |
| `tuition_monthly_estimate`, `guard_tuition_application`, selection/withdrawal/reopen, financial policy functions, contact RPCs and RLS | Preserve definitions/behavior unless a proven duration call site needs a strictly local adapter. Unit parity, reserve rules and money/privacy formulas are regression targets, not redesign scope. |

Plan refresh uses the live validated source under lock and compares the full expected lesson object, not only fees. It atomically writes count/common/vector/slot snapshot and existing monetary fields. Paid/open obligations and submitted reports keep frozen terms; source edits cannot leak into report validation or refresh settled agreements. A repeated operation returns the same snapshot/result without new obligations.

### Verification design and order

1. T069 is this documentation/audit output. T070 adds new regressions before implementation, including SQL expectations in a new dedicated forward-migration suite. Existing old-12 and migration-13 tests remain intentionally old-policy replays.
2. T071–T073 implement request/DTO/UI and the minimal downstream contract; then T074 adds the forward migration. No shared DB writes. Keep all previous uncommitted homepage/handoff/config-lifecycle work.
3. T075 locally replays the baseline plus new migration with legacy data seeded before it, tests new valid/invalid writes, coherent plan refresh and reporting, grants/RLS, rollback and clean replay. Wrap a deliberately failing migration/test transaction and assert schema/functions/grants/data return to their pre-transaction state; a successful replay is separate evidence. No production down migration or destructive rollback of new variable rows is promised.
4. T076 exercises publish→apply/select→explicit ensure→quote→explicit plan commit→eligible report using isolated fixtures. Test first-trial lesson indices, multiple same-day lessons, nullable summaries, stale duration-only quotes, count-based price/fees, historical hourly totals, no automatic financial actions, concurrent selection/reserves and privacy. Complete frontend/backend/type/build/local Edge checks only after relevant targeted checks pass.
5. T077 records exact new-policy evidence and honest limits. T009 and T049/T050 remain open until their actual local/live scope is verified. Old green tests and this design do not prove the new behavior, external-module approval, live acceptance or official DoD.
