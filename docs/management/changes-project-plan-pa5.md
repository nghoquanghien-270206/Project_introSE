# Changes Log: Project Plan (PA4 -> PA5)

> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

---

## 1. Overview

This changelog records updates made to [project_plan.md](project_plan.md) and [project_plan_pa4_draft.md](project_plan_pa4_draft.md) to govern Sprint 5 (PA5) execution cleanly in two stages: baseline synchronization + remediation first, followed by final feature completion (`UC-20` & `UC-23`), system testing, and final submission packaging.

**Scope clarification recorded 16/12/2026:** The user supplied the instructor's Discord reply dated 12/12/2026 stating that PA5 does not need the reports discussed in Nhân's Planning/Sprint Review question. The project plan and Anh Võ's task register now exclude those two reports from active deliverables. The local Review Report draft was archived as internal notes. Testing artifacts and the separately named Reflective Report have not been removed on the basis of that reply.

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Area | PA4 Baseline | PA5 Update | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-PLAN-01** | `project_plan.md` (§4.1.5 Sprint 5 Tasks) | Listed only the 5 Sprint 4 carryover tasks (`T5-01`–`T5-05`), with `T5-04` (`X5`) scoped solely to email delivery. | Expanded `T5-04` (`X5`) to Dual-Channel Notifications (Email Delivery & In-App Notification Bell) and added `T5-06` (Pre-PA5 Documentation & Architecture Sync), `T5-07` (Full-Width UI/UX Remediation, Role-Tailored Homepage with Avatar-Only Featured Tutors and Page-Scrolling Tutor/Class Tabs, Fixed + Flexible Monthly Income, 15-Minute Bidirectional Schedule, Level-2 Preferred Tutor Nomination delivered in Migration `#21`, and Dedicated 3×4 Tutor Card Portrait / Sequential `tutor_code` delivered in Migration `#22`), `T5-08` (`UC-20` & `UC-23` Full-Stack Completion queued at Migration `#23`), `T5-09` (Test Plan, 50+ Test Cases, Browser Matrix & Bug Report), and `T5-10` (Live Demo Rehearsal, Reflective Report & Final Packaging). | Provides realistic load balancing across all four team members, tracks Migrations `#21`–`#22` cleanly, and preserves Migration `#23` for the final two use cases without migration number collisions. |
| **PA5-PLAN-02** | `project_plan_pa4_draft.md` | Unmarked draft coexisting beside the canonical `project_plan.md`. | Prepended an explicit `ARCHIVED DRAFT` notice redirecting readers to `project_plan.md`. | Prevents accidental consultation of outdated Sprint 4 draft schedules. |
| **PA5-PLAN-03** | `project_plan.md` (`T5-08` Completion) | Listed `T5-08` (`UC-20` Direct In-App Messaging & `UC-23` Verified Rating, Review & Featured Tutor) as queued at Migration `#23`. | Marked `T5-08` as **Completed** upon delivery of Migration `#23` (`UC-20`/`UC-23` tables, RLS, RPCs, `/api/messages/*`, `/api/reviews/*`, `/bookings/[engagementId]/review`, Google Maps rating integration on `/tutors/[id]` & Featured-first `/tutors`), Migration `#24` (private Direct Tutor Registration with 7-day auto-expiry, pinned Class Board cards, **Xác nhận dạy** -> payment plans / **Từ chối dạy**, and Admin candidate-queue exclusion), the unified Shopee-style bottom-right **Floating Chat Dock** (Learner `5`-item & Tutor `5`-item Header with **Bảng tin lớp**), and full automated verification. | Keeps Sprint 5 completion tracking synchronized with actual repository deliverables. |
| **PA5-PLAN-04** | `project_plan.md` (`T5-08` Tuition Reapply & QA Polish) | Treated `T5-08` as completed at Migration `#24` without withdrawn-application reapplication or Tuition Batch QA refinements. | Extended `T5-08` scope across **Migrations `#23`–`#25`**, adding forward-only **Migration `#25`** (`reapply_tuition_application()` `withdrawn -> pending`), clean direct request form validation/labels (`Thông tin người học` & `Yêu cầu gia sư` mandatory, `step=10000`, `Khu vực` omitted from form), `/requests` UUID/code cleanup & Vietnamese pause mapping, aligned status pills, 10 s Admin status-aware queue polling (`Cập nhật danh sách`), `Kiểm tra trạng thái đơn` uncertain-outcome recovery, and `AbortController` + URL/scroll persistence on `/classes`. | Completes end-to-end Tuition reliability and Tutor/Learner/Admin QA readiness before `T5-09` and `T5-10`. |
