# Changes Log: AI Tutor Search Assistant Specifications (PA4 -> PA5)

> **Author:** Nguyễn Thúy Hiền & Nguyễn Trần Trọng Nhân | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Trần Trọng Nhân

---

## 1. Overview

This changelog records PA4-to-PA5 UI/UX and handoff synchronization updates applied to [ai_tutor_search_specifications.md](ai_tutor_search_specifications.md) (`UC-24`).

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Area | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-AISEARCH-01** | UI, Keyboard & Layering Contract | Referenced shared colors and floating panel generally without specifying `z-index`, `Escape` focus return, `3 px` focus ring, or `>= 14 px` / `16 px` sizing. | Explicitly specifies `var(--*)` design tokens, `z-50` panel layering above the `z-40` sticky Header, `Escape` closing with focus return to the launcher button, `3 px` `--focus-ring`, `>= 14 px` text (`16 px` mobile input), `>= 44 × 44 px` controls, and `?subject=...&grade=...&area=...` handoff to `/tutors`. | Closes UI/UX audit findings `UX-02`, `UX-05`, `UX-06`, and `UX-07` on `TutorSearchAssistantWidget.tsx`. |
