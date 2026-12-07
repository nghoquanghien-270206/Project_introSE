# Changes Log: Managing, Schedule Reporting, SePay Fee Settlement, Insurance & Disputes (PA4 -> PA5)

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

---

## 1. Overview

This changelog records all PA4-to-PA5 specification updates applied to [insurance-specifications.md](analysis-and-design/insurance-specifications.md) prior to PA5 test execution and final UC completion.

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Rule / Section | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-INS-01** | `17a-A1` (Flexible Schedule Slots) | Prohibited selecting the same weekday more than once. | Permits **multiple non-overlapping lesson slots on the same weekday** within published availability windows when weekly session count uses multiple slots on one day (rejecting only overlaps or duplicate identical slots). | Aligns specification with live multi-slot `schedule_reports` support and English PA5 standards. |
| **PA5-INS-02** | `18-A4` (24h Expiry Notifications) | Notified only the selected Tutor upon authoritative 24h selection expiry. | Notifies **both** the selected Tutor (`selection_expired_cancelled_tutor` → `/applications`) and the Learner (`selection_expired_cancelled_learner` → `/bookings`) using strictly separated role templates that **never expose Tutor fee or deposit details to Learners**. | Implements BA `DEC-02` and `NFR-11` confidentiality. |
| **PA5-INS-03** | `17a-A4`, `18-A13`, Dual-Channel Engine | Specified outbound email alerts only. | Integrates the **In-App Notification Bell** alongside Email outbox delivery across `UC-16` (Admin selection), `UC-17a` (Tutor reminders routed to `/tutors/schedule`), `UC-18`, `UC-21`, and `UC-22`, with exponential retry backoff (`abandoned` terminal status). | Ensures instant in-app visibility and fixes Tutor destination routes. |
| **PA5-INS-04** | Payment Exception Copy & Admin Sub-Tab | Raw ledger exception enum codes were not explicitly mapped; Admin payout-account review sub-tab lacked a dedicated specification note. | Requires standardized Vietnamese labels for all six `exception_reason` codes and documents the Tutor payout-account verification sub-tab under `/admin?view=transactions`. | Closes `UX-01` and documents implemented `FR-018` Admin oversight. |
