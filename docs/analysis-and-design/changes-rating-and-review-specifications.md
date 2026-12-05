# PA4 Addition Record: UC-23 Verified Rating and Review Specification and Prototype

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

**Recorded:** 05/12/2026. **Classification:** Addition of a standalone detailed specification, interactive prototype, and visual evidence for PA4 compared against the [PA3 submission baseline](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md).

`Submission/PA3-Group10_WINRAR/use_cases/` contained no standalone `UC-23` specification file, HTML prototype, or screenshot directory. In the submitted PA3 [Use-Case Model](../../Submission/PA3-Group10_WINRAR/use_cases/use_case_model.md), `UC-23` appeared only as a summary inventory row (`Submit Rating & Review`, postcondition `Recalculate Score`) and §5.4 permitted reviews after trial or regular lessons without submission windows, edit lock rules, name masking, or cancellation revocation. This record documents the addition of the standalone `UC-23` specification, prototype, and visual evidence in PA4, aligned with the revised PA4 [Use-Case Model](use_case_model.md).

## Added Artifacts

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

| Artifact | Content |
| --- | --- |
| [UC-23 specification](rating_and_review_specifications.md) | Scope, preconditions, 30-day submission / 7-day edit / cancellation revocation rules, Featured Tutor threshold, Learner name masking, basic and alternate flows (`23-A1`–`23-A6`), and proposed schema/RPC contract. |
| [Interactive rating and review prototype](prototype-rating-and-review.html) | Interactive UI state preview covering star/comment submission, validation, 7-day editing, post-7-day lock, cancellation revocation, 30-day expiry, and public profile display with masked names using sample fixtures. |
| [Screenshot evidence](../images/rating-and-review/) and [capture script](../../src/frontend/scripts/capture-rating-and-review.cjs) | 10 PNG screenshots covering eligible submission, missing-star validation, 7-day editable state, editing flow, 7-day lock, cancellation revocation, 30-day expiry, public profile **Gia sư nổi bật** display with masked names, and `390 px` mobile views. |

## Specification Coverage

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Open rating eligibility (**Đánh giá gia sư**) strictly upon official class assignment (`assigned`) and enforce a **30-day submission window** from `assigned_at` (blocked before assignment and after 30 days).
- Require a mandatory **1-to-5 star** rating with an optional written comment up to `1,000` characters, and allow the owning Learner to edit within **7 days** of submission before permanently locking the review (`23-A5`).
- Immediately revoke submission/edit privileges if the class is `cancelled` (`23-A3`), exclude revoked reviews from public display and reputation averages, and recalculate scores and badges atomically.
- Award **Gia sư nổi bật (`Featured Tutor`)** when a verified Tutor has `>= 1` active review and an average rating `>= 4.00` stars (removing the badge if recalculation drops the score below `4.00`).
- Partially mask public Learner display names (`public.mask_reviewer_display_name`) on public Tutor profiles (`UC-13`), prevent Tutor self-rating (`23-A6`), and document the proposed `public.tutor_reviews`, `public.public_tutor_reviews`, triggers, and `submit_tutor_review` / `update_tutor_review` RPC contract.

## Verification and Scope

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Programmatic captures verified all 10 prototype states with zero horizontal overflow at `1440 px` and `390 px` using local fixture data. In PA4, `UC-23` is delivered strictly as a **specification and interactive prototype addition**; database migrations, backend review RPCs, and live review-submission UI are deferred beyond PA4 (public Tutor profiles currently display `"Chưa có đánh giá xác thực"`). During final PA4 packaging, this addition record is consolidated into the single submission `Changes.md`.
