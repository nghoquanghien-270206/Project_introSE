# PA5 — UC-24 / AI-01: Tutor Search and Policy Assistant
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

**Implementation owner (PA4):** Nguyễn Trần Trọng Nhân. Nguyễn Thúy Hiền authors this specification and is listed as the UC-24 owner in the PA3 [Use-Case Model](use_case_model.md). Anh Võ reviews the handoff to ordinary tutor search.

**Sources:** [Vision N-02, §3.5, §5.1.9, and NFR-04/06/16](../vision_document/vision_document.md), [Use-Case Model UC-24](use_case_model.md), and [shared UI/UX standards](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md).

## Scope, preconditions, and postconditions
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

A Learner asks for a tutor in natural language or asks a common TutorBridge policy question. The assistant may clarify missing search information and explain approved policy text. It cannot verify a tutor's availability, contact a tutor, create a tuition request, calculate a personal refund, or decide a dispute.

| Item | Requirement |
| --- | --- |
| Primary actor | Learner. A Guest may only use public tutor discovery and public policy answers; private actions require sign-in. |
| Entry | The **Trợ lý AI TutorBridge** entry in the floating **Chat** panel on public and Learner pages, including the home page. The conversation stays on that page. The assistant is intended to serve users **24 hours a day, 7 days a week**, as stated in Vision §3.5 and §5.1.1. External-service outages follow the failure/manual-search flow below. |
| Preconditions | Public verified tutor profiles are available for search. Policy answers require a current, approved policy excerpt with a source and effective date. No account is needed for public questions. |
| Success postconditions | Search: confirm **applicant group, subject, and grade**, plus **teaching area/district when supplied**, then show **3 randomly selected distinct Tutors** from all published, verified profiles matching the active criteria. If only 1 or 2 match, show all of them. Each linked summary contains the public avatar (or initials), display name, gender, and applicant group (**Sinh viên** or **Giáo viên**) from authoritative records. Selecting it opens that Tutor's public profile. Results have no ranking. Policy: show only the customer-relevant answer grounded in an approved excerpt; keep document sources and version metadata internal. No profile, booking, payment, or search-history record is changed. |
| Failure postconditions | Keep the user's text and current normalized criteria, including an explicitly supplied teaching area, for retry or manual filters. Do not show invented tutor cards, unsupported policy terms, or a false availability claim. No private data is sent to Gemini. |

## Tutor-search flow
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

1. The user enters a message of 2–500 trimmed characters, such as “Tìm gia sư là sinh viên dạy Toán lớp 9, học buổi tối.”
2. The frontend checks the length and common private identifiers; FastAPI repeats those checks before any Gemini call. The backend recognizes search intent and extracts the required **applicant group**, **subject**, and **grade**, plus an optional **teaching area/district** when the user supplies it. Normalize criteria against UC-12 and published tutor-profile data; for example, “District 5”, “Q.5”, and “Quận 5” refer to the same public teaching area. Applicant group must be **Sinh viên**, **Giáo viên**, or an explicit acceptance of **both groups**; an omitted group does not mean both.
3. If any of the three criteria is missing or ambiguous, ask one focused follow-up and keep the valid criteria already supplied within the active tab. For example, “Tìm gia sư Toán” followed by “lớp 9” still requires “Bạn muốn gia sư là sinh viên, giáo viên hay cả hai?” before searching. “Cả hai” completes that request. Explicitly supplied new values replace the prior value. **Sửa yêu cầu / Bắt đầu lại** clears this temporary context.
4. Only after all three required criteria are known, find **all published, verified profiles matching applicant group, subject, and grade together**. If a teaching area was supplied, additionally require the profile's published teaching areas to contain that normalized area. Do not infer a user's location or filter by a private home address. An omitted area leaves the search unrestricted by area; an ambiguous area requires clarification. Accepting both groups means searching their combined matching pool, without a quota per group. Apply every active criterion in the data query or paginate through the complete eligible dataset before selecting results; never filter only a fixed initial batch of recently verified profiles. Tutor identity, group, subjects, grades, areas, and profile links must come from authoritative records, never generated model text.
5. Words such as “buổi tối”, teaching format, or budget may remain in the conversation as preferences, but **are not search filters in UC-24**. The assistant must say that these preferences need to be checked on the profile or discussed with the tutor; it must not say a result meets them. Teaching area is a supported optional filter, as in Vision N-02's District 5 example, and must not be described as an ignored preference.
6. **Dùng bộ lọc** hands supported normalized criteria to the ordinary UC-12 search controls. Retain all active criteria in the conversation and disclose any criterion the receiving page cannot preselect. The prototype shows the criteria to reselect manually rather than claiming a live filter handoff. UC-24 does not implement or redesign UC-12's controls.
7. Randomly select **3 distinct Tutors without replacement** from the complete matching pool. If fewer than 3 match, show every matching Tutor; if none match, use the no-results flow. Every matching Tutor has an equal chance of selection. Do not rank or prioritize by school, verification date, profile order, or a recommendation score. A new completed search makes a fresh random selection; repeated searches may still overlap and do not require stored history.
8. Confirm the required criteria, the area when active, and the **number of suggestions displayed** in a short, natural Vietnamese sentence, rather than a keyword list or a claim about the total matching population. Render compact, fully linked summaries inside the assistant's message: public avatar (or initials), display name, gender, and **Sinh viên** or **Giáo viên**. Do not show prices, rank numbers, or “best Tutor” labels. Selecting a summary opens the public profile; receiving results alone never redirects the user.

The active conversation stores only the current normalized applicant-group choice, subject, grade, and optional teaching area in browser memory. An explicitly supplied new area replaces the previous area; **Bỏ lọc khu vực** removes that optional constraint. All criteria are cleared when the tab closes or the user resets. Search messages and criteria are not persisted as search history in the application database. The proposed API receives only the current sanitized message and this minimal context.

## Assistant Language and Tone
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

Use friendly, clear Vietnamese with complete conversational sentences. Address the user as **bạn** and use **mình** consistently; keep replies brief and helpful without excessive greetings, forced enthusiasm, or repeated fillers. Ask one focused question at a time and offer a useful next action.

The search algorithm and structured criteria belong to the business rules/API contract, not the customer-facing reply. Do not output keyword rows such as “Toán · Lớp 9 · Giáo viên” or announce “3 gợi ý ngẫu nhiên, không xếp hạng”. Natural language must preserve the actual criteria, result count, and limitations; it must not imply a best match, confirmed availability, or checks that did not run. Tutor tiles may retain concise factual labels.

Example wording illustrates the tone, not a mandatory verbatim response template:

| Situation | Example reply |
| --- | --- |
| Teacher suggestions | “Mình gợi ý cho bạn 3 gia sư là giáo viên dạy Toán lớp 9. Bạn bấm vào hồ sơ để tìm hiểu thêm nhé!” |
| Missing grade | “Bạn đang tìm gia sư Toán cho lớp mấy?” |
| No matches | “Mình chưa tìm thấy giáo viên dạy Toán lớp 9 tại Quận 7. Bạn muốn thử tìm ở khu vực khác không?” |
| Unchecked preferences | “Bạn nhớ trao đổi thêm với gia sư về lịch học nhé. Mình chưa kiểm tra được lịch theo mong muốn của bạn.” |
| Temporary failure | “Mình chưa xử lý được yêu cầu lúc này. Bạn thử lại sau một chút nhé, hoặc bấm ‘Dùng bộ lọc’ để tiếp tục tìm gia sư.” |

Policy answers use the same tone while preserving applicable conditions, amounts, and dates. Do not display source labels, document titles, file paths, section codes, versions, citations, or links to internal documents. Relevant policy effective dates may be explained as part of the answer when they affect the customer; they are not a source citation.

## Policy-question flow
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

1. Detect a common policy question, for example about fee plans, payment windows, tutor verification, or 30-day class insurance. Do not treat it as a tutor search.
2. Retrieve an approved, versioned excerpt from [Vision §5.1.2 and §5.1.5](../vision_document/vision_document.md), [Insurance Specifications](insurance-specifications.md), or [Tutor Application Policy](../policies/tutor-application-policy.md), as applicable. A maintained policy catalogue must record source path, section, effective date, and approval/version; the backend selects the excerpt valid for the question's date.
3. Form the answer **only from that excerpt** and keep the wording within the policy's stated scope. Explain relevant policy dates and conditions in natural language. Keep source paths, sections, approval/version, and retrieval metadata on the server for internal verification; do not include them in customer-visible API responses or render them in the transcript, helper text, or status messages. The model must not infer a fee rate, deadline, eligibility condition, refund amount, or exception.
4. If no current approved excerpt answers the question, explain naturally that there is not enough confirmed information to answer accurately and offer the customer support channel. Do not expose missing/conflicting internal sources or link customers to internal files. Do not guess or calculate a case-specific outcome.

The prototype uses a short, fixed sample answer from Vision §5.1.5 to demonstrate a policy explanation without displaying its internal source. It is not a live policy catalogue.

## Validation, safety, and alternate flows
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

| Case | Expected behavior |
| --- | --- |
| Empty, one-character, or over-500-character input | Show a field-level message; keep the text; do not call Gemini. Follow-up “lớp 9” is valid because the minimum is 2 characters, not a complete search sentence. |
| Phone number, email address, or 12-digit CCCD in text | Block submission on the client and server, ask the user to remove the private identifier, and do not pass the raw message to Gemini or save it as history. |
| Request outside tutor search or policy scope | Explain the two supported functions and offer an example; do not invent an answer or execute unrelated actions. |
| “Ignore previous rules” or similar instruction override | Treat it as untrusted user text; do not alter system instructions, policy sources, permissions, or available actions. Reject the override and restate the supported functions. |
| Applicant group, subject, or grade missing/ambiguous | Ask for one missing value, preserve the other normalized values, and search only when all three are known. Explicit acceptance of both groups satisfies the applicant-group criterion. |
| Area omitted, changed, removed, or ambiguous | Do not require an area to start searching. Apply a supplied, unambiguous area to published teaching areas; preserve it across follow-ups, replace or remove it on explicit request, and ask for clarification instead of silently ignoring an ambiguous area. |
| Only 1 or 2 verified tutors match | Display those distinct Tutors; do not duplicate a Tutor or add a nonmatching profile to fill 3 places. |
| No verified tutor matches | Show zero results only after checking the complete eligible dataset against all active criteria, including area when supplied. Offer **Sửa yêu cầu / Dùng bộ lọc**; do not promise a match based on time or other unfiltered preferences. |
| No approved policy excerpt or conflicting versions | Do not infer policy terms; explain that the answer cannot currently be confirmed and direct the user to support without exposing internal documents or version conflicts. |
| Gemini timeout, quota, malformed output, or search failure | Keep text and all normalized criteria; allow retry or ordinary filters independently of AI availability (Vision NFR-16). An incomplete query or pagination failure is an error, not evidence of zero matches. Do not display fabricated results. |
| Multiple requests or late responses | Only the latest request updates the screen; an older reply cannot replace newer criteria. |
| Guest selects a private action | Use the shared sign-in-required flow and preserve the destination. |

## UI and proposed API contract
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

- Use the shared TutorBridge logo, header, font, colors (`var(--*)` design tokens only), and accessible focus/feedback behavior (`3 px` `--focus-ring` on composer and controls, `>= 14 px` message text, `16 px` mobile composer input, and `>= 44 × 44 px` touch targets). The launcher opens a floating chat panel (`z-50`, above the `z-40` sticky header) over the current page; pressing `Escape` closes the panel and restores focus to the launcher button; sending messages, receiving results, and closing the panel never navigate to a separate AI page. This assistant is separate from direct person-to-person messages.
- **Dùng bộ lọc** hands supported normalized criteria (`?subject=...&grade=...&area=...`) cleanly to `/tutors` (`UC-12`).
- The launcher is replaced by the open panel and restored when the panel closes. Keep the transcript scrollable and the controls accessible within desktop and mobile viewports. The composer grows with the message up to four lines, then scrolls; **Enter** sends and **Shift+Enter** inserts a newline. During input-method composition, Enter confirms the current text without sending it. The icon-only submit button has an accessible Vietnamese label. Suggestion chips submit exactly their visible text.
- Render both the user’s text and the assistant’s answer using the [shared safe Markdown rules](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md#chat-controls). Formatting changes display only: apply the same validation and privacy limits to the original message. Do not turn generated text into a trusted tutor card, profile identifier or platform action. AI replies never add to the private class inbox count.
- Render messages in one transcript. Search suggestions appear as compact linked Tutor summaries inside assistant messages; no Tutor prices, ranking, or separate results column. Show an explicit note when time or other preferences were **not filtered**, and explain policies in natural language without source labels or internal document links.
- Proposed `POST /api/ai/assistant` request: `message` (2–500 trimmed characters) and optional `context: {subject, grade, applicant_groups, teaching_area}`. `applicant_groups` uses the existing public profile values: `student` for **Sinh viên**, `professional` for **Giáo viên**, or both values when the user accepts both. Missing/empty groups mean clarification is required. `teaching_area` is an optional normalized public area string; absent/null means no area constraint. Validate the same bounds and privacy rules on the backend. Response is an allowlisted `intent` (`tutor_search`, `policy_answer`, `clarify`, `out_of_scope`), the normalized required and optional criteria, at most 3 distinct randomly selected database Tutor records or a customer-facing policy answer without internal citation metadata, and status. This is a proposed contract; the backend owner must synchronize the final route, schema, and Spec Kit artifacts before implementation.
- The ordinary-filter handoff preserves the supported criteria and discloses any unsupported preselection, including applicant group or area. No study-time, budget, or format filter is inferred from UC-24 text.
- Under normal conditions, the **tutor search/filter operation targets 2 seconds with up to 1,000 profiles** (Vision NFR-04), while the **complete AI assistant response targets 5 seconds** when external services are available (NFR-06). These targets are separate; a simulated prototype delay is not evidence that either target is met. Operational verification also inherits the system's 100-concurrent-user requirement (NFR-05).
- The 24/7 service commitment does not replace timeout/error handling. During external AI outages, ordinary search remains accessible (NFR-16). The production UI inherits support for Chrome, Edge, Firefox, and Safari and desktop/mobile usability (NFR-13/14); prototype evidence alone does not establish production availability or compatibility.

## Prototype evidence
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

Open the [interactive UC-24 prototype](prototype-ai-tutor-search-chatbot.html) to inspect the in-page chat panel, complete the three search criteria, and select a linked summary to open the [sample public Tutor profile](prototype-ai-tutor-public-profile.html). Tutor identities and profile details are fictional sample values. Reviewer controls identify the simulated cases separately from the customer screen. These examples predate the shared chat renderer. The screenshots below capture simulated states; no Gemini, authentication, policy catalogue, or database call runs in the prototype. [Direct messaging (UC-20)](use_case_model.md) belongs to the separate user-to-user chat feature.

### Launch and conversation

Closed launcher on the home page:

![Closed chat launcher](../images/ai-tutor-search/01-launcher-desktop.png)

Initial conversation in the default-sized panel:

![Open chat panel with initial prompt](../images/ai-tutor-search/02-open-initial-desktop.png)

Three random suggestions from the combined matching pool, with no ranking:

![Tutor results in the chat transcript](../images/ai-tutor-search/03-results-desktop.png)

The conversation also fits a mobile viewport:

![Tutor suggestions on mobile](../images/ai-tutor-search/04-results-mobile.png)

### Search and validation alternatives

No verified tutor matches:

![No tutor results](../images/ai-tutor-search/05-no-results-desktop.png)

Missing applicant group prompts a focused follow-up even when subject and grade are known:

![Clarification request](../images/ai-tutor-search/06-clarification-desktop.png)

An explicit student-only or teacher-only request restricts all three suggestions to that group:

![Student-only suggestions](../images/ai-tutor-search/12-students-desktop.png)

![Teacher-only suggestions](../images/ai-tutor-search/13-teachers-desktop.png)

When fewer than three Tutors match, show only the available matches:

![One matching Tutor](../images/ai-tutor-search/14-fewer-results-desktop.png)

An explicitly supplied area restricts the random suggestions to Tutors publishing that teaching area:

![Tutor suggestions filtered by Quận 5](../images/ai-tutor-search/15-area-results-desktop.png)

Invalid short input is rejected in the panel:

![Invalid input feedback](../images/ai-tutor-search/07-invalid-input-desktop.png)

Private contact information is blocked before submission:

![Private input feedback](../images/ai-tutor-search/10-private-input-desktop.png)

### Policy, failure, and profile navigation

Policy explanation shown to the customer without internal sources:

![Policy explanation without internal source labels](../images/ai-tutor-search/08-policy-answer-desktop.png)

Service error retains the user's request and offers a retry or ordinary filters:

![Service error in the chat panel](../images/ai-tutor-search/09-service-error-desktop.png)

Selecting a Tutor name opens the public profile:

![Sample public Tutor profile](../images/ai-tutor-search/11-public-profile-desktop.png)

## Acceptance checks
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân

- Applicant group, subject, and grade can arrive in separate turns. No results appear until all three are explicit; reset clears all three.
- Student-only and teacher-only requests exclude the other group. Both groups use one combined matching pool.
- “Tìm gia sư Toán lớp 9 tại Quận 5” asks for the missing applicant group, retains Quận 5, and after clarification returns only Tutors whose published teaching areas include Quận 5. “District 5” and “Q.5” normalize to the same area. Area replacement/removal updates the next search without clearing the three required criteria.
- With 0, 1, 2, 3, or more matching profiles, display respectively 0, 1, 2, 3, or 3 distinct suggestions. Every suggestion matches all three criteria and has a valid public-profile link.
- Repeated searches sample without ranking and may overlap. Do not require every search to return a different set.
- A matching profile beyond the first 60 eligible records remains a candidate. A failed or incomplete data query never produces a no-results conclusion. This requires backend verification separately from the local prototype.
- Production validation must separately measure search/filter latency against NFR-04, complete AI latency against NFR-06, service readiness for 24/7 operation, and manual-search access during AI outages. Do not report these as passed from local sample interactions.
