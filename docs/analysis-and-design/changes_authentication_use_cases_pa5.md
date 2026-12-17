# Changes Log: Public Landing Portal, Authentication & Account Use Cases (PA4 -> PA5)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân

---

## 1. Overview
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

This changelog records all PA4-to-PA5 updates applied to [authentication_use_cases.md](authentication_use_cases.md) (`UC-26` / `HOME-01` and `UC-01`–`UC-06` / `AUTH-01`–`AUTH-06`) prior to PA5 feature completion.

---

## 2. Itemized Changes (PA4 -> PA5)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân

| No. | Section / Use Case | PA4 Baseline | PA5 Synchronized Version | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-AUTH-01** | Summary Table & Headings (`UC-26`, `UC-01`–`UC-06`) | Listed only module IDs (`HOME-01`, `AUTH-01`–`AUTH-06`). | Added parallel system IDs (`UC-26` / `HOME-01`, `UC-01`–`UC-06` / `AUTH-01`–`AUTH-06`) throughout the table and section headings. | Ensures complete traceability against the use-case model across all PA5 authentication test cases. |
| **PA5-AUTH-02** | Shared Header & `UC-26` / `HOME-01` | Omitted the landing Trust Bar and omitted an in-app notification bell on the shared Header. | Restored the **single horizontal gold-bordered Trust Bar** immediately below the Hero displaying the four PA4 commitments (`>= 14 px`, non-interactive, responsive), documented distinct status badge styling and the six-item landing preview limit, and added the **In-App Notification Bell** to the authenticated Header (while keeping registration OTP and password-reset links Email-only). | Aligns landing copy with the Vision document and integrates the Dual-Channel Notification Bell. |
| **PA5-AUTH-03** | `UC-06` / `AUTH-06` (Account Settings) | Covered display name, contact phone, and 10 MB avatar upload only. | Added self-service Tutor payout bank account management (supporting both verified and suspended Tutors so prior refunds can still be disbursed), standardized **Bị từ chối** labeling, added mandatory confirmation dialog before **Gỡ tài khoản**, and replaced placeholder fallback email text with **Chưa cập nhật**. | Reflects Tutor payout-account lifecycle rules and enforces safe destructive confirmation and copy standards. |
| **PA5-AUTH-04** | Shared Typography & `UC-05` / `AUTH-05` Role Switch | Specified **Bridge Sans** (`400`/`700`) and allowed mode switches to be blocked by stale cached client verification state without post-switch navigation cleanup. | Updated shared typography to **Inter** (`400`–`800` with Vietnamese character support), specified authoritative server-side Tutor-approval verification during role switches (never blocking switches back to **Người học** with Tutor-only errors), and required automatic redirection away from role-exclusive screens upon switching mode. | Resolves blocked mode toggles after Tutor approval and standardizes crisp modern web typography. |
| **PA5-AUTH-05** | `AUTH-02` branch `3c` (`/admin/*` non-admin guard) | Middleware redirected both unauthenticated guests and signed-in non-admin accounts (`307` to `/`). | Middleware redirects only unauthenticated guests (`307` to `/`), allowing signed-in non-admin accounts to reach the page shell where the client authorization guard renders **Bạn không có quyền truy cập trang này** with a home link and loads no Admin data. | Aligns non-admin access feedback with UC-09 §1c and the shared UI/UX authorization rule. |

## Current PA5 presentation
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân

Long account values could crowd the available actions. Sign-in describes email, password and Google access. Long account details and actions wrap on narrow screens. Session handling remains unchanged; `/admin/*` access feedback is aligned under `PA5-AUTH-05` (signed-in non-admin accounts see **Bạn không có quyền truy cập trang này** while unauthenticated guests still redirect to `/`).
