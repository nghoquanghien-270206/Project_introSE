# Research & Technical Decisions: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

## 1. Gemini API Integration (`httpx` REST, No Extra SDK)

- **Decision**: Call Google Gemini API from FastAPI via `httpx.AsyncClient` against `https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_CHAT_MODEL}:generateContent` with header `x-goog-api-key: GEMINI_API_KEY` (reading `GEMINI_CHAT_MODEL` from `src/backend/.env`, defaulting to `gemini-3.5-flash-lite` independently from `GEMINI_MODEL` used by CV generation). Use `responseMimeType: "application/json"` with strict Pydantic validation (`IntentClassifierOutput`), omit deprecated sampling parameters (`temperature`, `top_p`, `top_k`), set `thinkingConfig: {"thinkingLevel": "MINIMAL"}` if `model.startswith("gemini-3.6-flash")`, configure `httpx.Timeout(30.0, connect=10.0, write=10.0, pool=10.0)`, and log `phase`/`elapsed`/`model` on errors without PII.
- **Rationale**: Matches existing backend REST conventions, requires zero new packages in `src/backend/requirements.txt`, keeps API credentials strictly server-side, and works cleanly with `httpx.MockTransport` in unit tests.
- **Alternatives considered**: Adding a separate SDK dependency (unnecessary); passing `temperature` (deprecated on Gemini 3.5/3.6 flash families).

## 2. Strict No-Silent-Fallback on AI Outage

- **Decision**: When `GEMINI_API_KEY` is missing, `GEMINI_CHAT_MODEL` is invalid, Gemini times out, returns HTTP 429, returns non-2xx, or produces malformed JSON, the backend returns a safe Vietnamese `AssistantErrorResponse` (`429`/`502`/`503`/`504`) preserving `criteria` so the user can click **Thử lại** or **Dùng bộ lọc**. Never fall back silently to a local regex/keyword classifier or mock reply.
- **Rationale**: Silent fallbacks mask configuration/network outages and violate outage recovery rules (`NFR-16`).

## 3. Zero Database Migration & Zone A Read-Only Tool Isolation

- **Decision**: Create zero new SQL migrations. Expose only Zone A read-only tools:
  - `search_public_tutors`: Queries `public.public_tutors` using anon/publishable key (`verification_status = 'verified' AND is_public = true`), reading `profile_id`, `display_name`, `avatar_url`, `approved_applicant_group`, `approved_gender`, `approved_subjects`, `approved_grade_levels`, `teaching_areas` (excluding `approved_bio` and pricing).
  - `search_policy_catalogue`: Reads `docs/policies/learner-public-policy-catalogue.md` on the server.
  - **Zone C (Excluded)**: Zero tools registered for personal user tables, Tutor Mode, or Admin tables/buckets.
- **Rationale**: Aligns strictly with UC-24 scope (public tutor discovery and public policy Q&A for Guests and Learners) and eliminates unnecessary personal-data attack surface.

## 4. Three Required Criteria + Optional Area & Complete Paginated Random Sampling

- **Decision**: Require explicit `applicant_groups` (`["student"]`, `["professional"]`, or `["student", "professional"]`; omitted NEVER defaults to both), `subject`, and `grade_level` before querying; apply optional `teaching_area` against `teaching_areas` (normalizing `District 5`/`Q.5`/`Quận 5` → `Quận 5`, clarifying ambiguous areas, supporting replacement and `"Bỏ lọc khu vực"`). Paginate completely across `/rest/v1/public_tutors` (`page_size = 100`, `order = "profile_id.asc"` solely for deterministic pagination; raise `DownstreamServiceError` if any page fails or exceeds safe bounds) so profiles beyond the first 60 rows remain eligible, then randomly select `min(3, len(matches))` distinct tutors without ranking using `random.sample`.
- **Rationale**: Prevents truncation bias from fixed 60-row batches, prevents false zero-results on query errors, and ensures every eligible tutor has an equal chance of selection.

## 5. Server-Only Policy Citations & Version Conflict Safety

- **Decision**: Retain `id`, `title`, `source`, `section`, `effective_date`, and `version` exclusively on the server (`PolicyEntry` logged internally) and remove `policy_citations` from `AssistantChatResponse`. Strip raw Markdown formatting (`**`, `` ` ``) from excerpt text before returning natural `mình – bạn` prose. If multiple active entries for the winning topic have overlapping effective windows on `reference_date`, treat as unconfirmed (`policy_not_found`) and direct to `/support` without mentioning internal documents or version conflicts.
- **Rationale**: Protects internal document structure from leaking to customers while maintaining server-side auditability.

## 6. Floating Widget UX, Filter Handoff Disclosure & IME Safety

- **Decision**: Mount `<TutorSearchAssistantWidget />` in `src/frontend/src/app/layout.tsx`, returning `null` when `mode === "tutor"` or `pathname.startsWith("/admin")`. Desktop panel anchors bottom-right (`420 × 580 px`, bounded by viewport height), replacing the launcher with a rising transition and moving focus between launcher and composer. Composer auto-grows 1–4 lines, skips `Enter` submission while `e.nativeEvent.isComposing` is true (Vietnamese IME safety), renders up to 3 clickable tutor tiles, offers **Bỏ lọc khu vực** when `teaching_area` is active, and discloses unsupported prefill criteria (`applicant_groups`, `teaching_area`) alongside **Dùng bộ lọc** (`/tutors?subject=...&grade_level=...`).
- **Rationale**: Preserves shared UI layout and existing directory controls while remaining transparent to users and accessible on desktop and mobile.

## 7. Bounded Agent Harness: Multi-Excerpt RAG Synthesis, Output Verifier & Tracing

- **Decision**: Upgrade server-side `policy_answer` into a bounded 4-stage policy harness (`Gemini Classify` → `Multi-Excerpt Policy Retrieval` → `Gemini Grounded Synthesis via shared _post_gemini_json` → `Output Verifier`, preceded by `Input Guardrails` and wrapped with per-turn `trace_id` structured logging of stage, elapsed time, status, and audit entry IDs only — never raw user text or PII). Keep `POST /api/ai/assistant` (`message` + `context` + optional `reference_date`), `tutor_search` deterministic DB projection, frontend, and database migrations unchanged.
  - **Multi-Excerpt Retrieval**: `search_policy_catalogue` returns up to 3 non-conflicting active topics (`max_results=3`), automatically pairing complementary `class_posting_and_tuition` and `fee_plans` excerpts on general fee/tuition questions while preserving per-topic version-conflict checks.
  - **Grounded Synthesis**: Passes only plain excerpt bodies inside `<approved_policy_excerpts>` (never `id`, `source`, `section`, or `version`) and validates structured JSON `PolicySynthesisOutput` (`answer`, `grounded`, `cannot_confirm`).
  - **Output Verifier**: `verify_policy_synthesis_output` enforces `grounded=True`, `cannot_confirm=False`, minimum meaningful content, `sanitize_output_text`, and `INTERNAL_METADATA_LEAK_RE` rejection, degrading cleanly to `policy_not_found` + `/support`. Synthesis outages (`429`/`502`/`503`/`504`) fail closed without silent local fallback.
- **Rationale**: Eliminates verbatim single-excerpt copy-paste so learner questions about hiring a tutor directly receive accurate free-access and direct-tuition answers distinct from tutor connection fees, while preventing hallucinated price tables or internal metadata leaks.
- **Alternatives considered**: Adding client conversation `history` to the HTTP request (rejected to preserve the minimal `message` + `context` contract); single-excerpt verbatim output (rejected for inability to address nuanced learner vs tutor fee questions); silent fallback to raw policy text on synthesis error (rejected to preserve fail-closed outage behavior).
