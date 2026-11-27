# PA4 AI Tool — Tutor Search Chatbot

**Sources:** [Use-Case Model](use_case_model.md) (UC-24), [Vision](../requirements/vision_document.md), and [shared UI/UX standards](shared-ui-ux-guidelines.md).

**Document owner:** Nguyễn Thúy Hiền. Anh Võ reviews the handoff to tutor search and the backend owner confirms the API contract.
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
## Prototypes and review evidence

- [Learner tutor-search chatbot prototype](prototype-ai-tutor-search-chatbot.html) covers example prompts, interpreted criteria, sample result cards, no-match, and service-error states.
- UI mockups: [home launcher](../images/ai-tutor-search/home-launcher-mockup.png), [open home widget](../images/ai-tutor-search/home-widget-open-mockup.png), [results](../images/ai-tutor-search/results-mockup.png), and [no results](../images/ai-tutor-search/no-results-mockup.png).

Direct messages between a Learner and a Tutor are a separate person-to-person feature, not a conversation with this AI assistant. The [message UI mockup](../images/user-messaging/conversation-mockup.png) illustrates that separate screen.

The HTML prototype uses local sample data. It does not call Gemini, authenticate users, or prove that the API or persistence works.