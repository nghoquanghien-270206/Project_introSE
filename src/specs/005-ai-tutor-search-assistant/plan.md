# Implementation Plan: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

**Branch**: `feat/ai-tutor-search-assistant` | **Date**: 2026-12-02 | **Spec**: [spec.md](file:///D:/HCMUS/Nam-3-Ki-1/Nhap-mon-CNPM/Project_introSE/src/specs/005-ai-tutor-search-assistant/spec.md)

**Input**: Feature specification from `/specs/005-ai-tutor-search-assistant/spec.md`

## Summary

Implement `UC-24 / AI-01` (**Trợ lý tìm gia sư & Giải đáp chính sách TutorBridge**) strictly for **Guests** and **signed-in Learners in Learner Mode**, reusing existing Supabase views and RLS tables with **zero new database migrations**. The FastAPI backend calls Google Gemini REST API via `httpx` (reading `GEMINI_API_KEY` and `GEMINI_MODEL` from `src/backend/.env`, with no deprecated sampling parameters on `gemini-3.6-flash` / `gemini-3.5-flash-lite` and no silent rule-based fallback on AI outage), enforces pre-LLM length/PII guardrails, runs a 3-zone MCP tool registry (Zone A public tutors + single curated policy catalogue; Zone B Learner-scoped JWT queries; Zone C Tutor/Admin excluded), and returns at most **2** deterministic `TutorCard` items per turn (`avatar_url`, `display_name`, `gender`, `applicant_group`, `profile_url`). The Next.js frontend mounts a floating, bottom-right anchored, fixed spacious (`420 × 580 px`) widget in `layout.tsx` (replacing the launcher on open, hidden in Tutor Mode and `/admin`, with an icon-only send button and 1-to-4-line auto-growing composer), links each tutor tile to `/tutors/[profile_id]`, and hands off normalized `subject` + `grade_level` to `/tutors?subject=...&grade_level=...`.

## Technical Context

**Language/Version**: Python 3.11 (Backend), TypeScript 5 / Node 22+ (Frontend)

**Primary Dependencies**: FastAPI, `httpx`, Pydantic v2, `python-dotenv` (no new packages in `requirements.txt`); Next.js 15, React 19, Tailwind CSS, `lucide-react`

**Storage**: Existing Supabase PostgreSQL & PostgREST (`public.public_tutors`, Learner RLS tables) + static policy file `docs/policies/learner-public-policy-catalogue.md` (**zero new migrations**, zero DB chat-history persistence)

**Testing**: `unittest` (`backend\.venv\Scripts\python.exe -u -m unittest discover -s backend/tests -t backend -v`), `tsc --noEmit --incremental false`, `node --experimental-strip-types --test`, `npm --prefix frontend run build`

**Target Platform**: Web application (Windows/Linux FastAPI server + Next.js App Router on desktop 1024–1440px & mobile 390–768px)

**Project Type**: Full-stack web application (`backend/` + `frontend/` + `docs/policies/`)

**Performance Goals**: 95% of normal assistant queries complete within 5 seconds (Vision NFR-06) using `gemini-3.6-flash` (`thinkingLevel: "MINIMAL"`) or `gemini-3.5-flash-lite`

**Constraints**: Strict fail-closed Guest/Learner isolation (no Tutor Mode or Admin tools), zero PII sent to Gemini, no silent local fallback on Gemini errors, no tuition pricing shown in chat, no UC/API jargon in customer-facing Vietnamese UI

**Scale/Scope**: Single floating assistant widget across public/Learner pages, 2 REST endpoints (`POST /api/ai/assistant`, `GET /api/ai/assistant/tools`), max 2 tutor tiles rendered per turn

## Constitution Check

*GATE: Passed before Phase 0 research and re-verified after Phase 1 design.*

- **I. Decoupled Multi-Tier Architecture & Separation of Concerns**: **PASS** — Next.js handles UI/tab state only; FastAPI owns validation, Gemini REST calls, and PostgREST orchestration; Supabase enforces relational views and RLS.
- **II. Role-Based Access Control & Dual-Role Context Isolation**: **PASS** — Widget hidden in Tutor Mode and `/admin`; backend derives identity/role exclusively from verified JWT (`active_role = 'learner'` required for Zone B) and rejects Tutor Mode personal lookups fail-closed.
- **III. Credential, PII & System Secrets Protection**: **PASS** — `GEMINI_API_KEY` stays server-only in `src/backend/.env`; phone/email/12-digit CCCD blocked client- and server-side before Gemini; no `SUPABASE_SERVICE_ROLE_KEY` used.
- **IV. Financial Consistency, Escrow Transparency & 30-Day Class Insurance**: **PASS** — Policy answers come solely from `docs/policies/learner-public-policy-catalogue.md` with effective dates; assistant refuses personal refund calculations.
- **V. Deterministic Booking & Schedule Consistency**: **PASS** — Strictly read-only; never mutates bookings, tuition requests, or schedules.
- **VI. Bounded AI Assistance & Advisory Output Validation**: **PASS** — Allowlist structured JSON (`IntentClassifierOutput`), deterministic DB-backed `TutorCard` rendering without `approved_bio` exposure, post-output PII redaction.
- **VII. Test-Driven Verification & Peer Review**: **PASS** — Dedicated backend unit/security tests (`test_ai_assistant.py`) and frontend guardrail tests (`assistantGuard.test.mts`) plus PR review gate before merge to `main`.

## Project Structure

### Documentation (this feature)

```text
src/specs/005-ai-tutor-search-assistant/
├── spec.md                              # Feature specification + Clarifications (Q1–Q5)
├── plan.md                              # This implementation plan
├── research.md                          # Phase 0 technical decisions & stash@{0} delta audit
├── data-model.md                        # Entities, Zone A/B/C boundaries, validation rules
├── quickstart.md                        # Verification commands & E2E scenarios
├── checklists/
│   └── requirements.md                  # Spec quality checklist (16/16 passing)
└── contracts/
    └── ai-assistant-api.yaml            # OpenAPI 3.1 contract
```

### Source Code (repository root)

```text
docs/policies/
└── learner-public-policy-catalogue.md   # Single curated public policy catalogue (Zone A)

src/backend/
├── main.py                              # Minimal edit: import & include ai_assistant_router
├── routers/
│   └── ai_assistant.py                  # POST /api/ai/assistant & GET /api/ai/assistant/tools
├── schemas/
│   └── ai_assistant.py                  # Pydantic request/response, TutorCard (4 fields), handoff
├── services/
│   ├── ai_guardrails.py                 # Length (2..500), PII block, normalization, output filter
│   ├── policy_catalogue.py              # Effective-date policy lookup from single .md file
│   ├── mcp_assistant_tools.py           # Zone A & Zone B read-only tools (zero Tutor/Admin tools)
│   └── ai_assistant.py                  # Gemini REST orchestration via httpx (no silent fallback)
└── tests/
    └── test_ai_assistant.py             # Validation, PII, prompt injection, IDOR/RBAC, Gemini error tests

src/frontend/src/
├── app/
│   └── layout.tsx                       # Minimal edit: mount <TutorSearchAssistantWidget />
├── components/
│   ├── ai/
│   │   └── TutorSearchAssistantWidget.tsx # Floating launcher, fixed 420x580 panel, auto-grow composer, 2-tile tutor links
│   └── tutors/
│       └── PublicTutorDirectory.tsx     # Read ?subject=&grade_level= + add grade_level dropdown
└── lib/ai/
    ├── types.ts                         # TypeScript contracts matching ai-assistant-api.yaml
    ├── api.ts                           # Fetch client + latest-request-wins race controller
    └── __tests__/
        └── assistantGuard.test.mts      # Client validation, PII regex, race guard tests
```

**Structure Decision**: Reuse the existing `src/backend/` + `src/frontend/` + `docs/policies/` monorepo layout without introducing new packages or database migrations. Selectively adapt `stash@{0}` backend/policy drafts while applying the 5 clarified deltas documented in `research.md §7`.

## Workstream Breakdown

1. **Workstream 1 — Policy Docs & Database/RLS Audit**: Create/verify `docs/policies/learner-public-policy-catalogue.md` with effective dates, sources, sections, and versions; confirm read-only usage of `public.public_tutors` (including `approved_gender`) and Learner RLS tables (`0` new migrations).
2. **Workstream 2 — Backend (`FastAPI + httpx + MCP 3-Zone Tools`)**: Implement `schemas/ai_assistant.py`, `services/ai_guardrails.py`, `services/policy_catalogue.py`, `services/mcp_assistant_tools.py`, `services/ai_assistant.py`, `routers/ai_assistant.py`, wire into `main.py`, and add comprehensive unit/security tests in `tests/test_ai_assistant.py`.
3. **Workstream 3 — Frontend (`Next.js + Shared UI + Directory Handoff`)**: Implement `lib/ai/types.ts`, `lib/ai/api.ts`, `lib/ai/__tests__/assistantGuard.test.mts`, `components/ai/TutorSearchAssistantWidget.tsx` (hidden in Tutor Mode & `/admin`, max 2 clickable tutor tiles with avatar/name/gender/group, resizable desktop panel, mobile responsive), mount in `app/layout.tsx`, and update `PublicTutorDirectory.tsx` for `?subject=&grade_level=` + grade filter.
4. **Workstream 4 — Final Verification & Acceptance Audit**: Execute full backend unittest suite (outside sandbox on Windows), `tsc --noEmit --incremental false`, `node --experimental-strip-types --test`, and `npm --prefix frontend run build`; verify `SC-001`–`SC-007`.

## Complexity Tracking

No Constitution violations. All architectural boundaries and security gates pass without exceptions.
