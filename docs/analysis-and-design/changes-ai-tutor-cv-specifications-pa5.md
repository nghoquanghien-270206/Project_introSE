# Changes Log: AI Tutor CV Specifications (PA4 -> PA5)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

---

## 1. Overview
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

This changelog records PA4-to-PA5 synchronization updates applied to [ai_tutor_cv_specifications.md](ai_tutor_cv_specifications.md) and [ai-cv-layout-integration.md](ai-cv-layout-integration.md) (`UC-25`).

---

## 2. Itemized Changes (PA4 -> PA5)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

| No. | Document / Area | PA4 Baseline | PA5 Synchronized Version | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-AICV-01** | `ai_tutor_cv_specifications.md` | Used the prototype button label **Tạo ảnh CV bằng AI** without explicitly naming the production button label or the three layout identifiers. | Standardized the production entry label **Tạo CV bằng AI** (noting prototype alias **Tạo ảnh CV bằng AI**) and aligned the three layout IDs (`charcoal-sidebar`, `blue-columns`, `burgundy-header`, `three-templates-v1`) and zero-deduction failure rule with `ai-cv-layout-integration.md`. | Eliminates label/rule drift between the UC specification, integration guide, and live `/tutor/ai-cv` page. |
| **PA5-AICV-02** | `ai-cv-layout-integration.md` | Retained an internal repository review note. | Removed the internal review identifier from the formal document. | Satisfies PA5 documentation cleanliness rules. |
| **PA5-AICV-03** | `ai_tutor_cv_specifications.md` (`UC-25` Production Route, Suspension Guard & Gemini Fallback) | Targeted `/tutor/profile` inline entry without specifying `/tutor/ai-cv`, `GET /api/ai/tutor-cv/quota`, `UC-09.2` suspension denial, or automated secondary model fallback. | Documents the dedicated `/tutor/ai-cv` route, `GET /api/ai/tutor-cv/quota` hydration, `UC-09.2` suspended-Tutor `403` guard on both `/quota` and `/generate`, and single automatic Gemini fallback (`GEMINI_CV_FALLBACK_MODEL` -> `GEMINI_CHAT_MODEL` -> `gemini-3.5-flash-lite`, `25 s` timeout after `20 s` primary budget) on timeouts, `httpx.RequestError`, HTTP `404`/`5xx`, or invalid/source-mismatched AI JSON (never retrying `400`/`401`/`403`/`429`), while preserving zero quota deduction on failure and logging actual `model_name` in `public.tutor_ai_cv_generations`. | Hardens `UC-25` reliability under serverless latency budgets and aligns the specification 1:1 with `routers/tutor_cv.py` and `services/gemini_cv.py`. |

## Current PA5 presentation
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

Long content and fixed padding could push the preview outside a narrow viewport. The form and preview stack on small screens. Long content and action groups wrap and preview padding contracts. Generation and download rules stay unchanged.
