# Durable Tuition Drafts — Concrete Review Package
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** shared database owner (pending) | **Editor:** Ức Nguyễn Anh Võ

Prepared2026-11-29 for M2. Status: proposal; no owner approval was found in local artifacts. T031 must record actual approval before T032/T034 production integration. This package is independent preparation, not a claim of implemented durable storage. No schema was applied and no production route or save indicator was enabled.

Anh Võ identified PR63 as the approved shared schema. It is already merged in this branch; [merge reconciliation](../evidence/pr63-draft-reconciliation.md) confirms the X1 baseline approval but finds no Tuition draft table/RPC in that change. The pending approval above concerns only this additive extension, not the established X1 baseline. The proposal remains outside `supabase/migrations`.

## Candidate and decisions

See [table/RLS/RPC candidate](draft-schema-review.sql), [API operations](api.md) and [entity contract](../data-model.md). The SQL candidate now includes both the `tuition_request_drafts` table/RLS policy and the three `SECURITY DEFINER` RPC candidates (`save_tuition_draft`, `discard_tuition_draft`, `publish_tuition_draft`). Existing foreign keys are to `public.profiles`, not the Auth projection name `account_profiles`. The candidate uses the X1 `(tuition_requests.id,user_id)` unique key for a composite foreign key: a published draft cannot reference another owner's request. Note that SQL/RPC direct-call contact-pattern validation (mirroring `contains_contact` / private-address copy checks) should also be verified with the DB owner before migration promotion.

1. Client generates draft UUID once; server creates immutable publication UUID. Save expects revision0 only on create; first saved revision1. Unique draft ID conflict is looked up through owner scope; never overwrite another owner or reveal their record. All save/discard/publish operations serialize on the same row lock, including deterministic concurrent-create handling.
2. Store private `last_mutation_input` alongside last mutation UUID. Exact canonical operation equality includes operation name, expected revision, step, schema version and normalized payload. Matching latest UUID/body replays the confirmed response; UUID reused with changed body/operation returns409. A superseded mutation cannot claim to have saved the newer body. This metadata is excluded from API summaries/envelopes.
3. `state='published'` iff `published_request_id` is present. Draft identity/owner/publication key never change. Direct writes are not granted; RPCs must enforce identity and immutable columns independently of RLS, especially under security-definer execution.
4. Both API byte limit and PostgreSQL canonical JSON text limit apply. PostgreSQL adds JSON spacing; an input near64KiB may therefore be rejected by the stricter database representation. Document this bounded behavior instead of claiming byte-for-byte equality. Replay metadata has its own64KiB cap and can duplicate payload storage. No new crypto extension is required.
5. Saving an incomplete draft and advancing the form are separate operations. Step is navigation metadata, not a readiness claim. Present malformed values are rejected; omitted unfinished values remain incomplete. Full validation is mandatory before publication. SQL/RPC direct calls must enforce the same field allowlist, privacy and schedule rules; Pydantic alone does not protect RPC access.
6. No deletion/expiry shortcut. Discard tombstones only an editing draft. Published/discarded records remain recoverable by owner UUID but do not appear in editing lists. Existing user-deletion policy is preserved via owner FK; any later retention changes need an explicit team decision.

## Required transaction behavior

| Operation | Locked transaction / replay |
| --- | --- |
| Save | Derive owner+mode; validate bounded/allowlisted input before persistence; serialize first insert or lock existing row; check latest exact replay before revision conflict; require editing and matching revision; update payload/step/replay input and increment revision once. |
| Discard | Owner+mode, row lock; exact same discard replay returns tombstone; require editing+revision; increment revision, set discarded and canonical discard replay input; cannot discard published data. |
| Publish | Owner+mode and immutable publication key; lock row; a matching committed publication returns original owner request before rejecting an old revision. Otherwise require editing+revision and full validation of saved payload; call existing `publish_tuition_request` and set published FK/state/revision in the same database transaction. No two HTTP calls for publication then linkage. |

Publication sends no replacement edited payload. If the DB publication fails, state/link/revision must roll back with it. After lost response, read owner envelope and original owner request; do not generate a new key or claim newer local edits were published. A read observing editing while an earlier write might still run is not proof of rollback.

## Review and acceptance matrix

| Scenario | Expected evidence |
| --- | --- |
| Two first saves of one UUID | One create; exact replay or409; never two rows/keys. |
| Concurrent saves at one revision | One next revision; other409; losing local fields retained for conflict resolution. |
| Changed body with same latest mutation |409, original persisted body/revision intact. |
| Discard versus save/publish | One lock winner; no editable discarded record and no published draft without request FK. |
| Publication committed, reply lost | Same key returns original request; one request row, original payload, one logical publication side effect. |
| Injected SQL publication failure | No draft published state/FK/revision increment survives. |
| Wrong owner, Tutor Mode, Guest, unrelated Admin | Denied through API, REST and RPC direct access; no payload/private metadata leakage. |
| Unknown/trial/contact/private-address-copy fields | Rejected in API and RPC; online normalization clears locations only after checking public-field privacy. |
| Direct write to draft table / forged linkage | Denied; composite owner FK and state/ref invariant also hold under RPC. |
| Summary versus detail | Editing summary excludes payload/replay input/key/private address; detail owner-only/no-store and never exposes internal replay metadata. |
| Two-browser recovery | One confirmed server snapshot/revision; stale browser cannot silently overwrite; account switch does not display another account's payload. |

Existing input-validation tests cover only a subset. Transaction/RLS/concurrency cases above have NOT been executed. Neither `psql` nor Docker was found on PATH during preparation, so this candidate has not been parsed or applied by a PostgreSQL runtime. Static review is not SQL validation.

## What the database owner needs to review

Confirm private table/read policy, direct-write denial, replay metadata storage/caps, composite FK and exact RPC transaction/grants/validation approach. Approval must identify version/PR and reviewer; until recorded, keep T031/T032/T034 and M2 incomplete. After approval, allocate a fresh migration timestamp against the latest shared branch, implement full RPC validation/transactions and run isolated database acceptance before any shared-dev application. The earlier planned migration timestamp is not a reservation.

No teammate message, approval, new test-account count, migration deployment or live write is implied by this package.
