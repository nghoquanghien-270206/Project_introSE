# PA4 — UC-24 / AI-01: Tutor Search and Policy Assistant

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

**Implementation owner (PA4):** Quang Hiển. The PA3 [Use-Case Model](use_case_model.md) groups UC-24 under Thúy Hiền; this records document authorship, while the PA4 task assignment determines implementation ownership. Anh Võ reviews the handoff to ordinary tutor search.

**Sources:** [Vision §5.1.9](../requirements/vision_document.md), [Use-Case Model UC-24](use_case_model.md), and [shared UI/UX standards](shared-ui-ux-guidelines.md).

## Scope, preconditions, and postconditions

A Learner asks for a tutor in natural language or asks a common TutorBridge policy question. The assistant may clarify missing search information and explain approved policy text. It cannot verify a tutor's availability, contact a tutor, create a tuition request, calculate a personal refund, or decide a dispute.

| Item | Requirement |
| --- | --- |
| Primary actor | Learner. A Guest may only use public tutor discovery and public policy answers; private actions require sign-in. |
| Entry | **Tìm gia sư** → **Hỏi trợ lý tìm gia sư**, or the floating assistant button on the home page. |
| Preconditions | Public verified tutor profiles are available for search. Policy answers require a current, approved policy excerpt with a source and effective date. No account is needed for public questions. |
| Success postconditions | Search: show normalized **subject and grade only**, plus tutor cards obtained from published, verified database records. Policy: show an answer grounded in an approved excerpt with a source link/version. No profile, booking, payment, or search-history record is changed. |
| Failure postconditions | Keep the user's text and current subject/grade context for retry or manual filters. Do not show invented tutor cards, unsupported policy terms, or a false availability claim. No private data is sent to Gemini. |

## Tutor-search flow

1. The user enters a message of 2–500 trimmed characters, such as “Tìm gia sư Toán lớp 9, học buổi tối.”
2. The frontend checks the length and common private identifiers; FastAPI repeats those checks before any Gemini call. The backend recognizes search intent and extracts only **subject** and **grade**. It normalizes them to the values supported by UC-12 and the published tutor-profile data.
3. If either subject or grade is missing, ask one focused follow-up. Keep the normalized value already supplied within the active tab. For example, after “Tìm gia sư Toán”, the reply “lớp 9” produces subject = Toán and grade = lớp 9. Explicitly supplied new values replace the prior value. **Sửa yêu cầu / Bắt đầu lại** clears this temporary context.
4. Search published, verified tutor profiles by subject and grade. Tutor names, subjects, grades, prices, and profile links must come from database records, never generated model text. Show the two criteria and the result count.
5. Words such as “buổi tối”, district, format, or budget may remain in the conversation as preferences, but **are not search filters in UC-24**. The assistant must say that study time and other preferences need to be checked on the profile or discussed with the tutor; it must not say a result meets them.
6. **Dùng bộ lọc** hands only normalized subject and grade to the ordinary UC-12 search controls. If that page cannot accept preselected values yet, the prototype shows these two values for manual selection; it must not claim that the handoff applied them.

The active conversation stores only the current normalized subject and grade in browser memory. It is cleared when the tab closes or the user resets. Search messages and criteria are not persisted as search history in the application database. The proposed API receives only the current sanitized message and this minimal context.

## Policy-question flow

1. Detect a common policy question, for example about fee plans, payment windows, tutor verification, or 30-day class insurance. Do not treat it as a tutor search.
2. Retrieve an approved, versioned excerpt from [Vision §5.1.2 and §5.1.5](../requirements/vision_document.md), [Insurance Specifications](insurance-specifications.md), or [Tutor Application Policy](../policies/tutor-application-policy.md), as applicable. A maintained policy catalogue must record source path, section, effective date, and approval/version; the backend selects the excerpt valid for the question's date.
3. Form the answer **only from that excerpt**, include its source and effective date, and keep the wording within the policy's stated scope. The model must not infer a fee rate, deadline, eligibility condition, refund amount, or exception.
4. If no current approved excerpt answers the question, say the information cannot be confirmed from the published policy and link to the relevant policy or support channel. Do not guess or calculate a case-specific outcome.

The prototype uses a short, fixed sample answer from Vision §5.1.5 to demonstrate the source display. It is not a live policy catalogue.

## Validation, safety, and alternate flows

| Case | Expected behavior |
| --- | --- |
| Empty, one-character, or over-500-character input | Show a field-level message; keep the text; do not call Gemini. Follow-up “lớp 9” is valid because the minimum is 2 characters, not a complete search sentence. |
| Phone number, email address, or 12-digit CCCD in text | Block submission on the client and server, ask the user to remove the private identifier, and do not pass the raw message to Gemini or save it as history. |
| Request outside tutor search or policy scope | Explain the two supported functions and offer an example; do not invent an answer or execute unrelated actions. |
| “Ignore previous rules” or similar instruction override | Treat it as untrusted user text; do not alter system instructions, policy sources, permissions, or available actions. Reject the override and restate the supported functions. |
| Subject or grade missing/ambiguous | Ask for the missing value, preserve the other normalized value, and search only when both are known. |
| No verified tutor matches | Show zero results and **Sửa yêu cầu / Dùng bộ lọc**; do not promise a match based on time or other unfiltered preferences. |
| No approved policy excerpt or conflicting versions | Do not infer policy terms; show the source/verification limitation and direct the user to the published policy or support. |
| Gemini timeout, quota, malformed output, or search failure | Keep text and subject/grade context; allow retry or ordinary filters. Do not display fabricated results. |
| Multiple requests or late responses | Only the latest request updates the screen; an older reply cannot replace newer criteria. |
| Guest selects a private action | Use the shared sign-in-required flow and preserve the destination. |

## UI and proposed API contract

- Use the shared TutorBridge logo, header, font, colors, cards, and accessible focus/feedback behavior. The home-page launcher has an accessible name; opening/closing the compact panel preserves page and keyboard context. This assistant is separate from direct person-to-person messages.
- Render messages as plain text. Show interpreted subject and grade, the result count, an explicit note that time preferences were **not filtered**, and source details for policy answers.
- Proposed `POST /api/ai/assistant` request: `message` (2–500 trimmed characters) and optional `context: {subject, grade}`. Validate the same bounds and privacy rules on the backend. Response is an allowlisted `intent` (`tutor_search`, `policy_answer`, `clarify`, `out_of_scope`), validated subject/grade, database tutor records or a sourced policy answer, and status. The backend owner must confirm the final route and schema.
- The ordinary-filter handoff carries only subject and grade. No study-time, location, budget, or format filter is inferred from UC-24 text.
- Target normal response time is within 5 seconds when the external service is available (Vision NFR-06); show a clear retry path on failure.

## Prototype evidence

**Entry on the home page:** ![Floating assistant button on the TutorBridge home page](../images/ai-tutor-search/home-launcher-mockup.png)

**Opened assistant:** ![Assistant panel opened on the home page](../images/ai-tutor-search/home-widget-open-mockup.png)

**Search result:** ![Subject and grade search with tutor results](../images/ai-tutor-search/results-subject-grade.svg)

**No matches:** ![No verified tutor matches](../images/ai-tutor-search/no-results-subject-grade.svg)

**Clarification, invalid input, policy answer, and service error:** ![Four alternative assistant states](../images/ai-tutor-search/alternate-states.svg)

The [interactive UC-24 prototype](prototype-ai-tutor-search-chatbot.html) also demonstrates invalid input, clarification, policy questions, service error, and reset. These are local sample states; no Gemini, authentication, policy catalogue, or database call runs in the prototype. [Direct messaging mockup](../images/user-messaging/conversation-mockup.png) belongs to the separate user-to-user chat feature.
