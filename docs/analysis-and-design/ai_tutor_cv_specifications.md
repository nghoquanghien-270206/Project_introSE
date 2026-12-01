# PA4 — UC-25 / AI-02: Tutor CV Image Generation

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

**Implementation owner:** Nguyễn Thúy Hiền (AI CV). Nguyễn Trần Trọng Nhân owns Tutor profile/onboarding data and the profile entry-point integration.

**Sources:** [Use-Case Model](use_case_model.md), [Tutor Profile Specifications](tutor-profile-academic-verification-and-schedule-specifications.md), and [Shared UI/UX standards](shared-ui-ux-guidelines.md).

## UC-25 / AI-02 — Generate AI Tutor CV Image from Profile

### Goal and scope

A verified Tutor generates a clean, shareable **CV Image (PNG)** directly from their approved Tutor Profile data (`tutor_profiles` owned by Nguyễn Nhân's module). The tutor does **NOT** need to manually re-enter their major, subjects, experience, or notes. UC-25 does not verify credentials, publish unapproved changes, or expose private documents (`cccd`, phone, email, student card images). An applicant may view synced application information, but generation requires a verified Tutor profile.

| Item | Requirement |
| --- | --- |
| Primary actor | Signed-in Tutor in **Tutor Mode (`active_role = 'tutor'`)**; hidden completely in Guest and Learner interfaces. |
| Supporting systems | Authentication (`profiles`), Tutor Profile records (`tutor_profiles` via Nhân's module), `tutor_ai_cv_generations` audit table, and FastAPI AI service. |
| Entry | **Tạo ảnh CV bằng AI** button inside the Tutor Profile workspace (`/tutor/profile`, visible **only** when `mode === 'tutor'`). Never displayed in Learner Mode navigation or the public Learner assistant launcher. |
| Success | Profile fields are automatically fetched and formatted into an AI-enhanced visual CV card and downloadable PNG image (`Tải ảnh CV (PNG)`). |
| Failure | Preserve the existing profile state, display clear retry/guidance message, and link back to `/tutor/profile` if profile data is missing. |

### Profile data and tuition exclusion

- UC-25 has no manual data-entry form, free-text prompt, or editable bio draft. Tutor details are loaded automatically; corrections belong to the Tutor profile module.
- Gemini selects short excerpts from approved profile narratives without inventing qualifications or freely rewriting the tutor's claims. The three PNG designs are predefined Canvas layouts; this feature does not train or fine-tune a separate model.
- Do not include desired hourly tuition in the synced summary, AI prompt, CV API payload, new audit context/output, or exported PNG. Ignore legacy `hourly_rate_vnd`, `proposed_hourly_rate_vnd`, and `hourly_rate_display` fields; missing values must not block generation or invent a default price.
- This change does not alter class pricing, brokerage fees, or Insurance calculations and does not delete historical audit records.

### Main flow

1. In **Tutor Mode**, the Tutor opens **Hồ sơ gia sư** (`/tutor/profile`) and clicks **Tạo ảnh CV bằng AI** (which routes to `/tutor/ai-cv`). In **Learner Mode**, this button is hidden; opening `/tutor/ai-cv` directly in Learner Mode prompts switching to Tutor Mode without exposing the generate control.
2. The page automatically loads the Tutor's synced profile summary from Nhân's module (`GET /api/tutors/me/profile` or `GET /api/tutors/verification-status`): display name, avatar, verified status, applicant group, institution & academic details, approved subjects & grade levels, teaching formats & areas, bio, teaching methods, strengths, and teaching experience. Sensitive PII (`application_phone`, `application_email`, CCCD/credential files) is strictly excluded.
3. The Tutor clicks **Tạo ảnh CV bằng AI**. FastAPI (`POST /api/ai/tutor-cv/generate`) verifies ownership, `active_role = 'tutor'`, and the verified `tutor_profiles` record; atomically reserves one of three account-wide generation attempts in `public.tutor_ai_cv_generations`; and randomly assigns one layout not used by that account before calling Gemini. Gemini selects source excerpts from the approved profile narratives and returns structured CV data.
4. The frontend renders the structured CV preview and high-resolution **CV Image (PNG)** in the selected predefined Canvas layout. The layouts are `charcoal-sidebar`, `blue-columns`, and `burgundy-header`; the tutor does not select or swap layouts manually.
5. The Tutor previews the CV image and clicks **Tải ảnh CV (PNG)** to download it as often as needed. **Tạo lại ảnh CV** starts another generation attempt only while an account-wide slot remains.

### Generation limit and recovery

- Each Tutor account has **three generation attempts total, including the first click**. Each attempt receives a different one of the three layouts in random order. The fourth attempt is rejected before Gemini is called. Refreshing the page, switching browser sessions, or sending parallel requests does not reset the limit.
- A reserved attempt still counts if Gemini times out or fails, because the provider may already have processed the request. A failed attempt does not create a downloadable new image; the latest successful CV remains available.
- `GET /api/ai/tutor-cv/quota` displays the remaining count and restores the latest successful CV after reload. Downloading that image again does **not** use a generation attempt or call Gemini.
- If the quota service is unavailable, generation stays disabled and Gemini is not called. The UI explains that the count could not be checked.

### Alternate flows and safeguards

| Case | Expected behavior |
| --- | --- |
| User is in Learner Mode or Guest | Do NOT render the **Tạo ảnh CV bằng AI** button in Learner/Guest navigation or floating launcher. Direct access in Learner Mode shows a role-switch notice instead of the generator. |
| No verified Tutor profile exists | Show a clear state explaining that an approved Tutor profile is needed first, with a link to **Hoàn thiện hồ sơ gia sư** (`/tutor/profile`). A pending application cannot generate a CV. |
| AI service timeout or error | Preserve the synced profile display and latest successful CV, show an alert, refresh the remaining count, and allow retry only if a slot remains. A reserved attempt still counts. |
| All three attempts used | Disable **Tạo lại ảnh CV**; show that no attempts remain and keep **Tải ảnh CV (PNG)** available for the latest successful image. |
| Quota service unavailable | Disable generation until the account-wide count can be checked; do not call Gemini. |
| Unverified PII / private credentials | Backend strips/ignores phone, email, and document storage paths so they never enter AI prompts or generated CV images. |
| Concurrent / stale requests | Only the latest request updates the rendered CV image preview. |

### Data, API, and acceptance

| Item | Contract |
| --- | --- |
| Source data | Read automatically from the verified `public.tutor_profiles` record via Trọng Nhân's module; no manual re-entry form. |
| API | `POST /api/ai/tutor-cv/generate` and `GET /api/ai/tutor-cv/quota` with the user's Bearer access token (`CurrentAccount` / `Authenticated`). The `reserve_tutor_cv_generation` database RPC atomically enforces the three-attempt limit and assigns an unused layout before Gemini is called. |
| Output | Structured CV card JSON rendered client-side into a high-resolution downloadable PNG CV image (`canvas.toDataURL('image/png')`). |
| Visibility & Permissions | Owner only, Tutor Mode only (`active_role = 'tutor'`). Never expose `service_role` in user-facing APIs. |

Acceptance: no input, textarea, manual notes, or separate apply-to-profile step is presented. No desired hourly tuition appears in the source summary or generated PNG, including when legacy source data contains a rate. Missing rates never default to VND 200,000 per hour. Generating/downloading a CV never modifies the Tutor profile. A verified Tutor in Tutor Mode opens `/tutor/profile`, clicks **Tạo ảnh CV bằng AI**, sees their profile data pre-synced from Nhân's module with zero manual typing, and generates a downloadable CV. At most three attempts are reserved per account; the three layouts do not repeat within those attempts; the fourth attempt never reaches Gemini; and downloading remains available after the limit is reached. No AI CV entry point appears in Learner Mode.

## Prototypes and review evidence

- [Tutor CV image generator prototype](prototype-ai-tutor-cv.html) covers UC-25 with profile-synced data (no manual input form), the three Canvas layouts in [ai-tutor-cv-renderer.js](ai-tutor-cv-renderer.js), the 3-attempt counter and exhausted state, PNG download, missing-profile state, Learner-mode visibility guard, and service-error state. Screenshots are in [../images/ai-tutor-cv/](../images/ai-tutor-cv/).


The updated screenshots below were captured from this branch's HTML prototype on 1 December 2026. They demonstrate UI behavior with profile fixtures; the prototype does not call Gemini or the quota database RPC. The production API and SQL migration enforce the account-wide limit.

| State | Desktop (1440 px) | Mobile (390 px) |
| --- | --- | --- |
| Automatically loaded profile | [Initial](../images/ai-tutor-cv/initial-desktop.png) | [Initial](../images/ai-tutor-cv/initial-mobile.png) |
| Generated CV image | [Generated](../images/ai-tutor-cv/draft-desktop.png) | [Generated](../images/ai-tutor-cv/draft-mobile.png) |
| Charcoal sidebar layout | [Layout](../images/ai-tutor-cv/layout-charcoal-desktop.png) | — |
| Blue two-column layout | [Layout](../images/ai-tutor-cv/layout-blue-desktop.png) | — |
| Burgundy header layout | [Layout](../images/ai-tutor-cv/layout-burgundy-desktop.png) | — |
| Three attempts used | [Exhausted](../images/ai-tutor-cv/quota-exhausted-desktop.png) | [Exhausted](../images/ai-tutor-cv/quota-exhausted-mobile.png) |
| Download feedback | [Downloaded](../images/ai-tutor-cv/applied-desktop.png) | — |
| Missing profile | [Missing](../images/ai-tutor-cv/missing-desktop.png) | — |
| Service failure | [Error](../images/ai-tutor-cv/timeout-desktop.png) | — |
| Learner access guard | [Guard](../images/ai-tutor-cv/learner-desktop.png) | — |

Historical bio-draft SVG assets, including the old apply-to-form preview, are retained only as historical files and are no longer evidence of the current workflow. The current flow generates a downloadable PNG from automatically loaded Tutor data; it never asks the Tutor to rewrite profile information.
