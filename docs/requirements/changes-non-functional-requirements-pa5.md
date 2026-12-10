# Changes Log: Non-Functional Requirements (PA4 -> PA5)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

---

## 1. Overview

This changelog records all PA4-to-PA5 synchronization fixes applied to [non-functional-requirements.md](non-functional-requirements.md) to enforce 1-to-1 consistency with Section 6 of [vision_document.md](vision_document.md).

---

## 2. Itemized Changes (PA4 -> PA5)

| ID | PA4 Baseline | PA5 Synchronized Requirement | Rationale |
| :---: | :--- | :--- | :--- |
| **NFR-05** | Referenced obsolete *"booking lessons"*. | Updated to *"posting tuition requests, and applying to classes"*. | Matches TutorBridge's direct coordination workflow (no in-app trial booking wizard). |
| **NFR-07** | Missing trailing Markdown table pipe `|`; covered single-channel email alerts only. | Fixed table formatting and specified immediate In-App Notification Bell recording plus transactional email queueing within 1 minute. | Aligns performance expectations with the Dual-Channel Notification Engine. |
| **NFR-08** | Erroneously stated users log in via *"OTP sent to their registered email address"*. | Clarified authentication via **Email & Password (with 6-digit Email OTP verification strictly upon registration) or Google OAuth 2.0**. | Fixes critical auth-flow discrepancy against `UC-01` and `UC-02`. |
| **NFR-10** | Mentioned *"student IDs, academic transcripts, and certificates"* only. | Expanded to uploaded CCCD images, group-specific academic/professional evidence, and private dispute/payout proofs. | Covers all three applicant groups and private financial proofs. |
| **NFR-11** | Lacked explicit post-cancellation contact revocation and Tutor fee isolation clauses. | Added post-cancellation contact revocation and strict isolation of Tutor brokerage fees and payout records from Learners across APIs, emails, and in-app notifications. | Enforces `X2` and `DEC-02` confidentiality boundaries. |
| **NFR-12** | Listed `shadcn/ui` despite frontend not installing or using it. | Replaced with `Next.js 15, React 19, and Tailwind CSS (with Lucide icons)`. | Matches `src/frontend/package.json` and `b1_frontend_tech_stack.md`. |
| **NFR-15** | Contained spelling errors (*"mutiples"*, *"assgined"*). | Corrected to *"multiple tutors from being assigned"*. | Editorial quality fix before PA5 submission. |
| **NFR-16** | Mentioned only manual search and *"edit their profiles without AI assistance"*. | Covers both manual tutor search and normal tutor profile/teaching workflow operation when Gemini AI (`UC-24` / `UC-25`) is unavailable. | Matches actual PA5 AI scope (`UC-25` PNG CV export, not profile-bio editing). |
