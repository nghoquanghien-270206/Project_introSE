# Implementation Plan: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

## Summary

Implement `UC-24 / AI-01` (**Trợ lý tìm gia sư & Giải đáp chính sách TutorBridge**) for **Guests** and **signed-in Learners in Learner Mode**, reusing existing public read-only views with **zero new database migrations**. The FastAPI backend calls Google Gemini REST API via `httpx` (`GEMINI_API_KEY` and `GEMINI_CHAT_MODEL` from `src/backend/.env`, defaulting to `gemini-3.5-flash-lite` with no deprecated sampling parameters and no silent local rule-based fallback on outage), enforces pre-LLM `2–500` character length and PII guardrails, runs Zone A read-only tools (`search_public_tutors`, `search_policy_catalogue`), requires all three mandatory criteria (`applicant_groups`, `subject`, `grade_level`) plus optional `teaching_area`, scans the complete eligible `public.public_tutors` dataset (paginating beyond 60 rows and raising errors on incomplete queries), randomly samples up to **3** distinct `TutorCard` items without ranking (`avatar_url`, `display_name`, `gender`, `applicant_group`, `profile_url`), executes a bounded 4-stage policy harness (`Gemini Classify` → `Multi-Excerpt Retrieval` up to 3 non-conflicting topics → `Gemini Grounded Synthesis` via shared `_post_gemini_json` → `Output Verifier` via `verify_policy_synthesis_output`, preceded by `Input Guardrails` and wrapped with per-turn `trace_id` logging while keeping policy source/version metadata strictly server-side), and replies in friendly `mình – bạn` Vietnamese. The Next.js frontend mounts a floating, bottom-right anchored, fixed spacious (`420 × 580 px`) widget in `layout.tsx` (replacing the launcher on open, hidden in Tutor Mode and `/admin`, with focus management, IME-safe Enter handling, 1-to-4-line auto-growing composer, **Bỏ lọc khu vực**, and transparent **Dùng bộ lọc** prefill disclosure), links each tutor tile to `/tutors/[profile_id]`, and hands off supported criteria to `/tutors?subject=...&grade_level=...`. Note that `contracts/ai-assistant-api.yaml` (`POST /api/ai/assistant`), `src/frontend/`, `docs/analysis-and-design/`, and `src/supabase/migrations/` require zero changes for this policy-harness upgrade.

## Technical Context

**Language/Version**: Python 3.11 (Backend), TypeScript 5 / Node 22+ (Frontend)

**Primary Dependencies**: FastAPI, `httpx`, Pydantic v2, `python-dotenv` (no new packages in `requirements.txt`); Next.js 15, React 19, Tailwind CSS, `lucide-react`

**Storage**: Existing Supabase PostgreSQL & PostgREST (`public.public_tutors`) + static server-only policy file `docs/policies/learner-public-policy-catalogue.md` (**zero new migrations**, zero DB chat-history persistence)

**Testing**: `unittest` (`backend\.venv\Scripts\python.exe -u -m unittest discover -s backend/tests -t backend -v`), `tsc --noEmit --incremental false`, `node --experimental-strip-types --test`, `npm --prefix frontend run build`

**Target Platform**: Web application (Windows/Linux FastAPI server + Next.js App Router on desktop 1024–1440px & mobile 390–768px)

**Project Type**: Full-stack web application (`backend/` + `frontend/` + `docs/policies/`)

**Performance Goals**: Complete AI assistant response within 5 seconds under normal external service availability (`NFR-06`) and tutor search/filter within 2 seconds up to 1,000 profiles (`NFR-04`)

**Constraints**: Allowlist 4 intents (`tutor_search`, `policy_answer`, `clarify`, `out_of_scope`), Guest + Learner Mode only (hidden in Tutor Mode and `/admin`), zero PII sent to Gemini, no silent local fallback on Gemini errors, no tuition pricing or ranking labels in chat, no internal policy metadata in customer-visible API responses, natural `mình – bạn` Vietnamese without UC/API jargon

**Scale/Scope**: Single floating assistant widget across public/Learner pages, 1 REST endpoint (`POST /api/ai/assistant`), up to 3 distinct unranked tutor tiles per turn

## Architecture & Security Boundaries

- **Decoupled Multi-Tier Architecture (Constitution Principle I — PASS)**: Next.js handles UI and transient browser-tab state only; FastAPI owns validation, Gemini REST calls, multi-excerpt policy lookup, and complete PostgREST pagination; Supabase enforces `public.public_tutors` security-barrier view isolation.
- **Role & Scope Isolation (Constitution Principle II — PASS)**: Widget is hidden in Tutor Mode and `/admin`; backend exposes zero Tutor Mode or Admin tools and enforces 4-intent allowlist classification.
- **PII & Secrets Protection (Constitution Principle III — PASS)**: `GEMINI_API_KEY` stays server-only in `src/backend/.env`; phone/email/12-digit CCCD blocked client- and server-side before Gemini; zero `SUPABASE_SERVICE_ROLE_KEY` usage; post-output PII redaction.
- **Financial & Policy Grounding (Constitution Principle IV & VI — PASS with documented PA4 variances)**: Policy answers run through a bounded 4-stage policy harness (`Gemini Classify` → `Multi-Excerpt Retrieval` → `Gemini Grounded Synthesis` → `Output Verifier`, preceded by `Input Guardrails` and wrapped with per-turn `trace_id` logging) using solely `docs/policies/learner-public-policy-catalogue.md` (covering free learner usage and direct tuition negotiation alongside tutor fee rules) with effective-date checks and version-conflict protection; source/version metadata remains server-only; assistant refuses personal refund calculations.
- **Read-Only Non-Invasive & Verified Operation (Constitution Principle V & VII — PASS)**: Never mutates bookings, tuition requests, profiles, or search history; accompanied by automated backend/frontend unit tests.

## Project Structure

### Design Artifacts

```text
src/specs/005-ai-tutor-search-assistant/
├── spec.md                              # Feature specification (UC-24 / AI-01)
├── plan.md                              # Implementation plan
├── research.md                          # Technical decisions & architecture notes
├── data-model.md                        # Entities, Zone A/C boundaries, validation rules
├── quickstart.md                        # Verification commands & E2E scenarios
├── checklists/
│   └── requirements.md                  # Spec quality checklist
└── contracts/
    └── ai-assistant-api.yaml            # OpenAPI 3.1 contract
```

### Source Code

```text
docs/policies/
└── learner-public-policy-catalogue.md   # Single curated public policy catalogue (server-only metadata)

src/backend/
├── main.py                              # Minimal edit: import & include ai_assistant_router
├── routers/
│   └── ai_assistant.py                  # POST /api/ai/assistant
├── schemas/
│   └── ai_assistant.py                  # Pydantic request/response, TutorCard (4 fields), handoff, internal PolicySynthesisOutput
├── services/
│   ├── ai_guardrails.py                 # Length (2..500), PII block, normalization (subject, grade, group, area), output filter & policy verifier
│   ├── policy_catalogue.py              # Multi-excerpt effective-date & version-conflict policy lookup from single .md file
│   ├── mcp_assistant_tools.py           # Zone A read-only tools (full paginated scan, random <=3 selection)
│   └── ai_assistant.py                  # Bounded Agent Harness: shared _post_gemini_json, classify + grounded policy synthesis + trace_id logging (no silent fallback)
└── tests/
    └── test_ai_assistant.py             # Validation, PII, 3-criteria + area search, pagination >60, policy harness synthesis/verifier/conflict, Gemini errors

src/frontend/src/
├── app/
│   └── layout.tsx                       # Minimal edit: mount <TutorSearchAssistantWidget />
├── components/
│   ├── ai/
│   │   ├── assistant-motion.css         # Panel rise animation + prefers-reduced-motion
│   │   └── TutorSearchAssistantWidget.tsx # Floating launcher, fixed 420x580 panel, <=3 tutor tiles, Bỏ lọc khu vực, Dùng bộ lọc disclosure
│   └── tutors/
│       └── PublicTutorDirectory.tsx     # Reads ?subject=&grade_level= + grade_level dropdown
└── lib/ai/
    ├── types.ts                         # TypeScript contracts matching ai-assistant-api.yaml
    ├── api.ts                           # Fetch client + latest-request-wins race controller
    └── __tests__/
        └── assistantGuard.test.mts      # Client validation, PII regex, handoff disclosure, race guard tests
```

## Workstream Breakdown

1. **Workstream 1 — Policy Catalogue & Spec Kit Alignment**: Update `docs/policies/learner-public-policy-catalogue.md` (plain Vietnamese text, learner-free platform access + direct tuition negotiation rules, 3-criteria & area scope) and synchronize `spec.md`, `plan.md`, `data-model.md`, `research.md`, `quickstart.md`, `contracts/ai-assistant-api.yaml`, and `tasks.md`.
2. **Workstream 2 — Backend (`FastAPI + httpx + Zone A Tools + Policy Harness`)**: Update `schemas/ai_assistant.py` (`PolicySynthesisOutput`), `services/ai_guardrails.py` (`INTERNAL_METADATA_LEAK_RE`, `verify_policy_synthesis_output`), `services/policy_catalogue.py` (multi-excerpt retrieval up to 3 topics + conflict checks), `services/mcp_assistant_tools.py`, `services/ai_assistant.py` (shared `_post_gemini_json`, `_synthesize_policy_with_gemini`, Output Verifier gate, per-turn `trace_id` logging), `routers/ai_assistant.py`, and `tests/test_ai_assistant.py`.
3. **Workstream 3 — Frontend (`Next.js + Shared UI`)**: Already aligned (`lib/ai/types.ts`, `components/ai/TutorSearchAssistantWidget.tsx`, `lib/ai/__tests__/assistantGuard.test.mts`); zero frontend changes needed for the server-side policy harness.
4. **Workstream 4 — Final Verification & Acceptance Audit**: Execute backend unittest suite, frontend `tsc --noEmit`, frontend AI & Tutor unit tests, and `npm --prefix frontend run build`; verify `SC-001`–`SC-007`.

## Complexity Tracking

Zero database schema changes or new migrations required. The following historical variances between Constitution v1.0.0 and finalized PA4 requirements are documented here (deferred for a separate Constitution PR per Governance §2 & §4):

| Constitution Reference | PA4 Authoritative Rule | Justification |
| --- | --- | --- |
| Principle VI (`budget`, `schedule` AI search parameters) | `UC-24 / AI-01` & `FR-005` forbid filtering by schedule, teaching format, or budget and disclose them as unfiltered preferences | Public tutor records do not expose live schedule availability or in-chat tuition rates; limiting filters to `applicant_groups`, `subject`, `grade_level`, and optional `teaching_area` prevents false promises. |
| Principle IV (static `30%` prepaid / `35%` postpaid fees) | Vision §5.1.5 defines dated pilot (`2026-12-01..2027-01-31` UTC+7: 30% prepaid or 35% postpaid + separate refundable `100,000 VND` deposit) and post-pilot (`2027-02-01` onwards: 35% prepaid for new commitments) | Effective-date policy retrieval aligns customer answers with the approved Vision schedule rather than outdated static copy. |
| AI Governance (`Gemini Pro API ... SDKs`) | Vision §4.1/§5.1.9 specifies `Google Gemini API`; backend uses `gemini-3.5-flash-lite` over server-side `httpx` REST | Keeps `GEMINI_API_KEY` strictly server-side with zero added SDK dependencies in `requirements.txt`. |
