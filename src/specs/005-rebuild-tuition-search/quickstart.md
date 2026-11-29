# Quickstart and Acceptance Validation
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Date:** 2026-11-28. This guide describes future validation after implementation. Planning does not install packages, run migrations, write test records, start servers or claim test completion. Proposed draft/search endpoints will not work on the current baseline.

## Prerequisites and configuration
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Use the feature checkout with Node compatible with the locked Next.js15 dependency, npm and Python3.11+. Record `node --version`, `npm --version`, `python --version`, source commit and migration versions in evidence. A test Supabase project must contain reviewed X1/X2 plus the new approved migrations and owning public profile/review sources. Do not apply proposed migrations to the shared project during Plan.

Use isolated, consented test accounts: owner Learner, other Learner, approved TutorA/B, unverified Tutor, suspended Tutor, Admin, and Guest. Approved accounts must have real authenticated identities and appropriate modes. Keep credentials in ignored environment files; never paste tokens into evidence. Fixture Auth state is insufficient for real write tests.

From the feature checkout's `src/backend` directory, PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Copy only if `.env` is absent; preserve an already configured environment. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or documented legacy anon alternative) and `FRONTEND_ORIGIN=http://localhost:3000`. Backend uses caller tokens and RLS, not a service-role override. Start in that directory:

```powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

In a second terminal at `src/frontend`:

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Again, copy only if absent. Set `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to the same project's public configuration. No secret/service-role key in any `NEXT_PUBLIC_*` variable. Start:

```powershell
npm run dev -- --port 3000
```

Open `http://localhost:3000` and backend docs `http://localhost:8000/docs`. Keep both servers running. Rendering and a public200 empty list only establish startup/read connectivity, not end-to-end readiness. If port3000 is occupied, choose another local port and update backend allowed origin and test base URL together; preserve other user preview servers.

## Existing automated checks
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

From `src/backend`:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

From `src/frontend`:

```powershell
npm run test:tuition
npm run build
```

With Next running locally, run the existing fixture browser checks:

```powershell
$env:TUITION_TEST_BASE_URL = 'http://localhost:3000'
$env:TUITION_SNAPSHOT_DIR = './test-results/tuition-fixtures'
npm run test:tuition:browser
```

The existing script uses installed Microsoft Edge by default and mocked API/Auth responses. Missing browser setup must be reported; do not treat skipped tests as passes. The screenshot directory is fixture evidence and must be ignored by Git unless deliberately curated/redacted. New draft/reputation/live integration scenarios require implementation-stage tests; no nonexistent command is presented as available here.

## Integrated acceptance sequence
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Run | Procedure / required observed result | Coverage |
| --- | --- | --- |
| 1: discovery | Seed approved real public profiles/reviews, hidden profiles and null prices/ratings. Exercise combined filters, all budget boundaries, default rating/price ordering and page10 maximum. Back from profile returns filters/page/scroll. | US1/2, FR-002-012, SC-001-003/005 |
| 2: private draft | Learner saves incomplete step1, then valid official schedule at step2. Same account in a second browser recovers last confirmed values/progress. Other account/Guest/Tutor Mode cannot retrieve draft by UUID. Concurrent edits conflict without overwrite. | US3/4, FR-013-020/024-026/039, SC-007 |
| 3: tuition | Fixed one-day session, unequal fixed hourly ranges, flexible sufficient/insufficient capacity, overlaps, empty schedule, online address removal. One distinct day succeeds; no trial inputs. 200k/hour x4weekly hours x4 =3.2m; 200k/session x2 x4 =1.6m. | FR-014-018/031a, SC-006 |
| 4: publication | Final review/publication survives reload, appears in owner and public projections without private values. Drop response after a committed write; reconcile same key. Race same-draft publication/discard/update; exactly one coherent result and no resumable published draft. | FR-019-021/036-038, SC-004/005/007 |
| 5: application | Guest sign-in modal/focus, wrong mode/unverified rejection, real Tutor confirmation, duplicate concurrent apply, lost response reconciled via own history. Withdrawal only when eligible; pair never recreated. Public/retained detail excludes private address. | US5/7, FR-022-028/033/036-039, SC-004/005 |
| 6: selection | Owner selects with active candidate on another page; two concurrent confirmations yield one active choice. Other Learner/Admin cannot act as owner. Reserves stay pending during trial. Ordinary closure differs from externally recorded assignment elsewhere and own assignment. | US6, FR-025-032/035, SC-004/008 |
| 7: handoffs | Verify actual owner routes/IDs/permissions when supplied; otherwise record disabled explanations. Confirm monthly basis/unit/event version and external policy; delivery evidence from notification owner, not outbox success. | FR-031/034/035, SC-008 |
| 8: resilience/layout | Inject safe401/403/404/409/422/503 and unknown late write results. Switch account during requests; no stale private data. Capture layout/state matrix in UI contract at all widths and200% text, keyboard/focus/font checks. | FR-002-007/020/036-040, SC-001/002/005/007 |

Real concurrency tests use controlled simultaneous requests and inspect authoritative records, not only disabled buttons. Record requests/statuses with redacted identities, row counts and both participant reload results. For unknown writes, distinguish a simulated network failure from a confirmed database commit and preserve the original publication payload.

Performance acceptance uses 1,000 approved profiles, documented machine/network/data sizes, measured95th percentile for search<=2s and usable pages<=3s, and a separate100-concurrent-user basic-operation run. Add a bounded reproducible load runner during implementation; no current performance result is claimed. Keep load/concurrency isolated from the group's shared development data.

## Evidence and completion
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Maintain a matrix per US/FR/SC with source commit, schema/source versions, fixture/live marker, input, expected/observed result, screenshot/trace reference, failures and owning dependency. No secrets, real contacts or credential images. Capture layout against the prototype and real persisted outcomes separately. Review required public-source/draft migrations and owning handoffs before claiming full feature readiness; merge/peer approval/Notion completion are separate delivery steps, not performed by this guide.
