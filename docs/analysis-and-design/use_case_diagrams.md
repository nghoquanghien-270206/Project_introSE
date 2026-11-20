# Use-Case Diagrams: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Overview
This document contains the complete collection of **UML Use-Case Diagrams** for the TutorBridge platform in **Project Assignment 3 (PA3)**, modeled using Mermaid syntax. These diagrams serve as the formal visual foundation for all subsequent Use-Case Specifications.

---

## 2. Actor Specialization & Hierarchy Diagram

* **Learner (Parent / Student):** A registered user seeking tutoring services, searching profiles, posting tuition requests, booking trial lessons, and submitting reviews.
* **Tutor (Student, Teacher, or Qualified Educator):** Any eligible individual regardless of age or institution, verified flexibly via Student ID, Teacher Badge, Degree, or Teaching Qualification.
* **Administrator (Admin):** A specialized registered user (`is_admin = true`) platform operator auditing credentials, resolving disputes, and overseeing transactions.

```mermaid
flowchart TD
    Guest["Guest / Visitor"]
    User["Registered User"]
    Learner["Learner (Parent/Student)"]
    Tutor["Tutor (Student, Teacher, Educator)"]
    Admin["Administrator"]

    Guest -.->|Signs up & Activates| User
    Learner -->|Generalization| User
    Tutor -->|Generalization| User
    Admin -->|Generalization| User
    
    classDef actor fill:#f9f9f9,stroke:#333,stroke-width:2px;
    class Guest,User,Learner,Tutor,Admin actor;
```

---

## 3. High-Level System Use-Case Diagram

```mermaid
flowchart LR
    subgraph Users ["Actors"]
        direction TB
        G["Guest"]
        L["Learner"]
        T["Tutor"]
        A["Admin"]
    end

    subgraph Boundary ["TutorBridge Platform Boundary"]
        direction TB
        subgraph Sub1 ["1. Authentication & Roles (Quang Hiển)"]
            HOME01(["UC-26 (HOME-01): Public Landing & Role-Based Entry"])
            UC01(["UC-01: Register with Email OTP"])
            UC02(["UC-02: Sign In"])
            UC03(["UC-03: Sign Out"])
            UC04(["UC-04: Reset Password"])
            UC05(["UC-05: Toggle Dual-Role Mode"])
            UC06(["UC-06: Manage Account Details"])
        end

        subgraph Sub2 ["2. Tutor Onboarding & Schedule (Trọng Nhân)"]
            UC07(["UC-07: Submit Tutor Verification"])
            UC09(["UC-09: Audit Tutor Credentials"])
            UC11(["UC-11: View Calendar"])
        end

        subgraph Sub3 ["3. Search & Class Board (Anh Võ)"]
            UC12(["UC-12: Search & Filter Tutors"])
            UC14(["UC-14: Post Tuition Request"])
            UC15(["UC-15: Apply for Class"])
            UC16(["UC-16: Manage Applications Queue"])
        end

        subgraph Sub4 ["4. Confirmation, Payment, Dispute & AI (Thúy Hiền)"]
            UC17(["UC-17: Report Schedule & Confirm Assignment"])
            UC18(["UC-18: Settle Fee via VietQR"])
            UC21(["UC-21: Submit Dispute Ticket"])
            UC22(["UC-22: Arbitrate Dispute"])
            UC24(["UC-24: AI Search Assistant"])
            UC25(["UC-25: AI CV Generator"])
        end
    end

    subgraph External ["External Services"]
        direction TB
        ExtEmail["Email Service (OTP/Alerts)"]
        ExtQR["VietQR Payment Gateway"]
        ExtAI["Google Gemini AI"]
    end

    %% Guest associations
    G --- HOME01
    G --- UC01
    G --- UC02
    G --- UC04
    G --- UC12

    %% Learner associations
    L --- HOME01
    L --- UC02
    L --- UC03
    L --- UC06
    L --- UC12
    L --- UC14
    L --- UC16
    L --- UC17
    L --- UC17_Sched
    L --- UC21
    L --- UC24

    %% Tutor associations (Tutor applies for class, does NOT post tuition request)
    T --- HOME01
    T --- UC02
    T --- UC03
    T --- UC05
    T --- UC06
    T --- UC07
    T --- UC11
    T --- UC15
    T --- UC17
    T --- UC17_Sched
    T --- UC18
    T --- UC21
    T --- UC25

    %% Admin associations (Includes session authentication & operational oversight)
    A --- UC02
    A --- UC03
    A --- UC09
    A --- UC22

    %% External associations
    UC01 -.-> ExtEmail
    UC04 -.-> ExtEmail
    UC18 -.-> ExtQR
    UC22 -.-> ExtQR
    UC24 -.-> ExtAI
    UC25 -.-> ExtAI
```

---

## 4. Decomposed Subsystem Use-Case Diagrams

### 4.1. Subsystem 1: Authentication & Dual-Role Switching (Quang Hiển)

`HOME-01` supports public browsing without authentication. Sign-in, registration, sign-out and eligible mode switching are optional extensions. Protected role entry preserves the destination through the shared `SignInRequired` modal; navigation does not submit the intended action automatically. See the [condensed HOME-01 specification](use_case_model.md#511-home-01--public-landing--role-based-entry).

```mermaid
flowchart LR
    ActorGuest["Guest"]
    ActorUser["Registered User"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]
    ActorEmail["Email Service"]

    subgraph SubsystemAuth ["Boundary: Authentication & Account Management"]
        HOME01(["UC-26 (HOME-01): Public Landing & Role-Based Entry"])
        HOME01_Protected(["Protected Role Entry: SignInRequired"]):::extended
        UC01(["UC-01 (AUTH-01): Register Account"])
        UC01_OTP(["Send 6-Digit Email OTP"]):::included
        UC02(["UC-02 (AUTH-02): Sign In"])
        UC02_Email(["Sign In with Email/Password"]):::specialized
        UC02_Google(["Sign In with Google OAuth 2.0"]):::specialized
        UC02_Admin(["Redirect to Admin Portal (if is_admin)"]):::extended
        UC03(["UC-03 (AUTH-03): Sign Out"])
        UC04(["UC-04 (AUTH-04): Reset Password"])
        UC04_Email(["Verify Email Reset Link"]):::included
        UC05(["UC-05 (AUTH-05): Toggle Dual-Role Mode"])
        UC06(["UC-06 (AUTH-06): Manage Account Details"])
    end

    ActorGuest --- HOME01
    ActorUser --- HOME01
    ActorTutor --- HOME01
    ActorGuest --- UC01
    ActorGuest --- UC02
    ActorGuest --- UC04
    ActorUser --- UC02
    ActorUser --- UC03
    ActorUser --- UC06
    ActorTutor --- UC05
    ActorAdmin --- UC02
    ActorAdmin --- UC03

    %% Relationships
    UC01 -.->|«extend»: guest chooses registration| HOME01
    UC02 -.->|«extend»: guest chooses sign-in| HOME01
    UC03 -.->|«extend»: user chooses sign-out| HOME01
    UC05 -.->|«extend»: eligible tutor switches mode| HOME01
    HOME01_Protected -.->|«extend»: guest starts protected action| HOME01
    HOME01_Protected -.->|Preserve next=/tutor/profile| TutorEntry["UC-07: Tutor Onboarding"]
    HOME01_Protected -.->|Preserve next=/requests/new| LearnerEntry["UC-14: Post Tuition Request"]
    HOME01_Protected -.->|Preserve selected tutor destination| TutorCardEntry["Tutor-card trial action"]
    UC01 -.->|«include»| UC01_OTP
    UC01_OTP -.-> ActorEmail

    UC02_Email -->|Generalization| UC02
    UC02_Google -->|Generalization| UC02
    UC02_Admin -.->|«extend»| UC02

    UC04 -.->|«include»| UC04_Email
    UC04_Email -.-> ActorEmail

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f0f0f0,stroke:#666;
```

---

### 4.2. Subsystem 2: Tutor Onboarding, Academic Verification & Schedule (Trọng Nhân)

> **Clarifications (Peer Review):**
> - **Flexible Tutor Identification:** Tutors may be university students, licensed teachers, or qualified educators (no rigid age restriction). Verification supports multiple credential types: Student Cards, Teacher ID/Badges, Degrees, or Certifications.
> - **Schedule Ownership Protocol:** Tutors do not post arbitrary class slots on the platform. Learners declare their weekly availability slots when posting requests (`UC-14`), and Tutors propose compatible trial slots accordingly (`UC-17`). Subsequent official teaching schedules are negotiated and finalized privately between Tutor and Learner.
> - **View Calendar (`UC-11`):** Read recorded appointments and Learner availability from `UC-14` / `UC-REQ-02`; applications originate in `UC-15`. UC-11 does not edit availability or submit schedule changes. Eligible actions hand off to `UC-17`.

```mermaid
flowchart LR
    ActorUser["Registered User"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]

    subgraph SubsystemTutor ["Boundary: Tutor Onboarding & Profile Verification"]
        UC07(["UC-07 (TUT-01): Submit Application"])
        UC07_Upload(["Upload Credentials (ID / Degree / Teacher Badge)"]):::included
        UC08(["UC-08 (TUT-02): Track Verification Status"])
        UC09(["UC-09 (TUT-03): Review & Audit Credentials"])
        UC09_Reject(["Reject with Feedback"]):::extended
        UC10(["UC-10 (TUT-04): Manage Teaching Profile"])
        UC11(["UC-11 (TUT-05): View Calendar"])
    end

    ActorUser --- UC07
    ActorUser --- UC08
    ActorTutor --- UC10
    ActorTutor --- UC11
    ActorAdmin --- UC09

    %% Relationships
    UC07 -.->|«include»| UC07_Upload
    UC09_Reject -.->|«extend»| UC09
    UC11 -.->|Reads Learner availability| AvailabilitySource["UC-14 / UC-REQ-02: Learner Availability"]
    UC11 -.->|Eligible schedule action| ScheduleAction["UC-17: Schedule Reporting & Confirmation"]

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
```

---

### 4.3. Subsystem 3: Tuition Request, Search/Filter & Class Board (Ức Nguyễn Anh Võ)

> **Clarifications & Business Rule Boundaries (Peer Review - Trọng Nhân 20/11):**
> - **Dual Scheduling Options on Tuition Request:** When posting a tuition request (`UC-14`), the Learner is not restricted to rigid shifts. The system provides two distinct scheduling options (`UC-14_Sched`):
>   1. **Fixed Recurring Schedule (`UC-14a`):** Learner specifies exact weekly study days and custom time windows (e.g., Tuesday & Thursday, 18:30 - 20:30). Applicant tutors select one of the earliest two upcoming days to conduct the trial lesson.
>   2. **Flexible Free Slots & Arrangement (`UC-14b`):** Learner selects flexible available hours. Applicant tutor proposes a trial slot. After the first trial session, tutor and learner agree on the official recurring schedule; the tutor is strictly obligated to report this finalized schedule back to the platform within the 24-hour continuation window (`first_lesson_end_at + 24h`).

```mermaid
flowchart LR
    ActorLearner["Learner"]
    ActorTutor["Verified Tutor"]
    ActorAI["Gemini AI API"]
    ActorEmail["Email Service"]

    subgraph SubsystemSearch ["Boundary: Tuition Request & Marketplace Search"]
        UC12(["UC-12: Search & Filter Tutors"])
        UC24(["UC-24: Consult AI Search Assistant"]):::extended
        UC13(["UC-13: View Detailed Profile"])
        UC14(["UC-14: Post Tuition Request"])
        UC14_Sched(["Select Schedule Option"]):::included
        UC14_Fixed(["Specify Fixed Recurring Schedule"]):::specialized
        UC14_Flex(["Select Flexible Free Slots & Arrange"]):::specialized
        UC15(["UC-15: Browse Class Board & Apply for Class"])
        UC16(["UC-16: Manage Applications Queue"])
        UC16_Reserve(["Hold Applications in Reserve During Trial"]):::included
        UC16_Notify(["Notify Unselected Applicants Upon Class Assignment"]):::included
    end

    %% Learner interactions (Posts class, searches, reviews queue)
    ActorLearner --- UC12
    ActorLearner --- UC13
    ActorLearner --- UC14
    ActorLearner --- UC16

    %% Tutor interaction: ONLY applies for class (does NOT post tuition request)
    ActorTutor --- UC15

    %% Relationships
    UC24 -.->|«extend»| UC12
    UC24 -.-> ActorAI

    UC12 -.->|«extend»| UC13
    UC14 -.->|«include»| UC14_Sched

    UC14_Fixed --|> UC14_Sched
    UC14_Flex --|> UC14_Sched

    UC15 -.->|«extend»| UC16

    UC16 -.->|«include»| UC16_Reserve
    UC16 -.->|«include»| UC16_Notify
    UC16_Notify -.-> ActorEmail

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f3e8ff,stroke:#7c3aed;
```

---

### 4.4. Subsystem 4: Class Confirmation, Fee Settlement, Dispute & AI Assistant (Nguyễn Thúy Hiền)

> **Clarifications & Business Rule Boundaries (Trial Booking Elimination & Class Assignment Protocol):**
> - **UC-17 (Elimination of In-App Trial Booking):** In-app trial booking has been completely eliminated. The platform no longer hosts trial booking calendar wizards. Tutors coordinate directly with learners (outside the platform or via in-app chat) to arrange lesson times and report schedule milestones to the center.
> - **UC-17 / UC-18 (Postpaid Matching & Reporting Deadlines):** 
>   - Tutors pay a 100,000 VND commitment deposit via VietQR to unlock learner contact details.
>   - **24-Hour Schedule Reporting Deadline (`deposit_paid_at + 24h`):** The tutor has strictly 24 hours to coordinate with the learner and report back to the center on the platform: (1) Official recurring schedule (days of the week), and (2) First trial lesson date and time (hour/day).
>   - **24-Hour Post-Trial Decision Window (`first_trial_end_at + 24h`):** Within 24 hours after the trial lesson ends, the tutor is responsible for taking one of two formal actions with the center:
>     - **Agree to Take Class (Confirm Continuation):** Opens a dedicated 15-minute dynamic VietQR payment session to settle the full 35% fee. Upon payment verification, class status transitions to `Assigned`, the 100,000 VND deposit is automatically refunded within 24 hours, and automated emails are sent to all pending applicants in the reserve queue (`UC-16`).
>     - **Cancel Class Assignment:** The tutor submits a cancellation request with a mandatory explanation of reasons for center review and deposit arbitration; the class is reopened for reserve applicants.
> - **UC-18 (Prepaid Matching Protocol - No Trial):** For the 30% prepaid option (pilot window 01/12/2026 - 31/01/2027), the tutor settles the 30% fee immediately via VietQR. Upon payment, the class is **immediately Assigned** (`Đã giao lớp`), **there is NO trial lesson**, and the system automatically sends notification emails to all pending applicants that the class has been assigned. From 01/02/2027 onwards, all new commitments adopt 35% prepaid only.
> - **UC-19 (30-Day Insurance Validity):** Insurance validity extends until **23:59 on the 30th calendar day** following the official start date (Vietnam Time / ICT UTC+7). If an assigned class stops early, pro-rata refund is calculated for untaught sessions.
> - **UC-21 (Evidence Requirements by Ticket Type):** General support and 30-day insurance refund: factual text explanation is sufficient, photos optional (`«extend»`). Deposit refund due to parent fault: mandatory evidence (parent message screenshots) or official Admin parent contact log.
> - **UC-22 (Arbitration & Reserve Queue Reactivation):** Center contacts parent to verify stoppage; if parent agrees to recruit a new tutor, system transitions to `UC-16` to re-activate candidates in the Reserve Pool.
> - **UC-25 (AI CV Generator):** Explicitly maps `Verified Tutor` -> `UC-25` -> `Google Gemini AI`.

```mermaid
flowchart LR
    ActorLearner["Learner"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]
    ActorQR["VietQR Gateway"]
    ActorEmail["Email Service"]
    ActorAI["Google Gemini AI"]

    subgraph SubsystemOperations ["Boundary: Class Confirmation, Financial Settlement & Disputes"]
        UC17(["UC-17: Report Schedule & Confirm Class Assignment"])
        UC17_Report(["Report Recurring Days & First Trial Date (Postpaid 24h)"]):::included
        UC17_Confirm(["Confirm Continuation & Pay 35% Fee"]):::specialized
        UC17_Cancel(["Cancel Class Assignment with Mandatory Reason"]):::specialized

        UC18(["UC-18: Settle Fee via VietQR"])
        UC18_Prepaid(["30% Prepaid (Immediate Assignment, No Trial)"]):::specialized
        UC18_Postpaid(["35% Postpaid (100k Deposit + Post-Trial 35%)"]):::specialized
        UC19(["UC-19: Claim 30-Day Insurance Refund"])
        UC20(["UC-20: Direct In-App Messaging"])
        UC21(["UC-21: Submit Dispute Ticket"])
        UC21_Evidence(["Upload Evidence Photos (Optional / Req for Deposit)"]):::extended
        UC22(["UC-22: Arbitrate Dispute & Deposit Refund"])
        UC22_Refund(["Approve VietQR Refund"]):::extended
        UC22_Reopen(["Reopen Class & Reactivate Reserve Queue"]):::extended
        UC23(["UC-23: Submit Rating & Review"])
        UC25(["UC-25: Generate AI Tutor Bio / CV"]):::extended
    end

    %% Learner & Tutor interactions
    ActorLearner --- UC20
    ActorLearner --- UC21
    ActorLearner --- UC23

    ActorTutor --- UC17
    ActorTutor --- UC18
    ActorTutor --- UC19
    ActorTutor --- UC20
    ActorTutor --- UC21
    ActorTutor --- UC25

    ActorAdmin --- UC22

    %% Schedule & Confirmation relationships
    UC17 -.->|«include»| UC17_Report
    UC17_Confirm --|> UC17
    UC17_Cancel --|> UC17
    UC17_Confirm -.->|Triggers| UC18_Postpaid

    %% Payment & Dispute relationships
    UC18_Prepaid -->|Generalization| UC18
    UC18_Postpaid -->|Generalization| UC18
    UC18 -.-> ActorQR

    %% Email Notifications upon Class Assignment
    UC17_Confirm -.->|Triggers Email| ActorEmail
    UC18_Prepaid -.->|Triggers Email| ActorEmail
    ActorEmail -.->|Notifies Assignment| UC16_Ref["UC-16 (Pending Reserve Tutors)"]

    UC21_Evidence -.->|«extend»| UC21
    UC22_Refund -.->|«extend»| UC22
    UC22_Refund -.-> ActorQR
    UC22_Reopen -.->|«extend»| UC22
    UC22_Reopen -.->|Triggers| UC16_Ref

    UC25 -.-> ActorAI

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f0f0f0,stroke:#666;
```
