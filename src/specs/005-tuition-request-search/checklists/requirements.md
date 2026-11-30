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

- **Clarification Status**: `0` `[NEEDS CLARIFICATION]` markers remain in [spec.md](../spec.md). Confirmed billing & application rules include per-session creation (`Học phí/buổi`, `Q1: B` uniform duration, `Q2: B` 4-week estimate & direct filter, `Q3: A` strict unit preservation without silent conversion) and Anh Võ's `F6` rule: Tutor application `proposed_rate_unit` MUST match the target class's stored unit (`'hour'` for legacy `'hour'` classes, `'session'` for `'session'` classes), without silent conversion or automatic closure of legacy `'hour'` classes.
- **Unresolved Constitution Conflict (Global Gate)**: A conflict between `constitution.md` (v1.0.0, Principles II & V requiring `>= 2` free days and in-system trial slot booking) and this Tuition scope (official `fixed`/`flexible` schedules `>= 1` day/week, private trial coordination) remains **UNRESOLVED**; formal team alignment via `constitution.md` amendment is still required prior to implementation.
- **Pending Cross-Module Confirmations (`F1` Kept, `Gender` & PR #68)**: Public `approved_gender` awaits Nhân's confirmation & PR #68 merge (`20261129100000`). On `F1`, Anh Võ **confirmed keeping** `Học phí/buổi` accompanied by `Thời lượng/buổi` for Tutor Search/Profile (`UC-12`/`UC-13`, NOT adopting unmerged `origin/docs/pa4-tutor-spec-remove-rate-gencv` rate removal and never converting `hourly_rate_vnd`), **awaiting cross-module contract confirmation** from Nhân & database owners.
