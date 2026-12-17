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
| **PA5-TUT-02** | `UC-09`, `UC-10` | Authoritative `UC-10` field-publication table treated only `formats` and `areas` as immediate on save while all seven teaching fields (`gender`, `subjects`, `levels`, `experience`, `introduction`, `methods`, `strengths`) plus credentials required Administrator review and comparison. | Partitioned `UC-10` into a two-tier flexible boundary: public visibility, formats, 17-district HCMC areas, gender, subjects, levels, multi-entry teaching experience, bio, methods and strengths apply immediately on valid save, while only `3:4` tutor card portrait (`proposed_tutor_avatar_url`), private declared CCCD full name (`proposed_declared_full_name`), applicant group, institution, academic/degree details and verification credentials submit a `moderated_only` pending revision reviewed via `UC-09` without overwriting newer immediate saves (legacy full-teaching revisions remain safely displayable during transition). | Gives verified Tutors agility to maintain teaching copy while keeping identity, portrait, academic standing and documents strictly Admin-moderated. |
| **PA5-TUT-03** | `UC-10` | Tutor self-profile view lacked full identity, private CCCD, education and credential visibility; editing forced rigid single-entry experience, omitted `Quận 12` and several HCMC districts, lacked inline per-field approval indicators, and displayed Auth account identity only. | Replaced with a 5-card self-profile workspace paired with a left identity rail (`3:4` portrait, read-only Auth name, immutable `tutor_code`, verified & visibility badges, private CCCD name, phone, email, verified timestamp), a single banner **Chỉnh sửa hồ sơ** entry point, `Công khai` vs `Riêng tư · Không công khai` markers, zero contact-admin copy, a 3-step editor with inline field-level tier notes, 17 HCMC district presets, removable custom subject chips, and `1–5` multi-entry teaching experience milestones dual-synced to legacy summary columns (`approved_has_experience`, workplace, period, summary). | Aligns the Tutor self-profile with public profile fidelity, eliminates multi-button/top-summary clutter, and keeps public discovery, AI CV, AI Search and bookings compatible with zero schema break. |
| **PA5-TUT-04** | `UC-07.1`, `UC-09`, `UC-10` | `UC-10` lacked direct editing of uploaded identity/academic documents or inline image preview inside the profile workspace, and recognized 10 credential categories without a dedicated teaching-proof category. | Added owner-scoped short-lived signed-URL **Xem** modal previews on compact private rows in **Hồ sơ gia sư** View Mode Card 5 and inline image thumbnails (`image/jpeg`, `image/png`) + explicit PDF document tiles in Step 2, confirmed pending-attachment `deactivate` controls, the `teaching_proof` credential category alongside existing categories, and `SECURITY DEFINER` server-enforced `moderated_only` / experience validation on `save_tutor_profile_changes`. | Lets verified Tutors inspect their stored CCCD, student card, degrees and teaching proof directly while editing without exposing CCCD thumbnails on the main overview card, preserving strict private storage and least-privilege DB controls (`NFR-10`). |

## Current PA5 presentation
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Step status and portrait instructions depended on the visual layout. Registration exposes the current step to assistive technology and names the portrait picker. Step transitions respect reduced motion. Featured links display the complete 3:4 portrait with rounded corners.

A previous account response could outlive the view. Changing accounts clears verification details and ignores late responses. A profile refresh alone does not restart verification. Thử lại requests the status again.

The blue top edge previously suggested an action or state. The tutor identity card and profile editor now use the same 1 px neutral border as neighboring cards. Keep blue for links, actions and focus. Verification status stays visible in the badge.
