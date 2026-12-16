# UC-20 Direct Messaging — Tester-Reported Fix Record
> **Author:** Ức Nguyễn Anh Võ (recording fixes tested & reported by Nguyễn Trần Trọng Nhân) | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

**Tester / reporter:** Nguyễn Trần Trọng Nhân, as identified by the user.  
**Tested date:** 15/12/2026, explicitly supplied in the group message.  
**Recorded on:** 16/12/2026, with AI assistance for Ức Nguyễn Anh Võ.  
**Source:** Group-chat screenshot supplied by the user in this conversation. Nhân states “tất cả đã fix” and requests recording the results without repeating these tests.  
**Record status:** Tester-reported fixes; no independent re-execution performed for this record.  
**Reviewer:** Pending team review.

This entry follows the execution-register fields and bug-record structure used in Anh Võ's PA5 test documentation (`PA5_test_cases_E3_X6_AV_PR143_2026-12-12.md`, §6.1). That document's functional totals remain scoped to Tuition UC-12–UC-16. This supplemental UC-20/cross-chat record does not add cases or Pass results to the 50-case Tuition run and does not change the existing assignment owners.

## 1. Reported observations and fix outcome
> **Author:** Ức Nguyễn Anh Võ (from Nguyễn Trần Trọng Nhân's 15/12/2026 test report) | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

The identifiers below are local observation references, not assigned official test-case or Bug Report IDs. The expected behaviors are draft interpretations for traceability; the original message does not supply detailed test steps or formal expected-result wording.

| Observation reference | Scope | Reported behavior before the fix | Expected behavior for the report draft | Outcome supplied by Nhân | Tested date |
| --- | --- | --- | --- | --- | --- |
| NTTN-DM-OBS-01 | Direct Messaging input | Pressing Enter inserted a newline instead of sending the message | Enter performs the intended send action; the supported newline action remains distinct. Exact shortcut and IME rules were not supplied | Reported fixed | 15/12/2026 |
| NTTN-DM-OBS-02 | AI and person-to-person chat input | Newline behavior was inconsistent between AI chat and chat with another user | The two composers follow the agreed input/newline interaction. The exact intended shortcut was not supplied | Reported fixed | 15/12/2026 |
| NTTN-DM-OBS-03 | Conversation pinning | Pin actions felt slow | Pinning gives timely feedback under the agreed interaction contract. No measured latency or numeric target was supplied | Reported fixed | 15/12/2026 |
| NTTN-DM-OBS-04 | Mute notifications | Muting notifications felt slow | Mute state changes give timely feedback under the agreed interaction contract. No measured latency or numeric target was supplied | Reported fixed | 15/12/2026 |
| NTTN-DM-OBS-05 | Tutor-profile navigation from chat | The tutor profile could not be opened from the chat interface | The intended profile action opens the correct authorized public tutor profile. Actual URL/record was not supplied | Reported fixed | 15/12/2026 |
| NTTN-DM-OBS-06 | Chat controls / layout | The three-dot control used to expose chat functions occupied too much space and looked poor | Chat controls use the revised layout without the reported excessive space. No viewport or approved layout measurements were supplied | Reported fixed | 15/12/2026 |

The source message identifies the tested date and states that all listed issues have been fixed. It does not establish a separate retest date, a measured performance result or a formal closure decision for each issue. AI/chat input consistency is cross-component coverage; it does not certify the whole UC-24 AI feature.

## 2. Execution-register fields
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

| Field | Recorded value |
| --- | --- |
| Official linked case IDs / run ID | Not supplied; local observation references above are for report mapping only |
| Executor | Nguyễn Trần Trọng Nhân, per the user's identification |
| Execution date / exact time / timezone | Date 15/12/2026 supplied; exact time and test timezone not specified |
| Environment / browser / viewport | Not supplied |
| Frontend and backend revisions / fix commits | Not supplied; do not substitute the recorder's local checkout as the tested revision |
| Test account aliases / sanitized fixture IDs | Not supplied |
| Preconditions / detailed executed steps | Not supplied; issue descriptions are retained above without inventing a completed procedure |
| Actual result after correction | Nhân reports that all listed issues have been fixed; per-case post-fix output was not supplied |
| Evidence | User-provided screenshot of Nhân's group message and the follow-up “Tested date 15/12/2026” |
| Status | Reported fixed by tester; independent run not performed |

## 3. Bug-record fields for template transfer
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

For each observation, the future official template can retain its own case/Bug ID and link back to the corresponding local reference. Preserve the following common fields when transferring:

| Template field | Value / handling |
| --- | --- |
| Reported by / date | Nguyễn Trần Trọng Nhân; test date 15/12/2026. The original defect-discovery date was not supplied |
| Environment / FE and BE revisions / viewport | Not supplied |
| Preconditions / sanitized record IDs | Not supplied |
| Steps to reproduce | Use the tester's actual steps if available; none were supplied in the message |
| Expected result | Draft interpretation in Section 1; team wording confirmation remains separate |
| Actual result before correction | Reported behavior in Section 1 |
| Actual result after correction | Tester states all listed issues have been fixed |
| Severity / reproducibility | Not supplied / not independently assessed |
| Evidence | Nhân's group message supplied by the user |
| Owner / status | Tester/reporter: Nhân; implementation owner and fix commit not supplied. Status: Reported fixed |
| Fix revision / retest run-date / final closure | Not supplied. Do not invent a retest or mark Closed after verified retest from this message alone |

## 4. Scope handoff
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Pending | **Editor:** Ức Nguyễn Anh Võ

Recorded here: **six reported observations, all described as fixed by Nhân**. New test executions by the recorder: **zero**. Independently observed Pass/Fail totals added by this record: **zero**. The selected 127-check automated results from 12/12/2026 are unchanged and are not used as evidence for these later fixes.

No browser, API, automated suite or shared-database operation was run for this record, in line with the requested documentation-only handoff. No screenshot capture or additional test task is required. The original message is the source of the report, not a command to alter test results, implementation or access controls.

This is ready to transfer into the team's actual Test Case/Bug Report template once that template and its existing IDs are identified. The available local PA5 fields have been filled only to the extent supported by the message. Continue the already assigned Tuition E3/X6 work independently of this Direct Messaging handoff.
