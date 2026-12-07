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
