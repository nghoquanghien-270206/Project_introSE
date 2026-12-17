# Tuition: Supporting Offline Automated Execution Record (PA5-07)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Execution date: **12 December 2026, ~17:49–17:52 (UTC+7)**.

Source baseline: pre-finalization PA5 local workspace snapshot (reconciled subsequently on live staging through Migration `#27` in `docs/test/UC-14_UC-15_UC-16_test_cases.md`).

**Result: 127 automated checks passed, 0 failed, 0 skipped.** This is the assertion count reported by the test runners, **not** 127 independent end-to-end (E2E) scenarios. No live Supabase E2E execution was performed in this offline run; live acceptance criteria (`T009`, `T049`, `T050`) are verified separately in the PA5-07 live staging test report (`docs/test/UC-14_UC-15_UC-16_test_cases.md`).

## 1. Scope and Data Isolation
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Existing automated suites were executed without modifying application code or test assertions. Backend API tests used `httpx.MockTransport`; frontend suites used Node/Vitest and `jsdom`; SQL/RLS suites ran inside an isolated local `PGlite` database. The backend process pointed Supabase to an unserved loopback address, supplied dummy public keys, removed privileged keys from the environment, and disabled email and background workers. No real user login, shared Supabase writes, or screenshots were performed.

Runtime environment: Windows, Python `3.13.14`, Vitest `5.1.2`, PGlite `0.6.1`, using dependencies already installed in the repository.

## 2. Executed Suites and Results
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

| Test Group | Result | Primary Scope |
| --- | --- | --- |
| Backend Tuition | 29/29 pass | Request publication/closure, public projections, apply/withdraw, Admin-only candidate selection and reserve retention |
| Frontend domain unit | 13/13 pass | Validation rules, four-week tuition estimate, schedule checks, fee units, D4 address composition, Vietnamese status labels |
| Frontend Tuition components | 53/53 pass | Request wizard, Class Board, Candidate Queue (incl. 10s polling & modal pause), and My Applications |
| Frontend public tutor search | 6/6 pass | Multi-criteria public tutor filtering and public tutor profile display |
| SQL hardening, Admin & X2 RLS | 25/25 pass | Schedule/unit DB rules, Admin-only selection, role boundaries; X2 replay through Migration `#25` |
| SQL engagement handoff | 1/1 pass | Migration `#17` suite: candidate selection creates one atomic engagement; repeat calls create zero duplicates |

Each SQL suite replays a specific migration range: hardening verifies Migration `#13`, Admin selection verifies through Migration `#15`, engagement handoff verifies through Migration `#17`, and X2 verifies the ordered chain through Migration `#25`. Offline PGlite passes do **not** establish hosted server migration parity (confirmed separately in PA5-07 `X6-01`).

<!-- pagebreak -->

## 3. Observations and Unverified Boundaries
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Zero test failures occurred across all offline runs. Backend mock runs emit warnings about missing privileged notification configuration because privileged keys were intentionally unset; real notification persistence and email delivery were not exercised here. `jsdom` reports unimplemented cross-document navigation; passing component tests do not certify real browser navigation.

Legacy browser script `verify-tuition-m1-m3.mjs` still simulates Learner-side candidate selection and outdated form steps; it was intentionally not run and must not be cited as passing the current Admin-selection contract. Production builds, browser audits, payments, schedule reporting, and insurance were outside this offline check.

| Live Acceptance Item | Status in Offline Run | Separate Live Verification |
| --- | --- | --- |
| `T009` | Not verified offline | Verified live via PA5-07 `X6-01` / `X6-06` (deployment owner confirmed staging parity through DB Migration `#27`) |
| `T049` | Not verified offline | Verified live on staging in PA5-07 `TC-UC14-01/12`, `TC-UC15-05`, `TC-UC16-04/06..10` |
| `T050` | Not verified offline | Verified via `pa5-ui-execution.md`, Vitest (`PublicTutorSearch.test.tsx`, `HomePage.test.tsx`), and live staging `X6-02`/`X6-07` |

## 4. Handoff to PA5-07
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

This log is supporting automated evidence for `SCRUM-6 / PA5-07` (`E3`/`X6`), not a separate PA4 E2E deliverable. Automated checks are never converted into Pass rows for manual browser test cases. The earlier duplicate manual checklist (`docs/test/tuition_e2e_manual_pa4.md`) was removed per the 12/12/2026 task alignment while preserving all acceptance requirements in the consolidated PA5-07 test report (`docs/test/UC-14_UC-15_UC-16_test_cases.md`).

## 5. Logs and Reproduction Commands
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Raw logs are archived locally under `outputs/pa4-tuition-check-20261212` (`backend.log`, `frontend-unit.log`, `frontend-components.log`, `frontend-search.log`, `database.log`, `database-engagement.log`).

- **Backend:** From `src/`, run `python -m unittest` on `backend/tests/test_tuition_requests.py`, `test_classes_and_apply.py`, `test_tutor_applications.py`, and `test_candidate_selection.py` using the backend virtualenv and isolated offline environment described above.
- **Frontend:** From `src/frontend/`, run `npm run test:unit` and Vitest on `RequestWizard.test.tsx`, `CandidateQueue.test.tsx`, `ClassBoard.test.tsx`, `MyApplications.test.tsx`, and `PublicTutorSearch.test.tsx`.
- **Database:** From repository root with `NODE_PATH` pointing to `src/frontend/node_modules`, run `node --test` on `tuition_db_rules_hardening.test.mjs`, `tuition_admin_selection.test.mjs`, `rls_x2_audit.test.mjs`, and `pa5_migration_17.test.mjs` under `src/supabase/tests/`.
