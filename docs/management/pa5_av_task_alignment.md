# PA5 task alignment — Anh Võ
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Source: the latest two Jira screenshots supplied by the user on 16/12/2026, replacing the earlier task-list snapshot. Some titles remain truncated; the scope below records the visible work areas, assignees, statuses and deadlines without inventing missing acceptance criteria. This register does not add tasks or change the external board.

**Jira handoff clarification, 16/12/2026:** Anh Võ remains accountable for SCRUM-6, SCRUM-7 and SCRUM-8. Chat sessions and Antigravity are work tools; moving between them does not reassign responsibility. Dates/statuses below are observations from the newly supplied screenshots, not a direct board query or proof of actual work completion. Full issue descriptions/subtasks have not been read. Jira titles `PA5-07/08/09` are not interchangeable with the differently scoped `T5-07/08/09` rows in the project plan; use the `SCRUM-*` key.

**Instructor clarification, recorded 16/12/2026:** In the supplied Discord screenshot dated 12/12/2026, Nhân asks whether PA5 needs a Planning Report or only a Sprint Review Report. Thầy Tuấn replies: “như yêu cầu trong PA5 thì ko cần các report nữa nhé em”. Planning and Sprint Review reports are therefore removed from this chat's active PA5 deliverables. The earlier board screenshots are superseded on this point.

| Existing board item | Due date (UTC+7) | Scope and local output | Responsibility in this chat |
| --- | --- | --- | --- |
| SCRUM-6 / PA5-07 | 16/12/2026 | Test focus UCs `UC-14`–`UC-16` (`35` TCs, Direct Registration `#24` accept/decline, Reapply `#25`, Paginated Board `#26`, pause/reopen) and `X6` staging (`8` TCs); consolidated test report in [UC-14_UC-15_UC-16_test_cases.md](../test/UC-14_UC-15_UC-16_test_cases.md) (referencing `docs/test/test-plan.md`) | **Complete & merged to `main` (`17/12/2026`).** Live staging & automated contract execution completed (**`35/35` focus core E3 Pass + `8/8` X6 Pass = `43/43` Pass, `5` Closed / `0` Open defects**, including `DEF-AV-05` UI fix & select-only primary subject dropdown; `UC-12`/`UC-13` covered by UI execution & Vitest). The [127-check automated log](../test/tuition_automated_execution_2026-12-12.md) supplements but never replaces live E3/X6 execution |
| SCRUM-7 / PA5-08 | 16/12/2026 | B4, C2, D2, Tuition Specifications, Proposal, Vision, and **Use-Case Model** synchronization; [change record](../analysis-and-design/architecture/changes-architecture-b4-c2-d2-pa5.md) | Reconciled against frozen PA5 `main` (`29` SQL migrations, `33` base tables, `5` public views [`4` security-barrier + `1` security-invoker], `3` buckets, `17` routers, `95` endpoints, `28` notification templates [`24` dual-channel + `4` In-App-only], `24` BE [`200`] / `28` Vitest [`275`] + `5` `.mts` [`32`] / `18` PGlite suites), including `tuition_request_search_specifications.md` (`24/24` section headers + `PA5-TUI-18`), `use_case_model.md` (`PA5-UC-08`), `vision_document.md` (`PA5-VIS-08`), and `project-proposal.md`. Peer review pending |
| SCRUM-8 / PA5-09 | 17/12/2026 | 15-minute live demo, staging data and team rehearsal; [demo plan](../demo/pa5_live_demo_plan.md) | Prepare the script and data/readiness checklist here; actual staging setup/rehearsal requires the identified environment and participants |

## Latest team board snapshot
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Status labels are transcribed as shown. Rows with a truncated title describe only its visible portion.

| Assignee | Jira item | Visible scope | Status in screenshot | Due date |
| --- | --- | --- | --- | --- |
| Quang Hiển | SCRUM-2 / PA5-01 | Merge PA5, deploy staging (#23–#24, X5), test UC-01–06/26 and **UC-20** | To Do | 15/12/2026 |
| Quang Hiển | SCRUM-3 / PA5-02 | Architecture B3, C1, §2 C4 Level 3, D1, X1/X2 and Auth Docs | To Do | 16/12/2026 |
| Quang Hiển | SCRUM-12 / PA5-03 | Consolidate ai_usage.md/gitlog.md, export PDFs and package PA5; title ending truncated | To Do | 17/12/2026 |
| Thúy Hiền | SCRUM-4 / PA5-04 | Shared Test Plan; test UC-17–23, UC-25 AI CV (E4), X5 | In Progress | 15/12/2026 |
| Thúy Hiền | SCRUM-5 / PA5-05 | Architecture B1/C4 and finalize Subsystem 4 / UC-23 / further truncated specification scope | To Do | 16/12/2026 |
| Thúy Hiền | SCRUM-13 / PA5-06 | Lead Reflective Report and finalize PA5 management documents | To Do | 17/12/2026 |
| Thúy Hiền | SCRUM-17 / X5 | Email notifications for Booking, Payment and Class Matching | In Progress | 14/12/2026 |
| Anh Võ | SCRUM-6 / PA5-07 | Test UC-12–16 (E3, Direct Registration #24), X6 staging smoke; title ending truncated | To Do | 15/12/2026 |
| Anh Võ | SCRUM-7 / PA5-08 | Architecture B4/C2/D2, Proposal/Vision/Use-Case Model; title ending truncated | To Do | 16/12/2026 |
| Anh Võ | SCRUM-8 / PA5-09 | 15-minute live demo, staging data and four-member rehearsal | To Do | 17/12/2026 |
| Trọng Nhân | SCRUM-9 / PA5-10 | Test UC-07–11, UC-24 AI Chatbot (E5, UX-11), fix discovered bugs | In Progress | 15/12/2026 |
| Trọng Nhân | SCRUM-10 / PA5-11 | Architecture B2/C3 and finalize NFR/Tutor/AI Search/UI Guidelines; title ending truncated | In Progress | 16/12/2026 |
| Trọng Nhân | SCRUM-11 / PA5-12 | Cross-review PA1–PA5 documents/PDF/Mermaid and join rehearsal; title ending truncated | To Do | 17/12/2026 |

### Overlapping scopes to coordinate
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

- **UC-20:** Explicitly named in Hiển's PA5-01 and also included in Hiền's UC-17–23 range in PA5-04. This is a visible overlap, not evidence that either assignment is wrong. Reuse the shared cases/results and confirm which owner finalizes the UC-20 record rather than inventing two independent executions. Nhân's reported fixes dated 15/12 are supporting tester evidence; they do not reassign the Jira task to Nhân or Võ.
- **X5:** Hiền's SCRUM-17 is implementation/provider work; PA5-04 includes testing, and Hiển's PA5-01 includes integration/deployment. Preserve these distinct outputs while sharing delivery evidence.
- **PDF/rehearsal:** Hiển consolidates/exports/packages, Nhân cross-reviews and participates, and Võ coordinates the demo/rehearsal. These are complementary roles; Võ does not take over all packaging or all team documentation.
- **Use-Case Model:** Explicitly within Võ's latest PA5-08 title. The prior handoff omitted it; the handoff is now expanded to include the shared model and corresponding change log.
- **Reflective Report:** Still explicitly present under Hiền's PA5-06 in the new screenshots. Planning/Sprint Review reports are absent from this latest list and remain excluded under the instructor clarification; do not remove Reflective Report by analogy.

## Jira progress and handoff
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

1. Check the existing SCRUM-6 output first: case design, actual execution rows, bug/retest records and X6 environment/revision evidence are different completion criteria. Reuse the other session's files; do not create a duplicate suite or assume the task was completed there.
2. Finish the source/document work for SCRUM-7, including the newly explicit Use-Case Model, due 16/12 in the screenshot. Link the resulting files/diff and actual checks when the team updates Jira. Pending independent review or live deployment evidence must remain explicit.
3. Prepare SCRUM-8, due 17/12 in the screenshot. A ready script is one output; approved data readiness and an actual four-member rehearsal are separate outputs. Record the latter only when performed.
4. SCRUM-22 (Review Report PA5) and SCRUM-23 (Planning Report PA5) are outside required scope following the instructor's clarification. Preserve their history and record the team's chosen cancelled/not-required disposition when updating Jira, rather than treating an unperformed report as completed work. This chat has not changed either issue.

Dependencies remain with the owners shown in the team snapshot. In particular, Nhân owns Tutor/AI testing and cross-review, while his additional chat fix report is evidence supplied to the team; formal UC-20 scope is also visible under Hiển/Hiền. These are transcribed assignments, not new delegations or completion claims.

## Reporting scope after the instructor clarification
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

- **Planning Report PA5 / Sprint Review Report PA5:** Not required; do not finalize, export or package them as new PA5 deliverables. The former SCRUM-22 entry is no longer an active assignment in this register. The external task board has not been edited by this chat.
- **Earlier local Review Report draft:** Retained only as local internal working notes (`outputs/pa5-internal-notes/pa5_review_working_notes_20261216.md`), outside the submission-document directory. No additional retrospective or review-sign-off work is created for it.
- **Test Plan, Test Cases, execution records and Bug Report:** Remain with the existing test assignment. The instructor's reply about planning/review reports is not used to erase testing results or requirements.
- **Reflective Report:** A separate Part C deliverable in the current [project plan](project_plan.md#415-sprint-5-planned-tasks). The screenshot does not explicitly discuss that item; retain it unless the actual PA5 requirements or a specific instructor clarification remove it.

## Duplicate removed
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

The separately created `docs/test/tuition_e2e_manual_pa4.md` was removed at the user's request. E3/X6 carryover is part of PA5-07, not a second PA4 E2E assignment. The Spec 003 T009/T049/T050 requirements remain open until their evidence exists; removing the duplicate guide does not waive acceptance requirements or delete test scripts.

Execution is recorded as text in the agreed report/register; screenshots are not an extra requirement for this chat. This chat does not edit the other session's test-case files or mark its browser cases Pass. No external task-board update, message to teammates or hosted data mutation is performed by this alignment.
