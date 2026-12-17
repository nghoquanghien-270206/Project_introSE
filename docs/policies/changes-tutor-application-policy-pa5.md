# Changes Log: Tutor Application Policy (PA4 -> PA5)
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

---

## 1. Overview
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

This changelog records all PA4-to-PA5 policy updates applied to [tutor-application-policy.md](tutor-application-policy.md) to reflect the flexible two-tier self-profile management rules and credential governance.

---

## 2. Itemized Changes (PA4 -> PA5)
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| No. | Section | PA4 Baseline | PA5 Synchronized Version | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-POL-TUT-01** | `§1`, `§2`, `§5` | Treated only teaching formats and effective areas as immediate updates on verified tutor profiles, while routing optional gender, subjects, grade levels, single-entry experience, bio, teaching methods, and strengths through Administrator revision approval; `§1` and `§2` described gender and experience moderation without distinguishing initial onboarding from post-verification updates. | Partitioned `§5` into two tiers: verified Tutors publish visibility (`is_public`), teaching formats, 17 Ho Chi Minh City districts, optional gender, subjects (including removable custom tags), grade levels, 1–5 multi-entry teaching experience milestones, introduction, methods, and strengths immediately on valid save, while `3:4` tutor portrait, private CCCD full name, applicant group, institution, academic/degree details, and verification documents (including `teaching_proof`) share one pending Administrator-moderated revision without being clobbered by newer immediate saves; clarified `§1` and `§2` so initial onboarding rules apply specifically before initial approval. | Eliminates internal policy contradictions between onboarding moderation (`§1`–`§2`) and verified profile self-management (`§5`), matching `UC-07`, `UC-09`, and `UC-10`. |
