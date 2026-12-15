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

## Current PA5 presentation
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

Long content and fixed padding could push the preview outside a narrow viewport. The form and preview stack on small screens. Long content and action groups wrap and preview padding contracts. Generation and download rules stay unchanged.
