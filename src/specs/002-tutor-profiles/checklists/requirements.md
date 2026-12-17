# Specification Quality Checklist: Tutor Onboarding, Academic Verification & Read-Only Schedule

**Purpose**: Validate specification completeness and quality before proceeding to planning  
**Created**: 2026-11-27  
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Validation pass 1 (2026-11-27): Reviewed all sections of `spec.md` against the checklist and TutorBridge Constitution v1.0.0.
  - Verified authoritative UC-10 field-publication split (`formats`, `areas` immediate vs applicant group, subjects, grades, experience, introduction, methods, strengths reviewed; legacy desired hourly tuition deprecated and omitted from `public_tutors`) matches `tutor-profile-academic-verification-and-schedule-specifications.md` and `tutor-application-policy.md`.
  - Verified zero framework/database/SQL/API implementation leakage in requirements and success criteria (implementation details deferred to `/speckit-plan`).
  - Verified scope strictly covers `UC-07`, `UC-07.1`, `UC-08`, `UC-09`, `UC-09.1`, `UC-10`, and `UC-11`, explicitly excluding `AI-02`, payout accounts, Auth/Account editing, Tuition marketplace mutations, and UC-17 reporting/booking workflows.
  - Ready for `/speckit-clarify` (optional) or `/speckit-plan`.
- Validation pass 2 (2026-11-29): Updated `US4`, `FR-003`, `FR-027`, `FR-031`, `Key Entities`, and `SC-002` to make Administrator-approved gender (`male | female | other | prefer_not_to_say | null`) a public, filterable tutor profile attribute while routing post-verification gender edits through the reviewed-field revision workflow and keeping CCCD identity, application phone/email, credentials, and pending revisions strictly private. All 16/16 checklist items remain passing with zero `[NEEDS CLARIFICATION]` markers and zero implementation details leaked.
- Validation pass 3 (2026-12-05): Synchronized `spec.md` with the PA4 authoritative specifications, Use-Case Model, shared UI/UX guidelines, and interactive prototype (`UC-09.2` Administrator Tutor suspension and reinstatement, `UC-22` serious-violation referral boundary, `UC-08` `2g` suspended status view and Tutor route blocking, `UC-09`/`UC-09.1`/`UC-09.2` transactional email delivery to confirmed account email addresses without private credential attachments, `UC-10` optional gender display/edit/comparison parity, `FR-005b` prototype/UI/UX parity, and `SC-008` suspension and email privacy outcomes) on top of the 14 baseline database migrations on `main`. All 16/16 checklist items pass with zero `[NEEDS CLARIFICATION]` markers, zero repo lookup identifiers, and zero implementation leakage.
- Validation pass 4 (2026-12-17): Synchronized `spec.md` with the PA5 flexible two-tier `UC-10` self-profile redesign and review findings (`US4`, `FR-003`, `FR-022`, `FR-024`, `FR-027`, `FR-027b`, `FR-030`, `Edge Cases`, `Key Entities`, and `SC-004`). Clarified immediate Step 1 self-managed fields (`is_public`, teaching formats, 17 HCMC districts, optional gender, subjects with custom tags, grade levels, `1–5` multi-entry teaching experience milestones, bio, methods, strengths) vs single `moderated_only` Step 2 revision (`3:4` portrait, private CCCD name, applicant group, institution, academic details, verification credentials including `teaching_proof`), aligned View Mode Card 5 compact private rows + **Xem** modal preview vs Step 2 inline signed-URL image thumbnails + PDF tiles, and aligned `UC-08`/`UC-09` comparison privacy wording. All 16/16 checklist items pass with zero `[NEEDS CLARIFICATION]` markers, zero repo lookup identifiers, and zero implementation leakage.
