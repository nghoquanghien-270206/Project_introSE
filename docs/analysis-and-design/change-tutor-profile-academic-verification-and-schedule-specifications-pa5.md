# Changes Log: Tutor Profile, Academic Verification & Schedule Specifications (PA4 -> PA5)
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

---

## 1. Overview
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

This changelog records PA4-to-PA5 specification synchronization updates applied to [tutor-profile-academic-verification-and-schedule-specifications.md](tutor-profile-academic-verification-and-schedule-specifications.md) (`UC-07`–`UC-11`).

---

## 2. Itemized Changes (PA4 -> PA5)
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| No. | Use Case | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-TUT-01** | `UC-09`, `UC-09.1`, `UC-09.2` | Specified Email Service delivery only for saved approval, rejection, suspension, and reinstatement decisions. | Updated all saved Admin review and moderation decisions (`tutor_application_approved`, `tutor_application_rejected`, `tutor_revision_approved`, `tutor_revision_rejected`, `tutor_profile_suspended`, `tutor_profile_reinstated`) to emit both **In-App Notification Bell** alerts and **Transactional Emails**. | Preserves Wave 006 moderation notifications inside the unified PA5 Dual-Channel Notification Engine. |

## Current PA5 presentation
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Step status and portrait instructions depended on the visual layout. Registration exposes the current step to assistive technology and names the portrait picker. Step transitions respect reduced motion. Featured links display the complete 3:4 portrait with rounded corners.

A previous account response could outlive the view. Changing accounts clears verification details and ignores late responses. A profile refresh alone does not restart verification. Thử lại requests the status again.

The blue top edge previously suggested an action or state. The tutor identity card and profile editor now use the same 1 px neutral border as neighboring cards. Keep blue for links, actions and focus. Verification status stays visible in the badge.
