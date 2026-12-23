---
description: "Task list for 005-ai-tutor-search-assistant (UC-24 / AI-01)"
---

# Tasks: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/ai-assistant-api.yaml`, `quickstart.md`

**Tests**: Automated backend unit/security tests and frontend unit tests are included as required in `plan.md` and `spec.md` (`SC-001`–`SC-007`).

---

## Phase 1–10: Baseline Implementation History

- [x] T001–T038 Baseline floating widget, pre-LLM guardrails, Gemini REST integration, policy catalogue, `/tutors` query-param prefill, and initial test suites implemented and verified prior to UC-24 final convergence.

---

## Phase 11: UC-24 & Vision Convergence (4 Intents, 3 Criteria + Area, 3 Random Tutors, Internal-Only Policy Metadata)

**Goal**: Align all specifications, contracts, curated policy catalogue, backend, frontend, and test suites strictly with the finalized `UC-24 / AI-01` specification and Vision Document.

### Workstream 1 — Policy Catalogue & Spec Kit Alignment

- [X] T039 Update `docs/policies/learner-public-policy-catalogue.md` so `assistant-search-scope` reflects the 3 required criteria (`applicant_groups`, `subject`, `grade`), optional `teaching_area`, and up to 3 distinct random tutor suggestions, and clean raw Markdown markers across all policy excerpts.
- [X] T040 [P] Synchronize `src/specs/005-ai-tutor-search-assistant/spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/ai-assistant-api.yaml`, `quickstart.md`, `checklists/requirements.md`, and `tasks.md` for 4 intents, `applicant_groups`, `teaching_area`, `displayed_count` (`0..3`), `tutors` (`maxItems: 3`), removal of `policy_citations` / Zone B / `/api/ai/assistant/tools`, and clean spec hygiene.

### Workstream 2 — Backend Convergence (`src/backend/`)

- [X] T041 Update `src/backend/schemas/ai_assistant.py`: add `applicant_groups`, `teaching_area`, `clear_teaching_area`, `area_ambiguous`, and `unsupported_prefill_criteria`; restrict `intent` to 4 allowlisted values and `status` to 5 values; set `tutors` `max_length=3` and `displayed_count` (`0..3`); remove `PolicyCitation`, `LearnerStatusItem`, `McpToolManifestItem`, `McpToolManifestResponse`.
- [X] T042 [P] Update `src/backend/services/ai_guardrails.py`: remove district/area patterns from `UNFILTERED_PREF_RE`; add `normalize_applicant_groups`, `extract_applicant_groups_from_text`, `parse_teaching_area` (normalization, ambiguity, clear command), `area_matches_list`, and `strip_markdown_syntax`.
- [X] T043 [P] Update `src/backend/services/policy_catalogue.py`: return internal server-only `PolicyEntry` / `PolicySearchResult` without response-level citations, and detect conflicting active versions for the same topic on `reference_date`.
- [X] T044 Update `src/backend/services/mcp_assistant_tools.py`: keep Zone A tools only (`search_public_tutors`, `search_policy_catalogue`), add `teaching_areas` to `PUBLIC_TUTOR_SELECT`, paginate across the complete `public_tutors` dataset (raising `DownstreamServiceError` on incomplete/failed pagination), filter by `applicant_groups`, `subject`, `grade_level`, and optional `teaching_area`, and return up to 3 distinct randomly sampled `TutorCard` items without ranking.
- [X] T045 Update `src/backend/services/ai_assistant.py` and `src/backend/routers/ai_assistant.py`: remove `learner_status_lookup` and `GET /api/ai/assistant/tools`, update Gemini prompt and context merging for 3 required criteria + optional area + ambiguity/removal, log policy audit metadata server-side only, build `AssistantHandoff` with `unsupported_prefill_criteria`, and rewrite all customer-facing replies in natural `mình – bạn` Vietnamese without keyword dumps, total counts, ranking terms, or raw Markdown.

### Workstream 3 — Frontend Convergence (`src/frontend/`)

- [X] T046 Update `src/frontend/src/lib/ai/types.ts`: sync `AssistantContext`, `AssistantHandoff`, `AssistantIntent` (4), `AssistantStatus` (5), `AssistantChatResponse` (`displayed_count`, max 3 tutors, no `policy_citations`/`learner_items`), and add `formatUnsupportedPrefillNotice`.
- [X] T047 Update `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx`: render up to 3 tutor tiles, update initial prompt for applicant group + subject + grade/policy, add **Bỏ lọc khu vực** action when `teaching_area` is set, display transparent **Dùng bộ lọc** prefill disclosure, remove `learnerItems` / `sign_in_required` UI, add IME `isComposing` Enter guard, and manage launcher/composer focus on open/close.

### Workstream 4 — Tests & Final Verification

- [X] T048 Update `src/backend/tests/test_ai_assistant.py` and `src/frontend/src/lib/ai/__tests__/assistantGuard.test.mts` to cover all UC-24 acceptance checks (3 criteria + clarify, student/teacher/both isolation, `Quận 5`/`Q.5`/`District 5` normalization, area replace/clear/ambiguous, 0/1/2/3/>3 results, eligible match beyond row 60, pagination failure error, no `policy_citations` in response, policy version conflict fallback, handoff disclosure, PII/length/injection/outage).
- [X] T049 Run full verification suite from `src/` (`unittest`, `tsc --noEmit`, `node --test` for AI & Tutor suites, `npm --prefix frontend run build`) and verify `git status -sb` stays strictly within feature scope.

---

## Phase 12: Bounded Agent Harness for Grounded Policy RAG (`US2`)

**Goal**: Upgrade `US2` (`policy_answer`) into a server-side Bounded Agent Harness (multi-excerpt retrieval, Gemini grounded synthesis, Output Verifier, and per-turn `trace_id` logging) while keeping `POST /api/ai/assistant` (`message` + `context`), `tutor_search`, frontend, and database migrations unchanged.

**Independent Test**: Query `"Phí gia sư bên này như thế nào?"`, `"Ý của tôi là phí để thuê gia sư bên này như thế nào?"`, `"Phí môi giới áp dụng thế nào?"`, and `"Tính giúp mình tiền hoàn nếu học 3 buổi?"`; verify 2-step `classify → synthesize` execution with both learner-free/tuition and tutor-fee excerpts (zero internal metadata in prompt or response), verifier rejection on `cannot_confirm` / `grounded=false` / leaked metadata, and fail-closed `429`/`502`/`504` errors on synthesis outage.

- [X] T050 [P] [US2] Update curated public policy catalogue in `docs/policies/learner-public-policy-catalogue.md`: expand `class-posting-and-tuition` (free learner platform access, direct learner-tutor tuition negotiation, zero fixed platform price table, expanded learner fee keywords), clarify in `fee-plans-pilot` (effective `2026-12-01..2027-01-31`) and `fee-plans-post-pilot` (effective `2027-02-01..`) that 30%/35% connection fees apply strictly to tutors, and replace the ranking phrase `"phù hợp nhất với các tiêu chí bạn đã chọn"` in `assistant-search-scope` with non-ranking wording `"đáp ứng đủ các tiêu chí bạn đã chọn"` (per `FR-017`), using plain Vietnamese without raw Markdown markers.
- [X] T051 [P] [US2] Add internal server-only `PolicySynthesisOutput` Pydantic v2 schema (`model_config = ConfigDict(extra="forbid")`, `answer: str = ""`, `grounded: bool = False`, `cannot_confirm: bool = False`) in `src/backend/schemas/ai_assistant.py` without altering `AssistantChatRequest` or `AssistantChatResponse`.
- [X] T052 [P] [US2] Add `INTERNAL_METADATA_LEAK_RE` (blocking `learner-public-policy-catalogue`, `.md` filenames, `PA4-v*`, `Vision §`, `Mục 5.1.`, `effective_from`, `effective_until`, `policy:start/end`, `source:`) and `verify_policy_synthesis_output(answer, *, grounded, cannot_confirm)` returning `(verified_answer | None, "unconfirmed" | "empty" | "metadata_leak" | None)` (requiring `len(cleaned) >= 10` after `sanitize_output_text`) in `src/backend/services/ai_guardrails.py`.
- [X] T053 [US2] Upgrade `search_policy_catalogue(..., max_results: int = 3)` in `src/backend/services/policy_catalogue.py` to return up to 3 distinct-topic non-conflicting active `PolicyEntry` records (pairing complementary `class_posting_and_tuition` and `fee_plans` on general fee/tuition queries) while preserving per-topic version-conflict detection (`conflict=True` if >1 active entry shares any selected topic on `target_date`).
- [X] T054 [US2] Extract shared `_post_gemini_json` helper, implement `_synthesize_policy_with_gemini` (passing only `entry.body` inside `<approved_policy_excerpts>`, keeping `maxOutputTokens=384` on `GEMINI_CHAT_MODEL` defaulting to `gemini-3.5-flash-lite` to stay within the `SC-001` 5-second two-call latency budget, `responseMimeType="application/json"`, omitting deprecated sampling params, strict fail-closed `429`/`502`/`503`/`504` errors with zero silent fallback), wire `verify_policy_synthesis_output` gate (falling back to `policy_not_found` + `/support` on rejection), and add per-turn `trace_id` structured stage logging (`classify`, `tool_exec`, `synthesize`, `verify` — zero PII or raw user text) in `src/backend/services/ai_assistant.py`.
- [X] T055 [US2] Update `_mock_gemini` (handling `<approved_policy_excerpts>` synthesis calls across `auto`, `cannot_confirm`, `ungrounded`, `metadata_leak`, `timeout`, `quota`, `malformed` modes) and add harness unit tests (learner tuition vs tutor fee disambiguation, verifier rejection of unconfirmed/ungrounded/metadata leaks, no silent fallback on synthesis outage) in `src/backend/tests/test_ai_assistant.py`.
- [X] T056 Run full verification suite from `src/` (backend `unittest`, frontend `tsc --noEmit`, frontend AI & Tutor unit tests, and `npm --prefix frontend run build`), verify `git status -sb` stays strictly within planned files, and note that mocked `httpx` unit tests verify `SC-002`–`SC-007` while live `SC-001` latency (NFR-04 / NFR-06) requires separate live-environment measurement.

### Phase 12 Dependencies & Parallel Opportunities

- **Parallel start**: `T050`, `T051`, and `T052` operate on independent files and can run in parallel.
- **Sequential chain**: `T053` depends on `T050`; `T054` depends on `T051`, `T052`, and `T053`; `T055` depends on `T054`; `T056` depends on `T055`.

---

## Phase 13: Deployment Hardening, SSoT Policy Alignment & Conversational UX Refinement (`US1`, `US2`, `US3`)

**Goal**: Deliver runtime-bundled Vision SSoT policy alignment (`/support/new`), non-HCMC area extraction and exact/word-boundary subject-grade matching, `/tutors?subject=...&grade=...&area=...` filter handoff (disclosing only `applicant_groups`), public Zone A endpoint auth cleanup, Gemini `GEMINI_MODEL` fallback + `finishReason == "STOP"` guard + production `reference_date` lock, expanded segment-aware widget hiding (keeping the fixed `420 × 580 px` desktop panel), and natural non-repetitive `mình – bạn` conversational UX. Keep `PublicTutorDirectory.tsx`, `src/frontend/src/app/tutors/page.tsx`, `src/.specify/memory/constitution.md`, `docs/analysis-and-design/`, `docs/requirements/`, and `src/supabase/migrations/` unchanged.

**Independent Test**:
- **US1**: Search `"Tìm gia sư Toán lớp 9 tại Quận Cầu Giấy"` (accepted without area clarification loop), verify `"Lý"` never matches `"Địa lý"` and `"Lớp 1"` never matches `"Lớp 10/11/12"`, and verify **Dùng bộ lọc** emits `/tutors?subject=To%C3%A1n&grade=grade_9&area=Qu%E1%BA%ADn+5` disclosing only `Nhóm gia sư`.
- **US2**: Verify byte-for-byte sync between `src/backend/data/learner-public-policy-catalogue.md` and `docs/policies/learner-public-policy-catalogue.md`, confirm policy replies reflect per-session 4-week tuition, manual 24h Admin deposit return, contact unlock vs `Assigned`, 24h QR/schedule deadlines, 30-day insurance from first paid lesson taught + 100% pre-start refund, optional ordinary evidence vs parent-fault deposit claims, direct policy openings without `"Chào bạn"`, `/support/new` handoff, and production lock ignoring `reference_date`.
- **US3**: Verify `POST /api/ai/assistant` succeeds (`200 OK`) even with a stale/expired `Authorization` header, enforces `GEMINI_MODEL` fallback and `finishReason == "STOP"` (`502` on non-`STOP`), handles concise 1-char `422` validation, fail-closed standalone greeting/thanks `clarify` turns (`503` if `GEMINI_API_KEY` missing), contextual `out_of_scope` prose without quoted command scripts, and hides the widget while `isLoading`, for `isAdmin`, in Tutor Mode, and on `/admin`, `/tutor/*`, `/tutors/schedule`, `/tutors/register`, `/verification-status`, `/applications`, and `/transactions` (while staying visible on `/` and `/tutors`).

### Policy Catalogue & Runtime Bundling

- [X] T057 [P] [US2] Update `docs/policies/learner-public-policy-catalogue.md` (`class-posting-and-tuition`, `fee-plans-pilot`, `fee-plans-post-pilot`, `class-insurance-30d`, `privacy-and-disputes`) to align with Vision SSoT (per-session 4-week tuition formula only without hourly formula; manual 24-hour Admin bank transfer for `100,000 VND` postpaid deposit return with transfer reference and private proof instead of automatic refund; separation of contact unlock after deposit vs official `Assigned` status after verified full fee; 24-hour payment-opening and schedule-reporting windows with no in-app trial booking wizard; 30-day insurance from first paid lesson taught plus 100% pre-start refund via Admin arbitration; optional evidence for ordinary support/insurance tickets except parent-fault deposit return claims) and create the byte-for-byte identical runtime-bundled copy at `src/backend/data/learner-public-policy-catalogue.md`.
- [X] T058 [US2] Point `POLICY_FILE_PATH` in `src/backend/services/policy_catalogue.py` to the runtime-bundled `src/backend/data/learner-public-policy-catalogue.md` so backend deployments rooted at `src/backend` always resolve policies without failing.

### Backend Guardrails, Routing & Orchestration

- [X] T059 [P] [US1] Update `src/backend/services/ai_guardrails.py`: shorten `< 2` character validation message in `validate_message_length` (`2..500` trimmed chars) to `"Bạn vui lòng nhập từ 2 đến 500 ký tự nhé."` (`FR-003`); add `SOCIAL_GREETING_RE`, `SOCIAL_THANKS_RE`, and `detect_social_turn(text) -> Literal["greeting", "thanks"] | None` (`fullmatch` on normalized text `<= 48` chars); add `has_hard_area_ambiguity(raw)` distinguishing genuine vague/conflicting areas (`VAGUE_AREA_RE`, out-of-range numbered districts, `> 1` matched districts) from bare area keywords so concrete non-HCMC Vietnamese areas (e.g., `Quận Cầu Giấy`, `Hà Nội`, `max_length=80`) avoid ambiguity loops; tighten `normalize_subject` and `subject_matches_list` to canonical exact normalized matching (preventing `"Lý"` matching `"Địa lý"` or corrupting `"Tâm lý học"`); and guard `grade_matches_levels` with `\blop\s+{num}(?!\d)` (preventing `"Lớp 1"` matching `"Lớp 10/11/12"`).
- [X] T060 [P] [US3] Remove `get_auth_context`, `OptionalAuth`, and `optional_bearer` dependencies from `src/backend/routers/ai_assistant.py` so `POST /api/ai/assistant` (`security: []`) operates as a public Zone A endpoint with zero unnecessary authentication roundtrips and never fails with `401` on missing, stale, or expired caller JWTs.
- [X] T061 [US1] Update `src/backend/services/ai_assistant.py`: remove/default unused `auth` argument in `handle_assistant_chat`; resolve model via `GEMINI_CHAT_MODEL` falling back to `GEMINI_MODEL` then `gemini-3.5-flash-lite` in `_gemini_config`; reject non-`"STOP"` candidate `finishReason` (when present) with `502 AI_BAD_RESPONSE` prior to JSON parsing in `_post_gemini_json`; ignore client `payload.reference_date` (`YYYY-MM-DD`, `max_length=20`) whenever `APP_ENV=production` or `VERCEL_ENV=production`; update `_build_filter_url` and `_build_handoff` to emit `/tutors?subject=...&grade=...&area=...` (passing canonical `grade_level` as `grade`) leaving only `applicant_groups` in `unsupported_prefill_criteria`; route all policy/refund `support_url` handoffs to `/support/new` (and avoid claiming mandatory evidence in personal refund refusals); refine area merging using `has_hard_area_ambiguity` so Gemini-extracted concrete non-HCMC areas succeed without clarification loops; gate `_gemini_config(base_criteria)` immediately after `detect_forbidden_domain(trimmed)` and before `detect_social_turn(trimmed)` for fail-closed 1-sentence `mình – bạn` social `clarify` replies preserving `base_criteria` without re-running `search_public_tutors`; remove hardcoded `"hãy gõ..."` and quoted command-example footers (`ví dụ: "..."`) from `out_of_scope` and ambiguous-area prose plus `_classify_with_gemini` / `_synthesize_policy_with_gemini` instructions; and strip residual leading greetings via `_strip_leading_greeting` before `verify_policy_synthesis_output` (`US2`, `US3`).

### Frontend Handoff, Public Fetch & Visibility Guards

- [X] T062 [P] [US1] Update `src/frontend/src/lib/ai/types.ts`: update `buildFilterHandoffUrl` to emit `/tutors?subject=...&grade=...&area=...` (passing canonical `grade_level` as `grade` and `teaching_area` as `area`), update `formatUnsupportedPrefillNotice` to disclose only `applicant_groups` as unsupported for automatic preselection, and add pure segment-aware helper `shouldHideAssistantWidget({ isLoading, isAdmin, mode, pathname })` returning `true` when `isLoading`, `isAdmin`, `mode === "tutor"`, or `pathname` matches `/admin`, `/tutor` (`/tutor/*`), `/tutors/schedule`, `/tutors/register`, `/verification-status`, `/applications`, or `/transactions` (while keeping `/tutors` and `/tutors/[profile_id]` visible).
- [X] T063 [US3] Update `src/frontend/src/lib/ai/api.ts` to send public JSON requests to `POST /api/ai/assistant` without unnecessary `getOptionalAccessToken` / `Authorization` header lookup, and update `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx` to read `{ mode, isAdmin, isLoading }` from `useAuth()` and hide via `shouldHideAssistantWidget` (keeping the fixed `420 × 580 px` desktop panel unchanged and leaving `src/frontend/src/components/tutors/PublicTutorDirectory.tsx` and `src/frontend/src/app/tutors/page.tsx` untouched).

### Tests & Final Verification

- [X] T064 [US2] Expand `src/backend/tests/test_ai_assistant.py`: assert byte-for-byte sync between `src/backend/data/learner-public-policy-catalogue.md` and `docs/policies/learner-public-policy-catalogue.md` plus updated Vision SSoT policy assertions (per-session 4-week tuition without hourly formula, manual 24h Admin deposit return, `/support/new`); add unit tests for non-HCMC area extraction (`"Quận Cầu Giấy"` without ambiguity loop), exact/word-boundary subject & grade matching (`"Lý"` vs `"Địa lý"`, `"Lớp 1"` vs `"Lớp 10/11/12"`), `/tutors?subject=&grade=&area=` handoff (only `applicant_groups` in `unsupported_prefill_criteria`), stale `Authorization: Bearer ...` tolerance (`200 OK`), `GEMINI_CHAT_MODEL` → `GEMINI_MODEL` fallback, non-`"STOP"` `finishReason` → `502 AI_BAD_RESPONSE`, production `reference_date` lock (`APP_ENV=production` and `VERCEL_ENV=production`), and conversational UX (`greeting_leak` leading `"Chào bạn"` stripping, concise 1-char `422` validation, greeting/thanks `clarify` preserving criteria without search, `503 AI_UNAVAILABLE` on social turn when `GEMINI_API_KEY` is missing, and contextual `out_of_scope` without quoted command examples).
- [X] T065 [P] [US3] Expand `src/frontend/src/lib/ai/__tests__/assistantGuard.test.mts` to verify `buildFilterHandoffUrl` (`/tutors?subject=...&grade=...&area=...`), `formatUnsupportedPrefillNotice` (disclosing only `applicant_groups`; never listing `teaching_area`), and `shouldHideAssistantWidget` across `isLoading`, `isAdmin`, Tutor Mode, `/admin`, `/tutor`, `/tutor/profile`, `/tutors/schedule`, `/tutors/register`, `/verification-status`, `/applications`, `/transactions`, and visible public routes (`/`, `/tutors`, `/tutors/11111111-1111-4111-8111-111111111111`).
- [X] T066 Run full verification suite from `src/` per `src/specs/005-ai-tutor-search-assistant/quickstart.md` (backend `unittest`, frontend `tsc --noEmit`, frontend AI & Tutor unit tests, and `npm --prefix frontend run build`) and verify `git status -sb` confirms `src/.specify/memory/constitution.md`, `docs/analysis-and-design/`, `docs/requirements/`, `src/frontend/src/components/tutors/PublicTutorDirectory.tsx`, `src/frontend/src/app/tutors/page.tsx`, and `src/supabase/migrations/` remain untouched.

### Phase 13 Dependencies & Parallel Opportunities

- **Parallel start**: `T057` (policy catalogue sync), `T059` (`ai_guardrails.py`), `T060` (`routers/ai_assistant.py`), and `T062` (`lib/ai/types.ts`) touch independent files and can run in parallel.
- **Backend chain**: `T057` → `T058` (`policy_catalogue.py`); then `T058`, `T059`, `T060` → `T061` (`services/ai_assistant.py`) → `T064` (`test_ai_assistant.py`).
- **Frontend chain**: `T062` (`types.ts`) → `T063` (`api.ts`, `TutorSearchAssistantWidget.tsx`) and `T065` (`assistantGuard.test.mts`) in parallel.
- **Final verification**: `T066` depends on `T063`, `T064`, and `T065`.

---

## Phase 14: Convergence

- [x] T067 Extract session-scoped in-memory snapshot store into `src/frontend/src/lib/ai/session.ts` keyed by `(ownerId, sessionGeneration)`, call `clearAssistantSession()` across `src/frontend/src/context/AuthContext.tsx` sign-in/sign-out/account-switch paths and `handleReset()`, skip persisting in-flight (`sending`) turns, restore error-retry state across remounts, sanitize `support_url` to internal `/support/...` routes, and delegate guest **Mở kênh Hỗ trợ** prompts via `onRequireSignIn` without losing the current page/filters per `US1/AC5`, `US2/AC2`, `FR-006`, `FR-013`, and `Constitution III` (resolved)
- [x] T068 Add Vitest coverage in `src/frontend/src/components/ai/__tests__/TutorAssistantConversationPane.test.tsx` verifying tab-memory persistence, `clearAssistantSession()` isolation on sign-out/re-login, zero orphan bubbles on mid-request unmount, error-banner restoration, guest `SignInRequired` handoff, and external `support_url` sanitization per `SC-004`, `SC-006`, and `Constitution VII` (resolved)
