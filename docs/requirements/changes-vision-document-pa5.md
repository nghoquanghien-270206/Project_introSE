# Changes Log: Vision Document (PA4 -> PA5)

> **Author:** Ức Nguyễn Anh Võ & Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

---

## 1. Overview

This changelog records all PA4-to-PA5 updates applied to [vision_document.md](vision_document.md) to align platform scope, dual-channel notifications, financial rounding, and PA5 runtime completion boundaries.

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Section | PA4 Baseline | PA5 Synchronized Version | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-VIS-01** | §1.2, §3.3, §4.1, §5.1.1, §5.1.5 | Described business notifications solely via email (`EMAIL_PROVIDER=disabled` in PA4 staging) and omitted an in-app notification bell. | Added the **Dual-Channel Notification Architecture (In-App Notification Bell + Transactional Email)** across all authenticated business events while keeping `UC-01` OTP and `UC-04` reset links strictly Email-only; documented role-separated `UC-18` expiry alerts. | Ensures immediate in-app visibility regardless of external SMTP state and keeps Learner notifications free of Tutor fee/deposit disclosures. |
| **PA5-VIS-02** | §5.1.1 | Generic Trust Bar mention without exact UI layout or 4 Vietnamese commitments. | Aligned with the single horizontal gold-bordered Trust Bar (4 PA4 commitments) and `PREVIEW_LIMIT = 6` marketplace tabs. | Matches the updated Landing Page specification (`UC-26` / `HOME-01`). |
| **PA5-VIS-03** | §5.1.5 | Omitted half-up `1,000 VND` rounding and `/account/settings` payout bank management (`verified`/`suspended`). | Added explicit `1,000 VND` half-up rounding + `[0, Fee Paid]` clamp, `19-A1` pre-start `100%` refund eligibility, and payout-account verification under `/account/settings`. | Synchronizes Vision financial rules with the verified PostgreSQL and FastAPI implementation. |
| **PA5-VIS-04** | §5.1.6 & §5.1.8 | Marked `UC-20` (Messaging) and `UC-23` (Ratings) as *"deferred beyond PA4"*. | Updated both sections to reflect PA5 full-stack target completion scope. | Aligns Vision with the Build 3 / PA5 implementation schedule. |
| **PA5-VIS-05** | §6 (`NFR-07`, `NFR-12`) | `NFR-07` mentioned email-level timing only; `NFR-12` omitted `React 19` and `Lucide icons`. | Updated `NFR-07` for immediate In-App Bell persistence + 1-minute email queueing and `NFR-12` for `Next.js 15, React 19, and Tailwind CSS (with Lucide icons)`. | Maintains strict 1-to-1 parity with `non-functional-requirements.md`. |
| **PA5-VIS-06** | §5.1.6 | PA4 specified private chat and provided a prototype, deferring the live inbox. | Give participants their own unread state, notification choices, history visibility and access to limited counterpart information. Align keyboard and Markdown behavior with AI. | Users can manage a private inbox independently while retaining the assignment and cancellation rules. |
| **PA5-VIS-07** | §5.1.2 | Treated only teaching format and effective teaching area as immediate on save while optional gender, subjects, grade levels, single-entry experience, introduction, teaching methods, and strengths awaited Administrator approval. | Updated `UC-10` profile editing in §5.1.2 to the two-tier flexible boundary: public visibility, formats, 17-district Ho Chi Minh City areas, optional gender, subjects, grade levels, multi-entry teaching experience (1–5 milestones), introduction, teaching methods, and strengths publish immediately on valid save, while only the dedicated `3:4` tutor card portrait, private declared CCCD full name, applicant group, institution, academic/degree details, and verification documents (including teaching proof) await Administrator revision approval without overwriting newer immediate saves. | Removes unnecessary moderation friction on day-to-day teaching information while preserving strict Administrator verification over identity, portrait, academic standing, and supporting documents. |
| **PA5-VIS-08** | §5.1.3 and §5.1.8 *(PA5-08 source reconciliation on 17/12/2026)* | Public Admin-selection flow omitted the private Direct Registration branch and guarded withdrawn reapply; ratings still used target-completion wording. | Documented `preferredTutorProfileId`, owner/target/Admin-only privacy, seven-day response, target acceptance/decline and atomic engagement handoff; documented eligible `Withdrawn -> Pending` reapply; identified ratings as present in PA5 source with live acceptance separate. | Aligns Vision with Migrations `#23`–`#28` while preserving `PA5-VIS-06` chat updates, `PA5-VIS-07` flexible tutor profile updates, public Admin-only selection, and PA5-07 ownership of execution evidence. |
