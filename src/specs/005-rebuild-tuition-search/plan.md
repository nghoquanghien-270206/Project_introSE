# Implementation Plan: Rebuild Tuition Request & Tutor Search
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Branch:** `codex/tuition-speckit-rebuild` | **Date:** 2026-11-28 | **Spec:** [spec.md](spec.md)

**Input:** UC-12 through UC-16, seven journeys, FR-001 through FR-040 plus FR-031a. This is Phase 0/1 design, not implementation or a completed-work claim. Setup resolved the feature alias `005-rebuild-tuition-search`; the actual Git branch remains the branch above, baseline `4993cd2`.

## Summary
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Recompose the Tuition pages around the approved prototype while retaining the existing FastAPI, authenticated Supabase access, atomic publication and candidate lifecycle. Add durable account-owned drafts, exact monthly comparison filters, whole-request queue metadata and evidence-based application outcomes. Extend discovery only through approved public Tutor/review projections. Regular learning starts at one day/week; the Tutor and Learner arrange trial dates privately, with no trial-slot UI or trial scheduling mutation.

Design details: [research](research.md), [data model](data-model.md), [API contracts](contracts/api.md), [UI and integration contracts](contracts/ui-and-integrations.md), [validation guide](quickstart.md).

## Technical Context
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Language/Version:** TypeScript and React 19 / Next.js 15; Python 3.11+ is the planned development runtime (record actual interpreter version in validation evidence, not inferred from requirements).

**Primary Dependencies:** Existing Tailwind, Zod, react-hook-form, lucide-react, Supabase Auth client; FastAPI, Pydantic, httpx, python-dotenv and uvicorn. Retain existing lockfile/package choices; no UI framework replacement or dependency upgrade required by this plan.

**Storage:** Supabase PostgreSQL, X1/X2 tables/RPCs/RLS; proposed private draft table and reviewed public discovery projections. Backend uses caller JWT with publishable/anon key. Browser uses Supabase for authentication, not relational writes. No new file storage needed.

**Testing:** Existing Python unittest/HTTP mocks, Node tuition tests, Playwright fixture browser script and build. Add meaningful contract, real PostgREST/RLS integration, concurrency and two-browser draft recovery coverage. Fixtures prove UI states, not persistence.

**Target Platform:** Browser frontend and separately hosted FastAPI service; responsive widths 390/768/1024/1440. Deployment host remains with the deployment owner; no hosting migration in this feature.

**Project Type:** Existing web frontend + REST backend + PostgreSQL migrations.

**Performance Goals:** SC-003: usable pages <=3s, search <=2s for 1,000 public profiles, >=95% of documented samples, plus a separate 100-concurrent-user run. Record device, data, network and server profile; no achievement is claimed now.

**Constraints:** Shared shell/tokens, 1,200px container and 720px form; strict public/private projection; stable publication references; one candidate selected under contention; no blind retry after uncertain writes. Full gender/rating/draft requirements remain in scope even where new shared contracts are needed.

**Scale/Scope:** Seven actor journeys, three form steps, public discovery/detail/board, owner requests/queue, Tutor applications/history. No trial booking, chat implementation, payment settlement, verification or review creation.

## Constitution Check
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Pre-research gate evaluated against constitution 1.0.0; post-design re-evaluation is recorded below. Explicit user decisions govern this feature; deviations are justified rather than silently reported compliant.

| Principle / gate | Pre-research | Post-design evidence |
| --- | --- | --- |
| I: tiers | Pass | UI -> FastAPI -> caller-authorized PostgREST/RPC. No direct browser DB or AI operations. |
| II: actor isolation | Pass with documented schedule exception | Owner Learner/Tutor Mode checks plus RLS; direct access and mode changes tested. One-day exception below. |
| III: privacy/secrets | Pass | Private draft/address projections; no secrets in artifacts; approved public gender/reviews only. Private contact coordination grants no contact access. |
| IV: money | Pass within scope | Four-week tuition calculation; no new commission/trial pricing/settlement logic. Old fee wording versus dated Vision remains outside these write paths. |
| V: scheduling/contention | Justified deviation | User removed in-app trial scheduling and confirmed one regular-learning day. Existing transactional candidate/application constraints retained. |
| VI: AI | Pass | No new AI surface or direct model invocation. |
| VII: tests/review/DoD | Design pass; delivery pending | Validation layers and evidence matrix below. No peer approval, merge or live test completion asserted. |

**User-authorized exception:** On 2026-11-28 Anh Võ explicitly retained regular fixed/flexible learning schedules, removed Learner trial availability/in-app trial scheduling, and allowed learning from one day/week. Implement this product baseline; do not reintroduce trial slots to satisfy stale constitution II/V text. Plan records a shared-document reconciliation follow-up for the team. This is not evidence of a ratified constitution amendment. Financial/contact rules remain owned integrations.

**Gate result:** Design may proceed with this explicit justified deviation. New shared schema/public projections must receive owner review before their implementation is accepted; integrations are not declared complete while those contracts or evidence are missing.

## Project Structure
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

### Documentation (this feature)

```text
specs/005-rebuild-tuition-search/
  spec.md
  current-contracts-and-gaps.md
  checklists/requirements.md
  plan.md
  research.md
  data-model.md
  contracts/api.md
  contracts/ui-and-integrations.md
  quickstart.md
```

`tasks.md` belongs to the next stage and is not generated here.

### Source Code (relative to src/)

```text
frontend/src/app/{tutors,classes,requests,applications}/
frontend/src/components/requests/{TutorViews,RequestViews,TuitionRequestForm,shared}.tsx
frontend/src/components/navigation/{Header.tsx,navigation.ts}
frontend/src/lib/tuition.ts
frontend/src/app/{layout.tsx,globals.css}
frontend/scripts/{test-tuition.test.mjs,test-tuition-browser.mjs}
backend/routers/{requests.py,tutors.py}
backend/schemas/requests.py
backend/services/tuition.py
backend/tests/test_requests.py
supabase/migrations/
```

**Structure Decision:** Retain the combined frontend/backend feature structure. Extract reusable feature cards, panels, status feedback and schedule summaries under `components/requests/` as needed; keep route files thin and reuse root layout. Add schema/routes/service modules for drafts only where separation improves ownership. Apply additive reviewed migrations; never rewrite applied X1/X2 files. Do not transplant the unfinished `ui-polish` worktree wholesale.

## Delivery Sequence and Requirement Coverage
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

These are implementation boundaries for the later Tasks stage, not executable task records.

| Slice | Design/output | Coverage and proof |
| --- | --- | --- |
| A: shared boundary | Public profile/reputation proposal, durable draft contract, existing route ownership, authorization matrix | FR-001/024-026/039; review proposed schema and verify direct API/RLS denial |
| B: prototype composition | Shared panels/cards/feedback, route active states, URL/list restoration, responsive and keyboard behavior | FR-002-007; SC-002 screenshots and focus/navigation checks |
| C: discovery | Exact monthly tiers, profile-ID links, approved gender/reputation ordering/reviews | FR-008-012; US1/2 filter totals, ties, missing values, budget boundaries |
| D: creation | Three-step editor, private durable draft/CAS, regular schedule, exact tuition, atomic publication/reconciliation | FR-013-021/031a/036-038; US3/4, SC-004/006/007 |
| E: board/history | Full public cards/details, confirmed application and private retained history | FR-022-028/033/036-039; US5/7 privacy/reload/pair uniqueness |
| F: queue/integrations | Whole-request selection eligibility, reserves, truthful outcomes, reporting/payment links and events | FR-029-035/036-039; US6/7 competing selections and authorized external outcomes |
| G: integrated evidence | Real test accounts/data, request traces, screenshots, load/performance and failure recovery | FR-040; SC-001-008, distinguish fixture/live results |

Carry G01-G10 from the inventory: G01->B; G02/G03->A/C; G04->A/D; G05/G06->E/F; G07/G08->F; G09->B/G; G10->the documented exception and team reconciliation. Missing external capabilities never become fabricated successful states or silent scope deferrals.

## Complexity Tracking
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Deviation / addition | Why needed | Simpler alternative rejected because |
| --- | --- | --- |
| One regular-learning day; external trial coordination instead of constitution II/V booking | Explicit user decisions and current Vision boundary | Two-day/trial-slot enforcement contradicts the confirmed feature scope. |
| Private durable draft with revision and publication association | FR-019/021 requires cross-browser recovery and safe uncertain writes | sessionStorage cannot recover in another browser; delete-after-publish via separate calls leaves races. |
| Reviewed public gender/reputation projection | FR-008/009/012 requires real approved sources | Private account fields, mock reviews or dropping filters fails privacy or scope. |

No extra service, privileged browser key, new messaging system or local settlement engine is introduced.
