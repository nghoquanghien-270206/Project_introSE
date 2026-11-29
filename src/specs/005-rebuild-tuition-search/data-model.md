# Data Model: Tuition Rebuild
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Status:** Design proposal, 2026-11-28. Existing entities below are source facts; proposed additions need reviewed additive migrations. This document is not SQL implementation. See [API contract](contracts/api.md).

## Existing authoritative entities
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Entity | Keys, relationships and relevant fields | Visibility / invariants |
| --- | --- | --- |
| Tutor profile / `public_tutors` | Distinct profile UUID and account UUID; approved name/avatar, institution, academic/teaching fields, subjects/levels/areas/formats, nullable hourly rate | Only verified currently public records. Credential files/private applications excluded. |
| `tuition_requests` | UUID; Learner owner; owner-scoped publication UUID; title/subjects/grade; Decimal budget and hour/session unit; online/in-person; public location/context; schedule kind, frequency/duration; state/review flags, closure metadata | Public projection excludes owner/publication secrets/private details. Available/in-trial visibility follows X2 review rules; assigned/cancelled are not open opportunities. |
| `tuition_request_private_details` | One request FK and private full address | Owner or explicitly authorized external workflow only; no public/application projection. |
| `availability_slots` | UUID, request FK, weekday, HH:mm start/end | Regular-learning preferences only. At least one distinct day, no overlapping/overnight ranges. Fixed one-to-seven ranges; flexible up to 100 ranges, one-to-seven intended lessons. |
| `class_applications` | UUID; request FK; Tutor account FK; proposal amount/unit, note, status, timestamps | Unique request/Tutor pair even after withdrawal; one active selected candidate per request, enforced transactionally. Historical `trial_scheduled` read compatibility remains. |
| Notification/event records | Existing request/application references and recipients | Selection/closure/assignment handoff only; delivery is separately evidenced. No new email sender in Tuition. |

Amounts use Decimal in backend/database and decimal strings on the wire. Fixed hourly tuition = budget * sum(range minutes)/60 * 4; session tuition = budget * intended sessions/week * 4. Flexible hourly tuition = budget * intended sessions/week * intended minutes/60 * 4; spare window capacity never increases tuition. Incomplete legacy hourly duration -> unavailable/null estimate. Preserve original unit/basis beside the estimate.

## Proposed private draft entity
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

`tuition_request_drafts`:

| Field | Proposed type / rule |
| --- | --- |
| `id` | Client-generated UUID PK, stable across retries. |
| `owner_id` | Account FK derived from authenticated identity; never accepted from request body. |
| `revision` | Positive bigint; create expects revision 0, first saved revision 1. |
| `schema_version` | Integer, initially 1; unsupported future version is rejected safely, not destructively reset. |
| `step` | Integer 1..3, last confirmed saved progress; not proof of completion. |
| `payload` | Private JSON object containing allowlisted editable request fields, including full address and regular schedule. No arbitrary keys, credentials, files or trial fields. Bounded request size 64 KiB. |
| `last_mutation_id` | UUID identifying latest confirmed save, used with revision for reconciliation. |
| `publication_key` | Stable owner-scoped UUID assigned on creation; immutable. |
| `state` | `editing`, `published` or `discarded`; only editing is resumable. |
| `published_request_id` | Nullable request FK, set atomically on successful publication. |
| `created_at`, `updated_at` | Server timestamps. |

Owner/ID/publication key immutable; no foreign owner reads even if UUID is known. RLS requires owner and active Learner Mode; no anonymous/Tutor/admin-override mutation grants. Entire payload is private, including public-intended draft fields. No raw draft logging. Account change clears in-memory fields but does not delete another authenticated session's durable owner record.

Drafts may omit fields for unfinished stages. Present values still satisfy types/limits/privacy checks; provided schedule groups must be valid. An absent unfinished schedule is recorded incomplete, never reported as a valid empty schedule. Progression beyond the schedule stage and publication require the full FR-014/016/018 validation. Keep incomplete saved state distinct from publish-ready state.

Save/confirmed discard/publication acquire the same row lock and use revision compare-and-swap. Stale writes return 409 with safe current revision; never automatically overwrite. Retry of the latest identical save mutation returns its current confirmed result; reuse with a changed body is rejected. If later saves supersede it, reconcile to the latest version and explain conflict rather than claiming the old input was saved.

Publication wrapper locks the draft, validates expected revision, and calls existing atomic publication using its immutable key. In the same transaction it sets published state/request FK. A committed publication retry returns the original owner request even if the client has subsequently edited local input; it must not claim those edits were published. Discard locks/checks revision and tombstones editing rows; published drafts cannot be discarded as if unpublished. No silent retention expiry is introduced. Historical deletion/anonymization policy remains a separate approved change.

## Proposed public source contracts
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

- Tutor owner supplies an approved public gender snapshot through its approval process. Proposed vocabulary matches existing private schema values `male`, `female`, `other`, `prefer_not_to_say`, plus null; only approved publication makes any value public. Search offers male/female/other and no-filter; undisclosed/null does not match a specific gender filter. Do not backfill from a private field without approval.
- UC-23 owner supplies verified review eligibility/moderation and source persistence. Read projection keyed by profile UUID: aggregate `rating` (nullable), `review_count` (integer), and public reviews with review UUID, display label, score, approved text and date. No account contact, learner address or learning evidence exposed. Only eligible published reviews enter aggregate/search ordering. Empty source means no reviews, not manufactured ratings.
- Search joins these sources before filters, order, count and pagination. Proposed view/index changes are additive and reviewed with owners. Until sources are supplied, the affected feature is incomplete; no fake successful contract response is permitted.

## Derived read models and transitions
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Selection-context read: request state, active application UUID and `can_select`/reason, computed for the entire request. It is advisory freshness metadata; the write RPC remains the race authority.

Application summary: own application plus parent request public summary/state and derived `outcome` (`waiting`, `selected`, `withdrawn`, `recruitment_closed`, `assigned_to_you`, `assigned_elsewhere`, `trial`). Require both application and authoritative parent evidence for assignment labels; inconsistent evidence renders unavailable/refresh, not a guessed outcome.

```text
draft: editing -> published (request reference retained)
       editing -> discarded
request: available -> in_trial -> assigned        [external owner controls trial/assignment]
         available -> cancelled                  [authorized recruitment closure]
application: pending -> selected                 [Learner owner]
             pending -> withdrawn                [Tutor owner]
             pending -> closed_unselected         [authoritative close/assignment]
```

Diagram is a boundary summary, not permission to bypass existing SQL lifecycle constraints. Other historical transitions/reopening remain externally authorized. During trial, reserves remain pending; selection alone does not release contact details, settle fees, populate calendar or book a trial. Published-request editing is outside this baseline.
