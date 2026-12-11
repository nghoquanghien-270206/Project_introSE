# Changes Log: Verified Rating, Review & Featured Tutor Specifications (PA4 -> PA5)

> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

---

## 1. Overview

This changelog records the PA4-to-PA5 synchronization note added to [rating_and_review_specifications.md](rating_and_review_specifications.md) (`UC-23`) prior to full-stack PA5 implementation.

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Area | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-RATE-01** | Notification Integration | Specified 30-day submission, 7-day editing, cancellation revocation, name masking, and `Featured Tutor` recalculation without Notification Bell integration. | Documented **In-App Notification Bell** delivery (`target_area = 'tutor'`, `action_href = '/tutors/[profile_id]'`) to the reviewed Tutor whenever a verified review is submitted or updated. | Aligns `UC-23` with the shared Header In-App Notification Bell for PA5. |
| **PA5-RATE-02** | Full-Stack Implementation (Migration `#23`, `/api/reviews`, `/bookings/[id]/review` & `UC-12`/`UC-13` Integration) | Marked schema, RPCs, and public profile integration as proposed only. | Finalized Migration `#23` (`tutor_reviews`, `tutor_profiles` rating rollups, `mask_reviewer_display_name`, `public_tutor_reviews`, refreshed 26-column `public_tutors`, `submit_tutor_review`, `update_tutor_review`), `/api/reviews/*`, `/bookings/[engagementId]/review` with contextual Learner shortcuts on `/bookings`, Featured-first ordering on `GET /api/tutors` (`★ Gia sư tiêu biểu`), and live ratings/badges/masked reviews on `/tutors` and `/tutors/[id]`. | Completes end-to-end `UC-23` delivery for PA5 Build 3 with verified privacy masking and atomic reputation recalculation. |
