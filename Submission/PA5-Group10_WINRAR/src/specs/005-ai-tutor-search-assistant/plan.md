# Implementation Plan: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

## Summary

Implement `UC-24 / AI-01` (**Trợ lý tìm gia sư & Giải đáp chính sách TutorBridge**) for **Guests** and **signed-in Learners in Learner Mode**, reusing existing public read-only views with **zero new database migrations**. The FastAPI backend calls Google Gemini REST API via `httpx` (`GEMINI_API_KEY` and `GEMINI_CHAT_MODEL`, falling back to `GEMINI_MODEL`, then defaulting to `gemini-3.5-flash-lite` from `src/backend/.env`, enforcing `finishReason == "STOP"` when present before JSON parsing, with no deprecated sampling parameters and no silent local rule-based fallback on outage), operates `POST /api/ai/assistant` as a public Zone A endpoint without invoking caller auth validation (preventing unnecessary auth roundtrips and stale-token failures), enforces pre-LLM `2–500` character length and PII guardrails, runs Zone A read-only tools (`search_public_tutors`, `search_policy_catalogue`), requires all three mandatory criteria (`applicant_groups`, `subject`, `grade_level`) plus optional `teaching_area` (supporting HCMC aliases and concrete non-HCMC Vietnamese areas such as `Quận Cầu Giấy` or `Hà Nội` without infinite area clarification loops when Gemini extracts a concrete area), scans the complete eligible `public.public_tutors` dataset (paginating beyond 60 rows, applying exact/word-boundary subject and grade matching in `ai_guardrails.py` so `"Lý"` never matches `"Địa lý"` and `"Lớp 1"` never matches `"Lớp 10/11/12"`, and raising errors on incomplete queries), randomly samples up to **3** distinct `TutorCard` items without ranking (`avatar_url`, `display_name`, `gender`, `applicant_group`, `profile_url`), executes a bounded 4-stage policy harness (`Gemini Classify` → `Multi-Excerpt Retrieval` up to 3 non-conflicting topics from the runtime-bundled `src/backend/data/learner-public-policy-catalogue.md` synchronized with `docs/policies/learner-public-policy-catalogue.md` and aligned with Vision rules: per-session four-week tuition calculation, manual 24h Admin deposit return transfer with reference and private proof, contact unlock vs `Assigned` status, 24h QR/schedule windows without an in-app trial booking wizard, 30-day insurance from first paid lesson taught plus 100% pre-start refund via Admin arbitration, optional ordinary evidence vs parent-fault deposit evidence; ignoring client `reference_date` overrides in production via `APP_ENV=production` or `VERCEL_ENV=production` → `Gemini Grounded Synthesis` via shared `_post_gemini_json` → `Output Verifier` via `verify_policy_synthesis_output`, preceded by `Input Guardrails` and wrapped with per-turn `trace_id` logging while keeping policy source/version metadata strictly server-side), routes support handoffs to `/support/new`, and replies in friendly, non-repetitive `mình – bạn` Vietnamese (handling standalone social greetings/thanks via `_gemini_config`-gated `detect_social_turn` to preserve active criteria without re-running search, returning contextual `out_of_scope` refusals free of quoted command scripts, and opening policy answers directly via `_strip_leading_greeting`). The Next.js frontend mounts a floating, bottom-right anchored, fixed spacious (`420 × 580 px`) widget in `layout.tsx` (replacing the launcher on open, completely hidden while auth state is loading via `isLoading`, for System Administrators via `isAdmin`, in Tutor Mode, and on `/admin`, `/tutor/*`, `/tutors/schedule`, `/tutors/register`, `/verification-status`, `/applications`, and `/transactions` using segment-aware prefix checks so `/tutors` and `/tutors/[profile_id]` remain visible, with focus management, IME-safe Enter handling, 1-to-4-line auto-growing composer, **Bỏ lọc khu vực**, and transparent **Dùng bộ lọc** prefill disclosure), links each tutor tile to `/tutors/[profile_id]`, and hands off supported criteria (`subject`, `grade`, `teaching_area`) to `/tutors?subject=...&grade=...&area=...` while disclosing only `applicant_groups` as unsupported for automatic preselection. `PublicTutorDirectory.tsx`, `src/frontend/src/app/tutors/page.tsx`, `.specify/memory/constitution.md` (v1.1.0), `docs/analysis-and-design/`, `docs/requirements/`, and `src/supabase/migrations/` remain unchanged.

## Technical Context

**Language/Version**: Python 3.11 (Backend), TypeScript 5 / Node 22+ (Frontend)

**Primary Dependencies**: FastAPI, `httpx`, Pydantic v2, `python-dotenv` (no new packages in `requirements.txt`); Next.js 15, React 19, Tailwind CSS, `lucide-react`

**Storage**: Existing Supabase PostgreSQL & PostgREST (`public.public_tutors`) + static server-only policy file bundled at `src/backend/data/learner-public-policy-catalogue.md` (synchronized with `docs/policies/learner-public-policy-catalogue.md`; **zero new migrations**, zero DB chat-history persistence)

**Testing**: `unittest` (`backend\.venv\Scripts\python.exe -u -m unittest discover -s backend/tests -t backend -v`), `npx --prefix frontend vitest run src/components/ai src/components/auth src/components/chat src/components/messages`, `tsc --noEmit --incremental false`, `node --experimental-strip-types --test`, `npm --prefix frontend run build`

**Target Platform**: Web application (Windows/Linux FastAPI server + Next.js App Router on desktop 1024–1440px & mobile 390–768px)

**Project Type**: Full-stack web application (`src/backend/` + `src/frontend/` + `docs/policies/`)

**Performance Goals**: Complete AI assistant response within 5 seconds under normal external service availability (`NFR-06`) and tutor search/filter within 2 seconds up to 1,000 profiles (`NFR-04`)

**Constraints**: Allowlist 4 intents (`tutor_search`, `policy_answer`, `clarify`, `out_of_scope`), Guest + Learner Mode only (hidden while `isLoading`, for `isAdmin`, in Tutor Mode, and on `/admin`, `/tutor/*`, `/tutors/schedule`, `/tutors/register`, `/verification-status`, `/applications`, `/transactions`), public endpoint independence from caller JWT (zero unnecessary auth roundtrips or stale-JWT failures), zero PII sent to Gemini, no silent local fallback on Gemini errors, production lock on `reference_date`, `/support/new` support handoff, no tuition pricing or ranking labels in chat, no internal policy metadata in customer-visible API responses, natural non-repetitive `mình – bạn` Vietnamese free of `"hãy gõ..."` footers, repeated `"Chào bạn"` policy prefixes, or UC/API jargon

**Scale/Scope**: Single floating assistant widget across public/Learner pages, 1 REST endpoint (`POST /api/ai/assistant`), up to 3 distinct unranked tutor tiles per turn

## Architecture & Security Boundaries

- **Decoupled Multi-Tier Architecture (Constitution Principle I — PASS)**: Next.js handles UI and transient browser-tab state only; FastAPI owns validation, Gemini REST calls, multi-excerpt policy lookup, and complete PostgREST pagination; Supabase enforces `public.public_tutors` security-barrier view isolation.
- **Role & Scope Isolation (Constitution Principle II — PASS)**: Widget is hidden while auth is loading, for Administrators, in Tutor Mode, and across `/admin`, `/tutor/*`, `/tutors/schedule`, `/tutors/register`, `/verification-status`, `/applications`, and `/transactions`; `POST /api/ai/assistant` invokes zero caller auth dependencies (eliminating stale-JWT failures and redundant auth roundtrips) and exposes zero Tutor Mode or Admin tools while enforcing 4-intent allowlist classification.
- **PII & Secrets Protection (Constitution Principle III — PASS)**: `GEMINI_API_KEY` stays server-only in `src/backend/.env`; phone/email/12-digit CCCD blocked client- and server-side before Gemini; zero `SUPABASE_SERVICE_ROLE_KEY` usage; post-output PII redaction.
- **Financial & Policy Grounding (Constitution Principle IV & VI — PASS)**: Policy answers run through the bounded 4-stage policy harness (`Gemini Classify` → `Multi-Excerpt Retrieval` → `Gemini Grounded Synthesis` → `Output Verifier`, preceded by `Input Guardrails` and wrapped with per-turn `trace_id` logging) using the bundled `src/backend/data/learner-public-policy-catalogue.md` (synchronized with `docs/policies/learner-public-policy-catalogue.md` and Vision SSoT) with effective-date checks (client `reference_date` ignored in production) and version-conflict protection; source/version metadata remains server-only; personal refund calculations are refused with `/support/new` handoff.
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
├── data/
│   └── learner-public-policy-catalogue.md # Runtime-bundled public policy catalogue for backend deployment, synced with docs/policies/
├── routers/
│   └── ai_assistant.py                  # POST /api/ai/assistant (public Zone A endpoint, no caller JWT dependency)
├── schemas/
│   └── ai_assistant.py                  # Pydantic request/response, TutorCard (4 fields), handoff, internal PolicySynthesisOutput
├── services/
│   ├── ai_guardrails.py                 # Concise 2..500 length, PII block, detect_social_turn, has_hard_area_ambiguity, exact/word-boundary subject & grade matching, normalization, output filter & policy verifier
│   ├── policy_catalogue.py              # Loads bundled src/backend/data/learner-public-policy-catalogue.md (POLICY_FILE_PATH); multi-excerpt effective-date & version-conflict lookup
│   ├── mcp_assistant_tools.py           # Zone A read-only tools (full paginated scan, random <=3 selection)
│   └── ai_assistant.py                  # Bounded Agent Harness: shared _post_gemini_json (GEMINI_CHAT_MODEL -> GEMINI_MODEL fallback, finishReason == "STOP" check), production reference_date lock, /tutors?subject=&grade=&area= handoff (only applicant_groups unsupported), /support/new support URL, non-HCMC area merge, _gemini_config-gated social turns, contextual out_of_scope, _strip_leading_greeting & trace_id logging (no silent fallback)
└── tests/
    └── test_ai_assistant.py             # Validation, PII, 3-criteria + area search, non-HCMC area, exact/word-boundary subject & grade matching, pagination >60, bundled/docs policy sync, policy harness, stale-JWT tolerance, GEMINI_MODEL fallback, non-STOP finishReason, production reference_date lock, /tutors?subject=&grade=&area=, /support/new, conversational greetings/thanks, non-repetitive out_of_scope & leading-greeting strip tests

src/frontend/src/
├── app/
│   └── layout.tsx                       # Minimal edit: mount <TutorSearchAssistantWidget />
├── components/
│   ├── ai/
│   │   ├── assistant-motion.css         # Panel rise animation + prefers-reduced-motion
│   │   ├── TutorSearchAssistantWidget.tsx # Conversation pane, floating launcher, validates /support/... internal URLs, preserves transcript/criteria/retry state via lib/ai/session.ts (omitting in-flight turns), delegates Guest SignInRequired via onRequireSignIn
│   │   └── __tests__/
│   │       └── TutorAssistantConversationPane.test.tsx # Tab memory, clearAssistantSession on sign-out, mid-request no-orphan-bubble, error restore, guest SignInRequired, external support_url sanitization tests
│   └── tutors/
│       └── PublicTutorDirectory.tsx     # Unchanged from main; already parses ?subject=, ?grade=, ?area=
└── lib/ai/
    ├── session.ts                       # Session-generation-scoped in-memory tab snapshot store cleared on reset/Auth transitions
    ├── types.ts                         # TypeScript contracts matching ai-assistant-api.yaml, buildFilterHandoffUrl (?subject=&grade=&area=), formatUnsupportedPrefillNotice (only applicant_groups), pure shouldHideAssistantWidget helper
    ├── api.ts                           # Fetch client sending public JSON request without unnecessary Authorization header lookup + latest-request-wins race controller
    └── __tests__/
        └── assistantGuard.test.mts      # Client validation, PII regex, ?subject=&grade=&area= handoff, applicant_groups-only disclosure, shouldHideAssistantWidget & race guard tests
```

## Workstream Breakdown

1. **Workstream 1 — Policy Catalogue Sync & Spec Kit Alignment**: Update `docs/policies/learner-public-policy-catalogue.md` to current Vision SSoT, create identical runtime-bundled copy `src/backend/data/learner-public-policy-catalogue.md`, and synchronize `spec.md`, `plan.md`, `data-model.md`, `research.md`, `quickstart.md`, `contracts/ai-assistant-api.yaml`, and `tasks.md`.
2. **Workstream 2 — Backend (`FastAPI + httpx + Zone A Tools + Policy Harness & Hardening`)**: Update `services/policy_catalogue.py`, `services/ai_guardrails.py`, `routers/ai_assistant.py`, `services/ai_assistant.py`, and `tests/test_ai_assistant.py`.
3. **Workstream 3 — Frontend (`Next.js Widget, Handoff & Visibility Guards`)**: Update `lib/ai/types.ts`, `lib/ai/api.ts`, `components/ai/TutorSearchAssistantWidget.tsx`, and `lib/ai/__tests__/assistantGuard.test.mts` (leaving `PublicTutorDirectory.tsx` and `src/frontend/src/app/tutors/page.tsx` untouched).
4. **Workstream 4 — Final Verification & Acceptance Audit**: Execute backend unittest suite, frontend `tsc --noEmit`, frontend AI & Tutor unit tests, and `npm --prefix frontend run build`; verify `SC-001`–`SC-007`.

## Complexity Tracking

No constitution variances or database schema changes are required. The design aligns completely with Constitution v1.1.0 (SSoT) and existing public read-only views.
