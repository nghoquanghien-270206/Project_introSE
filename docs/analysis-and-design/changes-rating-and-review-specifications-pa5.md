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
