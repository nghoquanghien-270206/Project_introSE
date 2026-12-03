# PA4 — UC-23 / RATE-01: Verified Rating, Review & Featured Tutor

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

**Sources:** [Use-Case Model UC-23](use_case_model.md), [UC-13 Public Tutor Profile & Existing Reviews](tuition_request_search_specifications.md), and [Shared UI/UX standards](shared-ui-ux-guidelines.md).

---

## Scope, preconditions, and business rules

After a class is officially assigned (`class_engagements.status = 'assigned'`), the owning Learner can submit a 1-to-5 star rating and written review of the Tutor. The feature enforces strict time windows, cancellation revocation, reputation recalculation (`Featured Tutor` at `>= 4.00` stars), and privacy masking of the Learner's name on public Tutor profiles.

| Item | Requirement |
| --- | --- |
| Primary actor | Learner (owner of the `assigned` engagement); System recalculates Tutor reputation & badge; Public/Visitor views anonymized reviews via `UC-13`. |
| Opening window (**30 days**) | Rating opens immediately once the class transitions to `assigned` (`assigned_at`) and remains open to submit for **30 days** (`now() <= assigned_at + interval '30 days'`). |
| Cancellation revocation | If the engagement is **cancelled** (`status = 'cancelled'`), the Learner's **rating and editing privileges are immediately revoked** (`is_revoked = true`), preventing new submissions/edits and removing revoked entries from public reputation scores. |
| Format & 7-day edit rule | Standard **1-to-5 star rating** (mandatory) + **written comment** (optional, up to `1,000` characters). Once submitted (`created_at`), the Learner may **edit the review within 7 days** (`now() <= created_at + interval '7 days'`), after which the review is permanently locked. |
| **Featured Tutor** threshold | A verified Tutor receives the **Gia sư nổi bật (`Featured Tutor`)** badge (`is_featured_tutor = true`) when `rating_count >= 1` and average score **`rating_avg >= 4.00`**. Dropping below `4.00` (via edit or revocation) automatically removes the badge. |
| Learner name masking | Public profiles and `public.public_tutor_reviews` **partially mask the Learner's display name** (e.g., `"Nguyễn Minh Anh"` → `"Nguyễn M*** A***"`, `"Lê Hoàng"` → `"Lê H***"`), never exposing full names, `learner_id`, phone numbers, or addresses. |

---

## Basic flow

1. Within **30 days** of successful class assignment (`assigned_at`), the Learner opens **Đánh giá gia sư** from the assigned class view.
2. TutorBridge verifies authentication, Learner ownership, non-cancelled `assigned` status, the 30-day submission window, and whether a review already exists for that engagement.
3. The Learner selects a rating from **1 to 5 stars**, optionally writes a review comment (up to `1,000` characters), and sees a live notice explaining that their name will be partially masked publicly.
4. The Learner clicks **Gửi đánh giá**.
5. Backend RPC `public.submit_tutor_review` validates inputs, inserts one row into `public.tutor_reviews` with `edit_deadline_at = now() + interval '7 days'`, and triggers `recalculate_tutor_rating_stats` to update `tutor_profiles.rating_avg`, `rating_count`, and `is_featured_tutor` (`>= 4.00`).
6. Public Tutor discovery (`public.public_tutors`) and public profile reviews (`public.public_tutor_reviews`) immediately reflect the updated score, **Gia sư nổi bật** badge (if `>= 4.00`), and masked Learner name (`mask_reviewer_display_name`).
7. Within **7 days** of submission, the Learner may reopen the review and click **Chỉnh sửa đánh giá** (`public.update_tutor_review`) to update the stars or comment; TutorBridge flags `is_edited = true` and recalculates Tutor stats.

---

## Alternative and exception flows

- **23-A1 · Missing star rating or over-length comment.** Highlight the missing star group with an inline error and accessible summary (`Vui lòng chọn số sao đánh giá`), retaining any entered comment text for retry.
- **23-A2 · Review window not open yet (`awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`).** Block review submission until the class has completed assignment (`status = 'assigned'`).
- **23-A3 · Class cancelled (`status = 'cancelled'`).** Trigger `trg_sync_messaging_and_rating_on_engagement_change` sets `is_revoked = true, revoked_at = now()` on any existing review and recalculates Tutor scores; both `submit_tutor_review` and `update_tutor_review` reject cancelled engagements (`Rating privilege is revoked for cancelled classes`).
- **23-A4 · 30-day submission window expired.** If `now() > assigned_at + interval '30 days'` and no review was submitted, block new submission and display **Đã quá thời hạn 30 ngày kể từ ngày nhận lớp thành công**.
- **23-A5 · 7-day edit window expired.** Once `now() > edit_deadline_at`, hide edit controls and reject `update_tutor_review` (`The 7-day edit window has expired`), preserving the locked review read-only.
- **23-A6 · Unauthorized caller or Tutor self-rating.** RLS and RPC ownership checks require `auth.uid() = ce.learner_id` and `learner_id <> tutor_id`, blocking Tutors from rating themselves or unrelated accounts from posting reviews.

---

## Proposed data model & API contract

*(Database migrations and backend routes are not included in this documentation/prototype PR and will be synchronized in the implementation branch.)*

- **`tutor_profiles` extensions (proposed)**: `rating_avg numeric(3,2)`, `rating_count integer`, and `is_featured_tutor boolean` (true iff `rating_count >= 1 AND rating_avg >= 4.00`).
- **`tutor_reviews` (proposed)**: Enforces one review per engagement (`engagement_id UNIQUE`), `stars BETWEEN 1 AND 5`, `char_length(btrim(comment)) <= 1000`, `edit_deadline_at` (`created_at + 7 days`), `is_revoked`, and `revoked_at`.
- **Public review projection & name masking (proposed)**: Security-barrier view `public_tutor_reviews` filters `is_revoked = false` and masks Learner names (`"Nguyễn Minh Anh"` → `"Nguyễn M*** A***"`), without exposing `learner_id` or `engagement_id`.
- **Proposed RPCs**: `submit_tutor_review(p_engagement_id, p_stars, p_comment)` (validates `assigned` and `now() <= assigned_at + 30 days`) and `update_tutor_review(p_review_id, p_stars, p_comment)` (validates `not is_revoked` and `now() <= edit_deadline_at`).

---

## Prototype and review evidence

Open [prototype-rating-and-review.html](prototype-rating-and-review.html) to test star selection, validation, 7-day editing, 7-day lock, cancellation revocation, 30-day expiry, and public profile display with masked names. Screenshots were captured via [rating-and-review-capture-and-check.cjs](rating-and-review-capture-and-check.cjs) with zero horizontal overflow at `1440 px` and `390 px`:

### Submitting and editing a review

![Eligible submit within 30 days](../images/rating-and-review/01-eligible-submit-desktop.png)

![Validation missing star](../images/rating-and-review/02-validation-missing-star-desktop.png)

![Submitted editable within 7 days](../images/rating-and-review/03-submitted-editable-7days-desktop.png)

![Editing review within 7 days](../images/rating-and-review/04-editing-review-desktop.png)

### Lock, cancellation revocation, expiry, and public profile display

![Locked after 7 days](../images/rating-and-review/05-locked-after-7days-desktop.png)

![Revoked on class cancellation](../images/rating-and-review/06-revoked-cancelled-desktop.png)

![Expired after 30 days](../images/rating-and-review/07-expired-30days-desktop.png)

![Public tutor profile with Featured badge and masked learner names](../images/rating-and-review/08-public-profile-featured-desktop.png)

### Mobile responsive views (390 px)

![Submit review mobile 390px](../images/rating-and-review/09-submit-mobile.png)

![Public profile mobile 390px](../images/rating-and-review/10-public-profile-mobile.png)
