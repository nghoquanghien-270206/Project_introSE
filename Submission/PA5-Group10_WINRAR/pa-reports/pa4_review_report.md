=========== 05/12, Sprint 4 ===============
# Sprint 4 review

> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ
>
> **Sprint:** PA4, 22/11/2026–05/12/2026.

## Attendees

* **Team members present:**
  * Nguyễn Thúy Hiền
  * Nguyễn Trần Trọng Nhân
  * Nguyễn Hồ Quang Hiển
  * Ức Nguyễn Anh Võ
* **Team members absent:** None.

# Status Report

## Review of Completed Deliverables

The Sprint 4 review compares the planned PA4 work with the integrated repository and the verification evidence available at report preparation. Source integration, local tests, staging observations, and live external-service acceptance are treated as separate completion levels.

* **Requirements and Use-Case Revisions (Part A):** Updated the Use-Case Model and module specifications to reflect PA4 implementation and peer review. Reconciled Tutor eligibility, reviewed profile fields, fixed/flexible scheduling with uniform lesson duration, four-week tuition estimates, Admin candidate selection, manual refunds, suspension/reinstatement, and notification boundaries. Consolidated change logs against the submitted PA3 baseline. Public Tutor profiles remain references rather than an entry into an unimplemented direct-invitation workflow.
* **Technology Stack and System Context (Part B):** Integrated the technology-stack narrative and C4 Level 1 system context, including the TutorBridge system boundary and external payment, email, OAuth and AI services. Documented the distinction between implemented source and verified runtime behavior.
* **Container and Component Architecture (Part C):** Integrated the container diagram and frontend/backend component descriptions for Authentication, Tutor Profiles, Tuition, and Managing/Insurance. Reconciled these descriptions with the finalized module interfaces instead of retaining obsolete branch-era assumptions.
* **Deployment Architecture and Verification (Part D):** Integrated the deployment diagram and verification report. The actual PA4 platform uses separate Vercel frontend/API projects and Supabase Auth, PostgreSQL/PostgREST and Storage, replacing the earlier Cloudflare-oriented planning assumption. Preserve dated staging observations and distinguish public checks from authenticated E2E acceptance.
* **Functional Implementation via Spec Kit (Part E):** Integrated Tuition Request/Search, AI Tutor Search Assistant and Managing/Insurance code with the shared Auth, Tutor Profile and database foundation. The Tuition flow supports request publication, verified Tutor applications, Admin candidate selection and the reserve queue. Unresolved Insurance errors prevented its planned end-to-end demo, so the team substituted Trọng Nhân's AI Tutor Search Assistant for the second demonstration. Insurance source integration is recorded separately from functional acceptance. The five existing Spec Kit feature directories are retained as the requirements, planning and task evidence; their presence alone does not establish live acceptance.
* **Database and Authorization Integration:** Consolidated the shared schema and permission rules, including Tutor moderation and cross-module referral handling. Fixed an application-submission defect where the backend explicitly inserted `status` even though column-level grants permit only the application input fields; the database supplies the Pending default. The correction preserves restricted grants and RLS rather than bypassing them.
* **Demo and Verification Evidence:** Ức Nguyễn Anh Võ presented the Tuition Request/Search demo, and Nguyễn Trần Trọng Nhân presented the AI Tutor Search Assistant demo. The chatbot demo replaces the planned Insurance demo because Insurance still had unresolved errors. Final video-link accessibility is checked during packaging. Recorded automated checks and deployment observations remain attached to their respective scopes; the replacement demo does not establish Insurance acceptance or a new full-suite test result.
* **Scrum and AI-Usage Evidence (Part F):** Weekly reporting is being completed separately. AI-usage evidence selection and submission packaging must be reconciled with the final task board and exported documents before the sprint is formally closed.

### Remaining Acceptance and Scope Boundaries

* Verify the final demo links and the task-board completion dates before declaring both videos submitted.
* Insurance was not demonstrated as planned because of unresolved errors. Carry its remaining fixes and end-to-end acceptance forward explicitly; the chatbot substitution does not complete the original Insurance demo objective.
* The current deployment documentation identifies sandbox payment behavior and disabled/outbox-only X5 delivery. Live SePay, actual transactional email delivery, Gemini activation and authenticated staging workflows require their own evidence; a merge or public HTTP response does not prove these integrations completed.
* Direct Tutor invitations, a new "Study with this Tutor" journey, and automated invitation fallback were discussed but are not part of this PA4 increment. Direct Messaging and Verified Ratings remain modeled/prototyped rather than completed PA4 runtime functionality.

---

## Sprint Evaluation

### What Went Well

* **Members Were Available and Discussed Blockers Actively:** Team members were willing to help and engaged in active discussions when others encountered uncertainties or technical difficulties. Questions were raised openly, allowing members to clarify requirements and coordinate solutions throughout the week.
* **Peer Review Exposed Cross-Module Gaps:** Reviews helped reconcile the model, specifications, source and change logs. Explicit ownership made it possible to distinguish Tutor verification from candidate selection, payment verification from assignment, and approval from an actual completed refund.
* **The Shared Foundation Supported Integration:** Reusing Authentication, the Admin Portal, verified Tutor profiles and database rules reduced duplication when connecting Tuition and Managing/Insurance.
* **Targeted Tests Supported Safe Fixes:** Component, backend and SQL/RLS checks supplied evidence for navigation guards, selection rules and restricted database operations. The late application-insert fix addressed the unauthorized field rather than weakening the database policy.
* **Architecture Was Updated to the Actual Increment:** The team reconciled Sections B, C and D with the integrated application and actual Vercel/Supabase deployment rather than reproducing the initial infrastructure plan unchanged.

### What Went Wrong

* **Task Allocation Underestimated Complexity and Dependencies:** The team misjudged task size and effort when dividing work. Some assignments involved more implementation and integration work than expected, increasing pressure near the deadline.
* **The Agreed Development Process Was Not Followed Consistently:** Inconsistent specification, planning, task breakdown and verification before implementation contributed to defects and rework across several parts. Insurance errors remained unresolved in time for its planned demo, leading to the chatbot substitution.
* **Business Decisions Continued Near Submission:** Candidate-selection ownership and the public-profile request CTA required clarification late in the sprint. These changes affected the model, specifications, authorization, UI and demo scenarios together.
* **Repeated Review Cycles Delayed Closure:** Inconsistent wording, notification recipients, change-log baselines and mixed PR scopes caused additional review rounds. Work that appeared finished still needed reconciliation before submission.
* **Mock Success Did Not Eliminate Integration Risk:** Application submission reached a real database permission failure despite the feature's earlier local checks. The outbound payload did not match the database's column-level INSERT contract.
* **Source and Deployment Readiness Diverged:** Earlier staging checks observed missing Tuition routes even though source integration was progressing. External-service configuration and authenticated acceptance required separate coordination and could not be inferred from local builds.
* **Documentation and Packaging Competed with Final Testing:** Architecture reconciliation, AI evidence, video preparation and report completion continued alongside late fixes, leaving limited contingency time before the deadline.

---

### What Problems and What Caused the Problems

* **Problem 1: Late Scope Changes Produced Rework Across Artifacts.**
  * *Description:* Moving candidate selection to Admin and removing request creation from public Tutor profiles required coordinated changes rather than isolated button edits.
  * *Root Cause:* Actor ownership and the distinction between browsing, direct invitation, candidate selection and official assignment were not frozen early enough. Separate artifacts sometimes expressed different versions of the intended journey.

* **Problem 2: Application Payload and Database Grants Were Misaligned.**
  * *Description:* The application INSERT included `status = pending`, while authenticated users were permitted to insert only the declared application-input columns. The database therefore rejected the operation.
  * *Root Cause:* The API payload contract and least-privilege database contract were not jointly exercised early enough in the integration cycle. A mock accepting the payload cannot reproduce column privileges unless the contract is explicitly checked.

* **Problem 3: Completion Status Was Not Always Tied to One Evidence Level.**
  * *Description:* Integrated source, local tests, public staging availability, external-service delivery and demo completion required different checks and did not necessarily become ready together.
  * *Root Cause:* Readiness depended on both module implementation and shared deployment/configuration work. Reporting one combined "done" status obscured the remaining acceptance steps.

* **Problem 4: Underestimated Tasks and Inconsistent Process Execution Reduced Demo Readiness.**
  * *Description:* Several parts required repeated fixes, and the team could not demonstrate Insurance as planned. The second demo used the AI Tutor Search Assistant instead.
  * *Root Cause:* Task allocation did not sufficiently account for complexity and dependencies. The agreed steps for specification, planning, task breakdown and verification were not followed consistently, allowing defects to remain until late integration.

---

### What Can Be Done Differently in the Next Sprint (Sprint 5)

* **Freeze Actor and State Contracts Before Implementation:** Agree on who may act, the required state transition, the recipient of each notification, and the point at which contact or payment permissions change. Record the same rules in the model, module specifications and tests.
* **Split Integration Work into Reviewable Tasks:** Separate database permissions/migrations, API authorization, UI, email dispatch and acceptance evidence. Assign an owner and reviewer for each dependency rather than treating an entire full-stack feature as one item.
* **Estimate Work Before Assigning It and Follow the Agreed Process:** Review task complexity, dependencies and each member's capacity together. Follow the repository's Spec Kit workflow, resolve analysis blockers before implementation, and verify each increment before using it in the final demo.
* **Exercise Real Authorization Early:** Add regression coverage for exact INSERT payloads, permitted columns, denied roles, duplicate/concurrent selection, and notification failure. Run an early integration rehearsal against the intended environment using dedicated test records.
* **Keep PR Scope and Change-Log Baselines Explicit:** Use one agreed PA3 baseline for PA4 comparisons, preserve archived submissions, and keep model/change-log review separate from unrelated specification or runtime changes.
* **Separate Deployment and Provider Acceptance:** Track source integration, local verification, staging deployment, live provider activation and demo readiness independently. Require evidence before promoting a status to complete.
* **Reserve a Final Integration and Recording Window:** Schedule one shared demonstration rehearsal before recording, agree on the deployed build and test accounts, and leave time for PDF/link/package verification. Avoid introducing an unreviewed journey during the packaging window.

---

### Lessons Learned

* A visible UI action is only one part of a feature; actor permissions, RPC/RLS rules and downstream state transitions must agree with it.
* Pending application, selected Tutor, verified deposit and officially Assigned class are different states. Treating them as interchangeable leads to premature emails, contact release or reserve closure.
* An email communicates a recorded decision; it does not grant verification, prove payment, complete a refund or authorize suspension by itself.
* AI-assisted work still needs command/artifact evidence, human scope decisions and independent review. A failed prerequisite check or a proposed plan must not be reported as a completed Spec Kit execution.
* A narrow fix supported by a regression test is safer near a deadline than expanding privileges or adding an unreviewed workflow for the demonstration.
* Active discussion and willingness to help should be supported by realistic task allocation and consistent execution of the agreed development process.

---

## Immediate Actions & Handover

* Verify the Tuition and AI Tutor Search Assistant demo links; test unlisted video links without relying on the uploader's signed-in session and identify the Insurance substitution accurately in the submission.
* Reconcile the final weekly report, AI-usage evidence and Notion completion dates with actual work and verification results.
* Verify the exported architecture/specification/change-log documents and package the validated PA4 deliverables according to the submission requirements.
* Carry unresolved Insurance defects and its end-to-end demo/acceptance, live-provider acceptance, and the proposed direct-invitation journey into Sprint 5 planning with explicit owners, acceptance criteria and scope decisions.
* Use the next sprint planning meeting to confirm the remaining end-to-end feature scope and a realistic integration/demo schedule; do not treat discussed PA5 ideas as already committed work.
