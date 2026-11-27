# PA4 AI Tool — Tutor Bio Draft

**Sources:** [Use-Case Model](use_case_model.md) (UC-25), [Vision](../requirements/vision_document.md), and [shared UI/UX standards](shared-ui-ux-guidelines.md). PA3 names UC-25 but does not give its detailed interaction specification.

**Document owner:** Nguyễn Thúy Hiền. Nguyễn Nhân reviews the handoff to tutor applications and profiles.
## UC-25 / AI-02 — Generate AI Tutor Profile Bio / CV

### Goal and scope

A Tutor Applicant or verified Tutor provides rough notes about education, subjects, experience, and teaching approach. AI drafts an **editable text bio** for review before the user applies it to UC-07 or UC-10. The draft is not proof of qualifications and never becomes a public profile automatically. UC-25 does not create a PDF, approve an application, or directly update the database.

| Item | Requirement |
| --- | --- |
| Primary actor | Signed-in Tutor Applicant or verified Tutor; not Guest. |
| Supporting systems | Authentication and Gemini, called only by FastAPI. |
| Preconditions | Valid session, ownership of the application/profile, and enough source notes. Admin approval is not required to draft. |
| Entry | **Hỗ trợ viết giới thiệu bằng AI** in the UC-07 or UC-10 bio field. |
| Success | Editable draft appears; **Dùng bản này** copies it only into the current form. The user must still save or submit the form. |
| Failure | Existing notes, form content, and any edited draft remain intact. |

### Main flow

1. Open the writing assistant for the user's own application/profile and prefill available source fields. Never send ID documents, credential images, phone, email, address, or learner data to Gemini.
2. The user reviews or edits self-declared education, subjects/grades, experience, methods, strengths, and notes. Unstated achievements must not be invented.
3. On **Tạo bản nháp**, the frontend checks minimum content and length. FastAPI checks ownership, filters input, calls Gemini with a server-held key, and validates the output.
4. Display **Bản nháp do AI hỗ trợ · Hãy kiểm tra thông tin**. The user compares it with the source, edits it, or explicitly regenerates. A late response cannot overwrite an edited draft.
5. **Dùng bản này** updates only the current UC-07/UC-10 form field locally. Those use cases remain responsible for saving, submission, verification, and publication.

### Alternate flows

| Case | Expected behavior |
| --- | --- |
| Guest or expired session | Do not call AI; use the shared sign-in flow and protect private drafts. |
| Blank or insufficient notes | Show a field-level error without an API call. |
| Timeout, quota, or service failure | Keep notes and form; allow retry or manual writing. |
| Empty, long, malformed, or irrelevant output | Reject it rather than placing it in the profile. |
| Source notes change after generation | Mark the draft potentially outdated; regenerate only on explicit action. |
| Close/discard an edited draft | Confirm before discarding; do not change the original bio. |
| Multiple requests or late responses | Show only the latest valid result without overwriting user edits. |

### Data, API, and acceptance

| Item | Proposed contract |
| --- | --- |
| API | `POST /api/ai/tutor-bio/draft` with the user's access token; returns `draft_text` and status without saving the profile. Nguyễn Nhân/backend owner reviews the route. |
| Input | Self-declared writing-relevant fields only; enforce length limits on frontend and backend. |
| Output | Length-bounded plain text; never render untrusted HTML or Markdown. |
| Persistence | UC-25 does not save. UC-07/UC-10 receives text only after **Dùng bản này** and applies existing permissions and review. |
| Permissions | Owner only. Keep Gemini key on the backend; do not use `service_role` for the user-facing API. |

Acceptance: applicants before approval and verified Tutors can draft their own bio; Guests cannot use the private API; AI receives no private identity/contact documents; the result stays editable and unpublished until the normal form workflow; errors do not erase input. Validate the generated text against the user's source notes before displaying it.
## Prototype and review evidence

- [Tutor bio draft prototype](prototype-ai-tutor-cv.html) covers drafting, editing, input validation, timeout, and applying text to the current form.
- [UC-25 screenshots](../images/ai-tutor-cv/) show initial, draft, input-error, service-error, and applied states.

The HTML prototype uses local sample data. It does not call Gemini, authenticate users, or prove that the API or persistence works.