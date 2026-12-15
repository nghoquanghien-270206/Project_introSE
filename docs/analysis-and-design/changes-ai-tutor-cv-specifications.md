# PA4 Addition Record: UC-25 AI Tutor CV Image Specification and Prototype

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

**Recorded:** 05/12/2026. **Classification:** Addition of a standalone detailed specification, interactive prototype, and visual evidence for PA4 compared against the [PA3 submission baseline](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md).

`Submission/PA3-Group10_WINRAR/use_cases/` contained no standalone `UC-25` specification file, HTML prototype, or screenshot directory. In the submitted PA3 [Use-Case Model](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md), `UC-25` appeared only as a summary inventory entry (`Generate AI Profile Bio / CV`) accessible to unverified Tutor Applicants and verified Tutors. This record documents the addition of the standalone `UC-25` deliverables to PA4 alongside the actor, input, layout, and quota refinements recorded in the revised PA4 [Use-Case Model](use_case_model.md).

## Added Artifacts

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

| Artifact | Content |
| --- | --- |
| [UC-25 specification](ai_tutor_cv_specifications.md) | Goal, eligible actor, preconditions/postconditions, main and alternate flows, PII/tuition exclusion safeguards, API/data contract, and acceptance checks. |
| [Interactive CV prototype](prototype-ai-tutor-cv.html) and [CV canvas renderer](ai-tutor-cv-renderer.js) | Interactive CV image preview, three distinct layout selections, remaining attempt tracking, previous/next saved-version navigation, PNG export, and role/verification/timeout guards using sample profile fixtures. |
| [Screenshot and layout evidence](../images/ai-tutor-cv/) and [capture script](../../src/frontend/scripts/capture-ai-tutor-cv.mjs) | 24 visual evidence files (22 desktop/mobile PNG captures across initial, draft, three layouts, previous/next browsing, quota-exhausted, unverified, Learner-mode, missing-profile, and timeout states, plus 1 three-layout SVG preview (`cv-layouts-preview.svg`) and 1 legacy profile-bio SVG preview (`applied-form-preview.svg`)). |
| [Three-template and quota integration note](ai-cv-layout-integration.md) | Client-side layout presentation boundary (`charcoal-sidebar`, `blue-columns`, `burgundy-header`) and server-side succeeded-only quota reservation semantics. |

## Specification Coverage

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Restrict `UC-25` strictly to **Verified Tutors in Tutor Mode** entering from **Hồ sơ gia sư** via **Tạo CV bằng AI** (prototype label: **Tạo ảnh CV bằng AI**); hide the action from Guests, Learners, unverified Tutor Applicants, and suspended Tutors (`UC-09.2`).
- Load approved teaching profile fields (`public.tutor_profiles` via `UC-09` / `UC-10`) automatically without manual re-entry or draft application fallback.
- Exclude CCCD images, private credential files, phone numbers, email addresses, pending profile edits, and desired tuition amounts from AI prompts and generated CV images.
- Enforce at most **three successful generation attempts** per verified Tutor account across three distinct visual layouts (`charcoal-sidebar`, `blue-columns`, `burgundy-header`); failed, timed-out, or quota/provider errors do not consume an attempt or lock a layout.
- Allow **Xem bản trước / Xem bản sau** browsing across saved generated versions and repeated PNG download (**Tải ảnh CV (PNG)**) of any displayed version without consuming an additional attempt.

## Verification and Scope

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Prototype captures verify simulated layout rendering, previous/next version browsing, repeated download, and role/error guard states using local fixtures without calling live Gemini or database services. In the PA4 application runtime, `UC-25` is implemented via `POST /api/ai/tutor-cv/generate`, `GET /api/ai/tutor-cv/quota`, the Tutor CV workspace (`/tutor/ai-cv`), and atomic PostgreSQL quota RPCs (`reserve_tutor_cv_generation`) that count only succeeded generations. End-to-end live Gemini latency (`NFR-06`) and staging acceptance remain separate operational verification. During final PA4 packaging, this addition record is consolidated into the single submission `Changes.md`.
