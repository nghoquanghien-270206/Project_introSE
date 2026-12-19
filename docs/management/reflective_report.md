# PA5 Reflective Report - TutorBridge (Group 10)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

| Field | Value |
| :--- | :--- |
| **Course** | Introduction to Software Engineering (`CS300 - CSC13002`) |
| **Project** | TutorBridge - Web Platform Connecting Tutors and Learners |
| **Team** | Group 10 (`24127364` Nguyễn Thúy Hiền, `24127366` Nguyễn Hồ Quang Hiển, `24127092` Nguyễn Trần Trọng Nhân, `24127592` Ức Nguyễn Anh Võ) |
| **Timeline** | `12/10/2026 – 19/12/2026` (5 two-week Sprints, PA1–PA5) |
| **Document Path** | `docs/management/reflective_report.md` |

---

## 1. Team Experience
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

### 1.1. What Went Well
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

1. **Clear ownership across the full stack.** From PA1 onward, we divided responsibilities by feature. Each member coordinated database changes, backend APIs, web pages and automated tests for their features. We shared implementation, review and testing work across the team.

   - **Nguyễn Hồ Quang Hiển** led authentication, the home page, role-based routing and staging deployment.
   - **Nguyễn Trần Trọng Nhân** led tutor onboarding, verification, account suspension, teaching schedules and the AI Tutor Search Assistant.
   - **Ức Nguyễn Anh Võ** led tuition requests, the class board, tutor search and administrator selection of candidates.
   - **Nguyễn Thúy Hiền** led schedule confirmation, SePay brokerage fee settlement, 30-day class insurance, dispute arbitration, Direct In-App Messaging (`UC-20`), verified ratings and reviews, the AI Tutor CV Image Generator and dual-channel email notifications.

2. **Twice-weekly in-person co-working and Scrum discipline:** Holding two 4-hour face-to-face sessions per week (a 30-minute Scrum sync followed by roughly 3.5 hours of live co-working) proved far more effective than purely asynchronous messaging for resolving cross-module blockers - especially when connecting admin tutor selection to schedule confirmation and brokerage fee settlement.
3. **Mandatory peer review and a security-first baseline:** Every code change and documentation section required a distinct author and reviewer. Establishing User-JWT authentication and Supabase Row-Level Security (RLS) early - while isolating privileged administrative database actions inside a dedicated server module - prevented late-stage security rewrites as the database grew to `29` ordered migrations, `33` RLS-protected tables, `5` database views, and `3` Storage buckets.
4. **Honest scope management and workload rebalancing:** When PA4 integration showed that full end-to-end staging checks, live dual-channel business email delivery, and production smoke testing required real external providers rather than rushed local mocks, the team formally deferred those verification items to PA5 instead of submitting fragile workarounds. Likewise, during PA5 quality assurance, consolidating the final Test Summary & Bug Report shifted to Trọng Nhân while Thúy Hiền led the Master Test Plan (`docs/test/test-plan.md`) and financial/AI staging QA, enabling all `146` manual functional test cases to pass with zero open high-severity defects.

### 1.2. Challenges Faced and Mitigations
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

1. **Concurrent schema and API changes on a shared Supabase staging database:** Early in Sprints 3–4, four developers building against one shared database risked conflicting security policies and view definitions. We mitigated this by enforcing strictly timestamped SQL migration files, banning ad-hoc manual console edits without tracked migrations, and maintaining automated regression suites across backend unit tests, frontend unit tests, and local database/RLS checks.
2. **Documentation drift during rapid stabilization:** As staging QA triggered schema and API fixes - such as direct learner-initiated class registration, paginated public class browsing, per-participant chat inbox preferences, two-tier tutor profile revisions, and preserving Vietnamese role prefixes when masking reviewer names - earlier PA3/PA4 architecture and specification files fell behind. We resolved this with two structured baseline synchronization passes across the architecture, specifications, and change logs.
3. **Real third-party integration friction on staging:** Moving from local mocks to real staging providers surfaced subtle operational issues, including separating the 24-hour payment QR open window from the 15-minute VietQR transfer expiry, staying within serverless execution timeouts when invoking the AI CV generator, and tuning dual-channel email notifications so learner and tutor alerts fired reliably in production mode without flooding administrator inboxes. Dedicated staging testing and explicit fallback handling resolved these bottlenecks before final delivery.
4. **Schedule compression across Sprints 3 and 4:** Delivering an interactive prototype, full-stack implementation across all functional groups (`17` API routers, `95` endpoints, and `24` backend services), and cloud deployment alongside overlapping university midterms created heavy integration pressure, teaching us to freeze cross-module API contracts earlier.

---

## 2. Spec Kit Experience
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

### 2.1. Specification-Driven Workflow Applied
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

Group 10 adopted GitHub Spec Kit starting in PA2 by anchoring system-wide rules inside `constitution.md` and organizing implementation into `9` numbered feature Spec Kits covering authentication, tutor profiles, tuition requests, bookings and insurance, AI search, and PA5 stabilization. Each feature moved sequentially through specification (`spec.md`), technical planning (`plan.md`), task decomposition (`tasks.md`), implementation, and staging QA refinement.

```mermaid
flowchart LR
    C["Constitution (Project Guardrails)"] --> S["Specify (spec.md + Clarifications)"]
    S --> P["Plan (plan.md + DB/API Contracts)"]
    P --> T["Tasks (tasks.md Ordered Slices)"]
    T --> I["Implement (Backend + Frontend + SQL)"]
    I --> Q["PA5 Staging QA & Spec Refinement"]
    Q -- "Defect / Edge-Case Gap Found" --> S
```

### 2.2. Benefits Compared to Traditional Development
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

1. **Non-negotiable domain invariants enforced upfront (`constitution.md`):** Unlike traditional ad-hoc coding where business rules get buried inside controllers, capturing core rules in the Constitution prevented costly misunderstandings across four engineers. Examples include prohibiting tutor-rate filtering in search, excluding administrators from private learner–tutor chat, strictly separating the refundable `100,000 VND` deposit from the `35%` post-paid brokerage fee, requiring idempotent financial transactions, and enforcing User-JWT RLS instead of bypassing security with elevated database keys.
2. **Reliable cross-member specification handoffs:** Because `spec.md` and `plan.md` documented explicit API shapes, privacy constraints, and failure states, one teammate could author domain specifications while another implemented the feature cleanly. For instance, the AI Tutor Search Assistant specification was co-aligned in Spec Kit and handed off cleanly for full-stack implementation and PA5 testing without ambiguous verbal assumptions.
3. **Direct traceability from specifications to PA5 test cases:** Having `9` feature Spec Kits gave the team a concrete baseline for deriving functional test cases in PA5 (`146` total manual cases across core functional flows, insurance end-to-end journeys, and staging smoke checks), reducing time spent reverse-engineering intended behavior.

### 2.3. Limitations Encountered
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

1. **Heavy ceremony for small late-sprint hotfixes and UX polish:** Spec Kit shines on greenfield modules, but running the full specification-to-task cycle for a surgical fix - such as preserving Vietnamese role prefixes in reviewer name masking or refining error messages - introduced disproportionate overhead compared to a focused issue and peer-reviewed pull request.
2. **Spec-generated test cases skewed toward happy paths and missed real boundary defects:** Initial Spec Kit checklists verified standard acceptance flows but under-specified multi-actor timing and numeric ceiling boundaries. During live PA5 staging QA, manual refinement exposed genuine defects that spec drafts missed: the 30-day insurance estimator initially accepted an unrealistic number of taught sessions (e.g., `99` sessions) beyond the 4-week schedule ceiling and created a zero-amount claim instead of returning a validation error; the VietQR flow needed clearer distinction between the 24-hour open deadline and the 15-minute payment countdown; and the AI CV generator needed automatic timeout fallback when the primary language model responded slowly.
3. **Synchronization overhead between Spec Kit docs and course RUP deliverables:** Maintaining both feature Spec Kit directories and formal course Requirements/Architecture documents created duplicate touchpoints whenever business rules matured (such as paid verification trial lessons or separating insurance arbitration from tutor suspension governance), requiring disciplined PA5 reconciliation.

---

## 3. AI Tools Usage
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

Per the team's AI Usage documentation (`docs/management/ai_usage.md` and individual member logs), Group 10 used **ChatGPT / Codex (OpenAI)** and **Antigravity / Gemini** across design, implementation, testing, and documentation review, while integrating the **Google Gemini API** directly into TutorBridge's two production AI features (the AI Tutor Search Assistant and the AI Tutor CV Image Generator).

### 3.1. Effective Contributions (Concrete Examples)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

1. **Rapid PA2 UI prototyping and visual iteration:** Using ChatGPT/Codex alongside our UI guidelines produced a single-file offline interactive HTML prototype featuring TutorBridge's cream-and-terracotta palette, clean Vietnamese typography, role-switched Learner and Tutor journeys, and floating AI assistant controls - letting the team and instructor validate usability early before writing Next.js components.
2. **Boilerplate acceleration and automated test scaffolding:** AI assistants accelerated repetitive engineering work such as API schema definitions, route wiring, PostgreSQL RLS policy drafts, TypeScript API clients, and unit/database regression test skeletons, freeing team hours for core domain rules like 30-day insurance pro-rata calculations and SePay webhook reconciliation.
3. **Cross-document auditing and root-cause triage:** During PA5 integration, AI assistants helped verify consistency across our `29` database migrations, backend endpoints, and notification templates, and quickly pinpointed frontend state bugs and staging runtime errors when reviewing failing automated or browser checks.

### 3.2. Limitations and Safeguards (Concrete Examples)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

1. **Subtle frontend lifecycle bugs in AI-assisted UI code:** On the VietQR payment screen, the 5-second automatic payment-status polling hook originally depended directly on the per-second countdown value. Because the timer decremented every second, the page continuously tore down and restarted the 5-second interval - so automatic status polling never fired while a user waited passively on the screen (`11+` seconds with zero background checks). Manual staging testing and code review caught the defect, which we fixed by isolating expiry into a simple boolean guard and adding timer regression tests.
2. **Domain boundary and localization blind spots:** AI-generated code often enforced basic input types while missing real-world business limits. During PA5 testing, we caught the insurance estimator accepting `99` taught sessions past the 4-week schedule ceiling (fixed across both backend validation and the UI selector) and reviewer name masking inadvertently hiding Vietnamese multi-word role prefixes (such as *"phụ huynh"*) until fixed in the database view.
3. **Latency, hallucination, and privacy risks in production AI features:** Integrating Google Gemini into live user features required strict defensive engineering:
   - **Timeout resilience & fair quota accounting:** When the primary Gemini model exceeded serverless execution timeouts on staging, AI CV generation initially failed. We mitigated this with a single automatic fallback to a lighter Gemini model and ensured failed attempts never deduct from the tutor's maximum limit of three successful generations.
   - **Hallucination & PII protection:** For AI CV generation, every extracted highlight quote is checked via normalized substring matching against the tutor's approved public profile text before rendering so the model cannot invent claims, while sensitive fields - national IDs, verification attachments, pending profile edits, and tuition fees - are strictly excluded from AI prompts.
4. **Stale metrics and unverified references in documentation drafts:** AI writing tools occasionally assumed outdated project counts or inserted internal Git metadata into formal Markdown reports, making automated checks and human peer review mandatory before any merge.

---

## 4. SDLC Feedback
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

Based on five sprints of combining RUP-inspired deliverables with Spec Kit in `CS300 - CSC13002`, Group 10 offers five constructive recommendations to improve the course SDLC workflow:

1. **Clarify the single-source-of-truth boundary between RUP deliverables and Spec Kit artifacts:** Writing detailed Use-Case specifications, Architecture documents, and Spec Kit `spec.md`/`plan.md` files builds strong discipline early on, yet business-rule changes in Sprints 4–5 forced teams to update the same rules in three places. Allowing Spec Kit `spec.md` files to act as the authoritative change record once implementation starts - linked from a concise Use-Case index - would cut documentation drift without sacrificing traceability.
2. **Introduce a lightweight "Stabilization / Hotfix Micro-Spec" format for PA5:** Requiring the full multi-step Spec Kit workflow for small late-stage bug fixes and UX polish slows defect turnaround during Sprint 5. A compact 1-page Micro-Spec (Problem, Root Cause, Schema/API Impact, and Regression Test) would preserve engineering rigor while fitting release stabilization reality.
3. **Require the shared Authentication, Base Schema, and CI skeleton earlier (end of PA2 / start of PA3):** In four-person full-stack teams, deferring real database and authentication wiring into mid-PA3 compresses integration and testing into PA4–PA5. Making a minimal deployable auth, migration, and CI harness an early checkpoint would significantly reduce later merge friction and task carryover.
4. **Add an explicit PA4 Staging Smoke & Defect-Tracking Gate prior to PA5:** Defining a concrete staging readiness checklist at the end of PA4 (database migration parity, live third-party provider health checks, and standardized team defect IDs) would allow PA5 to focus immediately on exploratory QA, boundary testing, and live demo rehearsal rather than initial staging setup.
5. **Provide native Markdown (`.md`) starter templates alongside legacy `.dot`/`.xlsx` templates:** Since GitHub submissions rely on Markdown (`Author | Reviewer | Editor` headers, Mermaid diagrams, and clean pull-request diffs), teams spend considerable time converting Word templates (`rup_tstpln.dot`) and Excel workbooks (`test-cases_template-v1.1.xlsx`) into `.md`. Providing official Markdown skeleton files - building on the helpful PA5 clarification waiving redundant Planning and Sprint Review reports - would let students devote more time to deeper testing and code quality.

---

## 5. Individual Contributions
> **Author:** Group 10 (All Members) | **Reviewer:** Group 10 (All Members) | **Editor:** Nguyễn Thúy Hiền

### 5.1. Nguyễn Thúy Hiền (24127364 - Team Leader, Project Manager & BA Lead, Full-Stack Developer)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

As Team Leader and Business Analysis Lead, I coordinated the five-sprint schedule, tracked tasks and managed the project documentation. I took responsibility for Direct In-App Messaging (`UC-20`) between learners and tutors and reviewed its privacy and access rules. I also led the full-stack design and implementation of post-match class management, SePay brokerage fee settlement, 30-day insurance refunds, disputes, verified ratings, the AI Tutor CV Image Generator, and dual-channel email notifications.

In PA5, I authored the master RUP Test Plan (`docs/test/test-plan.md`), executed `45` staging test cases across payment, insurance, schedule confirmation, and AI CV generation, and resolved key defects including the 4-week taught-session ceiling validation, AI CV timeout fallback handling, and the VietQR automatic polling timer bug.

Through this project, I learned how to model real-world financial and arbitration rules into idempotent state transitions, safeguard production LLM outputs against timeouts and hallucinations, and bridge full-stack delivery with rigorous quality assurance across a four-person team.

**Git contributions and peer review.** At the start of this report (`a9a23c2`), Git attributed **97 commits** to my primary author name (`24127364-Nguyễn Thúy Hiền`) out of **884 commits** in the project history, including merges. By the time I revised this report, I had opened 44 pull requests, of which 38 had been merged. I also submitted 56 reviews across 32 pull requests from my teammates.

As Team Leader and documentation coordinator, I maintained the shared specifications that guided implementation. I checked proposed changes against our agreed requirements, identified gaps and reviewed each revision until we resolved the issues. Git credited the follow-up commits to the teammates who made the changes. The review discussions also show how I helped keep the documentation and implementation consistent across modules.

### 5.2. Nguyễn Hồ Quang Hiển (24127366 - Technical & DevOps Lead, Full-Stack Developer)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Hồ Quang Hiển

As Technical and DevOps Lead, I established our Git Pull Request workflow, managed Vercel and Supabase staging deployments across the 29-migration database chain, and owned full-stack implementation of the authentication, dual-role session routing, account settings, and role-tailored home marketplace subsystem. I also maintained the shared database schema and Row-Level Security audit baseline, consolidated the system's C4 architecture documentation (external services, container view, unified frontend/backend component diagrams, and deployment mapping), finalized the authentication specification, and presented the Technical Overview during the final product demo.

In PA5, I ran 10 manual test cases for Sign-In (`UC-02`) on staging. I verified and fixed ten UI and session-routing defects, then coordinated the final documentation updates, PDF exports and submission packaging.

Through this project, I learned how to balance strict multi-layer access control - from Next.js server-side guards and FastAPI JWT dependencies down to PostgreSQL Row-Level Security - with smooth team collaboration, disciplined Pull Request reviews, and reliable deployment parity across a four-person full-stack codebase.

### 5.3. Nguyễn Trần Trọng Nhân (24127092 - Research & UI/UX Lead, Full-Stack Developer)
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

As Research and UI/UX Lead, I found that keeping one consistent interface across four developers building separate modules was harder than designing any single screen, so I wrote a shared UI/UX guideline covering our color palette, typography, header navigation, status badges, form and error states, responsive breakpoints, and motion rules, and kept it updated as new pages were added.

On the implementation side, I owned the tutor subsystem end to end - five-step tutor onboarding and academic verification, the two-tier tutor self-profile with multiple experience entries, the administrator verification and suspension review queues, and the teaching schedule - as well as the AI Tutor Search Assistant built on Google Gemini. I also drafted the Vision Document and non-functional requirements in the early sprints, contributed the backend, database, and storage inventory and the tutor component map to the architecture documents, and in PA5 wrote and executed 38 test cases for tutor verification, credential audit, and AI search, finding and closing seven defects while consolidating the team's test summary and bug report.

Through this project, I learned that a design system only works when it is written down and enforced through peer review, and that AI features need explicit guardrails, boundary tests, and graceful fallbacks before real users can trust them.

### 5.4. Ức Nguyễn Anh Võ (24127592 - Product & Proposal Lead, Full-Stack Developer)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

As Product and Proposal Lead, I authored the initial Project Proposal and shared Use-Case Model, and owned the full-stack Tuition and Tutor Search subsystem end to end, covering non-rate verified tutor discovery (`UC-12` and `UC-13`), three-step fixed and flexible tuition requests (`UC-14`), private direct tutor registration, paginated class board browsing with withdrawn reapplication (`UC-15`), and administrator candidate selection with a silent reserve pool (`UC-16`). Across the architecture and requirements baseline, I contributed the C4 system context diagram, the tuition component map, and deployment verification records, keeping our proposal, vision, use-case model, and tuition specifications synchronized with the evolving codebase while respecting strict section boundaries with teammates.

During PA5, I wrote and executed 43 functional and staging smoke test cases across tuition workflows and live deployment checks, verified and closed five defects (including candidate card badge alignment, enforcing a standardized subject selector, and removing raw technical identifiers from learner and administrator views), and coordinated the 15-minute live demo plan while presenting the introduction and tuition journey.

Through this project, I learned how clear cross-module boundaries, strict test-to-defect traceability, and separating automated contract checks from live staging verification keep a four-person full-stack team aligned under tight sprint deadlines, and how small interface constraints help prevent downstream matching and layout issues.
