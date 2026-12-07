# Changes Log: Tuition Request, Search & Class Board Specifications (PA4 -> PA5)

> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Overview

This changelog records all PA4-to-PA5 specification updates applied to [tuition_request_search_specifications.md](tuition_request_search_specifications.md) (`UC-12`–`UC-16`).

---

## 2. Itemized Changes (PA4 -> PA5)

| No. | Section / UC | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-TUI-01** | `UC-14` (`UC-REQ-01`) | Matching-class notification behavior was referenced briefly in `use_case_model.md` without an explicit `UC-14` specification paragraph. | Added the explicit `class_match_alert` rule: upon committed `available` publication, matching verified non-suspended public tutors receive both **In-App Notification Bell** and **Email** alerts pointing to `/classes/{id}` without affecting publication atomicity. | Synchronizes `UC-14` with `X5` and the Header In-App Notification Bell. |
| **PA5-TUI-02** | `UC-12` / `UC-13` | Marked `UC-23` verified reviews as permanently out of scope. | Defined the clean `UC-13` integration boundary for `UC-23` verified ratings, masked reviewer names, and `Gia sư nổi bật` badges while retaining `"Chưa có đánh giá xác thực"` until `UC-23` rolls out and keeping `PREVIEW_LIMIT = 6`. | Prepares seamless `UC-23` integration in PA5 without altering search API contracts. |
| **PA5-TUI-03** | §6.4 Public Homepage Integration | Described homepage previews without the restored Trust Bar or `60-30-10` status/CTA hierarchy. | Documented the single horizontal gold-bordered Trust Bar (4 PA4 commitments) and distinct active/paused recruitment status styling. | Aligns homepage specification with `FE-TRUST-01` and `UX-08`. |
