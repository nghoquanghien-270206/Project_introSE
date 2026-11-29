# Requirement Context: Current Contracts & Capability Gaps
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Inspected:** 2026-11-28. **Feature:** [Rebuild Tuition Request & Tutor Search](spec.md).

This is a static source inventory supporting Specify, not a technical plan or implementation completion report. User-facing requirements and success criteria remain in `spec.md`. Endpoint information is included separately because Anh Võ explicitly requested API coverage. No endpoint, implementation source, schema, private environment file or shared rule was changed in this phase.

## Sources and baseline
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Source | Use in this specification |
| --- | --- |
| [Constitution](../../.specify/memory/constitution.md), Principles I-VII and Governance | Architectural/role/privacy constraints and explicit source-conflict handling; this phase cannot silently amend it. |
| [Tuition use-case specification](../../../docs/analysis-and-design/tuition_request_search_specifications.md), sections 1-3 | UC-12/13/14/14a/14b/15/16, full public field contract, durable authenticated drafts, schedules and integration boundaries. |
| [Use-case model](../../../docs/analysis-and-design/use_case_model.md), scope and subsystem 3 | Canonical UC IDs and Anh Võ's ownership; public review display is UC-13, review creation is UC-23. |
| [Feature prototype](../../../docs/analysis-and-design/prototype_tuition_request_search.html) | Layouts in `search`, `profile`, `requestForm`, `scheduleMarkup`, `requests`, `board`, `queue`, `applications`; normal/empty/error/unknown demo cases. Embedded fictional data is not a production source. |
| [Shared UI guidelines](../../../docs/analysis-and-design/shared-ui-ux-guidelines.md), sections 1-10 | Typography/tokens, shell ownership, responsive dimensions, modal/focus and validation contracts. |
| [Vision](../../../docs/requirements/vision_document.md), sections 5.1.3-5.1.5, 5.1.8 and 6 | Tuition basis, no in-app trial booking, assignment/payment boundaries, verified reviews and quality targets. |
| [Prior spec](../003-tuition-requests/spec.md), [plan](../003-tuition-requests/plan.md), [tasks](../003-tuition-requests/tasks.md) | Historical combined-PR behavior and explicitly unfinished integrations; old checked tasks are not acceptance evidence for the rebuild. |
| [Backend request routes](../../backend/routers/requests.py), [Tutor routes](../../backend/routers/tutors.py), [validation](../../backend/schemas/requests.py), [provider/estimate](../../backend/services/tuition.py) | Observed contracts below, safe errors, real-view projections and missing capabilities. |
| [Frontend request views](../../frontend/src/components/requests/RequestViews.tsx), [form](../../frontend/src/components/requests/TuitionRequestForm.tsx), [Tutor views](../../frontend/src/components/requests/TutorViews.tsx), [session/state helpers](../../frontend/src/components/requests/shared.tsx), [validation/transport](../../frontend/src/lib/tuition.ts) | Current rendering, tab-only draft recovery, guarded writes and retry behavior. |
| [Tutor X1](../../supabase/migrations/20261126090000_create_tutor_foundation.sql), [Tuition X1](../../supabase/migrations/20261126091000_create_tuition_foundation.sql), [Insurance/notification X1](../../supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql), [X2](../../supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | Approved public profile fields, lifecycle/persistence/privacy constraints, event boundary, separate Admin read and Tutor-mode eligibility. |

The checkout is `codex/tuition-speckit-rebuild`, based on combined PR27 `5641466`, with main `a0b6d2d` (including PR67 X2) merged as local baseline `4993cd2`. The unfinished `ui-polish` worktree is not part of this baseline. No fresh automated tests, live database checks or prototype screenshot evidence are claimed by this Specify run.

## Observed API and identity contract
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

The following operations already exist in source. Public reads use explicit public views/projections. Protected requests use the authenticated user's bearer identity and database authorization, not a privileged service key. Direct access must meet the same rules as the screen.

| Method and path | Current input / response | Permission and requirement relationship |
| --- | --- | --- |
| `GET /api/tutor-search` | `q`, `subject`, `grade`, `district`, `university`, hourly `min_price/max_price`, `sort`, `page`, `limit<=10`; `{items,total,page,limit}` | Public. Reads `public_tutors`; current orders are name/price. `gender` and `sort=rating` explicitly return 422. US1 / FR-008-012 remains broader. |
| `GET /api/tutor-search/profiles/{profile_id}` | Public Tutor card, including `profile_id`, public `id` (account ID), approved profile/experience fields and nullable rate/reputation | Public profile URL uses `profile_id`. Missing/hidden profile returns 404. US2. |
| `GET /api/tutor-search/{account_id}` | The same public Tutor card, resolved by account identity | Existing separate account lookup; a public profile link must not accidentally pass its account ID to the profile-ID operation. |
| `POST /api/tuition-requests` | `publication_key`, title/subjects/grade, budget/unit, format, split location/public context, schedule type/frequency/duration/ranges; returns owner record | Learner Mode; invokes atomic `publish_tuition_request`. HTTP 200 on first save and replay; a replay returns the authoritative original record. US3/4. |
| `GET /api/my/tuition-requests` | Own page (`limit<=50`, `offset`), optional `publication_key`; owner records | Learner Mode, owner filter. Private addresses are fetched in one additional batch, not one call per record. Reconciliation reference is owner-only. |
| `GET /api/my/tuition-requests/{request_id}` | Own public fields plus full address, publication/closure metadata | Learner owner; 404 for unavailable owner-scoped record. No general Admin owner-action override. |
| `GET /api/tuition-requests` | Subject, grade, format and pagination; public record list | Public board selects reviewed `available/in_trial` requests; subject matches primary or additional subjects. `in_trial` is viewable but not a fresh application opportunity. |
| `GET /api/tuition-requests/{request_id}` | Public class projection including all ranges and monthly estimate | Public, with the same recruitment/review visibility constraints; no owner/full-address/publication secret. |
| `POST /api/tuition-requests/{request_id}/apply` | Optional positive `proposed_rate`, `proposed_rate_unit`, non-contact `note`; one recorded application; HTTP 201 | Verified Tutor in Tutor Mode; owner identity supplied from session, not caller input. Database enforces request/eligibility/uniqueness. |
| `GET /api/tuition-requests/{request_id}/applications` | Paged candidate applications with public Tutor name/avatar/qualification/rate/profile ID | Learner owner; does not read another account's private profile/credentials. US6. |
| `PATCH /api/class-applications/{application_id}/status` | Only `{status: selected}` or `{status: withdrawn}`; recorded application | Selection: Learner owner via `select_tuition_candidate`. Withdrawal: verified Tutor owner via `withdraw_tuition_application`. Client Trial/Assigned transitions are rejected. |
| `POST /api/tuition-requests/{request_id}/close` | Required reason; refreshed owned request | Learner owner, editable recruitment only, via `close_tuition_request`. It is not cancellation of an already committed class. |
| `GET /api/my/applications` | Own page; optional `request_id`; class title/subject/grade summaries | Verified Tutor Mode. Summary does not currently include parent class status or a closure-cause field. |
| `GET /api/my/applications/{application_id}/request` | Retained request's public fields and parent recruitment status | Verified Tutor owner; supports history after closure/assignment subject to recorded access. No private address. |

Current error contract: 401 for missing/invalid/unverified authentication; 403 for denied permission; 404 for unavailable scoped records; 409 for duplicates/lifecycle conflicts; 422 for invalid input or explicitly unsupported search criteria; 503 for service/unknown outcomes. Known X1 `P0001` errors are mapped to safe 403/404/422 or fallback 409. Raw upstream messages are not returned. A 503 after a write may still follow a committed transaction, so a later read must reconcile it.

`TuitionRequestResponse` includes `created_at`, ranges, original unit and nullable `monthly_estimate`. The nullable estimate supports incomplete legacy flexible hourly records. `TutorCard.academic_details` is text, consistent with X1; rating/review count are currently null. The `public_tutors` projection does not expose an approved public gender source. Public account identity in a Tutor card is different from the Learner owner identity excluded from a public tuition record.

## Persistence, visibility and event boundaries
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

- `tuition_requests`, `tuition_request_private_details`, `availability_slots` and `class_applications` are existing source entities. X1 publication uses one logical transaction and owner-scoped key, including schedule/private details; lifecycle functions and constraints remain authoritative.
- Current frontend drafts live in account-scoped `sessionStorage`; there is no authenticated durable draft endpoint/table. Recovering after a reload in the same tab is not cross-browser draft persistence.
- X2 public slot reads and application insertion exclude `needs_spec_review` requests; owner/historical-applicant exceptions and separate authenticated Admin reads are intentional. Their presence must not expose those records as new public recruitment opportunities.
- Current fixed schedules derive lesson durations from slots and normalize aggregate `session_minutes` to null. Flexible schedules require intended duration and sufficient non-overlapping capacity. No current API/SQL check imposes two distinct weekdays.
- On assignment, the database changes the request to `assigned`, closes remaining Pending applications and records `class_assigned`. Closing recruitment also sets Pending applications to `closed_unselected`. Consequently that application status alone cannot establish that another Tutor received the class.
- Selection/closure/assignment event records are not proof of delivered email. Financial, trial, schedule-report, contact-release and authorized-reopening operations remain owned integrations.

## Capability gaps to carry into Plan
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Gap | Observed baseline | Required target / decision evidence before implementation |
| --- | --- | --- |
| G01 - Visual composition | Current pages use mostly simple bordered blocks and a combined edit form rather than the prototype's full structure. | FR-002/003/013: identify each prototype layout anchor and preserve the shared shell; demonstrate search, profile, all three form steps, class detail, owner list, queue, applications and recovery states. |
| G02 - Search gender and verified reviews | Public gender/review source absent; rating/gender requests get 422, name is the default and ratings are null. | FR-008/009/012 remain required, not silently removed. Agree an approved public gender contract with Tutor owner Nhân and verified review/reputation contract with the UC-23 owner. Record absence explicitly until supported; never copy private account fields or invent reviews. |
| G03 - Monthly comparison budget | Current API filters hourly bounds; UI exposes hourly ranges. | FR-010 requires labeled eight-hours/month comparison tiers from the prototype. Define their exact bound mapping, including a missing hourly price, without changing per-request tuition. This is a contract gap, not authority to change billing. |
| G04 - Durable drafts | Only tab-local browser storage; no durable draft source or authenticated save/retrieve/discard contract. | FR-019: define owner-only persistence, confirmed-saved indicators, save-failure recovery and transition from saved draft to reconciled publication with the shared schema owner. Local storage alone does not meet the requirement. |
| G05 - Selection state across pages | UI's initial active-selection check inspects the current queue page; the authoritative selection operation protects the request. | FR-029/030: carry whole-request eligibility to the view so another page cannot appear freely selectable; retain authoritative conflict handling. |
| G06 - Closed versus assigned elsewhere | Application list includes class title/subject/grade, but not authoritative parent outcome; `closed_unselected` is overloaded. The retained-request read can supply parent status. | FR-028/032: define the evidence-based display mapping, including the winning Tutor's own outcome. Joining existing authoritative information may be sufficient; do not introduce unsupported business states or infer assignment from a closed application alone. |
| G07 - Schedule/payment entries | My Applications currently explains handoffs in text; owning routes are not wired in the Tuition views. | FR-034: selected-only entries beside View Class; resolve approved destinations and safe IDs with owning modules. Disabled explained entries are acceptable only while integration is genuinely unavailable, not a full-flow completion claim. |
| G08 - Notification delivery | Schema/event boundary exists; no live delivery evidence established in this phase. | FR-035/040: agree event/recipient content and deduplication/delivery evidence with the notification owner. Do not claim success from an outbox insert. |
| G09 - Context and end-to-end proof | URL filters and return links exist; complete scroll restoration and real authenticated cross-browser/write/concurrency behavior have not been established here. | FR-005/038/040 and SC-001/004/007: plan evidence using real isolated Learner/Tutor accounts and recorded source data. Previously passed mocks are not a substitute. |
| G10 - Shared-document alignment | Constitution II/V retains the older two-day rule; current source and reviewed one-day fixture accept one. | D1 resolved by Anh Võ on 2026-11-28: allow one to seven distinct weekdays for regular-learning preferences. Carry the old constitution wording into Plan as a reconciliation follow-up; no team amendment or ratification is claimed by this Specify phase. |

Published-request editing has no current endpoint or atomic update contract. It is not a new requirement in this creation/closure baseline; if added to scope later, it needs explicit acceptance criteria and shared contract review before implementation.

### Implementation delta: main-flow increment, 2026-11-28

The inventory above is the inspected4993cd2 baseline. Local implementation now adds typed owner selection-context, parent outcome history fields, cross-page return restoration and stable unknown selection/withdrawal recovery. G05/G06 have code/fixture coverage; G07 has explicit disabled owning-route entries, not a completed handoff. G09 has real public read/Guest checks but authenticated live writes still await test identities. See [main-flow evidence](evidence/main-flow.md) for exact boundaries. No applied shared schema, review-source, notification-delivery or full milestone claim is made by this delta.

### Implementation delta: discovery/profile increment, 2026-11-29

G01 search/profile composition now has responsive fixtures; review-list integration remains incomplete. G03 now has exact six-band server filtering over existing hourly prices, stable profile UUID ties and controlled boundary/count/intersection tests, plus real public search200. G02 still lacks approved gender/reputation sources; [the source proposal](contracts/public-discovery-source.md) is explicitly awaiting owner review. G04 durable drafts and the other owning integration/live-acceptance gaps remain open. See [US1](evidence/us1.md) and [US2](evidence/us2.md); no shared migration or live write was executed.

## Items to settle before Plan

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

1. **D1 - Resolved scope decision:** Anh Võ confirmed on 2026-11-28: allow learning from one day per week. Both fixed and flexible regular-learning preferences accept an otherwise valid one-day schedule and reject an empty schedule; two windows on one day still count as one day. The constitution's older two-day wording remains a documented reconciliation follow-up, not an unanswered product question. Its Governance section requires team discussion, majority approval and version/date/impact updates for a formal amendment; none is asserted as completed here.
2. **Full requirement baseline:** gender/rating/default-rating order and durable authenticated drafts remain requirements from the supplied use cases. Any PA4 deferral must be an explicit scope decision recorded with its approver and affected acceptance criteria, not a hidden assumption based on missing code. No such deferral is made here.
3. **Data contracts:** confirm ownership and approved public sources for G02 and draft persistence for G04; identify the external outcome and destination contracts for G06/G07. These are engineering dependencies with known target behavior, not additional unresolved user-scope markers.
4. **Cross-module financial consistency:** Anh Võ confirmed on 2026-11-28 that regular fixed/flexible learning preferences remain, while Learner trial-availability collection and in-app trial scheduling are removed; the Tutor privately contacts the Learner to agree a trial date. This aligns with the later Vision's direct coordination. The constitution's old free-trial/booking and undated fee wording still needs reconciliation by the owning team. This feature creates neither trial bookings nor fee settlements; owners must reconcile governing documents before deriving any payment/notification amount. The decision changes no trial pricing, commission or contact-access policy and does not introduce in-app chat. D1 was separately resolved by Anh Võ: allow regular learning from one distinct weekday. Removing trial scheduling alone was not the basis for that decision.
5. **Readiness evidence:** human review of the feature requirements and prototype anchors is pending. Plan must carry the G01-G10 inventory into its research/contracts and trace each requirement to tasks/tests; no plan or tasks are generated by this Specify phase.
