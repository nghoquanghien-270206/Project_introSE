# Implementation Plan: Tuition Request, Tutor Search & Class Applications

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

**Specification:** [spec.md](spec.md)

## Summary

Maintain UC-12–UC-16: non-rate public tutor discovery, three-step tuition request creation, public class cards, applications, and candidate selection with reserve retention. Correct edited-draft exits without changing the server publication contract, shared authentication, teaching calendar, schedule reporting, or payments.

The correction protects same-tab header/logo/account/form links and browser Back/Forward. Cancel preserves URL, step, input and reconciliation state. Confirm discards the draft and continues the intended navigation once. Pristine forms and wizard step changes do not prompt. Schedule/payment controls remain disabled placeholders; navigation integration remains incomplete.

## Technical Context

- **Frontend:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS. Use the existing AuthContext, root layout, Header, PrivateArea, SignInRequired and Dialog. Keep one main landmark, Bridge Sans 400/700, and labels/actions/statuses at least 14 px.
- **Backend:** FastAPI with httpx and forwarded user JWTs. Public/private DTOs and RLS remain authoritative. No new endpoint, draft table, persistent browser storage or authorization mechanism is required by the correction.
- **Data:** Existing tuition requests, private details, availability slots, applications, public tutor profiles and events retain their schemas. Per-session creation, uniform duration, exact legacy units, and four-week estimates remain unchanged.
- **Verification:** unittest/mock transport, Vitest/RTL, validation tests, TypeScript, build, isolated local browser fixtures, and a separate live-acceptance tier. Browser-history acceptance uses the project's installed Edge/Chromium environment; other engines, real mobile browser prompts and unavailable browser capabilities are not claimed verified.
- **Scope footprint:** Wizard component and a Tuition-local leave-guard helper; existing unit/browser test files and feature documents. No unrelated Header, AuthContext, root-router or external module redesign. A broader history tracker would require a new design review rather than an implicit fallback.

## Constitution Check

**Overall gate: FAIL — unresolved governance alignment (T001).** This document is a design draft and does not authorize implementation or declare the feature Done.

| Principle | Check | Status |
| --- | --- | --- |
| I: separated tiers | UI owns transient draft/dialog state; backend and RLS own persisted data | Aligned |
| II and V: availability and trial scheduling | Constitution requires at least two free days and in-system trial-slot selection; feature requires official schedules from one day and no trial-slot booking | Unresolved conflict; CRITICAL in analyze |
| III: private data | No extra public fields, keys, cross-account drafts or contact release | Aligned |
| IV: financial consistency | Preserve per-session estimates, legacy units, commission/insurance and contact-release rules | Aligned within Tuition; downstream unchanged |
| VI: AI boundaries | No AI workflow changes | Aligned |
| VII: verification and review | New regressions must precede fix completion; approval and governance resolution are not inferred from local tests | Open until verified |

Constitution alignment is assigned to Nguyễn Hồ Quang Hiển and has not been completed. Amendments require the separate governance process, including the required team vote and peer review. Do not amend or reinterpret the constitution inside this correction. DB hardening (T009), navigation integration (T031), and live acceptance (T049–T050) also remain incomplete until independently verified.

## Phase 0: Research Decisions

See [research.md](research.md) for decisions and rejected alternatives. The current bug is a coverage gap: beforeunload protects document unload, while Next Link navigation from the header does not call the wizard's form-only leave handler.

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
- UC-14 uses explicit per-session publication, a uniform session duration, fixed or capacity-based flexible schedules, private-address separation and duplicate-safe publication reference. No trial-slot form or durable draft storage.
- UC-15 list/detail return all public class context and schedule ranges. Verified Tutor application preserves the target class unit and rejects duplicates, self-application and ineligible roles.
- UC-16 atomically selects one candidate, retains pending reserves, and reads external trial/assignment/contact-release state. Selection never performs payment, assignment or premature private-contact release.
- UC-15 My Applications uses mutually exclusive statuses and eligible pending withdrawal. Selected applications show disabled schedule/payment placeholders, including with an engagement_id; destination integration remains an incomplete part of T031.

### Interfaces & document navigation

- [UI routes and states](contracts/frontend-routes-and-ui.md): guarded exits, placeholder boundary and visible states.
- [API contract](contracts/tuition-api.json): unchanged by the leave-guard correction.
- [Data model](data-model.md): persisted invariants plus transient guard state.
- [Quickstart](quickstart.md): reproducible local checks, browser regression matrix and separate live acceptance.
- [Prototype and images](../../../docs/analysis-and-design/tuition_request_search_specifications.md#4-desktop--mobile-ui-evidence): fixture illustrations, not live integration evidence.

## Verification & Task Order

Keep T001–T050 and their technical dependencies. Reopen incomplete wizard/handoff work; do not erase tested behavior or mark an unintegrated handoff complete.

Correction order: T051 (unit regression) and T052 (browser-history design proof), then T053 (scoped guard), T054 (real App Router/header browser regressions), and T057 (validation/build). T055 covers disabled handoff regressions; T056 covers documentation consistency; T058 covers native warning, keyboard and auth cleanup. See [tasks.md](tasks.md).

Required browser matrix: desktop/mobile navigation and account links, logo, form cancel, Back and Forward from a middle entry, cancel/confirm, unchanged history length, preserved future entry, rapid repeat, Escape/focus, pristine draft, step navigation, new-tab/hash behavior, publish/reconciliation, sign-out/account change/expiry. Run local fixtures without shared DB writes. Local browser success is distinct from Supabase live acceptance.

## Post-Design Gate & Complexity

No new persisted data, backend endpoint, third-party routing library or shared auth/financial workflow is introduced. Browser restoration complexity is constrained to a tested wizard-local adapter. The capability proof is required; the design does not label browser behavior verified before that test runs.

The constitution conflict remains CRITICAL and T001 remains open. Draft design/tasks can be reviewed, but analyze must not report an overall PASS or authorize implementation while this conflict remains unresolved. No external integration or live test is marked complete.
