# Tuition API Design Contract
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Date:** 2026-11-28. **Status:** proposed extensions over the [observed API inventory](../current-contracts-and-gaps.md). This is not a claim that new operations exist. Shared schema/source additions require owner review.

## Common behavior

JSON; UUID identifiers; money encoded as decimal strings; weekly times HH:mm. Protected calls carry Supabase bearer JWT. Backend resolves identity, active mode and eligibility, then forwards caller authority to RLS/RPC. No body owner/account override. Public responses use allowlisted projections; private reads use `Cache-Control: no-store`. Never place draft/private values or tokens in query strings/logs. Bound input and pagination before querying; allowlist sort/filter syntax rather than interpolate expressions.

Keep existing HTTP behavior: publication 200 (new or replay), application 201, 401 authentication, 403 permission, scoped 404 unavailable, 409 duplicate/stale/lifecycle conflict, 422 invalid input, 503 service/uncertain outcome. Safe structured detail may add a machine code and field errors without exposing SQL. Frontend must still handle legacy safe string details. A timed-out/503 write is not proof of rollback. Do not blindly retry; reconcile with stable identity/reference. A read returning no record while an original write might still be running is not definitive failure.

## Existing endpoints retained

Retain all routes listed in the observed inventory: search/profile/account lookup, public board/detail, owner request list/detail/close, publish, apply, queue, status update and Tutor history/retained detail. Keep `/api/tutor-search` distinct from the Tutor owner's `/api/tutors` namespace. Browser `/tutors/[id]` uses profile UUID and calls `/api/tutor-search/profiles/{profile_id}`. Existing account lookup is not a substitute for profile identity.

`POST /api/tuition-requests` remains compatible for clients without durable drafts; atomic owner/publication-key replay rules remain. The rebuilt saved-draft form uses the publication operation below, avoiding a separate post-publication delete. Both paths share validation and existing publication invariants.

## Discovery extensions (proposed)

`GET /api/tutor-search`: preserve existing criteria/paging (`limit<=10`) and hourly `min_price/max_price`; enable approved `gender`, real `sort=rating` and make rating the default. Add `budget_tier` enum:

| Value | Exact comparison on hourly rate * 8, VND |
| --- | --- |
| `under_1m` | <1,000,000 |
| `1m_2m` | >=1,000,000 and <=2,000,000 |
| `2m_3m` | >2,000,000 and <=3,000,000 |
| `3m_4m` | >3,000,000 and <=4,000,000 |
| `4m_5m` | >4,000,000 and <=5,000,000 |
| `over_5m` | >5,000,000, no upper limit |

Apply all criteria before count/page; active budget excludes null rate. Valid but out-of-range page returns empty items with accurate total; invalid page/limit returns422. Stable final order key profile UUID; null ratings/prices last for the respective sort. Preserve existing name order as an explicit option. Grade matching is exact; university remains normalized case-insensitive exact. Response stays `{items,total,page,limit}`; approved gender and verified rating/review count are additive card fields.

Proposed `GET /api/tutor-search/profiles/{profile_id}/reviews?page=1&limit=10`: public eligible profile only; `{items,total,page,limit}`, max20. Items expose public review UUID/display label/score/text/date only. Missing/hidden profile404, no published reviews empty200. This backend adapter depends on UC-23's approved read source; it does not implement review creation. Do not enable rating filters with a fake all-null dataset in place of the missing source.

## Durable drafts (new proposal)

All routes below: owner Learner Mode, no public or general Admin override, no-store. Response envelopes never appear in public request data.

| Operation | Request / result |
| --- | --- |
| `GET /api/my/tuition-drafts?limit=20&offset=0` | Editing summaries only: id, revision, step, updated_at, incomplete/ready hint. No private payload in list; limit<=50. |
| `GET /api/my/tuition-drafts/{draft_id}` | Own current envelope with private payload, revision, step, last_mutation_id, immutable publication_key, state and nullable published_request_id. Published/discarded states are recovery information, not editable drafts. |
| `PUT /api/my/tuition-drafts/{draft_id}` | `{expected_revision,mutation_id,schema_version:1,step,payload}`. Create expects0; update expects current revision. Server issues publication_key at create. 200 confirmed envelope. Same latest mutation/body replays, changed reuse/stale409. Payload max64KiB and allowlisted. |
| `POST /api/my/tuition-drafts/{draft_id}/discard` | `{expected_revision,mutation_id}` after UI confirmation; 200 tombstone envelope, identical replay200. Published/stale state409; unavailable owner404. |
| `POST /api/my/tuition-drafts/{draft_id}/publish` | `{expected_revision,publication_key}`; no alternative editable payload. Transaction locks/validates saved draft and invokes existing publication. 200 authoritative owner request. Original successful publication replays before stale-revision rejection; wrong key is rejected. |

Read after unknown save using draft UUID. If current last_mutation_id/revision confirms the attempted save, show saved; if newer/unknown, preserve local edits and show conflict/recovery. Read after unknown publish by draft state and existing owner request query `publication_key`; if committed, show original result. Only a reconciled uncommitted editing draft can be edited for another confirmed publish attempt. Do not generate another publication key while outcome is unknown.

Partial drafts accept unfinished stages without marking them ready; malformed present fields/ranges, contact leaks in public-intended text, invalid enum/oversized values are rejected. Fully validate schedule on completing step2 and all fields on publish. Online normalization clears physical address fields from persisted payload. Saving/publishing rejects fabricated trial fields. One regular day is valid; zero completed-schedule days is invalid.

## Queue/outcome extensions (proposed)

`GET /api/tuition-requests/{request_id}/selection-context` returns `{request_id,request_status,active_application_id,can_select,reason}` for the Learner owner, computed across all applications. Keep existing paged candidate-list shape unchanged. Refresh context after decisions and on409. Concurrent selection still locks/enforces one active choice in the existing RPC, regardless of a stale context read.

`GET /api/my/applications` adds authoritative `request_status` and derived `outcome` to existing own summaries. Read parent summaries in a batch, not N+1. Retained detail remains public-field-only. Assignment-elsewhere requires parent assignment evidence; ordinary closure gets recruitment_closed. Do not expose selected competitor identity in ordinary Tutor responses. Preserve historical `trial_scheduled` responses, but no new client trial-status mutation is introduced. Status PATCH continues to accept only selected/withdrawn.

## Contract acceptance

Verify compatibility of old routes/response fields, profile/account ID distinction, all six exact budget boundaries, missing price/rating, private projection recursion, wrong owner/mode/verification, stale draft CAS, unknown-response replay, publish/discard races, same-Tutor duplicate apply and competing selection. Test actual PostgREST with caller JWT/RLS; HTTP mocks alone do not establish this contract in deployment.
