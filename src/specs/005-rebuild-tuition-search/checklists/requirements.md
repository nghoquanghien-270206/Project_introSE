# Specification Quality Checklist: Rebuild Tuition Request & Tutor Search
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

**Purpose**: Validate requirement quality before planning, not implementation completeness.
**Created**: 2026-11-28
**Feature**: [spec.md](../spec.md)
**Review context**: [current-contracts-and-gaps.md](../current-contracts-and-gaps.md)
**Review Ownership**: The Specify agent performed the initial source/quality check; peer review remains pending. A checked item means requirements quality was inspected, not that a feature was implemented or tests passed.

## Content Quality
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

- [x] CHK001 No implementation design (languages, frameworks, endpoint recipes) in the business specification. The user-requested factual API inventory is isolated in the context document; no plan or implementation is generated.
- [x] CHK002 Focused on user value and business needs: seven actor journeys identify why the behavior matters and its independent test.
- [x] CHK003 Written for non-technical stakeholders; user-facing stages/status meanings are explained without relying on internal enum names.
- [x] CHK004 All mandatory template sections completed in order: User Scenarios & Testing, Requirements, Success Criteria, Assumptions.

## Requirement Completeness
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

- [x] CHK005 No unresolved clarification markers remain. D1 is resolved: Anh Võ confirmed a one-day minimum for regular-learning preferences on 2026-11-28.
- [x] CHK006 Requirements are testable and unambiguous. FR-018 accepts otherwise valid one-day fixed/flexible schedules, rejects empty schedules and preserves capacity checks.
- [x] CHK007 Success criteria are measurable: seven journey suites, layout anchor/viewport checks, bounded discovery/page targets, privacy and persistence/concurrency outcomes.
- [x] CHK008 Success criteria are technology-agnostic; observed endpoint/schema details are in the separate context inventory.
- [x] CHK009 Acceptance scenarios are defined for each primary flow and link to its scope/actor; the unresolved policy case is explicitly conditional rather than guessed.
- [x] CHK010 Edge cases cover validation, duplicate/unknown writes, permissions, account switching, stale location, legacy records, missing sources and overloaded closed outcomes.
- [x] CHK011 Scope is bounded to UC-12 through UC-16 and their named subflows; external calendar/financial/verification/review-write actions are excluded explicitly.
- [x] CHK012 Dependencies and assumptions are identified, including the full-scope gaps G01-G10. Missing baseline capabilities have not silently narrowed the target.

## Feature Readiness
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

- [x] CHK013 All functional requirements have unambiguous acceptance criteria. US4 scenario 4 now specifies one-day, empty and same-day multiple-window outcomes.
- [x] CHK014 Scenarios cover search/profile, request/draft, fixed/flexible scheduling, public board/application, owner queue and private Tutor history.
- [x] CHK015 Requirements align with the measurable outcomes in SC-001 through SC-008. This checks the specification's coverage, not whether the current implementation achieves them.
- [x] CHK016 No implementation prescription leaks into the specification; it does not select new storage designs, endpoint additions, schema migrations or a coding sequence.

## Coverage Review
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

| Acceptance scope | Requirement coverage | Outcome coverage |
| --- | --- | --- |
| US1 - Search | FR-002-005, FR-007-010, FR-012 | SC-001-003 |
| US2 - Public Tutor profile | FR-005/006, FR-011/012, FR-024 | SC-001/002/008 |
| US3 - Request, draft, review, publication | FR-013/014, FR-019-021, FR-024-026, FR-036-040 | SC-001/002/004/007 |
| US4 - Schedule and tuition | FR-014, FR-017/018/020/021, FR-031/031a | SC-001/002/007 |
| US5 - Board and application | FR-006/007, FR-022-027, FR-036-040 | SC-001/002/004/008 |
| US6 - Candidate queue | FR-025/026, FR-029-033, FR-035-040 | SC-001/004/008 |
| US7 - My Applications and withdrawal | FR-024-028, FR-031-034, FR-036-040 | SC-001/004/008 |

## Notes
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

- Scope clarification, 2026-11-28: retain official fixed/flexible learning preferences; remove trial availability and in-app trial booking. The Tutor and Learner arrange the trial date privately. D1 is also resolved by Anh Võ: one distinct weekday is sufficient; no trial pricing/contact policy or messaging implementation is introduced.
- Validation after clarification: **16 of 16 quality criteria satisfied.** There are 41 functional requirements, including FR-031a, and no unresolved requirement markers. This is a specification quality check, not peer approval or implementation evidence.
- Skill pre/post hooks: `.specify/extensions.yml` does not exist in this checkout, so no before/after hooks were dispatched.
- The composed `spec-template` was resolved successfully using the project resolver before writing the new specification. The existing directories end at `004`, so the sequential feature directory is `005-rebuild-tuition-search`; no duplicate second feature was created.
- **Next phase:** Plan, when requested. Carry G01-G10 into research/contracts, including shared-source agreements and reconciliation of the old constitution wording. No Plan or Tasks artifact is created here; peer review remains pending.
- No source code, migration, test implementation, `003` artifact, constitution or shared UI file was edited. No live-data, performance, UI-render or test-completion result is asserted by this checklist.
