# Changes Log: Verified Rating, Review & Featured Tutor Specifications (PA4 -> PA5)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

---

## 1. Overview
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

This changelog records the PA4-to-PA5 specification synchronization, full-stack `UC-23` implementation (`Migration #23`), and Vietnamese role-prefix reviewer masking refinement (`Migration #29`) applied to [rating_and_review_specifications.md](rating_and_review_specifications.md).

---

## 2. Itemized Changes (PA4 -> PA5)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

| No. | Area | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| **PA5-RATE-01** | Notification Integration | Specified 30-day submission, 7-day editing, cancellation revocation, name masking, and `Featured Tutor` recalculation without Notification Bell integration. | Documented **In-App Notification Bell** delivery (`target_area = 'tutor'`, `action_href = '/tutors/[profile_id]'`) to the reviewed Tutor whenever a verified review is submitted or updated. | Aligns `UC-23` with the shared Header In-App Notification Bell for PA5. |
| **PA5-RATE-02** | Full-Stack Implementation (Migration `#23`, `/api/reviews`, `/bookings/[id]/review` & `UC-12`/`UC-13` Integration) | Marked schema, RPCs, and public profile integration as proposed only. | Finalized Migration `#23` (`tutor_reviews`, `tutor_profiles` rating rollups, `mask_reviewer_display_name`, `public_tutor_reviews`, refreshed 26-column `public_tutors`, `submit_tutor_review`, `update_tutor_review`), `/api/reviews/*`, `/bookings/[engagementId]/review` with contextual Learner shortcuts on `/bookings`, Featured-first ordering on `GET /api/tutors` (`★ Gia sư tiêu biểu`), and live ratings/badges/masked reviews on `/tutors` and `/tutors/[id]`. | Completes end-to-end `UC-23` delivery for PA5 Build 3 with verified privacy masking and atomic reputation recalculation. |
| **PA5-RATE-03** | Public Tutor Profile Google Maps Ratings Layout (`/tutors/[id]`) | Placed verified ratings beside a right-hand `"Thông tin xác minh & quyền riêng tư"` sidebar box and secondary summary layout. | Removed the right-hand `"Thông tin xác minh & quyền riêng tư"` sidebar card, positioned the renamed primary CTA (**Đăng ký học với gia sư này**) directly above the reviews section, and redesigned verified ratings in a Google Maps overview layout (large numeric average + 5 stars + count + **`★ Gia sư nổi bật`** pill alongside a 5-bar `5★..1★` breakdown chart, sort tabs `Mới nhất / Cao nhất / Thấp nhất`, and full-width masked Learner review cards). | Highlights the Tutor's verified credentials and direct registration action first while providing an intuitive breakdown of Learner feedback. |
| **PA5-RATE-04** | Reviewer Role-Prefix Name Masking (Migration `#29` & `services/reviews.py`) | Masked every word token in a reviewer's `display_name` uniformly after the first token, hiding Vietnamese role prefixes (e.g., `"phụ huynh Gia Huy"` masked the second role word `"huynh"`). | Replaces `public.mask_reviewer_display_name(text)` via Migration `#29` (`20261217120000_preserve_reviewer_role_prefix_masking.sql`) at `public.public_tutor_reviews` (synchronized 1:1 with `mask_reviewer_display_name` in `src/backend/services/reviews.py`) to preserve recognized multi-word Vietnamese role prefixes (`Phụ huynh`, `Học viên`, `Học sinh`, `Người học`) with normalized casing while masking personal name tokens (`"phụ huynh Gia Huy"` → `"Phụ huynh G*** H***"`, `"Học Văn An"` → `"Học V*** A***"`). | Preserves clear reviewer context on public Tutor profiles (`UC-13`/`UC-23`) without exposing personal names or PII. |
