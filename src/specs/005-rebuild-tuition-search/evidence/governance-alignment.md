# Shared Governance Alignment Proposal (T065)
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Team Scrum Review (pending) | **Editor:** Ức Nguyễn Anh Võ

**Date:** 2026-11-29 | **Status:** Proposal only — NOT ratified; Constitution `.specify/memory/constitution.md` has NOT been modified.

## Context & Observed Discrepancies

During specification and implementation of `005-rebuild-tuition-search` (UC-12 through UC-16), Anh Võ confirmed two product scope decisions (2026-11-28) aligned with `docs/requirements/vision_document.md` and `docs/analysis-and-design/tuition_request_search_specifications.md`:

| Topic | Constitution v1.0.0 Wording (2026-11-06) | Confirmed Product Baseline (Vision / UC-14..16 / D1) | Proposed Amendment Summary |
| --- | --- | --- | --- |
| Minimum weekly regular-learning days | Principle II & V: *"requiring a minimum of 2 free days and specific hours"* | **1 to 7 distinct weekdays** with at least 1 valid `HH:mm` range (`FR-018`, `D1`), allowing 1-day/week classes while keeping schedule validation intact. | Update Principle II & V minimum from *"2 free days"* to *"at least 1 distinct weekday and valid time window(s)"*. |
| Learner trial-slot collection & in-app trial booking | Principle II & V: *"confirm trial lesson dates selected by tutors"*, *"select a slot and schedule the trial lesson date, after which the platform notifies the learner/parent to confirm the trial schedule"*, state progression *"Availability Posted -> Tutor Slot Selected -> Learner Confirmed..."* | **No trial availability or trial-slot picker** on Tuition Request creation (`FR-031a`). Requests collect official regular-learning preferences only; the Tutor privately contacts the Learner to agree the trial date (aligned with Vision §5.1.3–5.1.5). | Update Principle II & V to state that Tuition Request availability describes official recurring learning preferences, and trial scheduling/coordination happens post-selection without in-app Learner trial-slot submission. |

## Scope Boundaries (Unchanged Principles)

This proposal does **NOT** alter:
- Principle I (4-tier decoupling, caller JWT/RLS, no direct browser DB/AI writes)
- Principle III (credential isolation, obscured private contact/address until commission conditions fulfilled)
- Principle IV (30% prepaid / 35% postpaid commission rates, 4-week tuition formula, 30-day insurance refund formula, single trial lesson policy)
- Principle VI (bounded AI usage) or Principle VII (PR/review/DoD gates).

## Required Ratification Path

Per `.specify/memory/constitution.md` Governance §2:
1. Propose this diff in a formal Pull Request modifying `.specify/memory/constitution.md`.
2. Discuss during team Scrum session and record majority vote (>= 3 of 4 team members; PM Nguyễn Thúy Hiền breaks ties).
3. Increment `CONSTITUTION_VERSION` (e.g., `1.0.0` -> `1.1.0`), update `LAST_AMENDED_DATE`, and record rationale in the Sync Impact Report.
