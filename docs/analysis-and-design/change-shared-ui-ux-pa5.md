# Changes Log: Shared UI/UX Guidelines (PA4 -> PA5)

> **Author:** Nguyễn Trần Trọng Nhân & Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Trần Trọng Nhân

---

## 1. Overview

This changelog records all PA4-to-PA5 updates applied to [shared-ui-ux-guidelines.md](shared-ui-ux-guidelines.md) to govern the new **In-App Notification Bell** in the shared Header and enforce the PA5 UI/UX accessibility, typography, and destructive-action remediation rules.

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Section | PA4 Baseline | PA5 Synchronized Standard | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-UI-01** | §3 Header States & Navigation | Defined Guest, Session Loading, Learner/Applicant, Verified Tutor, and Admin identity controls without an in-app notification bell. | Added the shared **In-App Notification Bell (`NotificationBell`)** contract for all signed-in states (hidden for Guest/Expired), covering desktop `[data-identity]` placement, compact header bar placement beside **Menu**, `44 × 44 px` touch target, `3 px` focus ring, unread badge (`1–9`, `9+`), `Escape` focus return, mutual exclusion with Account/Menu disclosures, **Đánh dấu tất cả đã đọc**, automatic dual-role `switchMode` handoff, 4 UI states, and immediate state clearance on sign-out. | Aligns shared navigation UX with the Dual-Channel (`X5` Email + In-App Bell) notification system. |
| **PA5-UI-02** | §6 Shared Component Contract | Specified `14 px` for status badges and `12 px` for metadata without explicitly locking alert/rejection-reason sizes or `16 px` mobile form inputs. | Requires **at least 14 px** for all status badges, validation alerts, rejection/suspension reasons, and form labels, plus **16 px** on mobile form inputs/selects/textareas (`< 768 px`). | Eliminates `< 14 px` alert/reason legibility defects and iOS input auto-zoom issues identified in the UI/UX audit. |
| **PA5-UI-03** | §8 Dialogs, Menus & Overlay Layers | Specified destructive confirmation `<Dialog>` behavior using trial cancellation as the canonical example. | Explicitly extends the destructive `<Dialog>` confirmation requirement to removing a registered Tutor payout bank account on `/account/settings` (showing bank name, last four digits, Postpaid impact, and safe initial focus on **Giữ lại**). | Prevents accidental one-click removal of verified payout accounts. |
