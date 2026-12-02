# Specification Quality Checklist: Tuition Request, Tutor Search & Class Applications

**Purpose**: Validate specification completeness and quality before proceeding to planning  
**Created**: 2026-11-29  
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

- **Clarification Status (`2026-12-02` Scope Finalized)**: `0` `[NEEDS CLARIFICATION]` markers remain in [spec.md](../spec.md). Confirmed billing & application rules keep per-session creation (`Học phí/buổi`, `Q1: B` uniform duration, `Q2: B` 4-week estimate, `Q3: A` strict unit preservation without silent conversion) and Anh Võ's `F6` rule: Tutor application `proposed_rate_unit` MUST match the target class's stored unit (`'hour'` for legacy `'hour'` classes, `'session'` for `'session'` classes). Per the **2026-12-02 finalized decision** (superseding `F1`), filtering/sorting by Tutor pricing is **dropped** from `UC-12`/`UC-13` and rate/duration fields are **not** restored into `public.public_tutors` (aligned with `20261130100000`).
- **Pending Owner Deliverables (Not Completed)**:
  - **Constitution Sync (Separate PR)**: Conflict with `constitution.md` (`v1.0.0`, Principles II & V) requires a separate PR reviewed per team governance (`>= 3/4` vote).
  - **DB Hardening, Preview & Test Protocol (Hiển)**: Awaits Hiển's separate additive migration PR (checking `publish_tuition_request` fallback + column default `'session'`, uniform `fixed` duration, and `F6` rate-unit parity while preserving historical `'hour'` data), preview FE/BE URLs at PR #84 `HEAD`, and agreed test accounts (1 email-verified Learner + 2 verified Tutors; `[TEST-PR84]` prefix).
