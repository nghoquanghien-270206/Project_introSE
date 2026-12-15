# Changes Log: UI Regression Execution (PA4 -> PA5)
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

---

## 1. Overview
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

The [PA5 execution report](pa5-ui-execution.md) adds repeatable checks for returning to class lists. The PA4 submission has no equivalent UI execution report. The comparison below describes the submitted behavior. The timing comparison in the report uses two local PA5 builds.

---

## 2. Itemized Changes (PA4 -> PA5)
> **Author:** TutorBridge team | **Reviewer:** TutorBridge team | **Editor:** TutorBridge team

| No. | Section / UC | PA4 Baseline | PA5 Synchronized Specification | Rationale |
| :---: | :--- | :--- | :--- | :--- |
| PA5-QA-01 | UC-15, class discovery | Returning to the board loaded the list again. | Measure first-card insertion on reload and Back at two viewport widths. Check that the selected subject survives and refreshed public cards stay visible. | Separate repeat-visit latency from the initial load. |
| PA5-QA-02 | UC-14 and UC-15, personal lists | Each visit waited for the server to return the account’s list. | Test session and role changes, delayed responses, refresh failures and disabled actions while a preview is visible. | Verify that a previous session cannot supply the current list or authorize a mutation. |
| PA5-QA-03 | UC-15, data access | The service sliced results after fetching matching rows and loaded schedules separately. | Test database pagination, visibility, expiry and schedule aggregation in local PostgreSQL. Check the compatibility path with a simulated service. | Verify page boundaries and distinguish database evidence from browser fixtures. |
| PA5-QA-04 | UC-20 and UC-24 | PA4 demonstrated class chat with simulated messages; the AI widget supported keyboard submission. | Add a two-participant acceptance matrix for the dock, full page and assistant. Separate browser behavior from database policy and migration checks. | A working display alone cannot verify inbox isolation or safe deletion. |
| PA5-QA-05 | UC-20 layout, popover and profile access | The PA4 inbox mock did not verify menus against real responsive geometry or permissions. | Check that menus do not resize the reference row, fit the viewport, close on Escape and outside actions, and preserve the mute state and focused trigger. Verify that the separate identity view rejects unrelated threads. | Prevents regressions from preview-only checks. |
| PA5-QA-06 | UC-20 preference feedback | PA4 had no personal preference requests to delay or reject. | Simulate slow saves for all four actions. Test a failed pin and a successful mute after a newer message arrives. | Distinguish immediate feedback from persistence and catch stale previews, counts or ordering. |
