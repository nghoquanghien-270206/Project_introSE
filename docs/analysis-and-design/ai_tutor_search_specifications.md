# PA4 — UC-24 / AI-01: Tutor Search and Policy Assistant

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

**Implementation owner (PA4):** Nguyễn Trần Trọng Nhân. Nguyễn Thúy Hiền authors this specification and is listed as the UC-24 owner in the PA3 [Use-Case Model](use_case_model.md). Anh Võ reviews the handoff to ordinary tutor search.

**Sources:** [Vision §5.1.9](../requirements/vision_document.md), [Use-Case Model UC-24](use_case_model.md), and [shared UI/UX standards](shared-ui-ux-guidelines.md).

## Scope, preconditions, and postconditions

A Learner asks for a tutor in natural language or asks a common TutorBridge policy question. The assistant may clarify missing search information and explain approved policy text. It cannot verify a tutor's availability, contact a tutor, create a tuition request, calculate a personal refund, or decide a dispute.

| Item | Requirement |
| --- | --- |
| Primary actor | Learner. A Guest may only use public tutor discovery and public policy answers; private actions require sign-in. |
| Entry | Floating **Trợ lý tìm gia sư** button on the page where the Learner is browsing, including the home page. The conversation stays on that page. |
| Preconditions | Public verified tutor profiles are available for search. Policy answers require a current, approved policy excerpt with a source and effective date. No account is needed for public questions. |
| Success postconditions | Search: show normalized **subject and grade only**, then each Tutor's public name and applicant group (**Sinh viên** or **Giáo viên**) inside the chat transcript, obtained from published, verified source records. Selecting a Tutor name opens that Tutor's public profile. Policy: show an answer grounded in an approved excerpt with a source link/version. No profile, booking, payment, or search-history record is changed. |
| Failure postconditions | Keep the user's text and current subject/grade context for retry or manual filters. Do not show invented tutor cards, unsupported policy terms, or a false availability claim. No private data is sent to Gemini. |

## Tutor-search flow

1. The user enters a message of 2–500 trimmed characters, such as “Tìm gia sư Toán lớp 9, học buổi tối.”
2. The frontend checks the length and common private identifiers; FastAPI repeats those checks before any Gemini call. The backend recognizes search intent and extracts only **subject** and **grade**. It normalizes them to the values supported by UC-12 and the published tutor-profile data.
3. If either subject or grade is missing, ask one focused follow-up. Keep the normalized value already supplied within the active tab. For example, after “Tìm gia sư Toán”, the reply “lớp 9” produces subject = Toán and grade = lớp 9. Explicitly supplied new values replace the prior value. **Sửa yêu cầu / Bắt đầu lại** clears this temporary context.
4. Search published, verified tutor profiles by subject and grade. Tutor names, applicant groups, subjects, grades, and profile links must come from authoritative records, never generated model text. Show the two criteria and result count in an assistant message. Do not display a Tutor price in chat.
5. Words such as “buổi tối”, district, format, or budget may remain in the conversation as preferences, but **are not search filters in UC-24**. The assistant must say that study time and other preferences need to be checked on the profile or discussed with the tutor; it must not say a result meets them.
6. **Dùng bộ lọc** hands only normalized subject and grade to the ordinary UC-12 search controls. If that page cannot accept preselected values yet, the prototype shows these two values for manual selection; it must not claim that the handoff applied them.
7. Present each matching Tutor as a short line in the assistant's message: linked public name and **Sinh viên** or **Giáo viên**. The name alone is the navigation action; selecting it opens that Tutor's public profile. The assistant does not redirect the user simply because results arrived.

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

- Use the shared TutorBridge logo, header, font, colors, and accessible focus/feedback behavior. The launcher opens a floating chat panel over the current page; sending messages, receiving results, and closing the panel never navigate to a separate AI page. This assistant is separate from direct person-to-person messages.
- On desktop, the upper-left corner is a visible drag handle. Dragging it up/left enlarges the panel to at most about half the viewport width and the available viewport height; dragging it down/right shrinks it no smaller than the initial readable size (360 × 500 CSS px). Keep the lower-right corner anchored and the transcript scrollable. On narrow screens, fit the panel within the viewport rather than allowing off-screen dragging. The launcher and close control remain usable with keyboard and touch.
- Render messages as text in one transcript. Search results appear as assistant messages with linked Tutor names and applicant groups; no Tutor prices, separate results column, or large Tutor cards. Show an explicit note that time preferences were **not filtered**, and source details for policy answers in the same transcript.
- Proposed `POST /api/ai/assistant` request: `message` (2–500 trimmed characters) and optional `context: {subject, grade}`. Validate the same bounds and privacy rules on the backend. Response is an allowlisted `intent` (`tutor_search`, `policy_answer`, `clarify`, `out_of_scope`), validated subject/grade, database tutor records or a sourced policy answer, and status. The backend owner must confirm the final route and schema.
- The ordinary-filter handoff carries only subject and grade. No study-time, location, budget, or format filter is inferred from UC-24 text.
- Target normal response time is within 5 seconds when the external service is available (Vision NFR-06); show a clear retry path on failure.

## Prototype evidence

Open the [interactive UC-24 prototype](prototype-ai-tutor-search-chatbot.html) to inspect the in-page chat panel, drag its upper-left corner, submit a Tutor search, and select a linked name to open the [sample public Tutor profile](prototype-ai-tutor-public-profile.html). Tutor names and applicant groups are local sample values. The screenshots below capture simulated states from that prototype; no Gemini, authentication, policy catalogue, or database call runs in it. [Direct messaging mockup](../images/user-messaging/conversation-mockup.png) belongs to the separate user-to-user chat feature.

### Launch, conversation, and resizing

Closed launcher on the home page:

![Closed chat launcher](../images/ai-tutor-search/01-launcher-desktop.png)

Initial conversation in the default-sized panel:

![Open chat panel with initial prompt](../images/ai-tutor-search/02-open-initial-desktop.png)

Tutor search results appear as messages containing only linked names and applicant groups:

![Tutor results in the chat transcript](../images/ai-tutor-search/03-results-desktop.png)

The same results remain in the page after enlarging the panel from its upper-left corner:

![Expanded chat panel showing tutor results](../images/ai-tutor-search/04-results-expanded-desktop.png)

### Search and validation alternatives

No verified tutor matches:

![No tutor results](../images/ai-tutor-search/05-no-results-desktop.png)

Missing subject or grade prompts a focused follow-up:

![Clarification request](../images/ai-tutor-search/06-clarification-desktop.png)

Invalid short input is rejected in the panel:

![Invalid input feedback](../images/ai-tutor-search/07-invalid-input-desktop.png)

Private contact information is blocked before submission:

![Private input feedback](../images/ai-tutor-search/10-private-input-desktop.png)

### Policy, failure, and profile navigation

Policy answer with its source shown in the conversation:

![Sourced policy answer](../images/ai-tutor-search/08-policy-answer-desktop.png)

Service error retains the user's request and offers a retry or ordinary filters:

![Service error in the chat panel](../images/ai-tutor-search/09-service-error-desktop.png)

Selecting a Tutor name opens the public profile:

![Sample public Tutor profile](../images/ai-tutor-search/11-public-profile-desktop.png)
