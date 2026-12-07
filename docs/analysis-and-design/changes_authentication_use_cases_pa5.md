# Changes Log: Public Landing Portal, Authentication & Account Use Cases (PA4 -> PA5)

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Overview

This changelog records all PA4-to-PA5 updates applied to [authentication_use_cases.md](authentication_use_cases.md) (`UC-26` / `HOME-01` and `UC-01`–`UC-06` / `AUTH-01`–`AUTH-06`) prior to PA5 feature completion.

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Section / Use Case | PA4 Baseline | PA5 Synchronized Version | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-AUTH-01** | Summary Table & Headings (`UC-26`, `UC-01`–`UC-06`) | Listed only module IDs (`HOME-01`, `AUTH-01`–`AUTH-06`). | Added parallel system IDs (`UC-26` / `HOME-01`, `UC-01`–`UC-06` / `AUTH-01`–`AUTH-06`) throughout the table and section headings. | Ensures 100% traceability against `use_case_model.md` for the 50+ PA5 functional test cases. |
| **PA5-AUTH-02** | Shared Header & `UC-26` / `HOME-01` | Omitted the landing Trust Bar and omitted an in-app notification bell on the shared Header. | Restored the **single horizontal gold-bordered Trust Bar** immediately below the Hero displaying the 4 PA4 commitments (`>= 14 px`, non-interactive, responsive), documented distinct status badge styling and `PREVIEW_LIMIT = 6`, and added the **In-App Notification Bell** to the authenticated Header (while keeping `UC-01` OTP and `UC-04` reset links Email-only). | Aligns landing copy with Vision §5.1.1 and integrates the Dual-Channel Notification Bell. |
| **PA5-AUTH-03** | `UC-06` / `AUTH-06` (`/account/settings`) | Covered display name, contact phone, and 10 MB avatar crop only. | Added self-service Tutor payout bank account management (`tutor_payout_accounts` for both `verified` and `suspended` tutors), standardized `Bị từ chối` labeling, added mandatory `<Dialog>` confirmation before **Gỡ tài khoản**, and replaced placeholder email fallback with **Chưa cập nhật**. | Reflects implemented `FR-018` / `X2` payout-account continuity and enforces UI/UX safety (`UX-03`, `UX-10`). |
