# Changes Log: Use-Case Model (PA4 -> PA5)

> **Author:** Ức Nguyễn Anh Võ & Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Overview

This changelog records all PA4-to-PA5 synchronization updates applied to [use_case_model.md](use_case_model.md) prior to PA5 test-case design and final feature completion.

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Model Area | PA4 Baseline | PA5 Synchronized Version | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-UC-01** | §2.1, §3, §5.2–§5.4 (Notification Architecture) | Modeled business alerts as Email-only (`Email Service`). | Modeled the **Dual-Channel Notification Service (In-App Notification Bell + Transactional Email)** across all authenticated business alerts (`UC-09`/`09.1`/`09.2`, `UC-14`, `UC-16`, `UC-17a`, `UC-18`, `UC-21`, `UC-22`), while keeping `UC-01` registration OTP and `UC-04` password reset strictly Email-only. | Reflects the unified Header Notification Bell and ensures immediate delivery in all environments. |
| **PA5-UC-02** | §3 (`UC-06`, `UC-18`) | Modeled `UC-06` as profile/avatar only and `UC-18` Admin role as manual deposit return only. | Modeled `tutor_payout_accounts` self-service management under `UC-06` and Admin payout-account verification under `UC-18` / `UC-22`. | Matches implemented `FR-018` payout-account verification workflows. |
| **PA5-UC-03** | §3 (`UC-18`), §5.4 | Selection-expiry (`24h`) alert targeted only the selected Tutor. | Updated `UC-18` expiry alerts to notify **both** the selected Tutor and the Learner via strictly separated role-specific templates (never exposing Tutor fee or deposit details to Learners). | Implements BA `DEC-02` and enforces `NFR-11` confidentiality. |
| **PA5-UC-04** | §3 (`UC-07`, `UC-09`), §5.3–§5.4 | Line 423 retained the placeholder *"in a separate update"*; `UC-07.1` / `UC-09.1` / `UC-09.2` sub-variants lacked explicit PA5 traceability summary. | Removed the temporary placeholder, linked `tuition_request_search_specifications.md` for `UC-14` matching alerts, and added explicit sub-variant traceability notes (`UC-07.1`, `UC-09.1`, `UC-09.2`). | Prepares exact UC identifiers for the 50+ PA5 functional test cases. |
| **PA5-UC-05** | §5.2–§5.3 (`UC-07`, `UC-09`, `UC-10`, `UC-12`–`UC-16`) | `UC-07`/`UC-10` had no dedicated `3:4` portrait card photo or tutor code; `UC-13` public profiles had no structured card layout or direct nomination entry into `UC-14`; `UC-14` had no optional preferred tutor field or direct invitation template; `UC-15` displayed only a static 4-week estimate. | Added mandatory `3:4` tutor card portrait upload (`tutor_avatar_url`) in `UC-07` (inspected in `UC-09`, updated immediately in `UC-10`) and auto-generated immutable `tutor_code` (`100001+`, searchable in `UC-12`, showcased on the structured **THÔNG TIN GIA SƯ** card in `UC-13`); added Level-2 **Preferred Tutor Nomination & Direct Application Invitation** (optional nomination from `UC-13` into `UC-14`, immutable post-publication, deduplicated dual-channel `preferred_tutor_invite`, private invitation banner on `UC-15`, and **Người học đề xuất** highlight in `UC-16` while keeping selection strictly Administrator-only); added fixed & flexible 4-week-equivalent monthly gross income preview on `UC-15` and bidirectional 15-minute same-day schedule entry on `UC-14`. | Closes tutor identity and discovery-to-posting UX gaps without altering Administrator-only selection governance or downstream fee/insurance rules. |
| **PA5-UC-06** | UC-20 and UC-24 | The model covered assignment, private text and cancellation, alongside a separate AI service. | Define per-participant read state, personal controls and limited profile access. Share the presentation of formatted text, not the data, with AI. | Personal cleanup cannot become a shared deletion or an AI data source. |
