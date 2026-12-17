# UC-25 — AI Tutor CV Image Specification
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

**Implementation owner:** Nguyễn Thúy Hiền

Aligned with the [Vision Document](../requirements/vision_document.md) and [Use-Case Model](use_case_model.md).

## UC-25 / AI-02 — Generate AI Tutor CV Image from Profile
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

### Goal and scope
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

A Verified Tutor generates a shareable **CV Image (PNG)** from the approved teaching profile owned by Nguyễn Nhân's module. The Tutor does not re-enter profile details. UC-25 excludes identity details, credential files, pending edits and tuition amounts. Each account has at most three successful generation attempts, each using a different layout; the Tutor may browse saved versions and download any PNG currently displayed without consuming another attempt.

| Item | Requirement |
| --- | --- |
| Primary actor | **Verified Tutor** in Tutor Mode; hidden from Guests, Learners and unverified Tutor Applicants. |
| Supporting systems | Authentication, approved Tutor Profile via Nhân's module, persisted generation count and latest PNG, and FastAPI AI service. |
| Entry | **Tạo CV bằng AI** entry inside the Tutor Profile workspace (`/tutor/profile`), routing to the dedicated `/tutor/ai-cv` workspace (visible **only** when `mode === 'tutor'` for Verified Tutors; prototype label: **Tạo ảnh CV bằng AI**). Never displayed in Learner Mode navigation or the public Learner assistant launcher. |
| Success | Profile fields are automatically fetched and formatted into an AI-enhanced visual CV card and downloadable PNG image (`Tải ảnh CV (PNG)`). |
| Failure | Preserve the existing profile state, display clear retry/guidance message, and link back to `/tutor/profile` if profile data is missing. |

### Main flow
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

1. A Verified Tutor opens **Hồ sơ gia sư** in Tutor Mode and selects **Tạo CV bằng AI**. The server verifies both role and approved profile state before returning data or allowing generation.
2. Load approved display name, tutor type, academic and teaching details. Exclude CCCD, credential files, phone, email, pending edits and tuition amounts before sending data to Gemini or rendering the CV.
3. Show the number of remaining attempts and the latest generated PNG if one exists. **Tạo CV bằng AI** selects the next of three distinct layouts (`charcoal-sidebar`, `blue-columns`, or `burgundy-header` under policy `three-templates-v1`), generates concise text grounded in the approved profile, saves the successful result and increments the account's generation count once (failed or timed-out attempts consume zero quota).
4. Preview the PNG. If multiple images have been generated, **Xem bản trước** moves back one saved image per click and **Xem bản sau** moves forward. The selected version number is visible; navigation does not consume an attempt. The first/last navigation button is disabled at its boundary.
5. **Tải ảnh CV (PNG)** downloads the version currently displayed without consuming an attempt. A further generation uses the next layout and opens that new image until all three attempts have been used. Earlier generated images remain available for comparison and download.

### Alternate flows and safeguards
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

| Case | Expected behavior |
| --- | --- |
| User is in Learner Mode or Guest | Do NOT render the **Tạo ảnh CV bằng AI** button in Learner/Guest navigation or floating launcher. Direct access in Learner Mode shows a role-switch notice instead of the generator. |
| Applicant is unverified or has no approved Tutor profile | Do not expose the generator or profile draft; explain that verification is required and link to the Tutor Profile/verification status. Direct API calls are denied. |
| Tutor account is suspended (`UC-09.2`) | Server denies both `GET /api/ai/tutor-cv/quota` and `POST /api/ai/tutor-cv/generate` with HTTP `403` while the Tutor account is suspended and displays the suspension notice. |
| Three successful generations already exist | Disable generation and keep all three generated PNGs available for comparison and repeated download. |
| AI service timeout, quota, or error | When the primary Gemini model (`GEMINI_MODEL`, default `gemini-3.6-flash`) times out (`20 s` budget when fallback is active), encounters a network transport failure (`httpx.RequestError`), returns HTTP `404` or a transient server error (`500`, `502`, `503`, `504`), or produces invalid/source-mismatched AI JSON content, the backend automatically falls back once using the resolution order `GEMINI_CV_FALLBACK_MODEL` -> `GEMINI_CHAT_MODEL` -> `gemini-3.5-flash-lite` (`25 s` timeout) without retrying client or quota errors (`400`, `401`, `403`, `429`). If generation still fails, no attempt is deducted from the 3-attempt quota, the synced profile display is preserved, and a non-blocking alert with retry action is shown. |
| Unverified PII / private credentials | Backend strips/ignores phone, email, and document storage paths so they never enter AI prompts or generated CV images. |
| Concurrent / stale requests | Only the latest request updates the rendered CV image preview. |

### Data, API, and acceptance
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

| Item | Contract |
| --- | --- |
| Source data | Read only approved fields from `public.tutor_profiles` via Nguyễn Nhân's module; no draft application fallback or manual re-entry form. |
| API | `GET /api/ai/tutor-cv/quota` (hydrate remaining quota and saved generations; enforces `403` for suspended Tutors) and `POST /api/ai/tutor-cv/generate` with the user's Bearer access token (`CurrentAccount` / `Authenticated`), implemented in `src/backend/routers/tutor_cv.py` with model fallback resolution in `src/backend/services/gemini_cv.py` (`GEMINI_MODEL` -> `GEMINI_CV_FALLBACK_MODEL` -> `GEMINI_CHAT_MODEL` -> `gemini-3.5-flash-lite`). Logs an audit row in `public.tutor_ai_cv_generations` persisting the actual `model_name` used. |
| Output | Structured CV card JSON rendered client-side into a high-resolution downloadable PNG CV image (`canvas.toDataURL('image/png')`). |
| Visibility & Permissions | Owner only, Verified Tutor in Tutor Mode, with server enforcement. Never expose `service_role` in user-facing APIs. |

Acceptance: a Verified Tutor in Tutor Mode opens `/tutor/profile` (or navigates directly to `/tutor/ai-cv`), sees approved profile data, generates up to three distinct PNG layouts, moves backward and forward through saved images one at a time, and downloads any displayed version without using a new attempt. An unverified Applicant or suspended Tutor cannot generate a CV. Private, pending and tuition data do not appear in the prompt or PNG.

## Prototypes and review evidence
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

- [Tutor CV image generator prototype](prototype-ai-tutor-cv.html) covers UC-25 with approved profile data, three distinct PNG layouts, remaining attempts, backward/forward browsing, repeated download, an unverified Applicant guard, a Learner-mode guard, and service-error state. [Screenshots](../images/ai-tutor-cv/) cover desktop and mobile initial/generated views, all three layouts, previous/next navigation, download, missing/unverified profile, Learner Mode and timeout.
- Refreshed local-fixture captures of **Xem bản trước** after three successful generations show version 2/3 with the download button available. These captures demonstrate prototype navigation; they do not verify an AI service call or saved production file.

**Desktop**

![Xem bản trước — Desktop](../images/ai-tutor-cv/spec-clarification-previous-desktop.png)

**Mobile**

![Xem bản trước — Mobile](../images/ai-tutor-cv/spec-clarification-previous-mobile.png)

## Current screen behavior
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

The form and preview stack on small screens. Long content and action groups wrap and preview padding contracts. Generation and download rules stay unchanged.
