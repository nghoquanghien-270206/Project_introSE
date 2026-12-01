# Data Model: AI Tutor Search & Policy Assistant (`005-ai-tutor-search-assistant`)

**Date**: 2026-12-02 | **Database Impact**: **Zero new migrations** (strictly read-only against existing `main` schema and RLS)

## 1. Upstream Read-Only Database Sources (Reused from `main`)

| Zone | Relation / Source | Access Mode | Purpose & Security Boundary |
| --- | --- | --- | --- |
| Zone A (Public) | `public.public_tutors` | `SELECT` via anon/publishable key | Only `verification_status = 'verified' AND is_public = true`. Columns read: `profile_id`, `display_name`, `avatar_url`, `approved_applicant_group`, `approved_gender`, `approved_subjects`, `approved_grade_levels`. (`hourly_rate_vnd` removed in `20261130100000`; `approved_bio` excluded from AI context.) |
| Zone A (Static) | `docs/policies/learner-public-policy-catalogue.md` | Local file read (read-only) | Single reviewed public policy catalogue with `id`, `topic`, `title`, `source`, `section`, `effective_date`, `effective_from`, `effective_to`, `version`, `excerpt`. |
| Zone B (Learner JWT) | `public.tuition_requests`, `public.class_applications`, `public.class_engagements`, `public.schedule_reports`, `public.support_tickets`, `public.insurance_claims` | `SELECT` via Caller User JWT + PostgreSQL RLS | Strictly scoped to `auth.uid()` when `active_role = 'learner'` and `email_confirmed_at IS NOT NULL`. Never uses `SUPABASE_SERVICE_ROLE_KEY`. |
| Zone C (Forbidden) | `tutor_applications`, `tutor_profile_revisions`, `tutor_credentials`, `tutor_ai_cv_generations`, `tutor_payout_accounts`, `tutor_schedule_overview`, `payment_*`, `deposit_refunds`, `payouts`, `tuition_request_private_details`, `tutor-credentials`, `insurance-evidence` | **None** | Completely unregistered in MCP tool registry; zero access. |

---

## 2. API & Domain Models

### `AssistantContext` (Transient Browser-Tab State)
- `subject: string | null` (`max_length=60`) — normalized subject (e.g., `"Toán"`, `"Tiếng Anh"`, or valid custom subject).
- `grade: string | null` (`max_length=60`) — display grade label (`"Lớp 1"`–`"Lớp 12"`, `"Đại học / Cao đẳng"`, `"Khác"`).
- `grade_level: GradeLevel | null` — canonical enum (`grade_1`..`grade_12`, `university`, `other`) used for DB filtering and `/tutors?subject=&grade_level=` handoff.
- **Lifecycle**: Stored only in React state for the active tab; replaced when a new value is supplied; cleared by **Bắt đầu lại** or closing the tab; never persisted in the database.

### `AssistantChatRequest`
- `message: string` — trimmed length MUST be `2..500` characters; MUST NOT contain Vietnamese phone numbers, email addresses, or 12-digit CCCD numbers.
- `context: AssistantContext | null` — optional current tab context.
- `reference_date: string | null` (`max_length=20`, `YYYY-MM-DD`) — optional date override for effective-date policy checks (defaults to current Vietnam date `Asia/Ho_Chi_Minh`).

### `IntentClassifierOutput` (Structured Gemini JSON Schema)
- `rejection_reason`: `string | null` (brief Vietnamese reason when `intent = "out_of_scope"`)
- `intent`: `"tutor_search" | "policy_answer" | "learner_status_lookup" | "clarify" | "out_of_scope"`
- `subject: string | null`
- `grade: string | null`
- `policy_topic`: `"tutor_verification" | "class_posting_and_tuition" | "fee_plans" | "class_insurance" | "privacy_and_disputes" | "assistant_search_scope" | "other" | null`
- `learner_resource`: `"tuition_requests" | "engagements" | "support_tickets" | "overview" | null`
- `has_unfiltered_preferences: boolean`
- `clarification_needed`: `"subject" | "grade" | "both" | "none"`
- `reset_context: boolean`

### `TutorCard` (Deterministic 4-Field In-Chat Tile)
- `profile_id: string` (UUID)
- `display_name: string`
- `avatar_url: string | null`
- `gender: "male" | "female" | "other" | "prefer_not_to_say" | null` (mapped in UI to `Nam`, `Nữ`, `Khác`, `Không muốn chia sẻ`, `Chưa cung cấp`)
- `applicant_group: "student" | "professional" | null` (rendered as `Sinh viên` / `Giáo viên`)
- `profile_url: string` (`/tutors/{profile_id}`)
- **Constraint**: `AssistantChatResponse.tutors` contains at most **2** items (`maxItems: 2`), while `result_count` reports the full matching count. Zero tuition rates or private PII fields exist on `TutorCard`.

### `PolicyCitation`
- `id: string`
- `title: string`
- `source: string`
- `section: string`
- `effective_date: string`
- `version: string`
- `excerpt: string`

### `LearnerStatusItem`
- `kind: "tuition_request" | "engagement" | "support_ticket"`
- `id: string`
- `title: string`
- `status: string`
- `summary: string`
- `href: string`

### `AssistantHandoff`
- `filter_url: string | null` (`/tutors?subject=...&grade_level=...`)
- `subject: string | null`
- `grade: string | null`
- `grade_level: string | null`
- `support_url: string | null`
- `sign_in_required: boolean`
- `sign_in_url: string | null` (`/login?next=...`)

### `AssistantChatResponse`
- `intent`: `"tutor_search" | "policy_answer" | "learner_status_lookup" | "clarify" | "out_of_scope"`
- `status`: `"ok" | "clarify" | "no_results" | "policy_not_found" | "validation_error" | "blocked" | "out_of_scope" | "auth_required" | "role_forbidden" | "service_unavailable" | "rate_limited"`
- `reply: string`
- `criteria: AssistantContext`
- `result_count: int` (`>= 0`)
- `unfiltered_preferences_note: string | null`
- `tutors: list[TutorCard]` (`max_length=2`)
- `policy_citations: list[PolicyCitation]`
- `learner_items: list[LearnerStatusItem]`
- `handoff: AssistantHandoff`
- `tools_invoked: list[str]`
