# PA4 — UC-25 / AI-02: Tutor CV Image Generation

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

**Implementation owner:** Nguyễn Thúy Hiền (AI CV). Nguyễn Trần Trọng Nhân owns Tutor profile/onboarding data and the profile entry-point integration.

**Sources:** [Use-Case Model](use_case_model.md), [Tutor Profile Specifications](tutor-profile-academic-verification-and-schedule-specifications.md), and [Shared UI/UX standards](shared-ui-ux-guidelines.md).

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

### Profile data and tuition exclusion

- UC-25 has no manual data-entry form, free-text prompt, or editable bio draft. Tutor details are loaded automatically; corrections belong to the Tutor profile module.
- Do not include desired hourly tuition in the synced summary, AI prompt, CV API payload, new audit context/output, or exported PNG. Ignore legacy `hourly_rate_vnd`, `proposed_hourly_rate_vnd`, and `hourly_rate_display` fields; missing values must not block generation or invent a default price.
- This change does not alter class pricing, brokerage fees, or Insurance calculations and does not delete historical audit records.

### Main flow

1. In **Tutor Mode**, the Tutor opens **Hồ sơ gia sư** (`/tutor/profile`) and clicks **Tạo ảnh CV bằng AI** (which routes to `/tutor/ai-cv`). In **Learner Mode**, this button is hidden; opening `/tutor/ai-cv` directly in Learner Mode prompts switching to Tutor Mode without exposing the generate control.
2. The page automatically loads the Tutor's synced profile summary from Nhân's module (`GET /api/tutors/me/profile` or `GET /api/tutors/verification-status`): display name, avatar, verified status, applicant group, institution & academic details, approved subjects & grade levels, teaching formats & areas, bio, teaching methods, strengths, and teaching experience. Sensitive PII (`application_phone`, `application_email`, CCCD/credential files) is strictly excluded.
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

Acceptance: no input, textarea, manual notes, or separate apply-to-profile step is presented. No desired hourly tuition appears in the source summary or generated PNG, including when legacy source data contains a rate. Missing rates never default to VND 200,000 per hour. Generating/downloading a CV never modifies the Tutor profile. A verified Tutor in Tutor Mode opens `/tutor/profile`, clicks **Tạo ảnh CV bằng AI**, sees their profile data pre-synced from Nhân's module with zero manual typing, generates a clean downloadable CV image, and sees no AI CV entry point anywhere in Learner Mode.

## Prototypes and review evidence

- [Tutor CV image generator prototype](prototype-ai-tutor-cv.html) covers UC-25 with profile-synced data (no manual input form), generated visual CV image preview, PNG download state, missing-profile state, Learner-mode visibility guard, and service-error state. Newly captured screenshots in [../images/ai-tutor-cv/](../images/ai-tutor-cv/) cover `initial-desktop.png`, `initial-mobile.png`, `draft-desktop.png`, `draft-mobile.png`, `applied-desktop.png`, `missing-desktop.png`, and `timeout-desktop.png`.


The screenshots below were recaptured from this branch's updated HTML prototype on 30 November 2026. They demonstrate UI behavior with profile fixtures, not a live Gemini or database connection.

| State | Desktop (1440 px) | Mobile (390 px) |
| --- | --- | --- |
| Automatically loaded profile | [Initial](../images/ai-tutor-cv/initial-desktop.png) | [Initial](../images/ai-tutor-cv/initial-mobile.png) |
| Generated CV image | [Generated](../images/ai-tutor-cv/draft-desktop.png) | [Generated](../images/ai-tutor-cv/draft-mobile.png) |
| Download feedback | [Downloaded](../images/ai-tutor-cv/applied-desktop.png) | — |
| Missing profile | [Missing](../images/ai-tutor-cv/missing-desktop.png) | — |
| Service failure | [Error](../images/ai-tutor-cv/timeout-desktop.png) | — |
| Learner access guard | [Guard](../images/ai-tutor-cv/learner-desktop.png) | — |

Historical bio-draft SVG assets, including the old apply-to-form preview, are retained only as historical files and are no longer evidence of the current workflow. The current flow generates a downloadable PNG from automatically loaded Tutor data; it never asks the Tutor to rewrite profile information.
