# PA4 AI Tools — Tutor Search Chatbot and Tutor Bio Draft

**Sources:** [Use-Case Model](use_case_model.md) (UC-24 and UC-25), [Vision](../requirements/vision_document.md), and [shared UI/UX standards](shared-ui-ux-guidelines.md). PA3 names both use cases but does not give these detailed interaction specifications.

**Document owner:** Nguyễn Thúy Hiền, as assigned in the use-case model. Anh Võ reviews the handoff to tutor search (UC-24); Nguyễn Nhân reviews the handoff to tutor applications and profiles (UC-25).

## UC-24 / AI-01 — Consult AI Smart Search Assistant

### Goal and scope

A Learner describes the tutor they need in everyday language. The assistant extracts search criteria and presents matching **published, verified tutors** from the search database. It cannot verify qualifications itself, promise tutor availability, contact a tutor, or create a tuition request. A Guest can use public discovery only if UC-12 permits it; private actions still require sign-in.

| Item | Requirement |
| --- | --- |
| Primary actor | Learner; Guest for permitted public discovery only. |
| Entry | **Tìm gia sư** → **Hỏi trợ lý tìm gia sư**, or the floating assistant button on the public home page. |
| Supporting systems | Tutor search/profile data; authentication for private actions; Gemini through FastAPI only. |
| Success | Show interpreted criteria and real tutor cards linking to public profiles. |
| Failure | Keep the query; allow retry or ordinary filters. Never invent tutor cards. |

### Main flow

1. The search screen offers example prompts, a labeled message field, and a **Tìm gia sư** action.
2. The Learner enters a request such as “Tìm gia sư Toán lớp 9 ở Quận 5, học trực tiếp buổi tối.”
3. The frontend checks nonempty input and length, displays a stable loading state, and calls FastAPI. The backend validates input, asks Gemini to extract criteria, and checks the result against supported subjects, grades, areas, format, schedule, and budget filters.
4. The backend searches published, verified profiles. Tutor names, rates, subjects, areas, and profile links come **only from database records**, never model-generated text.
5. The page shows interpreted criteria, a result count, and tutor cards. The user may open a profile, revise the request, or switch to the ordinary filters.

### Alternate flows and safeguards

| Case | Expected behavior |
| --- | --- |
| Empty or overly long message | Explain the input requirement without calling Gemini; keep typed text. |
| Ambiguous request | Show the interpreted criteria and ask for clarification; do not invent missing details. |
| No matches | Say no verified tutor matches; offer **Sửa yêu cầu** and **Dùng bộ lọc**. |
| Gemini timeout, quota, malformed output, or search failure | Preserve the query; offer retry and ordinary filters. Do not show fabricated results. |
| Guest selects a private action | Use the shared sign-in-required flow and preserve the destination. |
| Multiple requests or late responses | Only the latest request updates the result; do not overwrite a newer query. |

### UI, API, and acceptance

- Use the shared Learner header, bridge logo, font, colors, cards, buttons, alerts, responsive gutters, and keyboard-focus rules. This is a **Learner search screen**, separate from the Tutor bio editor.
- The public home page may show a fixed assistant launcher at the bottom right. Give it a visible label on hover/focus and an accessible name. Opening it shows a compact search panel; closing it returns focus to the launcher. Keep ordinary page navigation and content usable.
- Label user and assistant messages. Show loading, validation/error, interpreted filters, result count, and a no-results state in text, not color alone. Suggested prompts fill the composer but do not auto-send.
- Render assistant text safely as plain text. Do not send contact details, private documents, or learner records to Gemini. Do not display a model-generated tutor as if it existed.
- Proposed API: `POST /api/ai/tutor-search` with a bounded `message`; return validated `criteria`, matches from the search layer, and status. Anh Võ and the backend owner must confirm the route and data shape.
- Acceptance: natural-language input maps to visible filters and real published tutors; profile and normal-filter handoffs work; empty, ambiguous, no-match, timeout, and stale-response cases preserve the user's context; mobile and keyboard navigation work.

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

## Prototypes and review evidence

- [Learner tutor-search chatbot prototype](prototype-ai-tutor-search-chatbot.html) covers UC-24 with example prompts, visible search criteria, sample result cards, no-match, and service-error states. UI mockups: [home launcher](../images/ai-tutor-search/home-launcher-mockup.png), [open home widget](../images/ai-tutor-search/home-widget-open-mockup.png), [results](../images/ai-tutor-search/results-mockup.png), and [no results](../images/ai-tutor-search/no-results-mockup.png).
- [Tutor bio draft prototype](prototype-ai-tutor-cv.html) covers UC-25 with drafting, editing, input validation, timeout, and applying text to the current form. Existing [UC-25 screenshots](../images/ai-tutor-cv/) show its initial, draft, input-error, service-error, and applied states.

Direct messages between a Learner and a Tutor are a separate person-to-person feature, not a conversation with the UC-24 AI search assistant. [Message UI mockup](../images/user-messaging/conversation-mockup.png) illustrates that distinct screen; it is not an implemented chat service.

Both HTML prototypes use local sample data. They do not call Gemini, authenticate users, or prove that the API or persistence works.
