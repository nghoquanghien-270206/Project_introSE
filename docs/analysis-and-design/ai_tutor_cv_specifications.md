# PA4 — UC-25 / AI-02: Tutor Bio Draft

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

**Implementation owner (PA4):** Nguyễn Nhân. The PA3 [Use-Case Model](use_case_model.md) groups UC-25 under Thúy Hiền; this records document authorship, while the PA4 task assignment determines implementation ownership.

**Sources:** [Use-Case Model UC-25](use_case_model.md), [Vision §5.1.9](../requirements/vision_document.md), [Tutor Profile and Onboarding Specifications](tutor-profile-academic-verification-and-schedule-specifications.md), and [shared UI/UX standards](shared-ui-ux-guidelines.md). PA3 names UC-25 but does not give its detailed interaction specification.

## UC-25 / AI-02 — Generate AI Tutor Profile Bio / CV

**PR #76 alignment — 30 November 2026:** The generated tutor bio/CV and all optional visual CV layouts must not include the Tutor's desired hourly tuition. This revision preserves the existing editable-draft and explicit-apply workflow; it does not introduce automatic publication, PNG export, or a new generation endpoint.

### Desired hourly tuition exclusion

- Desired hourly tuition is not a CV input or output field. Do not request, display, infer, or supply a default hourly price in source summaries, AI prompts, generated drafts, or visual CV layouts.
- Ignore legacy `hourly_rate_vnd`, `proposed_hourly_rate_vnd`, and `hourly_rate_display` properties if an older Tutor integration supplies them. Missing properties must not prevent generation.
- Exclude these properties from newly recorded CV generation audit input/output. Existing historical records do not need to be deleted as part of this change.
- The Tutor module owns its database/API migration. This CV requirement does not drop shared database columns or change class pricing, brokerage fees, or Insurance calculations.

**Acceptance checks:** Generate a draft and each of the three visual CV layouts with no hourly tuition in the source. Repeat with legacy rate properties present and verify they have no effect. Confirm that the source summary, generated draft/layouts, CV API payload and new audit context/output omit desired-hourly-tuition fields and amounts. Missing tuition must never produce a fabricated fallback such as VND 200,000 per hour. Existing edit/apply, ownership and privacy safeguards still apply.


### Goal and scope

A Tutor Applicant or verified Tutor provides rough notes about education, subjects, experience, and teaching approach. AI drafts an **editable text bio** for review before the user applies it to UC-07 or UC-10. The draft is not proof of qualifications and never becomes a public profile automatically. UC-25 does not create a PDF, approve an application, or directly update the database.

| Item | Requirement |
| --- | --- |
| Primary actor | Signed-in Tutor Applicant or verified Tutor; not Guest. |
| Supporting systems | Authentication and Gemini, called only by FastAPI. |
| Preconditions | Valid session, ownership of the application/profile, and source notes of 20–1,200 characters. Admin approval is not required to draft. |
| Entry | **Hỗ trợ viết giới thiệu bằng AI** in the UC-07 or UC-10 bio field. |
| Success postconditions | An editable draft of at most 1,000 characters appears. **Dùng bản này** copies it into a separate, unsaved introduction field in the current form; the user must still save or submit the form. No public profile is changed by UC-25 alone. |
| Failure postconditions | Existing notes, form introduction, and any edited draft remain intact. No profile update, application submission, or publication occurs. |

### Main flow

1. Open the writing assistant for the user's own application/profile and prefill available source fields. Never send ID documents, credential images, phone, email, address, or learner data to Gemini.
2. The user reviews or edits self-declared education, subjects/grades, experience, methods, strengths, and notes. Unstated achievements must not be invented.
3. On **Tạo bản nháp**, the frontend checks the concrete limits below. FastAPI repeats ownership, length, and private-identifier checks before calling Gemini with a server-held key; it validates the returned text.
4. Display **Bản nháp do AI hỗ trợ · Hãy kiểm tra thông tin**. The user compares it with the source, edits it, or explicitly regenerates. A late response cannot overwrite an edited draft.
5. **Dùng bản này** updates only the current UC-07/UC-10 form field locally. Those use cases remain responsible for saving, submission, verification, and publication.

### Alternate flows

| Case | Expected behavior |
| --- | --- |
| Guest or expired session | Do not call AI; use the shared sign-in flow and protect private drafts. |
| Notes shorter than 20 or longer than 1,200 characters | Show a field-level error without an API call. |
| Phone number, email address, or CCCD in source fields | Block and ask the user to remove it before any Gemini call. Do not save the raw private identifier in an AI log. |
| Out-of-scope or instruction-override request in source notes | Do not follow the instruction; keep the assistant limited to drafting a truthful tutor introduction. |
| Timeout, quota, or service failure | Keep notes and form; allow retry or manual writing. |
| Empty, long, malformed, or irrelevant output | Reject it rather than placing it in the profile. |
| Source notes change after generation | Mark the draft potentially outdated; regenerate only on explicit action. |
| Close/discard an edited draft | Confirm before discarding; do not change the original bio. |
| Multiple requests or late responses | Show only the latest valid result without overwriting user edits. |

### Data, API, and acceptance

| Item | Proposed contract |
| --- | --- |
| API | `POST /api/ai/tutor-bio/draft` with the user's access token; returns `draft_text` and status without saving the profile. Nguyễn Nhân/backend owner reviews the route. |
| Input | Major/specialty: up to 120 characters; subject/grade: up to 120; notes: 20–1,200. Self-declared writing-relevant fields only. Enforce on frontend and backend. |
| Output | Plain-text introduction of at most **1,000 characters**, matching the current UC-07/UC-10 introduction textarea in the Tutor prototype. Reject an empty, overlong, or malformed result. Never render untrusted HTML or Markdown. |
| Persistence | UC-25 does not save. UC-07/UC-10 receives text only after **Dùng bản này** and applies existing permissions and review. |
| Permissions | Owner only. Keep Gemini key on the backend; do not use `service_role` for the user-facing API. |

Acceptance: applicants before approval and verified Tutors can draft their own bio; Guests cannot use the private API; AI receives no private identity/contact documents; the result stays editable and unpublished until the normal form workflow; errors do not erase input. Validate the generated text against the user's source notes before displaying it. The separate form field visibly receives the draft only after **Dùng bản này**.

## Prototype and review evidence

- [Tutor bio draft prototype](prototype-ai-tutor-cv.html) covers drafting, editing, input validation, timeout, and applying text to the current form.

**Initial state:** ![Empty tutor-bio draft area before generation](../images/ai-tutor-cv/initial-desktop.png)

**Generated draft:** ![Editable tutor-bio draft](../images/ai-tutor-cv/draft-desktop.png)

**Input validation:** ![Insufficient source notes](../images/ai-tutor-cv/missing-desktop.png)

**Service error:** ![Drafting service unavailable while notes remain](../images/ai-tutor-cv/timeout-desktop.png)

**Applied draft:** The prototype's separate introduction field receives the text after **Dùng bản này**; the tutor can edit it before saving the form. ![Draft copied into the tutor introduction field](../images/ai-tutor-cv/applied-form-preview.svg)

**CV layout preview:** The prototype also offers three optional visual layouts inspired by the supplied examples: charcoal sidebar, blue two-column layout, and burgundy header. Only colors and layout are adapted. Each layout uses the tutor's supplied subject, specialization, notes, and chosen introduction; it must not invent degrees, awards, teaching experience, or contact details. This visual preview is separate from the UC-25 text-generation result and does not create a PDF.

![Three sample TutorBridge tutor CV layouts](../images/ai-tutor-cv/cv-layout-options.svg)

The HTML prototype uses local sample data. It does not call Gemini, authenticate users, or prove that the API or persistence works.
