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
