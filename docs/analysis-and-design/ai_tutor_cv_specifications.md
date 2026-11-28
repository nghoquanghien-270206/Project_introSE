# PA4 AI Tools — Tutor Search Chatbot and Tutor CV Image Generator

**Sources:** [Use-Case Model](use_case_model.md) (UC-24 and UC-25), [Vision](../requirements/vision_document.md), [Tutor Profile & Verification Specifications](tutor-profile-academic-verification-and-schedule-specifications.md) (UC-07 / UC-10), and [shared UI/UX standards](shared-ui-ux-guidelines.md).

**Document owner:** Nguyễn Thúy Hiền, as assigned in the use-case model. Anh Võ reviews the handoff to tutor search (UC-24); Nguyễn Nhân reviews the integration with tutor profiles and applications (UC-25).

## UC-24 / AI-01 — Consult AI Smart Search Assistant

### Goal and scope

A Learner describes the tutor they need in everyday language. The assistant extracts search criteria and presents matching **published, verified tutors** from the search database. It cannot verify qualifications itself, promise tutor availability, contact a tutor, or create a tuition request. A Guest can use public discovery only if UC-12 permits it; private actions still require sign-in.

| Item | Requirement |
| --- | --- |
| Primary actor | Learner; Guest for permitted public discovery only. |
| Entry | **Tìm gia sư** → **Hỏi trợ lý tìm gia sư**, or the floating assistant button on the public home page (`/ai-assistant`). |
| Supporting systems | Tutor search/profile data; authentication for private actions; Gemini through FastAPI only. |
| Success | Show interpreted criteria and real tutor cards linking to public profiles. |
| Failure | Keep the query; allow retry or ordinary filters. Never invent tutor cards. |

### Main flow

1. The search screen offers example prompts, a labeled message field, and a **Tìm gia sư** action.
2. The Learner enters a request such as “Tìm gia sư Toán lớp 9 ở Quận 5, học trực tiếp buổi tối.”
3. The frontend checks nonempty input and length, displays a stable loading state, and calls FastAPI (`POST /api/ai/tutor-search`). The backend validates input, extracts criteria, and checks the result against supported subjects, grades, areas, format, schedule, and budget filters.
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

- Use the shared Learner header, bridge logo, font, colors, cards, buttons, alerts, responsive gutters, and keyboard-focus rules. This is a **Learner search screen**, separate from the Tutor CV generator.
- The public home page shows a fixed assistant launcher at the bottom right strictly for the **Tutor Search Assistant** (never showing the Tutor AI CV button in Guest or Learner interfaces).
- Label user and assistant messages. Show loading, validation/error, interpreted filters, result count, and a no-results state in text, not color alone. Suggested prompts fill the composer but do not auto-send.
- Render assistant text safely as plain text. Do not send contact details, private documents, or learner records to Gemini. Do not display a model-generated tutor as if it existed.

---

## UC-25 / AI-02 — Generate AI Tutor CV Image from Profile

### Goal and scope

A verified Tutor (or Tutor Applicant with an existing application in UC-07/UC-10) generates a clean, shareable **CV Image (PNG)** directly from their existing Tutor Profile data (`tutor_profiles` / `tutor_applications` owned by Nguyễn Nhân's module). The tutor does **NOT** need to manually re-enter their major, subjects, experience, or notes. UC-25 does not verify credentials, publish unapproved changes, or expose private documents (`cccd`, phone, email, student card images).

| Item | Requirement |
| --- | --- |
| Primary actor | Signed-in Tutor in **Tutor Mode (`active_role = 'tutor'`)**; hidden completely in Guest and Learner interfaces. |
| Supporting systems | Authentication (`profiles`), Tutor Profile & Application records (`tutor_profiles` / `tutor_applications` via Nhân's module), `tutor_ai_cv_generations` audit table, and FastAPI AI service. |
| Entry | **Tạo ảnh CV bằng AI** button inside the Tutor Profile workspace (`/tutor/profile`, visible **only** when `mode === 'tutor'`). Never displayed in Learner Mode navigation or the public Learner assistant launcher. |
| Success | Profile fields are automatically fetched and formatted into an AI-enhanced visual CV card and downloadable PNG image (`Tải ảnh CV (PNG)`). |
| Failure | Preserve the existing profile state, display clear retry/guidance message, and link back to `/tutor/profile` if profile data is missing. |

### Main flow

1. In **Tutor Mode**, the Tutor opens **Hồ sơ gia sư** (`/tutor/profile`) and clicks **Tạo ảnh CV bằng AI** (which routes to `/tutor/ai-cv`). In **Learner Mode**, this button is hidden; opening `/tutor/ai-cv` directly in Learner Mode prompts switching to Tutor Mode without exposing the generate control.
2. The page automatically loads the Tutor's synced profile summary from Nhân's module (`GET /api/tutors/me/profile` or `GET /api/tutors/verification-status`): display name, avatar, verified status, applicant group, institution & academic details, approved subjects & grade levels, teaching formats & areas, hourly rate, bio, teaching methods, strengths, and teaching experience. Sensitive PII (`application_phone`, `application_email`, CCCD/credential files) is strictly excluded.
3. The Tutor clicks **Tạo ảnh CV bằng AI**. FastAPI (`POST /api/ai/tutor-cv/generate`) verifies ownership and `active_role = 'tutor'`, reads the Tutor's database record from `tutor_profiles` / `tutor_applications`, formats/polishes the CV summary without inventing unstated achievements, logs the generation in `public.tutor_ai_cv_generations`, and returns the structured CV payload.
4. The frontend renders the structured CV preview and high-resolution **CV Image (PNG)** on canvas.
5. The Tutor previews the CV image and clicks **Tải ảnh CV (PNG)** to download the image, or **Tạo lại** to regenerate.

### Alternate flows and safeguards

| Case | Expected behavior |
| --- | --- |
| User is in Learner Mode or Guest | Do NOT render the **Tạo ảnh CV bằng AI** button in Learner/Guest navigation or floating launcher. Direct access in Learner Mode shows a role-switch notice instead of the generator. |
| No Tutor profile or application exists | Show a clear empty state explaining that profile information is needed first, with a link to **Hoàn thiện hồ sơ gia sư** (`/tutor/profile`). |
| AI service timeout, quota, or error | Preserve the synced profile display; show a non-blocking alert with retry action. |
| Unverified PII / private credentials | Backend strips/ignores phone, email, and document storage paths so they never enter AI prompts or generated CV images. |
| Concurrent / stale requests | Only the latest request updates the rendered CV image preview. |

### Data, API, and acceptance

| Item | Contract |
| --- | --- |
| Source data | Read automatically from `public.tutor_profiles` (or latest `public.tutor_applications`) via Trọng Nhân's module; no manual re-entry form. |
| API | `POST /api/ai/tutor-cv/generate` with the user's Bearer access token (`CurrentAccount` / `Authenticated`). Logs audit row in `public.tutor_ai_cv_generations`. |
| Output | Structured CV card JSON rendered client-side into a high-resolution downloadable PNG CV image (`canvas.toDataURL('image/png')`). |
| Visibility & Permissions | Owner only, Tutor Mode only (`active_role = 'tutor'`). Never expose `service_role` in user-facing APIs. |

Acceptance: a verified Tutor in Tutor Mode opens `/tutor/profile`, clicks **Tạo ảnh CV bằng AI**, sees their profile data pre-synced from Nhân's module with zero manual typing, generates a clean downloadable CV image, and sees no AI CV entry point anywhere in Learner Mode.

## Prototypes and review evidence

- [Learner tutor-search chatbot prototype](prototype-ai-tutor-search-chatbot.html) covers UC-24 with example prompts, visible search criteria, sample result cards, no-match, and service-error states. UI mockups: [home launcher](../images/ai-tutor-search/home-launcher-mockup.png), [open home widget](../images/ai-tutor-search/home-widget-open-mockup.png), [results](../images/ai-tutor-search/results-mockup.png), and [no results](../images/ai-tutor-search/no-results-mockup.png).
- [Tutor CV image generator prototype](prototype-ai-tutor-cv.html) covers UC-25 with profile-synced data (no manual input form), generated visual CV image preview, PNG download state, missing-profile state, Learner-mode visibility guard, and service-error state. Updated screenshots in [../images/ai-tutor-cv/](../images/ai-tutor-cv/) cover `initial-desktop.png`, `initial-mobile.png`, `draft-desktop.png`, `draft-mobile.png`, `applied-desktop.png`, `missing-desktop.png`, and `timeout-desktop.png`.
