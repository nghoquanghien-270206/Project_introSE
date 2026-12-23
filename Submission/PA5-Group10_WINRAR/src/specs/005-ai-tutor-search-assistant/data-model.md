# Data Model: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

**Database Impact**: **Zero new migrations** (strictly read-only against existing database schema and curated public policy file)

## 1. Upstream Read-Only Sources

| Zone | Relation / Source | Access Mode | Purpose & Security Boundary |
| --- | --- | --- | --- |
| Zone A (Public) | `public.public_tutors` | `SELECT` via anon/publishable key (complete paginated scan) | Only `verification_status = 'verified' AND is_public = true`. Columns read: `profile_id`, `display_name`, `avatar_url`, `approved_applicant_group`, `approved_gender`, `approved_subjects`, `approved_grade_levels`, `teaching_areas`. (`approved_bio` and pricing fields are excluded from AI context.) |
| Zone A (Static) | `src/backend/data/learner-public-policy-catalogue.md` (runtime-bundled copy kept strictly synchronized with `docs/policies/learner-public-policy-catalogue.md`) | Local file read (server-only) | Single reviewed public policy catalogue with `id`, `topic`, `title`, `source`, `section`, `effective_date`, `effective_from`, `effective_until`, `version`, `body`. Metadata stays server-side for logging/audit only. |
| Zone C (Forbidden) | Private user, tutor, payment, booking, and admin tables/buckets | **None** | Completely unregistered in assistant tools; zero access. |

---

## 2. API & Domain Models

### `AssistantContext` (Transient Browser-Tab State)
- `subject: string | null` (`max_length=60`) — normalized subject (e.g., `"Toán"`, `"Tiếng Anh"`, or valid custom subject).
- `grade: string | null` (`max_length=60`) — display grade label (`"Lớp 1"`–`"Lớp 12"`, `"Đại học / Cao đẳng"`, `"Khác"`).
- `grade_level: GradeLevel | null` — canonical enum (`grade_1`..`grade_12`, `university`, `other`) used for DB filtering and `/tutors?subject=&grade=&area=` handoff (passing the `grade_level` enum value as the `grade` query param).
- `applicant_groups: list[ApplicantGroupValue]` (`max_length=2`, items in `{"student", "professional"}`) — required criterion; empty list means clarification is required (omitted NEVER defaults to both).
- `teaching_area: string | null` (`max_length=80`) — optional normalized public teaching area accepting HCMC aliases (e.g., `"Quận 5"`, `"Bình Thạnh"`) as well as concrete non-HCMC Vietnamese areas (e.g., `"Quận Cầu Giấy"`, `"Hà Nội"`), passed via `?area=` on `/tutors`; `null` means unrestricted by area.
- **Lifecycle**: Kept in client memory (`src/frontend/src/lib/ai/session.ts`, keyed by `(ownerId, sessionGeneration)`), surviving closing/reopening the `Chat` dock and same-tab navigation such as **Dùng bộ lọc** (without saving in-flight `sending = true` turns); replaced when new explicit values are supplied; `teaching_area` cleared independently via **Bỏ lọc khu vực**; all criteria, transcript, and retry state cleared via **Bắt đầu lại**, sign-in, sign-out, switching account, or closing/reloading the tab; never persisted in the database or browser storage.

### `AssistantChatRequest`
- `message: string` — trimmed length MUST be `2..500` characters; MUST NOT contain Vietnamese phone numbers, email addresses, or 12-digit CCCD numbers.
- `context: AssistantContext | null` — optional current tab context.
- `reference_date: string | null` (`max_length=20`, `YYYY-MM-DD`) — optional development/test-only date override for effective-date policy checks; **ignored in production** (`APP_ENV=production` or `VERCEL_ENV=production`), where the server always uses current Vietnam date (`Asia/Ho_Chi_Minh`).

### `IntentClassifierOutput` (Structured Gemini JSON Schema)
- `intent`: `"tutor_search" | "policy_answer" | "clarify" | "out_of_scope"`
- `subject`: `string | null`
- `grade`: `string | null`
- `applicant_groups`: `list["student" | "professional"] | null`
- `teaching_area`: `string | null`
- `clear_teaching_area`: `boolean`
- `area_ambiguous`: `boolean`
- `policy_topic`: `"tutor_verification" | "class_posting_and_tuition" | "fee_plans" | "class_insurance" | "privacy_and_disputes" | "assistant_search_scope" | "other" | null`
- `has_unfiltered_preferences`: `boolean` (true only for schedule/time, teaching format, or budget — never area)
- `clarification_needed`: `"applicant_groups" | "subject" | "grade" | "teaching_area" | "multiple" | "none"`
- `reset_context`: `boolean`
- `rejection_reason`: `string | null` (brief Vietnamese reason when `intent = "out_of_scope"`)

### `TutorCard` (Deterministic 4-Field In-Chat Tile)
- `profile_id: string` (UUID)
- `display_name: string`
- `avatar_url: string | null`
- `gender: "male" | "female" | "other" | "prefer_not_to_say" | null` (mapped in UI to `Nam`, `Nữ`, `Khác`, `Không muốn chia sẻ`, `Chưa cung cấp`)
- `applicant_group: "student" | "professional" | null` (rendered as `Sinh viên` / `Giáo viên`)
- `profile_url: string` (`/tutors/{profile_id}`)
- **Constraint**: `AssistantChatResponse.tutors` contains at most **3** distinct randomly selected items (`maxItems: 3`) with zero ranking, zero tuition rates, and zero private PII fields.

### `PolicyEntry` (Server-Only Internal Model)
- `id: string`, `topic: string`, `title: string`, `source: string`, `section: string`, `effective_date: string`, `effective_from: date | null`, `effective_until: date | null`, `version: string`, `keywords: tuple[str, ...]`, `body: str`.
- Never serialized into `AssistantChatResponse`; used solely on the server for excerpt selection, version-conflict detection, and internal audit logging.

### `PolicySearchResult` (Server-Only Retrieval Outcome)
- `entries: tuple[PolicyEntry, ...]` — up to 3 non-conflicting active excerpts ordered by relevance (pairing complementary learner-tuition and tutor-fee policies on general fee queries).
- `conflict: bool` — `true` if more than 1 active entry shares any selected `topic` on `target_date`.

### `PolicySynthesisOutput` (Server-Only Structured Gemini JSON Schema)
- `model_config = ConfigDict(extra="forbid")`
- `answer: str` — natural plain-Vietnamese reply grounded strictly in `<approved_policy_excerpts>`.
- `grounded: bool` — `true` only when every claim is supported by the approved excerpts.
- `cannot_confirm: bool` — `true` when excerpts do not cover the user's question safely.

### `PolicyVerificationOutcome` (Server-Only Output Verifier Result)
- `verified_answer: str | None` — sanitized plain-Vietnamese answer passing length and metadata-leak checks (`None` if rejected).
- `rejection_reason: "unconfirmed" | "empty" | "metadata_leak" | None` — internal trace reason when rejected (`status` maps cleanly to `"policy_not_found"` with `/support/new` handoff).

### `AssistantHandoff`
- `filter_url: string | null` (`/tutors?subject=...&grade=...&area=...`, omitting empty params; `/tutors` when none are set)
- `subject: string | null`
- `grade: string | null`
- `grade_level: string | null`
- `applicant_groups: list[ApplicantGroupValue]`
- `teaching_area: string | null`
- `unsupported_prefill_criteria: list[str]` — human-readable labels for active criteria not automatically preselected on `/tutors` (**only `applicant_groups`**, since `subject`, `grade`, and `teaching_area` are all preselected via `?subject=`, `?grade=`, and `?area=`).
- `support_url: string | null` (`/support/new` when populated for policy fallback or personal refund handoff, otherwise `null`)

### `AssistantChatResponse`
- `intent`: `"tutor_search" | "policy_answer" | "clarify" | "out_of_scope"`
- `status`: `"ok" | "clarify" | "no_results" | "policy_not_found" | "out_of_scope"`
- `reply: string`
- `criteria: AssistantContext`
- `displayed_count: int` (`0..3`)
- `unfiltered_preferences_note: string | null`
- `tutors: list[TutorCard]` (`max_length=3`)
- `handoff: AssistantHandoff`
- `tools_invoked: list[str]`
