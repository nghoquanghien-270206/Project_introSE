# Use-Case Diagrams: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Overview
This document contains the complete collection of **UML Use-Case Diagrams** for the TutorBridge platform in **Project Assignment 3 (PA3)**, modeled using Mermaid syntax. These diagrams serve as the formal visual foundation for all subsequent Use-Case Specifications.

---

## 2. Actor Specialization & Hierarchy Diagram

* **Learner (Parent / Student):** A registered user seeking tutoring services, searching profiles, posting tuition requests, coordinating lessons directly, and submitting reviews.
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
        Applicant["Tutor Applicant (Registered User)"]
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
    T --- UC18
    T --- UC21
    T --- UC25
    Applicant --- UC25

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

#### Business Rules

* **Public Access (`UC-26` / `HOME-01`):** Guests can browse the public landing page without authentication. Registration, sign-in, sign-out and eligible mode switching are optional extensions of the landing experience.
* **Protected Entry:** Guest actions requiring authentication open `SignInRequired` and preserve the intended destination or selected tutor context. After authentication and required verification, recheck permissions before returning to that destination; navigation does not submit the action automatically.
* **Registration (`UC-01`):** Email/password registration requires a 6-digit Email OTP to verify email ownership before account activation. First-time Google registration follows the Google sign-in branch of `UC-02`.
* **Sign-In (`UC-02`):** Users sign in with Email & Password or Google OAuth 2.0. Password sign-in requires a verified email account. Authenticated administrators are routed to `/admin` according to their authorization.
* **Password Recovery (`UC-04`):** Password-based accounts recover access through a single-use, expiring email reset link. Email OTP is for registration verification, not password recovery; public responses do not disclose whether an account exists.
* **Dual-Role Eligibility (`UC-05`):** New users begin in Learner Mode. Tutor Mode becomes available only after tutor approval; eligible users switch modes on the same account without registering a second identity.
* **Account and Session (`UC-06` / `UC-03`):** Personal account management is separate from tutor onboarding and approval. Sign-out ends the authenticated session and returns the user to the public state; protected destinations require authentication again.

See the [Authentication subsystem scope](use_case_model.md#51-subsystem-1-authentication--dual-role-switching-quang-hiển) and [authentication use-case specifications](authentication_use_cases.md) for the corresponding requirements.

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

#### Business Rules

* **Flexible Tutor Identification:** Tutors may be university students, licensed teachers, or qualified educators (no rigid age restriction). Verification supports multiple credential types: Student Cards, Teacher ID/Badges, Degrees, or Certifications.
* **Schedule Ownership Protocol:** Tutors do not post arbitrary class slots on the platform. Learners declare their weekly availability slots when posting requests (`UC-14`), and Tutors coordinate directly after contact release. Initial reports follow UC-17: prepaid flexible within 24h of fee receipt; postpaid first trial for both modes plus flexible recurring schedule within 24h of deposit receipt.
* **View Calendar (`UC-11`):** Read recorded appointments and Learner availability from `UC-14` / `UC-REQ-02`; applications originate in `UC-15`. UC-11 does not edit availability or submit schedule changes. Eligible actions hand off to `UC-17`.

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

#### Business Rules

* **Tuition basis:** Use four weeks per month: monthly tuition = price/session × sessions/week × 4, or price/hour × hours/session × sessions/week × 4. This monthly tuition is the basis for the 30%/35% brokerage fee. For unequal fixed session lengths, use price/hour × total scheduled hours/week × 4; flexible availability windows are options, not the number of lessons purchased.
* **Fixed schedule (UC-14a):** Learner specifies weekly days and custom start/end times; no automatic in-app trial date selection.
* **Flexible availability (UC-14b):** Available windows are separate from intended sessions/week and hours/session. Reporting starts after verified payment releases learner contact details, not at selection. Prepaid with flexible availability: agree and report the official recurring days and times within 24h of prepaid fee receipt (fee_paid_at + 24h); a fixed schedule already posted by the Learner needs no repeat report. Postpaid: within deposit_paid_at + 24h, report the official recurring schedule for flexible requests and the first trial date, start and end time for both fixed and flexible requests; retain the posted fixed recurring schedule. Initial reporting occurs before the trial, separately from the post-trial decision window.
* **Selection and reserve:** Selection is not assignment. The selected tutor receives an email containing the class ID, monthly tuition basis, eligible plans, amount payable (prepaid fee or 100,000 VND deposit), and deadline to open a payment session: selected_at + 24h. Each QR remains valid for a full 15 minutes from qr_created_at, including when opened at hour 23:59. For postpaid continuation, confirm and open the fee session by first_trial_end_at + 24h, then receive the same full 15 minutes to pay. Bank receipt time determines timeliness; delayed reconciliation does not make an on-time receipt late. Actual late transfers go to Admin review (UC-22), not automatic assignment. Other applicants remain Pending throughout the postpaid trial. Notify/close reserves only when verified full eligible fee payment records Assigned. After cancellation/reopening, Learner selects another pending applicant.
* **Relationships:** Viewing a profile optionally extends searching (UC-13 → UC-12). Tutor application and Learner queue management are separate goals; application data populates the queue without an extend relationship.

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
        UC16_Select(["Learner Selects One Applicant"]):::included
        UC16_PaymentEmail(["Email Selected Tutor: Amount and QR-Opening Deadline"]):::included
        UC16_Reserve(["Hold Applications Pending Until Verified Assignment"]):::included
        UC16_Notify(["Notify Unselected Applicants Upon Class Assignment"]):::extended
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

    UC13 -.->|«extend»: open a profile| UC12
    UC14 -.->|«include»| UC14_Sched

    UC14_Fixed -->|Generalization| UC14_Sched
    UC14_Flex -->|Generalization| UC14_Sched

    %% UC15 applications populate the UC16 queue; separate actor goals.

    UC16 -.->|«include»| UC16_Select
    UC16_Select -.->|«include»| UC16_PaymentEmail
    UC16_PaymentEmail -.-> ActorEmail
    UC16 -.->|«include»| UC16_Reserve
    UC16_Notify -.->|«extend»: verified class assignment| UC16
    UC16_Notify -.-> ActorEmail

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f3e8ff,stroke:#7c3aed;
```

---

### 4.4. Subsystem 4: Class Confirmation, Fee Settlement, Dispute & AI Assistant (Nguyễn Thúy Hiền)

#### Business Rules

* **UC-17:** No in-app trial booking. Reporting starts after verified payment releases learner contact details, not at selection. Prepaid with flexible availability: agree and report the official recurring days and times within 24h of prepaid fee receipt (fee_paid_at + 24h); a fixed schedule already posted by the Learner needs no repeat report. Postpaid: within deposit_paid_at + 24h, report the official recurring schedule for flexible requests and the first trial date, start and end time for both fixed and flexible requests; retain the posted fixed recurring schedule. Initial reporting occurs before the trial, separately from the post-trial decision window.
* **UC-18 / payment policy:** During 01/12/2026–31/01/2027 inclusive (Vietnam time), selected tutors may choose 30% prepaid or 35% postpaid with a separate 100,000 VND deposit. From 01/02/2027, new commitments use 35% prepaid only; valid deposits paid during the pilot retain the postpaid terms even if the first lesson occurs later.
* **UC-18 / fee basis:** Use four weeks per month: monthly tuition = price/session × sessions/week × 4, or price/hour × hours/session × sessions/week × 4. This monthly tuition is the basis for the 30%/35% brokerage fee. For unequal fixed session lengths, use price/hour × total scheduled hours/week × 4; flexible availability windows are options, not the number of lessons purchased.
* **Payment and decision deadlines:** Selection is not assignment. The selected tutor receives an email containing the class ID, monthly tuition basis, eligible plans, amount payable (prepaid fee or 100,000 VND deposit), and deadline to open a payment session: selected_at + 24h. Each QR remains valid for a full 15 minutes from qr_created_at, including when opened at hour 23:59. For postpaid continuation, confirm and open the fee session by first_trial_end_at + 24h, then receive the same full 15 minutes to pay. Bank receipt time determines timeliness; delayed reconciliation does not make an on-time receipt late. Actual late transfers go to Admin review (UC-22), not automatic assignment.
* **Postpaid assignment:** First trial lesson has normal tuition; reserve applications remain Pending. Deposit is not deducted from the full 35% fee. Only verified timely full fee settlement records Assigned and triggers reserve closure/email; ordinary deposit refund under UC-18 occurs within 24h of verification. Parent-fault and genuinely late-transfer cases require UC-22 arbitration.
* **Prepaid assignment:** Verified timely full payment records Assigned, releases contact details and notifies reserves; no trial. Flexible requests still need the initial recurring schedule report.
* **UC-19:** Insurance ends at 23:59 on the 30th calendar day after official start, Vietnam time.
* **UC-21:** General support/insurance accept factual text, with optional photos. Parent-fault deposit refund requires evidence or an Admin parent-contact log and Admin verification; self-declared text alone cannot establish eligibility.
* **UC-22:** Center contacts parent to verify stoppage; reopen via UC-16 if the parent wants another tutor. Deposit arbitration is separate from ordinary UC-18 deposit refund.
* **UC-25:** Registered Tutor Applicants can use AI CV before approval; Verified Tutors can also use it. Both associate with UC-25 and Google Gemini AI.

```mermaid
flowchart LR
    ActorLearner["Learner"]
    ActorTutor["Verified Tutor"]
    ActorApplicant["Tutor Applicant (Registered User)"]
    ActorAdmin["Administrator"]
    ActorQR["VietQR Gateway"]
    ActorEmail["Email Service"]
    ActorAI["Google Gemini AI"]

    subgraph SubsystemOperations ["Boundary: Class Confirmation, Financial Settlement & Disputes"]
        UC17(["UC-17: Report Schedule & Confirm Class Assignment"])
        UC17_Report(["UC-17a: Initial Schedule Report after Contact Release"]):::extended
        UC17_Confirm(["UC-17b: Confirm Continuation / Open Fee QR by Trial End + 24h"]):::specialized
        UC17_Cancel(["UC-17c: Cancel Class Assignment with Mandatory Reason"]):::specialized

        UC18(["UC-18: Settle Fee via VietQR"])
        UC18_Prepaid(["Prepaid: Pilot 30%; New Commitments from 01/02/2027 35% (No Trial)"]):::specialized
        UC18_Postpaid(["Pilot 35% Postpaid: Separate 100k Deposit; Full 35% Fee"]):::specialized
        UC19(["UC-19: Claim 30-Day Insurance Refund"])
        UC20(["UC-20: Direct In-App Messaging"])
        UC21(["UC-21: Submit Dispute Ticket"])
        UC21_Evidence(["Upload Evidence Photos (Optional; Deposit Proof or Admin Log)"]):::extended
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
    ActorApplicant --- UC25

    ActorAdmin --- UC22

    %% Schedule & Confirmation relationships
    UC17_Report -.->|«extend»: prepaid flexible or postpaid| UC17
    UC17_Confirm -->|Generalization| UC17
    UC17_Cancel -->|Generalization| UC17
    UC17_Confirm -.->|Triggers| UC18_Postpaid

    %% Payment & Dispute relationships
    UC18_Prepaid -->|Generalization| UC18
    UC18_Postpaid -->|Generalization| UC18
    UC18 -.-> ActorQR

    %% Email Notifications upon Class Assignment
    UC18_Postpaid -.->|Only after verified full fee: assignment email| ActorEmail
    UC18_Prepaid -.->|Only after verified full fee: assignment email| ActorEmail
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
