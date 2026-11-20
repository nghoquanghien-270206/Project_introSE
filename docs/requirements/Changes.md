# Changes Report: Project Assignment 3 (PA3)
> **Course:** CSC13002 - Introduction to Software Engineering  
> **Project:** TutorBridge (Group 10)  
> **Sprint:** Sprint 3 (PA3 - 2nd Submission)  
> **Date:** 16/11/2026  

This document tracks all modifications, enhancements, and corrections made to the project deliverables for **Project Assignment 3 (PA3)** compared to the previous **PA2** submission, strictly addressing Instructor and Teaching Assistant (TA) feedback.

---

## Section A: Revised Project Plan (2nd Submission)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Thúy Hiền

*(Section A is maintained by Team Leader Nguyễn Thúy Hiền covering schedule adjustments, risk management updates, Notion Scrum tracking alignments, and Sprint 3–5 granular task allocations based on TA feedback).*

---

## Section B: Detailed Vision Document (2nd Submission)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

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

### 5. Flexible Trial Booking & Schedule Reporting Protocol (Section 3.4, 3.5, 5.1.4 & 5.2.2)
* **Previous State (PA2):**
  - Learners were rigidly required to specify a minimum of at least 2 free days / available slots per week when submitting a tuition request or booking a trial lesson (*"minimum 2 free days per week"*).
  - Tutors picked a slot from availability without a formal protocol for locking recurring weekly schedules or handling post-trial arrangements.
* **Updated State (PA3):**
  - Completely eliminated the restrictive "minimum 2 free days" requirement.
  - Introduced dual flexible scheduling options for learners:
    1. **Fixed Recurring Schedule (Lịch học cố định):** Learners specify their fixed recurring weekly learning schedule (e.g., Monday & Wednesday 18:00–20:00). Applicant tutors select one of the earliest two upcoming days in this schedule to conduct the trial lesson.
    2. **Flexible Free Slots & Negotiation (Giờ rảnh & Thống nhất lịch):** Learners provide general free time windows to negotiate with the tutor. Following the first trial lesson, the tutor has the mandatory obligation to report the finalized recurring schedule back to the center/platform.
  - Synchronized schedule reporting with the **24-hour continuation-confirmation deadline** (`continuation_due_at = first_lesson_end_at + 24h`): Tutors submit the agreed recurring schedule simultaneously with confirming class continuation and settling fees.
  - Updated Section 3.4 (N-06), Competitor Matrix in Section 3.5, Feature 5.1.4, Mermaid Workflow 2, and the workflow narrative in `vision_document.md`.
* **Rationale:**
  - Accommodates practical parent and student scheduling habits: some families require strict fixed slots to avoid clashes with other subjects, while others need flexibility to negotiate based on tutor availability.
  - Eliminates artificial barriers (the 2-day minimum constraint) while guaranteeing that official recurring class schedules are systematically captured and tracked for calendar management, attendance tracking, and 30-day insurance coverage.
