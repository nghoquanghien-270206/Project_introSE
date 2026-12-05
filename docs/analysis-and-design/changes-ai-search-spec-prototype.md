# PA4 Addition Record: UC-24 AI Search Specification and Prototype

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

**Recorded:** 02/12/2026. **Classification:** Addition of a detailed UC specification and its supporting prototype for PA4 compared against the [PA3 submission baseline](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md).

`Submission/PA3-Group10_WINRAR/use_cases/` contained no standalone `UC-24` specification file, HTML prototype, or screenshot directory; `UC-24` appeared only as a summary row in the PA3 [Use-Case Model](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md). This record documents the addition of the standalone detailed `UC-24` specification and supporting prototype to the PA4 deliverables, rather than a revision to a previously submitted `UC-24` specification.

## Added Artifacts

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

| Artifact | Content |
| --- | --- |
| [UC-24 specification](ai_tutor_search_specifications.md) | Scope, actors, preconditions/postconditions, search and policy flows, validation, alternate flows, proposed API contract, and acceptance checks. |
| [Interactive chat prototype](prototype-ai-tutor-search-chatbot.html) and [interaction script](prototype-ai-tutor-search-chatbot.js) | In-page conversation, clarification, tutor suggestions, public-profile navigation, validation, and failure/retry scenarios using fictional data. |
| [Sample public profile](prototype-ai-tutor-public-profile.html) | Public destinations for the fictional tutor suggestions. |
| [Screenshot evidence](../images/ai-tutor-search/) and [capture/check tool](ai-tutor-search-capture-and-check.cjs) | Desktop/mobile examples and scoped local prototype verification. |

## Specification Coverage

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Require explicit tutor group (**Sinh viên**, **Giáo viên**, or both), subject, and grade; retain valid criteria across clarification turns.
- Apply an optional user-supplied teaching area/district, including the Quận 5 example in [Vision N-02](../requirements/vision_document.md).
- Select up to 3 distinct verified public tutors randomly from the complete matching pool, without ranking. Show all matches when fewer than 3 exist; an incomplete query cannot establish zero matches.
- Answer common policy questions from approved sources, protect private identifiers, and provide ordinary search during AI outages.
- Keep policy source documents and citation metadata internal; customer-facing replies explain only the relevant policy content and conditions, without source labels, file links, or internal version information.
- Define natural, friendly Vietnamese replies that express the user's criteria in sentences, invite a useful next action, and keep algorithm terminology and keyword dumps out of customer-facing messages.
- Record the Vision's 24/7 service commitment, 2-second search target for 1,000 profiles, and separate 5-second complete AI-response target.

## Verification and Scope

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Local prototype checks cover the search/clarification scenarios, area handling, distinct random suggestions, validation, retry, focus, profile links, and 390/768/1024/1440 px viewports. Screenshots show simulated interactions, not live Gemini or database results. Production latency and 24/7 availability require separate operational verification.

In the finalized PA4 codebase, `UC-24` has also been synchronized with Spec Kit (`../../src/specs/005-ai-tutor-search-assistant/`) and implemented via `POST /api/ai/assistant` and the globally mounted `<TutorSearchAssistantWidget />` component. Vision, other use cases, and live Gemini/deployment acceptance remain outside this prototype addition record.
