# Research & Technical Decisions: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

**Date**: 2026-12-02 | **Branch**: `feat/ai-tutor-search-assistant`

## 1. Gemini API Integration (`httpx` REST, No Extra SDK)

- **Decision**: Call Google Gemini API from the FastAPI backend via `httpx.AsyncClient` against `https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_CHAT_MODEL}:generateContent` with header `x-goog-api-key: GEMINI_API_KEY` (reading `GEMINI_CHAT_MODEL` from `src/backend/.env`, defaulting to `gemini-3.5-flash-lite` independently from `GEMINI_MODEL` used by CV generation, because live probing showed `gemini-3.6-flash` exceeds 30s on short classification prompts whereas `gemini-3.5-flash-lite` responds in ~2.5s). Use `responseMimeType: "application/json"` with strict Pydantic validation (`IntentClassifierOutput`), omit deprecated sampling parameters (`temperature`, `top_p`, `top_k`), set `thinkingConfig: {"thinkingLevel": "MINIMAL"}` if `model.startswith("gemini-3.6-flash")`, configure `httpx.Timeout(30.0, connect=10.0, write=10.0, pool=10.0)`, and log `phase`/`elapsed`/`model` on timeout/errors without exposing PII or keys.
- **Rationale**: Matches the existing `services/gemini_cv.py` pattern, requires zero new packages in `src/backend/requirements.txt`, keeps API credentials strictly server-side, and works cleanly with `httpx.MockTransport` in unit tests.
- **Alternatives considered**: Adding `google-genai` SDK (unnecessary dependency growth); passing `temperature` (deprecated on Gemini 3.6 Flash / 3.5 Flash-Lite per upstream docs).

## 2. Strict No-Silent-Fallback on AI Outage (`FR-020` / Clarified Q4)

- **Decision**: When `GEMINI_API_KEY` is missing, `GEMINI_MODEL` is invalid, Gemini times out, returns HTTP 429, returns non-2xx, or produces malformed/unrecognized JSON, the backend returns a safe Vietnamese `service_unavailable` or `rate_limited` outcome (`AssistantChatResponse`) with `criteria` preserved so the user can click **Thử lại** or **Dùng bộ lọc**. Never fall back silently to a local regex/keyword classifier or mock reply.
- **Rationale**: Confirmed in `/speckit-clarify` Q4 (`AGENTS.md §6`, `FR-020`): silent fallbacks hide connectivity/configuration issues and contradict the AI outage recovery specification.
- **Alternatives considered**: Local regex fallback when Gemini is down (explicitly rejected in Q4).

## 3. Zero Database Migration & 3-Zone MCP Tool Partitioning

- **Decision**: Create **zero** new SQL migrations. Reuse merged `main` schema:
  - **Zone A (Public Read-Only, Guest & Learner)**: Query `public.public_tutors` using anon/publishable key (`verification_status = 'verified' AND is_public = true`, already containing `approved_gender` and excluding `hourly_rate_vnd` via migration `20261130100000`), and read `docs/policies/learner-public-policy-catalogue.md` via `services/policy_catalogue.py`.
  - **Zone B (Authenticated Learner Session, `active_role = 'learner'`)**: Query `tuition_requests`, `class_applications`, `class_engagements`, `schedule_reports`, `support_tickets`, `insurance_claims` strictly through the caller's verified User JWT so PostgreSQL RLS enforces `auth.uid()` ownership. Never use `SUPABASE_SERVICE_ROLE_KEY`, and never accept `user_id`/`learner_id`/`role` in MCP tool arguments.
  - **Zone C (Excluded)**: Register zero tools for Tutor Mode or Admin tables/buckets (`tutor_applications`, `tutor_credentials`, `tutor_schedule_overview`, `payment_obligations`, `payment_ledger`, `deposit_refunds`, `tutor-credentials`, `insurance-evidence`).
- **Rationale**: Preserves X1/X2 fail-closed security boundaries and keeps `005-ai-tutor-search-assistant` non-invasive to other modules.
- **Alternatives considered**: Dedicated `ai_chat_history` table (explicitly prohibited by `UC-24`: tab-memory only, zero search-history persistence).

## 4. Deterministic 4-Field Tutor Tile (`maxItems: 2`, Clarified Q1)

- **Decision**: Query `PUBLIC_TUTOR_SELECT = "profile_id,display_name,avatar_url,approved_applicant_group,approved_gender,approved_subjects,approved_grade_levels"`. Exclude `approved_bio` from the AI assistant query surface to minimize indirect prompt injection exposure. Backend computes total matching tutors (`result_count`), slices `tutors = matches[:2]`, and returns `TutorCard` with `profile_id`, `display_name`, `avatar_url`, `gender` (`approved_gender`), `applicant_group`, and `profile_url` (`/tutors/{profile_id}`). Frontend renders each tile as a clickable `<Link href="/tutors/{profile_id}">` showing **only** the 4 fields: avatar (with initials fallback), display name, formatted gender (`Nam` / `Nữ` / `Khác` / `Không muốn chia sẻ` / `Chưa cung cấp`), and `Sinh viên` / `Giáo viên`.
- **Rationale**: Matches Q1 clarification (`max 2` tiles, deterministic 4-field display, zero pricing, zero PII).
- **Alternatives considered**: Showing 5–10 cards or rendering bio snippets (rejected in Q1 and security review).

## 5. Subject & Grade Normalization and `/tutors` Filter Handoff (Clarified Q5)

- **Decision**: Normalize Vietnamese synonyms onto canonical values (`grade_1`..`grade_12`, `university`, `other`; e.g., `Anh văn` → `Tiếng Anh`, `Lý` → `Vật lý`, `Hóa` → `Hóa học`) while keeping valid custom subject strings trimmed as-is (`IELTS`, etc.). Always ignore time/district/format/budget from AI filters and attach `unfiltered_preferences_note` when present. Build `handoff.filter_url` as `/tutors?subject=...&grade_level=...`. Update `PublicTutorDirectory.tsx` to read `?subject=` and `?grade_level=` from `useSearchParams()` on mount, add a `grade_level` `<select>` using `GRADE_LEVEL_OPTIONS`, and dynamically include a custom subject `<option>` if `?subject=` is not in `COMMON_SUBJECT_OPTIONS`.
- **Rationale**: Ensures seamless handoff from **Dùng bộ lọc** to `/tutors` for both standard and custom subjects (Clarified Q5, `FR-005`, `FR-010`).
- **Alternatives considered**: Rejecting non-standard subjects or omitting `grade_level` filter in `PublicTutorDirectory.tsx` (rejected in Q5).

## 6. Floating Widget Role Isolation & Guest Sign-In Handoff (Clarified Q2 & Q3)

- **Decision**: Mount `<TutorSearchAssistantWidget />` in `src/frontend/src/app/layout.tsx`, returning `null` whenever `mode === "tutor"` or `pathname.startsWith("/admin")`. Desktop panel anchors bottom-right with a fixed comfortable size (`420 × 580 px`, `max-h-[calc(100dvh-32px)]`, no drag resize), replacing the launcher button via a smooth rising animation; mobile fits within viewport. The composer uses an icon-only `44 × 44 px` send button and an auto-growing textarea (1 line default with single-line placeholder, expanding up to 4 lines before vertical scrolling). Backend independently enforces fail-closed role checks for Zone B: Guests receive `status="auth_required"` with `handoff.sign_in_required=true` and `sign_in_url="/sign-in?next=..."` rendered as an in-chat **Đăng nhập** link; Tutor Mode callers (e.g., stale tab or direct API call) receive `status="role_forbidden"` prompting them to switch to Learner Mode.
- **Rationale**: Satisfies `Clarified Q2` and `Clarified Q3` while upholding Constitution Principle II (`Dual-Role Context Isolation`).
- **Alternatives considered**: Rendering a disabled notice inside Tutor Mode (rejected in Q2) or auto-redirecting Guests away from the chat (rejected in Q3).

## 7. Selective Reuse & Delta Audit of `stash@{0}`

- **Decision**: Reuse validated concepts/files from `stash@{0}` (`docs/policies/learner-public-policy-catalogue.md`, `ai_guardrails.py`, `policy_catalogue.py`, and the `mcp_assistant_tools.py` / `routers/ai_assistant.py` structure), while applying 5 mandatory updates to align strictly with the clarified `spec.md`:
  1. Remove `"temperature": 0.1` from Gemini `generationConfig` (deprecated on `gemini-3.6-flash` / `gemini-3.5-flash-lite`).
  2. Remove any silent rule-based fallback when Gemini is unconfigured or errors (`FR-020` / Q4).
  3. Add `approved_gender` to `PUBLIC_TUTOR_SELECT` and `gender` to `TutorCard` while removing non-required fields from the chat tile payload (`FR-008` / Q1).
  4. Cap `tutors` list at `2` items while keeping full `result_count` (`FR-007` / Q1).
  5. Include `grade_level` in `AssistantContext` / `AssistantHandoff` and `sign_in_url` in `AssistantHandoff` (`FR-010`, `FR-015`).
- **Rationale**: Prevents rework while eliminating stale assumptions from before `/speckit-clarify`.
- **Alternatives considered**: Rewriting from scratch without reviewing `stash@{0}` or popping `stash@{0}` blindly without fixing the 5 deltas.
