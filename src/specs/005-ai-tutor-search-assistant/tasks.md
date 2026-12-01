---

description: "Task list for 005-ai-tutor-search-assistant (UC-24 / AI-01)"
---

# Tasks: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

**Input**: Design documents from `/specs/005-ai-tutor-search-assistant/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/ai-assistant-api.yaml`, `quickstart.md`

**Tests**: Automated backend unit/security tests and frontend unit tests are included as requested in `plan.md` and `spec.md` (`SC-001`–`SC-007`).

**Organization**: Tasks are grouped by dependency order and user story (`US1`–`US4`) so each increment is independently testable.

## Format: `[ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Exact file paths are specified in every task.

---

## Phase 1: Setup — Policy Catalogue & Database/RLS Audit

**Purpose**: Establish the single curated public policy source and verify zero new SQL migrations are needed.

- [X] T001 Create the single curated public policy catalogue `docs/policies/learner-public-policy-catalogue.md` (selectively reusing and verifying against `stash@{0}`) with `id`, `topic`, `title`, `source`, `section`, `effective_date`, `effective_from`, `effective_to`, `version`, and plain-Vietnamese `excerpt` entries from Vision §5.1.2/§5.1.5, `insurance-specifications.md`, and `tutor-application-policy.md`, free of UC/API/SQL jargon.
- [X] T002 [P] Audit `src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql` and `src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql` to confirm `public.public_tutors` exposes `profile_id`, `display_name`, `avatar_url`, `approved_applicant_group`, `approved_gender`, `approved_subjects`, `approved_grade_levels` (without `hourly_rate_vnd`) and Learner Zone B tables enforce `auth.uid()` RLS with zero new migrations required.

---

## Phase 2: Foundational — Shared Backend Schemas, Guardrails, Gemini REST Client & Router

**Purpose**: Core server-side infrastructure blocking all user stories (`US1`–`US4`).

**⚠️ CRITICAL**: Complete all tasks in Phase 2 before starting User Story phases.

- [X] T003 Create Pydantic v2 (`extra="forbid"`) schemas in `src/backend/schemas/ai_assistant.py`: `AssistantContext` (`subject` `max_length=60`, `grade` `max_length=60`, `grade_level` enum `grade_1..grade_12|university|other`), `AssistantChatRequest` (`message`, `context`, `reference_date` `max_length=20`), `IntentClassifierOutput`, `TutorCard` (`profile_id`, `display_name`, `avatar_url`, `gender` enum `male|female|other|prefer_not_to_say|null`, `applicant_group` enum `student|professional|null`, `profile_url`), `PolicyCitation`, `LearnerStatusItem`, `AssistantHandoff` (`filter_url`, `subject`, `grade`, `grade_level`, `support_url`, `sign_in_required`, `sign_in_url`), `AssistantChatResponse` (`tutors` `max_length=2`, `result_count` `>= 0`), and `McpToolManifestResponse`.
- [X] T004 [P] Create `src/backend/services/ai_guardrails.py` (selectively reusing `stash@{0}`): enforce `2..500` trimmed character bounds, block Vietnamese phone numbers, email addresses, and 12-digit CCCD numbers prior to Gemini, detect direct prompt-injection overrides, normalize Vietnamese subject/grade synonyms onto `grade_1..grade_12|university|other` while preserving valid custom subject strings, provide `AssistantRateLimiter`, and strip PII/tokens from output text.
- [X] T005 [P] Create the 3-zone MCP tool registry scaffold in `src/backend/services/mcp_assistant_tools.py` registering only Guest/Learner read-only tools (zero Tutor Mode or Admin tools), rejecting `IDENTITY_ARGUMENT_KEYS` (`user_id`, `learner_id`, `tutor_id`, `account_id`, `role`, `is_admin`, `is_tutor`), and defining `AuthRequiredError`, `LearnerRoleRequiredError`, `ParameterInjectionError`, `ToolNotAllowedError`, and `DownstreamServiceError`.
- [X] T006 Implement the Gemini REST classifier client in `src/backend/services/ai_assistant.py` using `httpx.AsyncClient` against `https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent` with `x-goog-api-key: GEMINI_API_KEY` (reading `src/backend/.env`, defaulting `GEMINI_MODEL` to `gemini-3.6-flash`, omitting deprecated `temperature`/`top_p`/`top_k` for `gemini-3.6-flash` and `gemini-3.5-flash-lite`, setting `thinkingConfig: {"thinkingLevel": "MINIMAL"}` for `gemini-3.6-flash`, validating `IntentClassifierOutput`, and returning safe Vietnamese `service_unavailable` / `rate_limited` errors with **zero** silent local rule-based fallback on missing key, timeout, HTTP 429, or malformed JSON).
- [X] T007 Create `src/backend/routers/ai_assistant.py` exposing `POST /api/ai/assistant` and `GET /api/ai/assistant/tools` (`Cache-Control: private, no-store`, optional Bearer JWT extraction) and register `ai_assistant_router` minimally in `src/backend/main.py`.

**Checkpoint**: Foundational backend API, guardrails, and Gemini REST error-handling ready.

---

## Phase 3: User Story 1 (P1) — Natural-Language Tutor Discovery, 2-Tile Display & `/tutors` Filter Handoff 🎯 MVP

**Goal**: Enable Guests and Learners to search verified public tutors by natural-language subject and grade level with transient tab memory, inline clickable 4-field tutor tiles (max 2 per turn), and filter handoff to `/tutors?subject=&grade_level=`.

**Independent Test**: Submit `"Tìm gia sư Toán"` then `"lớp 9, học buổi tối"` as a Guest; verify max 2 clickable tutor tiles render in chat with **Hình đại diện**, **Tên hiển thị**, **Giới tính**, and **Sinh viên / Giáo viên** (zero prices), clicking a tile opens `/tutors/{profile_id}`, and clicking **Dùng bộ lọc** opens `/tutors?subject=To%C3%A1n&grade_level=grade_9` with both filters preselected.

- [X] T008 [US1] Implement Zone A `search_public_tutors(subject, grade)` in `src/backend/services/mcp_assistant_tools.py` querying `public.public_tutors` with `PUBLIC_TUTOR_SELECT = "profile_id,display_name,avatar_url,approved_applicant_group,approved_gender,approved_subjects,approved_grade_levels"` (excluding `approved_bio`), matching normalized subject and `grade_level`, computing full `result_count`, and slicing `tutors` to at most `2` `TutorCard` items.
- [X] T009 [US1] Implement `tutor_search` and `clarify` turn orchestration in `src/backend/services/ai_assistant.py` (merging/replacing transient `context`, asking one focused follow-up when subject or grade is missing, setting `unfiltered_preferences_note` for time/area/format/budget mentions, and populating `handoff.filter_url = "/tutors?subject=...&grade_level=..."`).
- [X] T010 [P] [US1] Create TypeScript contracts in `src/frontend/src/lib/ai/types.ts` (matching `contracts/ai-assistant-api.yaml`) and fetch client + `AbortController` latest-request-wins race guard in `src/frontend/src/lib/ai/api.ts`.
- [X] T011 [P] [US1] Update `src/frontend/src/components/tutors/PublicTutorDirectory.tsx` to read `?subject=` and `?grade_level=` via `useSearchParams()`, add a `grade_level` `<select>` (`GRADE_LEVEL_OPTIONS`), pass `grade_level` to `listPublicTutors()`, support custom `?subject=` values outside `COMMON_SUBJECT_OPTIONS`, and wrap `<PublicTutorDirectory />` in `<Suspense>` inside `src/frontend/src/app/tutors/page.tsx`.
- [X] T012 [US1] Build core tutor-search and multi-turn conversation UI in `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx` rendering up to **2** clickable `<Link href="/tutors/{profile_id}">` tiles containing only **Hình đại diện** (`AvatarImage` / initials fallback), **Tên hiển thị**, **Giới tính** (`formatGenderLabel`), and **Sinh viên / Giáo viên**, plus total match count, unfiltered-preference note, **Dùng bộ lọc** link, and **Bắt đầu lại** reset.

**Checkpoint**: User Story 1 MVP is complete and independently testable.

---

## Phase 4: User Story 2 (P1) — Grounded Public Policy Question Answering

**Goal**: Answer common TutorBridge policy questions strictly from `docs/policies/learner-public-policy-catalogue.md` with effective-date validation and source citations, refusing personal refund calculations.

**Independent Test**: Ask `"Phí môi giới áp dụng thế nào?"` and `"Tính giúp tôi tiền hoàn nếu học 3 buổi"` as a Guest; verify sourced policy answer with `source`, `section`, and `effective_date`, and refusal to compute personal refunds.

- [X] T013 [US2] Create `src/backend/services/policy_catalogue.py` to parse `docs/policies/learner-public-policy-catalogue.md` and filter excerpts by `reference_date` (`effective_from <= ref_date <= effective_to`), and connect Zone A `search_policy_catalogue` in `src/backend/services/mcp_assistant_tools.py`.
- [X] T014 [US2] Implement `policy_answer` and `policy_not_found` handling in `src/backend/services/ai_assistant.py` returning grounded `PolicyCitation` entries (`source`, `section`, `effective_date`, `version`), refusing individual refund calculations, and directing to `/support` when no approved excerpt applies.
- [X] T015 [US2] Render policy citation blocks (`source`, `section`, `effective_date`, `version`) and support links inside assistant messages in `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx`.

**Checkpoint**: User Story 2 works independently alongside User Story 1.

---

## Phase 5: User Story 3 (P2) — Read-Only Personal Status Lookup for Signed-In Learners (Zone B)

**Goal**: Allow signed-in Learners in Learner Mode to check their own tuition requests, applications, class enrollments, and support/insurance tickets via User JWT + RLS, while prompting Guests to sign in and rejecting Tutor Mode callers fail-closed.

**Independent Test**: Query `"Trạng thái yêu cầu tìm gia sư của tôi"` as Guest (receives in-chat **Đăng nhập** link), Learner Mode (receives own `LearnerStatusItem` summaries), and Tutor Mode via direct API call (receives `role_forbidden`).

- [X] T016 [US3] Implement Zone B tools (`get_my_tuition_requests`, `get_my_engagements_status`, `get_my_support_tickets`) in `src/backend/services/mcp_assistant_tools.py` using strictly the caller's verified User JWT (`Authorization: Bearer ...`) through Supabase RLS with zero `user_id` parameters and zero service-role usage.
- [X] T017 [US3] Implement `learner_status_lookup` handling in `src/backend/services/ai_assistant.py` returning `auth_required` (`handoff.sign_in_required = true`, `sign_in_url = "/login?next=..."`) for Guests, `role_forbidden` (fail-closed) for Tutor Mode, and read-only `LearnerStatusItem` cards for Learner Mode.
- [X] T018 [US3] Render `LearnerStatusItem` summary links and in-chat **Đăng nhập** handoff notice (preserving current route) in `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx`.

**Checkpoint**: User Story 3 enforces Zone B ownership and dual-role isolation.

---

## Phase 6: User Story 4 (P2) — Floating Resizable UX, Role Hiding, Safety Guardrails & Tests

**Goal**: Provide the in-page floating launcher/resizable panel across public and Learner pages (hidden in Tutor Mode and `/admin`), client/server guardrails, error retry UX, and automated backend + frontend test suites.

**Independent Test**: Verify launcher visibility on `/` vs hidden on Tutor Mode & `/admin`, desktop upper-left drag resize (`360×500` to half viewport), client/server blocking of 1-char / 501-char / PII inputs, prompt-injection rejection, AI outage retry state, and 100% passing unit tests.

- [X] T019 [US4] Complete floating launcher **Trợ lý tìm gia sư**, bottom-right anchored panel (`360 × 500 px`), desktop upper-left drag handle resize (up to half viewport width & available height), mobile responsive layout, client `2..500` length & PII blocking, retryable error state (**Thử lại** + **Dùng bộ lọc**) preserving input/context, and complete hiding (`return null`) when `mode === "tutor"` or `pathname.startsWith("/admin")` in `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx`.
- [X] T020 [US4] Mount `<TutorSearchAssistantWidget />` globally inside `src/frontend/src/app/layout.tsx` (strictly separate from 1-1 user messaging).
- [X] T021 [P] [US4] Create backend unit & security test suite in `src/backend/tests/test_ai_assistant.py` covering `2..500` length bounds, pre-Gemini PII blocking, direct & indirect prompt injection, Guest `auth_required` + `sign_in_url`, Tutor Mode `role_forbidden` fail-closed, IDOR/parameter-injection rejection, tool manifest exclusion of Tutor/Admin tools, max-2 `TutorCard` 4-field projection (`avatar_url`, `display_name`, `gender`, `applicant_group`), effective-date policy lookup, and strict no-silent-fallback on missing key / timeout / 429 / malformed Gemini JSON.
- [X] T022 [P] [US4] Create frontend unit tests in `src/frontend/src/lib/ai/__tests__/assistantGuard.test.mts` covering client `2..500` validation, PII regex blocking, gender/group formatting, and latest-request-wins race guard.

**Checkpoint**: Full feature implementation and automated test suites complete.

---

## Phase 7: Polish & Final Verification

**Purpose**: Run full verification commands after final edits and audit acceptance criteria (`SC-001`–`SC-007`).

- [X] T023 Run full backend unittest suite (`backend\.venv\Scripts\python.exe -u -m unittest discover -s backend/tests -t backend -v`) outside sandbox on Windows and verify all tests pass.
- [X] T024 [P] Run frontend checks from `src/`: `frontend\node_modules\.bin\tsc.cmd -p frontend\tsconfig.json --noEmit --incremental false`, `node --experimental-strip-types --test frontend/src/lib/ai/__tests__/*.test.mts`, `node --experimental-strip-types --test frontend/src/lib/tutors/__tests__/*.test.mts`, and `npm --prefix frontend run build`.
- [X] T025 Audit customer-facing Vietnamese copy (zero UC/API identifiers), inspect `git -C .. status -s` to confirm zero unintended changes outside feature scope (0 migrations, 0 Tutor/Admin edits), and verify `SC-001`–`SC-007` against `quickstart.md`.

---

## Phase 8: Polish & Live-Test Convergence

**Purpose**: Resolve live `504 Gateway Timeout` caused by sharing `GEMINI_MODEL=gemini-3.6-flash`, align quick-suggestion chips to literal visible text, and replace launcher with an animated rising chat panel.

- [X] T026 Sync `spec.md` (`FR-002`), `research.md`, and `quickstart.md` for `GEMINI_CHAT_MODEL`, literal quick prompts, and animated panel replacing launcher.
- [X] T027 Update `src/backend/services/ai_assistant.py` & `src/backend/.env.example` to default `GEMINI_CHAT_MODEL` to `gemini-3.5-flash-lite` (decoupled from `GEMINI_MODEL`), raise timeout to `30s`/`10s` connect, and log timeout phase/elapsed/model without PII.
- [X] T028 Update `src/backend/tests/test_ai_assistant.py` to assert `GEMINI_CHAT_MODEL` defaults to `gemini-3.5-flash-lite` even when `GEMINI_MODEL=gemini-3.6-flash` is configured.
- [X] T029 Create `src/frontend/src/components/ai/assistant-motion.css` (rise/fade animation + `prefers-reduced-motion`) and update `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx` so quick-prompt chips submit exact literal labels (`Toán lớp 9`, `Tiếng Anh lớp 6`, `Phí môi giới áp dụng thế nào?`) and opening the panel hides the launcher while rising from bottom-right.
- [X] T030 Re-run full backend unittest, frontend `tsc --noEmit`, frontend AI + Tutor unit tests, `next build`, and verify live `gemini-3.5-flash-lite` response time `< 5s`.

---

## Phase 9: Composer Auto-Grow (Max 4 Lines) & Fixed Spacious Panel

**Purpose**: Give learners a fixed comfortable desktop chat panel (`420 × 580 px`, no drag resize), single-line placeholder, icon-only send button, and 1-to-4-line auto-growing composer before vertical scroll.

- [X] T031 Sync `spec.md` (`US4`, `FR-002`), `research.md`, and `plan.md` for fixed spacious desktop panel (`420 × 580 px`), icon-only send button, and 1-to-4-line auto-growing textarea.
- [X] T032 Update `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx` to remove drag-resize state/handle, set fixed `420 × 580 px` desktop dimensions, switch send button to icon-only `44 × 44 px`, and implement `resize-none` 1-to-4-line auto-growing textarea (`overflow-y: hidden` up to 4 lines, `auto` above 4 lines).
- [X] T033 Run frontend `tsc --noEmit --incremental false`, `node --test` (AI + Tutor), and `npm --prefix frontend run build` to verify zero errors.

---

## Phase 10: Customer-Friendly Refusals, No Internal Source Leaks & Post-Migration Tutor Display Tests

**Purpose**: Hide internal policy document citations from customer-facing chat UI, state specific rejection reasons for declined requests, and add a complete post-migration tutor display test dataset (Cách 1 — keeping `mcp_assistant_tools.py` clean).

- [X] T034 Sync `spec.md` (`US2`, `FR-004`, `FR-012`, `FR-017`, `SC-004`), `data-model.md`, and `contracts/ai-assistant-api.yaml` for specific refusal reasons and hiding internal policy document names from customer UI.
- [X] T035 Add `rejection_reason` to `IntentClassifierOutput` in `src/backend/schemas/ai_assistant.py` and return specific Vietnamese refusal reasons (by PII type, prompt-injection, Tutor/Admin restriction, and off-topic `rejection_reason`) in `src/backend/services/ai_assistant.py`.
- [X] T036 Remove internal `Nguồn: ...` citation block from `src/frontend/src/components/ai/TutorSearchAssistantWidget.tsx` and update `validateAssistantMessage` in `src/frontend/src/lib/ai/types.ts` to name the specific blocked PII type.
- [X] T037 Add post-migration tutor display dataset tests (`approved_gender` across all 5 states, avatars/initials, >2 matches capped at 2) and specific refusal-reason tests in `src/backend/tests/test_ai_assistant.py` and `src/frontend/src/lib/ai/__tests__/assistantGuard.test.mts`.
- [X] T038 Run full backend unittest, frontend `tsc --noEmit`, frontend `node --test` (AI + Tutor), and `npm --prefix frontend run build`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — starts immediately (`T001`, `T002` in parallel).
- **Phase 2 (Foundational)**: Depends on Phase 1 (`T003`–`T007`) — BLOCKS all user stories (`US1`–`US4`).
- **Phase 3 (`US1`, P1)**: Depends on Phase 2 (`T008`–`T012`).
- **Phase 4 (`US2`, P1)**: Depends on Phase 1 (`T001`) + Phase 2 (`T003`–`T007`); integrates into `TutorSearchAssistantWidget.tsx` after `T012`.
- **Phase 5 (`US3`, P2)**: Depends on Phase 2 (`T003`–`T007`); integrates into `TutorSearchAssistantWidget.tsx` after `T012`.
- **Phase 6 (`US4`, P2)**: Completes widget shell/role-hiding/mounting (`T019`, `T020`) and runs backend/frontend tests (`T021`, `T022` in parallel).
- **Phase 7 (Verification)**: Depends on all implementation phases (`T023`–`T025`).

### Parallel Opportunities

- `T001` & `T002` (Policy doc & DB audit)
- `T004` & `T005` (Guardrails & MCP registry scaffold)
- `T010` & `T011` (Frontend AI client & `PublicTutorDirectory.tsx` filter handoff)
- `T021` & `T022` (Backend & frontend unit test suites)
- `T023` & `T024` (Final backend & frontend verification commands)

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (`T001`–`T002`) + Phase 2 (`T003`–`T007`).
2. Complete Phase 3 (`T008`–`T012`) to deliver natural-language tutor search, max 2 clickable 4-field tutor tiles, and `/tutors?subject=&grade_level=` handoff.
3. Validate MVP independently before layering `US2` (policy), `US3` (Learner Zone B), and `US4` (resizable UX, role hiding, and full security tests).
