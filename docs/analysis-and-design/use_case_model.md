# Use-Case Model & System Inventory: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Introduction & Objectives
This document provides the consolidated **Use-Case Inventory** and **Mermaid Use-Case Models** for the **TutorBridge** platform in **Project Assignment 3 (PA3)**. It formally defines:
1. **System Actors** and actor generalization hierarchies.
2. **Consolidated Use-Case Inventory** spanning all 9 core functional groups from the Vision Document, mapped 1:1 to specific team member responsibilities and module specifications (including Quang Hiển's `AUTH-01` through `AUTH-06`).
3. **High-Level System Use-Case Model** illustrating key actor interactions and system boundaries.
4. **Decomposed Subsystem Use-Case Diagrams** detailing `«include»`, `«extend»`, and generalization relationships.
5. **Requirements Traceability Matrix** confirming 100% functional requirement coverage.

---

## 2. Actors & Generalization Hierarchy

### 2.1. Primary & Secondary Actors
* **Guest / Unregistered User:** A visitor browsing public tutor listings, viewing marketplace overviews, and registering accounts.
* **Registered User:** An authenticated user with verified credentials (base actor).
  * **Learner (Parent / Student):** A registered user seeking tutoring services, searching profiles, posting tuition requests, booking trial lessons, and submitting reviews.
  * **Tutor (University Student Tutor):** A registered user applying to teach, managing academic credentials, setting schedules, applying for classes, and receiving payments.
* **Administrator (Admin):** Platform operator responsible for credential verification, dispute arbitration, and platform oversight.
* **External Systems / Services:**
  * **Google OAuth 2.0:** Third-party identity provider for fast single sign-on.
  * **Email Service (SMTP / Resend):** Automated delivery of 6-digit Email OTPs, password resets, receipts, and alert notifications.
  * **VietQR Gateway:** Dynamic QR payment generation and webhook transaction reconciliation.
  * **Google Gemini AI API:** LLM services powering query parsing and CV/bio generation.

### 2.2. Actor Hierarchy Diagram

```mermaid
flowchart TD
    Guest["Guest / Visitor"]
    User["Registered User"]
    Learner["Learner (Parent/Student)"]
    Tutor["Tutor (Student Tutor)"]
    Admin["Administrator"]

    Guest -.->|Signs up & Activates| User
    Learner -->|Generalization| User
    Tutor -->|Generalization| User
    
    classDef actor fill:#f9f9f9,stroke:#333,stroke-width:2px;
    class Guest,User,Learner,Tutor,Admin actor;
```

---

## 3. Consolidated Use-Case Inventory

The table below breaks down the 9 functional groups into **25 distinct Use Cases**, fully reconciling provisional module IDs (`AUTH-01..06`, `SRCH-01..02`, `REQ-01..03`) with system-wide IDs and responsible team members:
* **Quang Hiển:** Authentication & Role Management (`UC-01` to `UC-06` / `AUTH-01` to `AUTH-06`).
* **Trọng Nhân:** Tutor Profile, Academic Verification & Schedule (`UC-07` to `UC-11`).
* **Anh Võ (Author):** Tuition Request, Search/Filter & Class Board (`UC-12` to `UC-16`).
* **Thúy Hiền:** Trial Booking, Fee Settlement, Dispute & AI Assistant (`UC-17` to `UC-25`).

| System ID | Module ID | Use Case Name | Primary Actor | Functional Group (Vision Doc) | Responsible Member | Key Relationships |
| :---: | :---: | :--- | :---: | :--- | :---: | :--- |
| **UC-01** | `AUTH-01` | Register Account with Email OTP | Guest | 5.1.1. Authentication & Roles | Quang Hiển | `«include»` Send Email OTP |
| **UC-02** | `AUTH-02` | Sign In | User / Guest | 5.1.1. Authentication & Roles | Quang Hiển | Specializes: Email/Pass, Google OAuth |
| **UC-03** | `AUTH-03` | Sign Out | User | 5.1.1. Authentication & Roles | Quang Hiển | Session termination |
| **UC-04** | `AUTH-04` | Reset Forgotten Password | Guest / User | 5.1.1. Authentication & Roles | Quang Hiển | `«include»` Verify Reset Token via Email |
| **UC-05** | `AUTH-05` | Toggle Dual-Role Mode | Tutor | 5.1.1. Authentication & Roles | Quang Hiển | Precondition: Verified Tutor Status |
| **UC-06** | `AUTH-06` | Manage Account Details & Avatar | User | 5.1.1. Authentication & Roles | Quang Hiển | Common base profile update |
| **UC-07** | `TUT-01` | Submit Tutor Application & Credentials | User | 5.1.2. Tutor Onboarding | Trọng Nhân | `«include»` Upload Student ID / Degree |
| **UC-08** | `TUT-02` | Track Verification Status | User / Tutor | 5.1.2. Tutor Onboarding | Trọng Nhân | Statuses: Pending, Approved, Rejected |
| **UC-09** | `TUT-03` | Review & Audit Tutor Credentials | Admin | 5.1.2. Tutor Onboarding | Trọng Nhân | `«extend»` Reject with Feedback |
| **UC-10** | `TUT-04` | Manage Tutor Teaching Profile | Tutor | 5.1.2. Tutor Onboarding | Trọng Nhân | Configure subjects, rates, locations |
| **UC-11** | `TUT-05` | Manage Availability & Calendar | Tutor | 5.1.4. Booking & Schedule | Trọng Nhân | Set weekly free slots |
| **UC-12** | `UC-SRCH-01` | Multi-Criteria Search & Filter Tutors | Learner / Guest | 5.1.3. Search & Class Board | **Anh Võ** | `«extend»` Consult AI Search Assistant |
| **UC-13** | `UC-SRCH-02` | View Tutor Profile & Verified Ratings | Learner / Guest | 5.1.3. Search & Class Board | **Anh Võ** | Displays verified badges & reviews |
| **UC-14** | `UC-REQ-01` | Post Tuition Request to Class Board | Learner | 5.1.3. Search & Class Board | **Anh Võ** | `«include»` Select Weekly Free Slots (`UC-REQ-02`) |
| **UC-15** | `CLASS-01` | Browse Class Board & Apply for Class | Tutor | 5.1.3. Search & Class Board | **Anh Võ** | Tutor reviews requests & applies (cannot post classes) |
| **UC-16** | `UC-REQ-03` | Manage Applications Queue & Reserve Pool | Learner / System | 5.1.3. Search & Class Board | **Anh Võ** | Holds applicants `Pending` in reserve during trial |
| **UC-17** | `BOOK-01` | Book Trial Lesson | Learner / Tutor | 5.1.4. Booking & Schedule | Thúy Hiền | `«include»` View Schedule, `«extend»` Reschedule/Cancel |
| **UC-18** | `FEE-01` | Settle Brokerage Fee via VietQR | Tutor | 5.1.5. Fee Settlement | Thúy Hiền | Options: 30% Prepaid / 35% Postpaid |
| **UC-19** | `FEE-02` | Claim 30-Day Insurance Refund | Tutor | 5.1.5. Fee Settlement | Thúy Hiền | Pro-rata refund calculation |
| **UC-20** | `CHAT-01` | Direct In-App Messaging | Learner & Tutor | 5.1.6. In-App Messaging | Thúy Hiền | Precondition: Matched pair |
| **UC-21** | `DISP-01` | Submit Dispute / Support Ticket | Learner / Tutor | 5.1.7. Dispute Support | Thúy Hiền | `«include»` Attach Evidence Photos |
| **UC-22** | `DISP-02` | Arbitrate Dispute & Approve Refund | Admin | 5.1.7. Dispute Support | Thúy Hiền | `«extend»` Trigger VietQR Transfer |
| **UC-23** | `RATE-01` | Submit Rating & Review | Learner | 5.1.8. Rating System | Thúy Hiền | Postcondition: Recalculate Score |
| **UC-24** | `AI-01` | Consult AI Smart Search Assistant | Learner | 5.1.9. AI Tools | Thúy Hiền | Integrates Google Gemini API |
| **UC-25** | `AI-02` | Generate AI Profile Bio / CV | Tutor | 5.1.9. AI Tools | Thúy Hiền | Integrates Google Gemini API |

---

## 4. High-Level System Use-Case Model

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
            UC11(["UC-11: Manage Calendar"])
        end

        subgraph Sub3 ["3. Search & Class Board (Anh Võ)"]
            UC12(["UC-12: Search & Filter Tutors"])
            UC14(["UC-14: Post Tuition Request"])
            UC15(["UC-15: Apply for Class"])
            UC16(["UC-16: Manage Applications Queue"])
        end

        subgraph Sub4 ["4. Booking, Payment, Dispute & AI (Thúy Hiền)"]
            UC17(["UC-17: Book Trial Lesson"])
            UC17_Sched(["UC-17a: Manage Trial Schedule & Rescheduling"])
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
    G --- UC01
    G --- UC02
    G --- UC04
    G --- UC12

    %% Learner associations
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

    %% Admin associations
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

## 5. Decomposed Subsystem Use-Case Diagrams

> [!NOTE]
> All UML Use-Case diagrams are also extracted and maintained in the dedicated document [`use_case_diagrams.md`](use_case_diagrams.md) to facilitate independent evaluation and grading per PA3 rubrics.

### 5.1. Subsystem 1: Authentication & Dual-Role Switching (Quang Hiển)

```mermaid
flowchart LR
    ActorGuest["Guest"]
    ActorUser["Registered User"]
    ActorTutor["Verified Tutor"]
    ActorEmail["Email Service"]

    subgraph SubsystemAuth ["Boundary: Authentication & Account Management"]
        UC01(["UC-01 (AUTH-01): Register Account"])
        UC01_OTP(["Send 6-Digit Email OTP"]):::included
        UC02(["UC-02 (AUTH-02): Sign In"])
        UC02_Email(["Sign In with Email/Password"]):::specialized
        UC02_Google(["Sign In with Google OAuth 2.0"]):::specialized
        UC03(["UC-03 (AUTH-03): Sign Out"])
        UC04(["UC-04 (AUTH-04): Reset Password"])
        UC04_Email(["Verify Email Reset Link"]):::included
        UC05(["UC-05 (AUTH-05): Toggle Dual-Role Mode"])
        UC06(["UC-06 (AUTH-06): Manage Account Details"])
    end

    ActorGuest --- UC01
    ActorGuest --- UC02
    ActorGuest --- UC04
    ActorUser --- UC02
    ActorUser --- UC03
    ActorUser --- UC06
    ActorTutor --- UC05

    %% Relationships
    UC01 -.->|«include»| UC01_OTP
    UC01_OTP -.-> ActorEmail

    UC02_Email -->|Generalization| UC02
    UC02_Google -->|Generalization| UC02

    UC04 -.->|«include»| UC04_Email
    UC04_Email -.-> ActorEmail

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef specialized fill:#f0f0f0,stroke:#666;
```

---

### 5.2. Subsystem 2: Tutor Onboarding, Academic Verification & Schedule (Trọng Nhân)

```mermaid
flowchart LR
    ActorUser["Registered User"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]

    subgraph SubsystemTutor ["Boundary: Tutor Onboarding & Profile Verification"]
        UC07(["UC-07 (TUT-01): Submit Application"])
        UC07_Upload(["Upload Student ID & Degree"]):::included
        UC08(["UC-08 (TUT-02): Track Verification Status"])
        UC09(["UC-09 (TUT-03): Review & Audit Credentials"])
        UC09_Reject(["Reject with Feedback"]):::extended
        UC10(["UC-10 (TUT-04): Manage Teaching Profile"])
        UC11(["UC-11 (TUT-05): Manage Calendar & Free Slots"])
    end

    ActorUser --- UC07
    ActorUser --- UC08
    ActorTutor --- UC10
    ActorTutor --- UC11
    ActorAdmin --- UC09

    %% Relationships
    UC07 -.->|«include»| UC07_Upload
    UC09_Reject -.->|«extend»| UC09

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
```

---

### 5.3. Subsystem 3: Tuition Request, Search/Filter & Class Board (Ức Nguyễn Anh Võ)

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
        UC14_Slots(["Select Weekly Availability Slots"]):::included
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
    UC14 -.->|«include»| UC14_Slots

    UC15 -.->|«extend»| UC16

    UC16 -.->|«include»| UC16_Reserve
    UC16 -.->|«include»| UC16_Notify
    UC16_Notify -.-> ActorEmail

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
```

---

### 5.4. Subsystem 4: Booking, Fee Settlement, Dispute & AI Assistant (Nguyễn Thúy Hiền)

```mermaid
flowchart LR
    ActorLearner["Learner"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]
    ActorQR["VietQR Gateway"]
    ActorAI["Google Gemini AI"]

    subgraph SubsystemOperations ["Boundary: Booking, Financial Settlement & Disputes"]
        UC17(["UC-17: Book Trial Lesson"])
        UC17_View(["View Trial Calendar"]):::included
        UC17_Reschedule(["Request Rescheduling"]):::extended
        UC17_Cancel(["Cancel Trial Booking"]):::extended

        UC18(["UC-18: Settle Fee via VietQR"])
        UC18_Prepaid(["30% Prepaid Plan"]):::specialized
        UC18_Postpaid(["35% Postpaid Plan"]):::specialized
        UC19(["UC-19: Claim 30-Day Insurance Refund"])
        UC20(["UC-20: Direct In-App Messaging"])
        UC21(["UC-21: Submit Dispute Ticket"])
        UC21_Evidence(["Upload Evidence Photos"]):::included
        UC22(["UC-22: Arbitrate Dispute"])
        UC22_Refund(["Approve VietQR Refund"]):::extended
        UC23(["UC-23: Submit Rating & Review"])
        UC25(["UC-25: Generate AI Tutor Bio"]):::extended
    end

    %% Learner & Tutor interactions
    ActorLearner --- UC17
    ActorLearner --- UC20
    ActorLearner --- UC21
    ActorLearner --- UC23

    ActorTutor --- UC17
    ActorTutor --- UC18
    ActorTutor --- UC19
    ActorTutor --- UC20
    ActorTutor --- UC21

    ActorAdmin --- UC22

    %% Schedule management relationships
    UC17 -.->|«include»| UC17_View
    UC17_Reschedule -.->|«extend»| UC17
    UC17_Cancel -.->|«extend»| UC17

    %% Payment & Dispute relationships
    UC18_Prepaid -->|Generalization| UC18
    UC18_Postpaid -->|Generalization| UC18
    UC18 -.-> ActorQR

    UC21 -.->|«include»| UC21_Evidence
    UC22_Refund -.->|«extend»| UC22
    UC22_Refund -.-> ActorQR

    UC25 -.-> ActorAI

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f0f0f0,stroke:#666;
```

---

## 6. Functional Requirements Traceability Matrix

This matrix guarantees that 100% of the functional requirements detailed in `docs/requirements/vision_document.md` (Section 5.1) are mapped to concrete Use Cases:

| Vision Document Section | Requirement Scope | Corresponding Use Cases | Traceability Status |
| :--- | :--- | :--- | :---: |
| **5.1.1** | Authentication & Dual-Role Switching | `UC-01`, `UC-02`, `UC-03`, `UC-04`, `UC-05`, `UC-06` (`AUTH-01`..`AUTH-06`) | **100% Covered** |
| **5.1.2** | Tutor Onboarding & Academic Verification | `UC-07`, `UC-08`, `UC-09`, `UC-10` (`TUT-01`..`TUT-04`) | **100% Covered** |
| **5.1.3** | Multi-Criteria Search & Class Board | `UC-12` (Search/Filter), `UC-13` (Profile/Reviews), `UC-14` (Post Class), `UC-15` (Apply for Class), `UC-16` (Candidate Queue & Reserve Pool) | **100% Covered** |
| **5.1.4** | Trial Booking & Calendar Management | `UC-11` (Manage Free Slots), `UC-17` (Book Trial Lesson), `UC-17a` (View Trial Calendar), `UC-17b` (Reschedule Trial), `UC-17c` (Cancel Trial Booking) | **100% Covered** |
| **5.1.5** | Fee Settlement & Class Insurance | `UC-18` (30% Prepaid / 35% Postpaid VietQR), `UC-19` (30-Day Insurance Refund) | **100% Covered** |
| **5.1.6** | Direct In-App Messaging | `UC-20` (`CHAT-01`) | **100% Covered** |
| **5.1.7** | Dispute Support Center | `UC-21` (Submit Dispute Ticket with Evidence), `UC-22` (Arbitrate Dispute & Refund) | **100% Covered** |
| **5.1.8** | Verified Rating & Reputation System | `UC-23` (`RATE-01`) | **100% Covered** |
| **5.1.9** | AI Smart Consultant & CV Assistant | `UC-24` (AI Search Assistant), `UC-25` (AI Profile CV Generator) | **100% Covered** |
| **5.1.5** | Fee Settlement & Class Insurance | `UC-18`, `UC-19` | **100% Covered** |
| **5.1.6** | Direct In-App Messaging | `UC-20` | **100% Covered** |
| **5.1.7** | Dispute Support Center | `UC-21`, `UC-22` | **100% Covered** |
| **5.1.8** | Verified Rating & Reputation System | `UC-23` | **100% Covered** |
| **5.1.9** | AI Smart Consultant & CV Assistant | `UC-24`, `UC-25` | **100% Covered** |
