# Research: Tuition Rebuild Design Decisions
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Date:** 2026-11-28. Evidence is the checked-out source at `4993cd2`, [source inventory](current-contracts-and-gaps.md) and confirmed scope in [spec.md](spec.md). Research used local code/schema inspection, including a separate read-only contract research agent. No live database or external service behavior was assumed verified.

## R1 - Retain tiers and existing transactions
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** Preserve FastAPI orchestration and caller JWT/RLS; preserve X1 `publish_tuition_request`, candidate selection, withdrawal and closure transactions. Add a transactional draft publication wrapper, not multiple client writes.

**Rationale:** Existing publication already commits request, private details and ranges atomically and replays owner+publication key to the original record. Queue constraints already protect competing selections. Source: `backend/services/tuition.py`, `backend/routers/requests.py`, Tuition X1/X2 migrations.

**Alternatives:** Rebuild persistence from scratch or write directly from React; rejected for lost invariants and tier/privacy violations.

## R2 - Durable draft and uncertain outcome
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** Proposed owner-only JSON draft envelope with revision, stable client draft UUID, save mutation UUID, stable publication UUID and published-request association. Compare-and-swap updates and publication lock the same draft. A transaction calls existing publication then marks the draft published. Preserve the original response/payload on publication replay. Published rows are recovery references, not resumable forms.

**Rationale:** `TuitionRequestForm.tsx` uses tab storage; no current draft API/table exists. Cross-browser recovery requires server state. Incomplete stage data can be saved with explicit incomplete status; supplied schedule ranges must be valid and a completed schedule must satisfy the one-day minimum. Save does not imply publish-ready.

**Alternatives:** localStorage still fails cross-device ownership; unversioned saves overwrite newer edits; separately publishing then deleting drafts permits duplicate recovery.

## R3 - Public discovery sources
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** Propose an owner-reviewed approved public gender field and a versioned public reputation/review read contract keyed by Tutor profile UUID. The Tutor/review owners control publication eligibility and verified-learning evidence. Missing rating is null, not zero; no records means an honest empty review section. No credential image or private account-field fallback.

**Rationale:** `public_tutors` currently lacks approved gender; current `routers/tutors.py` rejects gender/rating and defaults to name. No verified-review persistence exists in the inspected migrations. These are delivery dependencies, not unresolved design choices or permission to invent data.

**Alternatives:** read private application gender, sort fictional ratings or silently remove features; rejected by FR-008/009/012/024. Proposal and review of owning source precede implementation of that dependency.

## R4 - Budget and stable discovery
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** Add categorical `budget_tier` on the backend; compare Decimal `hourly_rate * 8` to exact monthly bounds. Keep existing min/max hourly parameters for compatibility; combine explicit filters by intersection. Default to real rating descending, nulls last, profile UUID as stable final tie. Price orders also put null last. Institution retains current case-insensitive exact matching; do not introduce wildcard keyword semantics without a requirement.

**Rationale:** Source currently exposes hourly bounds, while FR-010 requires monthly comparison bands with exclusive/inclusive boundaries. Client-only filtering breaks counts/pagination.

**Alternatives:** convert each tier into rounded integer hourly limits or filter the returned page; rejected for boundary and total-count errors.

## R5 - Whole-request eligibility and external outcomes
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** Keep the existing candidate-list response for compatibility and add an owner-scoped selection-context read; enrich application summaries with authoritative parent recruitment status and outcome category. Render closed-unselected as assigned elsewhere only when parent assignment evidence supports it. No application action creates trial, payment or assignment.

**Rationale:** Current queue sees one page; database enforces the real invariant. Both ordinary closure and assignment produce `closed_unselected`. Existing retained-request read can supply parent status, but a batch summary avoids one query per application.

**Alternatives:** infer from displayed candidates or enum alone; rejected for false eligibility/outcomes. Contact/payment/reporting remain module-owned authorized destinations, not invented routes.

## R6 - Prototype and feedback
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** Use actual prototype function compositions (`search`, `profile`, `requestForm`, `scheduleMarkup`, `queue`, `applications`) and shared CSS tokens/Bridge Sans. Keep existing root Header/main/footer and navigation configuration. Split the form into learning details, official schedule, then review/publication, preserving safe fields between steps.

**Rationale:** Existing combined form/simple blocks do not match the user-approved layout. Static HTML cannot supply authentication, real writes or authoritative status. Shared guidelines govern tokens and responsive/accessibility behavior when prototype demo behavior differs.

**Alternatives:** embed the prototype as an iframe or only restyle borders; rejected because that preserves demo logic or misses structural anchors.

## R7 - Confirmed scope and governance
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** One to seven distinct weekdays, no Learner trial availability, no in-app trial date picker. Trial itself and existing financial/contact policies remain. Explicit user direction justifies the constitution II/V deviation; shared-document alignment is a team follow-up, not a fabricated amendment.

**Rationale:** Anh Võ confirmed both decisions on 2026-11-28. Current code already accepts one day; Vision describes direct coordination.

**Alternatives:** remove all official schedule fields or implement old trial-booking flow; both contradict the user's clarification.

## R8 - Verification and integration readiness
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** Keep fixture tests for deterministic states, add real isolated PostgREST/RLS and two-browser/concurrency evidence before claiming completion. UI fixture screenshots are labeled as such. Shared schema/review contracts, actual notification delivery and reporting/payment destinations have review/evidence gates.

**Rationale:** Existing browser script explicitly uses mocks. A successful public empty list does not prove writes, account isolation or cross-browser persistence.

**Alternatives:** reuse past checked tasks as rebuild evidence; rejected by FR-040. No unresolved technical choice is left disguised as a working integration; proposed interfaces and required owners are recorded in the contracts.

## R9 - Legacy selection event amounts
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Decision:** Treat existing `select_tuition_candidate` event `tuition_amount = r.budget` as original hour/session price; never as monthly tuition. Resolve monthly basis from the authoritative schedule and plan/amount/deadline through the financial owner. Version additive payload changes with the notification owner.

**Rationale:** Tuition X1 currently writes original budget and a relative `payment_open_by` value. Neither proves current applicable financial policy. Outbox creation is distinct from delivered email.

**Alternatives:** multiply commission against the raw event amount or assume the legacy deadline is current policy; rejected for incorrect financial communications.
