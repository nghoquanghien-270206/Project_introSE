# UC-23 / RATE-01: Verified Rating, Review & Featured Tutor
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

**Sources:** [Use-Case Model UC-23](use_case_model.md), [UC-13 Public Tutor Profile & Existing Reviews](tuition_request_search_specifications.md), and [Shared UI/UX standards](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md).

---

## Scope, preconditions, and business rules
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

After a class is officially assigned, the owning Learner can submit a 1-to-5 star rating and written review of the Tutor. The feature enforces strict time windows, cancellation revocation, reputation recalculation (**Featured Tutor** at `>= 4.00` stars), and partial privacy masking of the Learner's name on public Tutor profiles.

| Item | Requirement |
| --- | --- |
| Primary actor | Learner (owner of the assigned class engagement); System recalculates Tutor reputation & badge; Public/Visitor views anonymized reviews via `UC-13`. |
| Opening window (**30 days**) | Rating opens immediately once the class is officially assigned and remains open to submit for **30 days** from the assignment timestamp. |
| Cancellation revocation | If the class is **cancelled**, the Learner's **rating and editing privileges are immediately revoked**, preventing new submissions or edits and excluding revoked reviews from public reputation scores. |
| Format & 7-day edit rule | Standard **1-to-5 star rating** (mandatory) + **written comment** (optional, up to `1,000` characters). Once submitted, the Learner may **edit the review within 7 days**, after which the review is permanently locked. |
| **Featured Tutor** threshold | A verified Tutor receives the **Gia sư nổi bật (`Featured Tutor`)** badge when they have at least one active review and an average score of **`4.00` stars or higher**. Dropping below `4.00` (via edit or cancellation revocation) automatically removes the badge. |
| Learner name masking | Public Tutor profiles partially mask the Learner's display name (**Migration `#29`**): recognized multi-word Vietnamese role prefixes (`Phụ huynh`, `Học viên`, `Học sinh`, `Người học`) are preserved with normalized casing while personal name tokens are masked (e.g., `"phụ huynh Gia Huy"` → `"Phụ huynh G*** H***"`, `"Nguyễn Minh Anh"` → `"Nguyễn M*** A***"`, `"Học Văn An"` → `"Học V*** A***"`, `"Lê Hoàng"` → `"Lê H***"`), never exposing full names, account identifiers, phone numbers, or addresses. |
| Notification integration (PA5) | Submitting or updating a verified review surfaces an **In-App Notification Bell** alert (`target_area = 'tutor'`, `action_href = '/tutors/[profile_id]'`) to the reviewed Tutor alongside recalculated public score/badge metrics. |

---

## Basic flow
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

1. Within **30 days** of successful class assignment, the Learner opens **Đánh giá gia sư** from the assigned class view.
2. TutorBridge verifies authentication, Learner ownership, non-cancelled assigned class state, the 30-day submission window, and whether a review already exists for that class.
3. The Learner selects a rating from **1 to 5 stars**, optionally writes a review comment (up to `1,000` characters), and sees a live notice explaining that their name will be partially masked publicly.
4. The Learner clicks **Gửi đánh giá**.
5. The backend service validates inputs, records one review linked to that class engagement with a 7-day edit window, and atomically recalculates the Tutor's average score, total review count, and **Gia sư nổi bật** badge eligibility (`>= 4.00`).
6. Public Tutor discovery and public profile reviews (`UC-13`) immediately reflect the updated score, **Gia sư nổi bật** badge (if `>= 4.00`), and partially masked Learner display name.
7. Within **7 days** of submission, the Learner may reopen the review and click **Chỉnh sửa đánh giá** to update the stars or comment; TutorBridge marks the review as edited and recalculates the Tutor's reputation metrics.

---

## Alternative and exception flows
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

- **23-A1 · Missing star rating or over-length comment.** Highlight the missing star group with an inline error and accessible summary (`Vui lòng chọn số sao đánh giá`), retaining any entered comment text for retry.
- **23-A2 · Review window not open yet (`selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`).** Block review submission until the class has completed assignment (`assigned`).
- **23-A3 · Class cancelled (`cancelled`).** The system immediately revokes any existing review for that class, removes it from public display, recalculates the Tutor's average score and **Gia sư nổi bật** badge, and rejects any new submission or edit (`Rating privilege is revoked for cancelled classes`).
- **23-A4 · 30-day submission window expired.** If more than 30 days have elapsed since successful class assignment with no review submitted, block new submission and display **Đã quá thời hạn 30 ngày kể từ ngày nhận lớp thành công**.
- **23-A5 · 7-day edit window expired.** Once 7 days have elapsed since review submission, hide edit controls and reject server-side edit attempts (`The 7-day edit window has expired`), preserving the locked review read-only.
- **23-A6 · Unauthorized caller or Tutor self-rating.** Access-control and ownership checks restrict submission and editing strictly to the owning Learner of that class, blocking Tutor self-reviews and unrelated accounts.

---

## Implemented data model & API contract (PA5 — Migrations #23 & #29)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

- **`public.tutor_profiles` extensions**: Added `rating_avg numeric(3,2)`, `rating_count integer`, and `is_featured_tutor boolean` (`true` iff `rating_count >= 1 AND rating_avg >= 4.00`), computed exclusively by `recalculate_tutor_rating_stats()`.
- **`public.tutor_reviews`**: Enforces one review per engagement (`engagement_id UNIQUE`), `stars BETWEEN 1 AND 5`, `char_length(btrim(comment)) <= 1000`, `edit_deadline_at` (`created_at + interval '7 days'`), `is_edited`, `is_revoked`, and `revoked_at`, with base-table `SELECT` RLS restricted to the owning Learner and Admin.
- **Triggers & recalculation**: `trg_sync_messaging_and_rating_on_engagement_change` sets `is_revoked = true, revoked_at = now()` on engagement cancellation and invokes `recalculate_tutor_rating_stats()` to update `rating_avg`, `rating_count`, and `is_featured_tutor` atomically.
- **Security-barrier views & masking helper**: **Migration `#29`** (`20261217120000_preserve_reviewer_role_prefix_masking.sql`) replaces `public.mask_reviewer_display_name(text)` at the source-of-truth view `public.public_tutor_reviews` (synchronized 1:1 with `mask_reviewer_display_name` in `src/backend/services/reviews.py`) so recognized role prefixes (`Phụ huynh`, `Học viên`, `Học sinh`, `Người học`) remain readable with normalized casing while masking personal name tokens (`"phụ huynh Gia Huy"` → `"Phụ huynh G*** H***"`, `"Nguyễn Minh Anh"` → `"Nguyễn M*** A***"`, `"Học Văn An"` → `"Học V*** A***"`, `"Lê Hoàng"` → `"Lê H***"`). Security-barrier view `public.public_tutor_reviews` filters `is_revoked = false` and exposes only masked names, `stars`, `comment`, timestamps, and `is_edited` (hiding `learner_id` and `engagement_id`). `public.public_tutors` preserves all 23 prior columns and appends `rating_avg`, `rating_count`, and `is_featured_tutor`.
- **RPCs, REST API & UI Integration**: Locking `SECURITY DEFINER` RPCs `public.submit_tutor_review(p_engagement_id, p_stars, p_comment)` and `public.update_tutor_review(p_review_id, p_stars, p_comment)`; REST endpoints `GET/POST /api/reviews/engagements/{engagement_id}` and `PATCH /api/reviews/{review_id}` paired with `/bookings/[engagementId]/review`, contextual Learner shortcuts on `/bookings`, in-app-only Tutor Notification Bell alerts (`tutor_review_submitted`, `tutor_review_updated`), Featured-first ordering on `GET /api/tutors` (`★ Gia sư tiêu biểu`), and live Google Maps–style public ratings (`/tutors` and `/tutors/[id]` positioned directly beneath **Đăng ký học với gia sư này**, featuring large average score, 5-star breakdown bars `5★..1★`, **`★ Gia sư nổi bật`** pill, `Mới nhất / Cao nhất / Thấp nhất` sort controls, full-width masked Learner reviews, and removal of the right-hand `"Thông tin xác minh & quyền riêng tư"` summary box).

---

## Prototype and review evidence
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

Open [prototype-rating-and-review.html](prototype-rating-and-review.html) to test star selection, validation, 7-day editing, 7-day lock, cancellation revocation, 30-day expiry, and public profile display with masked names. Screenshots were captured via [capture-rating-and-review.cjs](../src/frontend/scripts/capture-rating-and-review.cjs) with zero horizontal overflow at `1440 px` and `390 px`:

### Submitting and editing a review
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

![Eligible submit within 30 days](../images/rating-and-review/01-eligible-submit-desktop.png)

![Validation missing star](../images/rating-and-review/02-validation-missing-star-desktop.png)

![Submitted editable within 7 days](../images/rating-and-review/03-submitted-editable-7days-desktop.png)

![Editing review within 7 days](../images/rating-and-review/04-editing-review-desktop.png)

### Lock, cancellation revocation, expiry, and public profile display
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

![Locked after 7 days](../images/rating-and-review/05-locked-after-7days-desktop.png)

![Revoked on class cancellation](../images/rating-and-review/06-revoked-cancelled-desktop.png)

![Expired after 30 days](../images/rating-and-review/07-expired-30days-desktop.png)

![Public tutor profile with Featured badge and masked learner names](../images/rating-and-review/08-public-profile-featured-desktop.png)

### Mobile responsive views (390 px)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

![Submit review mobile 390px](../images/rating-and-review/09-submit-mobile.png)

![Public profile mobile 390px](../images/rating-and-review/10-public-profile-mobile.png)
