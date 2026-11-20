# Changes Report: Project Assignment 3 (PA3)
> **Course:** CSC13002 - Introduction to Software Engineering  
> **Project:** TutorBridge (Group 10)  
> **Sprint:** Sprint 3 (PA3 - 2nd Submission)  
> **Date:** 16/11/2026  

This document tracks modifications, enhancements, and corrections made to the project deliverables for **Project Assignment 3 (PA3)** compared to the previous **PA2** submission, including Instructor and Teaching Assistant (TA) feedback and subsequent use-case alignment.

---

## Section A: Revised Project Plan (2nd Submission)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

*(Section A is maintained by Team Leader Nguyễn Thúy Hiền covering schedule adjustments, risk management updates, Notion Scrum tracking alignments, and Sprint 3–5 granular task allocations based on TA feedback).*

---

## Section B: Detailed Vision Document (2nd Submission)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

### Nhân PR #19 Review Follow-up · 21/11/2026
* Added request tuition unit, required sessions/week and session duration; use four weeks/month to calculate monthly tuition as the 30%/35% brokerage fee basis. Flexible availability windows are distinct from lesson frequency.
* Added explicit Learner selection before fee settlement and a selected-tutor email with eligible plans, amount and payment-opening deadline. Selection is not assignment.
* Separated 24h to open initial fee/deposit QR after selection from the full 15 minutes to transfer after QR creation; the same full session applies when continuation/opening occurs at hour 23:59 post-trial. Bank receipt, not reconciliation time, determines timeliness.
* Initial reporting starts after payment/contact release: prepaid flexible within fee_paid_at + 24h; prepaid fixed needs no repeat report. Postpaid reports first trial for both modes and recurring schedule if flexible within deposit_paid_at + 24h. This replaces former post-trial reporting wording below; the post-trial 24h is for continuation/opening payment or cancellation with reason.
* Reserve applicants stay Pending until verified eligible full fee payment records Assigned. Cancelled/reopened trials allow the Learner to select another pending candidate. First postpaid lesson has normal tuition; deposit is separate, not deducted from the full fee, with ordinary refund within 24h of verification.
* Repeated the dated pilot policy and valid-deposit carryover, added pre-approval Tutor Applicant as an AI CV actor, corrected profile/search extend direction, removed application/queue extend, and replaced invalid flowchart --|> syntax with labelled generalization arrows. Removed stray undefined schedule nodes and moved assignment email triggering to verified payment.
* Scope: Võ's four consolidated documents, tuition/search specification and own prototype assets only. Other members' specifications/prototypes, shared UI and the PA2 baseline remain unchanged. Earlier entries below describe their respective historical updates; this follow-up governs current behavior.
* Review source: [Nhân's latest requested changes](https://github.com/nghoquanghien-270206/Project_introSE/pull/19#pullrequestreview-5998320498).

### Use-Case Alignment · 21/11/2026
* Renamed **UC-11 / TUT-05** to **View Calendar** in the inventory, diagrams and traceability matrix. Revised Key Relationships to read appointments and Learner availability from UC-14 / UC-REQ-02, reference applications from UC-15, and hand off eligible schedule actions to UC-17. Calendar viewing does not manage availability or submit schedule changes.
* Added a condensed **HOME-01 · Public Landing & Role-Based Entry** specification under the Authentication subsystem in `use_case_model.md`, preserving Nguyễn Hồ Quang Hiển's author/editor and Ức Nguyễn Anh Võ's reviewer attribution.
* Assigned **UC-26** to HOME-01 without renumbering existing use cases, and updated ownership, subsystem scope, diagrams and requirement traceability accordingly.
* Updated Vision sections 1.2 and 5.1.1 for public orientation, four trust commitments, protected role entry, preserved authentication destinations and Header session states; clarified View Calendar in section 5.1.4.
* This update is limited to `use_case_diagrams.md`, `use_case_model.md`, the current `vision_document.md`, and `Changes.md`.

### Prototype UI Alignment · 21/11/2026
* Migrated Anh Võ's `prototype_tuition_request_search.html` to Nhân's existing shared CSS/fonts and separated feature composition and interaction code under `tuition-request-search/`.
* Replaced inconsistent tab routing with distinct Public, Learner, Tutor and Admin destinations, accurate active links, compact navigation, account disclosure and permission-aware mode switching. Added HOME-01 and contextual authentication with preserved return paths.
* Kept UC-11 as View Calendar; removed fake attendance, wallet and schedule-report success actions. Trial actions hand off to coordination, and Learner candidate selection no longer assigns a class before the owning confirmation/payment workflow.
* Added validated request steps, full review, unknown-outcome reconciliation, private-state cleanup, and refreshed desktop/mobile screenshot evidence in Anh Võ's UI specification and prototype review guide. Shared sources and other members' prototypes/specifications remain unchanged.

### 1. Authentication Flow & Email OTP Clarification (Section 1.2, 3.3, 5.1.1 & NFR-08)
* **Previous State (PA2):** 
  - The authentication description previously stated *"login via email OTP verification"*, which introduced architectural ambiguity regarding session lifecycle and login mechanics. Early UI mockups also casually referenced SMS OTP.
* **Updated State (PA3):** 
  - Explicitly specified **Email OTP** as the dedicated mechanism strictly used for **email verification during user registration** (sending a 6-digit one-time password to verify valid email ownership before activating new accounts).
  - Standardized everyday login mechanisms: Users authenticate with **Email & Password** (for activated accounts) or via **Google OAuth 2.0**.
  - Password recovery is conducted via automated email reset links/tokens.
  - Completely eliminated SMS OTP references to avoid external SMS gateway billing costs and adhere to Supabase Auth free-tier capabilities.
* **Rationale:** 
  - Eliminates implementation ambiguity across the frontend UI prototype, backend FastAPI endpoints, and database schema. Ensures a cost-effective, secure onboarding flow suitable for university students.

### 2. Feature Consistency & Non-Functional Requirements Alignment
* **Previous State (PA2):**
  - NFR-08 ambiguously stated *"Users shall authenticate securely using Google OAuth 2.0 or OTP sent to their registered email address."*
* **Updated State (PA3):**
  - Updated NFR-08 to: *"Users shall authenticate securely using Email & Password (with mandatory 6-digit Email OTP verification upon registration) or Google OAuth 2.0."*
  - Synchronized Section 1.2, Section 3.3, Section 5.1.1, and NFR-08 to align seamlessly with project architecture in `constitution.md`, the Use-Case Model (`use_case_model.md`), and backend authentication specifications (`authentication_use_cases.md`).
* **Rationale:**
  - Guarantees 100% mutual consistency across system requirements, use-case specifications, and production codebases.

### 3. Competitor Analysis & User Environment Review (Section 3.3 & 3.5)
* **Previous State (PA2):**
  - Competitor analysis and user environment tables were drafted as initial surveys.
* **Updated State (PA3):**
  - Re-verified and consolidated the multi-criteria competitor comparison matrix (benchmarking TutorBridge against Gia Sư Ánh Sao, Gia Sư Thành Tài, and Facebook Groups) across Account/Role models, Verification workflows, Class Board features, Fee Settlement (30% prepaid vs 35% postpaid + 30-day insurance), and Trial Booking workflows.
  - Confirmed device profiles, browser support matrix, and automated email trigger specifications in Section 3.3.
* **Rationale:**
  - Addresses PA3 Section B grading criteria regarding detailed competitor alternatives and operational user environments.

### 4. Brokerage Fee Policy & Postpaid Commitment Deposit Synchronization (Section 1.2, 2.1, 2.2, 3.4, 5.1.5 & 5.2.2)
* **Previous State (PA2):**
  - The postpaid 35% option previously stated that learner contact details were released without any upfront payment ("without requiring an upfront payment"), and omitted operational timelines for continuation confirmation and fee settlement.
* **Updated State (PA3):**
  - Standardized the postpaid model with a **100,000 VND commitment deposit** required via VietQR before releasing learner contact info.
  - Specified the **24-hour continuation-confirmation window** (`first_lesson_end_at + 24h`) after the first delivered lesson.
  - Specified the **15-minute fee payment window** upon tutor continuation confirmation.
  - Clarified the **Payment Session Grace Period**: If a tutor confirms continuation near the end of the 24-hour window (e.g., at the 23h59m mark), the generated dynamic VietQR payment session remains valid for a full 15 minutes. Settlement is recognized as strictly on-time as long as bank reconciliation completes within that 15-minute QR session, even if the final timestamp exceeds the initial 24-hour deadline.
  - Implemented an automated **rolling 24-hour full reimbursement of the 100,000 VND deposit** back to the tutor's verified payout account once the 35% commission is settled.
  - Clarified deposit forfeiture conditions if the tutor fails to confirm continuation within 24 hours without a qualifying dispute.
  - Synchronized Mermaid Workflow 2 and all narrative descriptions in `vision_document.md` to align 100% with Booking & Insurance specifications (`UC-18 / FEE-01`).
* **Rationale:**
  - Prevents platform circumvention (tutors acquiring contact details and bypassing the platform), protects student tutors with cash-flow flexibility, and guarantees unified financial and dispute rules across all team deliverables.

### 5. Elimination of In-App Trial Booking, Schedule Reporting & Class Assignment Protocol (Section 3.4, 3.5, 5.1.4 & 5.2.2)
* **Previous State (PA2):**
  - The system attempted to enforce an in-app trial booking mechanism where learners and tutors selected calendar slots and negotiated rescheduling inside the application.
  - Ambiguity existed regarding how trial sessions were confirmed, when classes were officially assigned, and when unselected applicant tutors in the reserve queue were notified.
* **Updated State (PA3):**
  - **Completely eliminated in-app trial booking:** The platform no longer forces learners or tutors through in-app trial booking or calendar slot booking wizards. Tutors communicate directly with learners (outside the app or via chat) to coordinate lesson times.
  - **Standardized Matching & Assignment Workflows by Fee Plan:**
    1. **Prepaid 30% Plan (Pilot Window):**
       - The tutor settles the 30% brokerage fee upfront via VietQR.
       - The class is **immediately Assigned** (`Đã giao lớp`).
       - **There is NO trial lesson in the prepaid plan.**
       - The system automatically dispatches assignment notification emails to all candidate tutors holding `Pending` status in the reserve queue, while releasing learner contact details for regular classes.
    2. **Postpaid 35% Plan (100k Commitment Deposit - Pilot Window):**
       - The tutor pays a 100,000 VND commitment deposit via VietQR to unlock learner contact information.
       - **24-Hour Schedule Reporting Deadline (`deposit_paid_at + 24h`):** The tutor has strictly 24 hours to coordinate with the learner and report back to the center on the platform:
         - *Official recurring schedule:* Days of the week for ongoing classes.
         - *First trial session:* Exact date and time (hour and day), establishing the completion benchmark.
       - **24-Hour Post-Trial Decision Window (`first_trial_end_at + 24h`):** Following the first trial lesson, the tutor is responsible for taking one of two formal actions with the center:
         - *Option A - Agree to Accept Class (Confirm Continuation):* Triggers a dedicated 15-minute dynamic VietQR payment session to settle the full 35% fee. Upon payment verification, the class officially transitions to `Assigned`, the 100,000 VND deposit is automatically refunded within 24 hours, and automated emails are sent to all pending applicants that the class has been assigned.
         - *Option B - Cancel Class Assignment:* The tutor submits a cancellation request with a mandatory explanation of reasons. The center reviews the cancellation, arbitrates the deposit, and reopens the class to activate candidates in the Reserve Pool (`UC-16`).
  - Synchronized Section 3.4 (N-06), Competitor Matrix in Section 3.5, Feature 5.1.4, Feature 5.1.5, Mermaid Workflow 2, and the workflow narrative in `vision_document.md`.
* **Rationale:**
  - Reflects real-world tutoring dynamics: parents and tutors prefer speaking directly rather than clicking through rigid calendar booking wizards.
  - Establishes clear, enforceable platform deadlines (24 hours to report schedule after deposit; 24 hours post-trial to confirm or cancel).
  - Guarantees fairness: prepaid classes lock in immediately without trial delays, while postpaid classes protect families with a trial lesson while holding tutors accountable through the 100k deposit and strict post-trial fee settlement.
  - Ensures reserve tutors are promptly notified via automated emails as soon as any class reaches `Assigned` status.
