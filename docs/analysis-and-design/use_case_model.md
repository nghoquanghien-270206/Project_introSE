# Use-Case Model: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Purpose & Modeling Conventions

This document models TutorBridge's functional requirements for Project Assignment 3 (PA3). It contains the system actors, use-case inventory, system boundary, one system overview and four subsystem use-case diagrams, all embedded directly in Markdown using Mermaid. The actor hierarchy is retained as a supporting diagram.

Each system or subsystem use-case diagram identifies the participating actors, their use cases and the relationships that apply. Functional requirements are stated in the subsystem descriptions and mapped to modeled use cases in the coverage matrix.

| Element or relationship | Meaning and direction |
| :--- | :--- |
| Actor | A user role or external service interacting with TutorBridge. |
| Use case | A goal or service provided within the labeled system or subsystem boundary. |
| Association | A solid line connecting an actor to a use case in which the actor participates. |
| `include` | Required behavior reused by a base use case; the arrow points from the base use case to the included behavior. |
| `extend` | Behavior added under the stated condition; the arrow points from the extension to the base use case. |
| Generalization | A specialized actor or use case points to its more general actor or use case. |
| Labeled dependency | Labels such as `Triggers` or `Reads` describe coordination or data dependencies between modules; they do not imply an include or extend relationship. |

Include, extend and generalization are used where the modeled behavior requires them; a diagram does not need every relationship type.

---

## 2. Actors & Generalization Hierarchy

### 2.1. Primary & Secondary Actors

* **Guest / Unregistered User:** A visitor browsing public tutor listings, viewing marketplace overviews, and registering accounts.
* **Registered User:** An authenticated account (base actor).
  * **Learner (Parent / Student):** A registered user seeking tutoring services, searching profiles, posting tuition requests, coordinating lessons directly, and submitting reviews.
  * **Tutor (Student, Teacher, or Qualified Educator):** Any eligible individual regardless of age or institution, verified flexibly via Student ID, Teacher Badge, Degree, or Teaching Qualification. Tutors review class requests, submit applications (`UC-15`), coordinate and report lesson schedules after contact release (`UC-17`), and receive payments. (Tutors do not post tuition requests; subsequent official teaching schedules are negotiated privately between Tutor and Learner).
  * **Administrator (Admin):** A specialized registered user (`is_admin = true`) platform operator responsible for credential verification, dispute arbitration, and platform oversight. Admin authenticates via standard sign-in and is routed directly to the dedicated Admin Portal (`/admin`).
  * **Tutor Applicant:** A Registered User preparing or tracking a tutor application; AI CV generation becomes available only after tutor verification.
* **External Systems / Services:**
  * **Google OAuth 2.0:** Third-party identity provider for fast single sign-on.
  * **Email Service (SMTP / Resend):** Automated delivery of 6-digit Email OTPs, password resets, receipts, and alert notifications.
  * **SePay:** Generates incoming payment QR codes from TutorBridge's configured receiving account, amount and reference; supplies webhook notifications and transaction lookup for reconciliation. Administrators handle outgoing transfers manually.
  * **Google Gemini AI API:** AI services for search-query parsing and generation of CV images from approved Tutor profiles.

### 2.2. Actor Hierarchy & Relationships

Learner, Tutor and Administrator specialize Registered User. The activation transition from Guest is shown separately from these generalization relationships.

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

## 3. Consolidated Use-Case Inventory

The table covers **26 top-level Use Cases**, plus the listed scheduling and confirmation variants. `HOME-01` is mapped to `UC-26` to preserve existing system IDs; the remaining module IDs retain their current mappings.
* **Quang Hiển:** Public Landing, Authentication & Role Management (`UC-26` / `HOME-01`, `UC-01` to `UC-06` / `AUTH-01` to `AUTH-06`).
* **Trọng Nhân:** Tutor Profile, Academic Verification & Schedule (`UC-07` to `UC-11`).
* **Anh Võ (Author):** Tuition Request, Search/Filter & Class Board (`UC-12` to `UC-16`).
* **Thúy Hiền:** Class Confirmation, Fee Settlement, Dispute & AI Assistant (`UC-17` to `UC-25`).

| System ID | Module ID | Use Case Name | Primary Actor | Functional Group | Responsible Member | Key Relationships |
| :---: | :---: | :--- | :---: | :--- | :---: | :--- |
| **UC-01** | `AUTH-01` | Register Account with Email OTP | Guest | Authentication & Roles | Quang Hiển | `«include»` Send Email OTP |
| **UC-02** | `AUTH-02` | Sign In | Guest / User / Admin | Authentication & Roles | Quang Hiển | Specializes: Email/Pass, Google OAuth; `«extend»` Redirect to Admin Portal (if is_admin) |
| **UC-03** | `AUTH-03` | Sign Out | User / Admin | Authentication & Roles | Quang Hiển | Session termination & Cookie clearance |
| **UC-04** | `AUTH-04` | Reset Forgotten Password | Guest / User | Authentication & Roles | Quang Hiển | `«include»` Verify Reset Token via Email |
| **UC-05** | `AUTH-05` | Toggle Dual-Role Mode | Tutor | Authentication & Roles | Quang Hiển | Precondition: Verified Tutor Status; Switcher on Navigation Header |
| **UC-06** | `AUTH-06` | Manage Account Details & Avatar | User | Authentication & Roles | Quang Hiển | Common base profile update & Avatar Crop |
| **UC-07** | `TUT-01` | Submit Tutor Application & Credentials | User | Tutor Onboarding | Trọng Nhân | `«include»` Upload Student ID / Degree / Teacher Badge |
| **UC-08** | `TUT-02` | Track Verification Status | User / Tutor | Tutor Onboarding | Trọng Nhân | Statuses: Pending, Approved, Rejected |
| **UC-09** | `TUT-03` | Review & Audit Tutor Credentials | Admin | Tutor Onboarding | Trọng Nhân | `«extend»` Reject with Feedback |
| **UC-10** | `TUT-04` | Manage Tutor Teaching Profile | Tutor | Tutor Onboarding | Trọng Nhân | Configure subjects, rates, locations |
| **UC-11** | `TUT-05` | View Calendar | Tutor | Class Confirmation & Schedule | Trọng Nhân | Read recorded appointments and Learner availability from `UC-14` / `UC-REQ-02`; applications originate in `UC-15`; hand off eligible schedule actions to `UC-17` |
| **UC-12** | `UC-SRCH-01` | Multi-Criteria Search & Filter Tutors | Learner / Guest | Search & Class Board | **Anh Võ** | `«extend»` Consult AI Search Assistant |
| **UC-13** | `UC-SRCH-02` | View Tutor Profile & Verified Ratings | Learner / Guest | Search & Class Board | **Anh Võ** | Displays verified badges & reviews |
| **UC-14** | `UC-REQ-01` | Post Tuition Request to Class Board | Learner | Search & Class Board | **Anh Võ** | Tuition amount/unit, sessions/week and duration; four-week monthly tuition is the brokerage fee basis; `«include»` Select Schedule Option (`UC-14a` fixed / `UC-14b` flexible) |
| **UC-14a** | `UC-REQ-02a` | Specify Fixed Recurring Schedule | Learner | Search & Class Board | **Anh Võ** | Learner selects weekly study days & custom time range |
| **UC-14b** | `UC-REQ-02b` | Select Flexible Free Slots & Negotiate | Learner / Tutor | Search & Class Board | **Anh Võ** | Learner designates free hours; tutor coordinates directly |
| **UC-15** | `CLASS-01` | Browse Class Board & Apply for Class | Tutor | Search & Class Board | **Anh Võ** | Tutor reviews requests & applies (cannot post classes) |
| **UC-16** | `UC-REQ-03` | Manage Applications Queue & Reserve Pool | Learner / System | Search & Class Board | **Anh Võ** | Learner selects one applicant; email selected tutor the payable amount and payment-opening deadline (selection + 24h); keep others `Pending` until verified eligible full fee settlement records `Assigned`, then close/email reserves; reopening permits selection of another pending applicant |
| **UC-17** | `CONF-01` | Report Schedule & Confirm Class Assignment | Tutor | Class Confirmation & Schedule | Thúy Hiền | Direct coordination without in-app booking; conditional schedule reporting (`UC-17a`), postpaid continuation (`UC-17b`) or cancellation (`UC-17c`); initial report is separate from post-trial decision |
| **UC-17a** | `CONF-02` | Report Teaching Schedule & First Trial Date | Tutor | Class Confirmation & Schedule | Thúy Hiền | Prepaid flexible: recurring weekdays and start/end times within fee_paid_at + 24h; prepaid fixed: no repeat report. Postpaid: first trial date/start/end within deposit_paid_at + 24h for both modes, plus recurring weekdays and times if flexible |
| **UC-17b** | `CONF-03` | Confirm Class Continuation & Settle Fee | Tutor | Class Confirmation & Schedule | Thúy Hiền | By trial end + 24h: confirm/open full 35% fee QR; full 15m from QR creation to pay. Only verified timely full payment assigns class, closes/emails reserves and creates a deposit-return obligation due within 24h of verification; Admin transfers manually and records reference/private proof; deposit not deducted |
| **UC-17c** | `CONF-04` | Cancel Class Assignment with Reason | Tutor | Class Confirmation & Schedule | Thúy Hiền | Within 24h post-trial: Tutor cancels with a mandatory reason for center arbitration; reopening through UC-16 requires the Learner to want a replacement |
| **UC-18** | `FEE-01` | Settle Brokerage Fee via SePay | Tutor | Fee Settlement | Thúy Hiền | Vietnam time: 01/12/2026–31/01/2027 pilot 30% prepaid / 35% postpaid with separate 100k deposit; new commitments from 01/02/2027: 35% prepaid; valid pilot deposits retain postpaid. Fee = (tuition per session × sessions per week × 4) × rate; initial QR opening within selection + 24h, then full 15m to pay; bank-recorded successful transfer within the 15-minute session determines timeliness; delayed application reconciliation does not extend the session. UC-18 creates the ordinary deposit-return obligation; Admin transfers manually and records reference/private proof; exceptions under UC-22 |
| **UC-19** | `FEE-02` | Claim 30-Day Insurance Refund | Tutor | Fee Settlement | Thúy Hiền | Valid until 23:59 on 30th calendar day post start date (ICT / UTC+7); pro-rata refund |
| **UC-20** | `CHAT-01` | Direct In-App Messaging | Learner & Tutor | In-App Messaging | Thúy Hiền | Unlocks after fee settlement and `assigned` class handoff; text-only; cancelling the class closes chat and hard-deletes stored conversation/message history (see [Direct Messaging Spec](direct_messaging_specifications.md)) |
| **UC-21** | `DISP-01` | Submit Dispute / Support Ticket | Learner / Tutor | Dispute Support | Thúy Hiền | `«extend»` Upload Evidence Photos (optional for general support/insurance); parent-fault deposit refund requires evidence or Admin parent-contact record, verified by Admin |
| **UC-22** | `DISP-02` | Arbitrate Dispute & Approve Refund | Admin | Dispute Support | Thúy Hiền | Center verifies with parent; Admin approves eligible refunds, transfers manually and records reference/private proof; handles parent-fault/late transfer deposit reviews; `«extend»` Reopen Class to reactivate Reserve Pool (`UC-16`) |
| **UC-23** | `RATE-01` | Submit Rating & Review | Learner | Rating System | Thúy Hiền | Opens for 30 days from assignment (revoked if cancelled); 1–5 stars + comment editable within 7 days; `>= 4.0` average unlocks `Featured Tutor` badge; public reviews partially mask Learner name (see [Rating & Review Spec](rating_and_review_specifications.md)) |
| **UC-24** | `AI-01` | Consult AI Smart Search Assistant | Learner | AI Tools | Thúy Hiền | Integrates Google Gemini API |
| **UC-25** | `AI-02` | Generate AI Tutor CV Image (PNG) | Verified Tutor | AI Tools | Thúy Hiền | Tutor Mode; approved profile only; three generation attempts with distinct layouts; exclude private identity files, pending edits and tuition; downloading the latest PNG again uses no attempt |
| **UC-26** | `HOME-01` | Public Landing & Role-Based Entry | Guest / Learner / Tutor | Authentication & Roles | Quang Hiển | Optional entry to `UC-01` / `UC-02`, sign-out via `UC-03`, eligible mode switching via `UC-05`; protect role actions with SignInRequired and preserve destinations for tutor onboarding (`UC-07`) or request creation (`UC-14`) |

---

## 4. High-Level System Use-Case Model

The system boundary groups four subsystems. Guests browse public content and authenticate; Learners seek tutoring and manage class requests; verified Tutors apply for classes, manage teaching activities and generate CV images from approved profiles; Tutor Applicants submit and track verification applications; Administrators audit credentials and handle disputes. Email, SePay and Gemini provide the external services shown in the diagram.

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
            UC18(["UC-18: Settle Fee via SePay"])
            UC21(["UC-21: Submit Dispute Ticket"])
            UC22(["UC-22: Arbitrate Dispute"])
            UC24(["UC-24: AI Search Assistant"])
            UC25(["UC-25: AI CV Generator"])
        end
    end

    subgraph External ["External Services"]
        direction TB
        ExtEmail["Email Service (OTP/Alerts)"]
        ExtQR["SePay Payment Gateway"]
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

    %% Admin associations (Includes session authentication & operational oversight)
    A --- UC02
    A --- UC03
    A --- UC09
    A --- UC22

    %% External associations
    UC01 -.-> ExtEmail
    UC04 -.-> ExtEmail
    UC18 -.-> ExtQR
    UC24 -.-> ExtAI
    UC25 -.-> ExtAI
```

### 4.1. Core Architectural Allocations

* **Subsystem 1:** Public landing, authentication, account management and role switching (`UC-01` to `UC-06`, `UC-26`).
* **Subsystem 2:** Tutor applications, verification, teaching profiles and calendar viewing (`UC-07` to `UC-11`).
* **Subsystem 3:** Tutor search, tuition requests, applications and Learner candidate selection (`UC-12` to `UC-16`).
* **Subsystem 4:** Schedule reporting, class confirmation, fees, insurance, messaging, disputes, ratings and AI (`UC-17` to `UC-25`).

---

## 5. Subsystem Use-Case Diagrams

Each subsystem below states its actors, use-case coverage, functional requirements and diagram directly.

---

### 5.1. Subsystem 1: Authentication & Dual-Role Switching (Quang Hiển)

* **Actors:** Guest, Registered User, Verified Tutor and Administrator.
* **Use cases:** `UC-01` to `UC-06`, and `UC-26` / `HOME-01`.
* **Scope:** Public orientation, authentication, account management and eligible role switching. Protected entry preserves the intended destination without submitting an action automatically.

**Functional requirements and relationships**

* Public landing introduces the platform, featured verified tutors and open classes. Guests can start authentication or a protected role action while preserving the intended destination; authentication does not submit that action automatically.
* Registration uses email and password with a six-digit email OTP for activation. Activated users sign in with email/password or Google OAuth. Password recovery uses an email reset link.
* Signing out clears the session. Registered users manage account details and avatars; verified Tutors can switch between Learner and Tutor modes. Administrator sign-in opens the Admin portal.
* Registration, sign-in, sign-out, eligible mode switching and protected entry conditionally extend the landing experience. Registration includes sending an OTP; password recovery includes checking the reset link.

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

#### 5.1.1. HOME-01 · Public Landing & Role-Based Entry

UC-26 is the public entry point for Guests, Learners and Tutors. It introduces tutoring services and provides access to authentication, account actions, tutor onboarding and request creation. Protected actions preserve the intended destination through authentication and recheck permissions before resuming; browsing does not submit or assign a class.

---

### 5.2. Subsystem 2: Tutor Onboarding, Academic Verification & Schedule (Trọng Nhân)

* **Actors:** Registered User (Tutor Applicant), Verified Tutor and Administrator.
* **Use cases:** `UC-07` to `UC-11`.
* **Scope:** Credential submission and verification for students, teachers and qualified educators; teaching-profile management and calendar viewing. UC-11 hands schedule actions to UC-17 without editing availability.

**Functional requirements and relationships**

* Registered applicants submit a multi-step tutor application with personal, academic and teaching information and supporting credentials. Applicants can be students, teachers or qualified educators.
* Applicants track Pending, Approved or Rejected results and receive rejection feedback. Administrators inspect credentials and approve or reject applications; rejection includes feedback.
* Verified Tutors manage their subjects, grade levels, teaching methods, experience, desired tuition, formats and teaching areas within the teaching-profile use case. Account details and avatars remain under UC-06.
* UC-11 displays recorded appointments and published Learner availability. It does not collect a Tutor's private availability, edit Learner availability, book trial sessions or confirm class assignment; eligible schedule actions belong to UC-17.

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

### 5.3. Subsystem 3: Tuition Request, Search/Filter & Class Board (Ức Nguyễn Anh Võ)

* **Actors:** Guest, Learner and Verified Tutor.
* **Use cases:** `UC-12` to `UC-16`, including `UC-14a` and `UC-14b`.
* **Scope:** Tutor search and public profiles, fixed or flexible tuition requests, applications and Learner selection from the candidate queue. Schedule reporting and fee settlement belong to Subsystem 4.

**Functional requirements and relationships**

* Guests and Learners search and filter verified tutors by subject, grade, district, university and budget, and view public profiles, verification badges and ratings. Opening a profile can extend searching; AI assistance can also extend searching.
* Learners post requests containing subject, grade, format, location, tuition per session, required sessions per week and one uniform session duration. They choose either fixed recurring days and times or flexible available windows; available windows are separate from the number of lessons requested.
* The four-week tuition estimate is tuition per session times sessions per week times four. This is the basis for the 30% or 35% brokerage fee.
* Verified Tutors browse the Class Board and apply. Learners manage the queue and select one applicant before payment. The selected Tutor receives an email with the class, monthly tuition, eligible plans, payable amount and the deadline to open payment within 24 hours of selection.
* Selection is not assignment. Other applications remain Pending while payment is outstanding and throughout the postpaid trial. Only verified eligible full fee settlement records Assigned and closes/notifies remaining applications. Reopening after cancellation allows another selection from the pending queue.
* UC-14 includes choosing a schedule option, with fixed and flexible specializations. UC-15 supplies application data to UC-16; the two are separate actor goals rather than an extend relationship.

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

### 5.4. Subsystem 4: Class Confirmation, Fee Settlement, Dispute & AI Assistant (Nguyễn Thúy Hiền)

* **Actors:** Learner, Verified Tutor and Administrator; Email Service, SePay for incoming payments, and Google Gemini AI support the relevant use cases.
* **Use cases:** `UC-17` to `UC-25`, including `UC-17a` to `UC-17c`.
* **Scope:** Direct schedule reporting, class confirmation, fee settlement, insurance, messaging, disputes, ratings and AI assistance. There is no in-app trial booking wizard. AI CV image generation requires a verified Tutor in Tutor Mode.

**Functional requirements and relationships**

* Tutors coordinate with Learners after payment releases contact details. Prepaid flexible requests require recurring days and times to be reported within fee_paid_at + 24 hours; prepaid fixed requests retain the posted schedule. Postpaid requests report the first trial date, start and end time within deposit_paid_at + 24 hours for both modes, and the recurring schedule if flexible. Initial reporting precedes the trial.
* During 01/12/2026-31/01/2027 inclusive, Vietnam time, selected Tutors may choose 30% prepaid or 35% postpaid with a separate 100,000 VND deposit. New commitments from 01/02/2027 use 35% prepaid; valid pilot deposits retain their postpaid terms. Prepaid payment assigns the class without a trial; the postpaid first trial is charged normal tuition.
* The initial fee or deposit QR must be opened within 24 hours of selection. Each generated QR grants a full 15 minutes to pay, including when opened at hour 23:59. A payment is on time only if the bank records successful completion of the full required transfer within 15 minutes of QR creation. The session ends when those 15 minutes expire. The application may receive the notification and reconcile the payment later; that delay neither changes the actual bank-recorded completion time nor extends or reopens the session. For a QR created at 10:00, bank-recorded success at 10:14 with an application update at 10:16 is on time; bank-recorded success at 10:16 is late. Actually late transfers require Admin review rather than automatic assignment.
* By first_trial_end_at + 24 hours, the postpaid Tutor confirms continuation and opens the full 35% fee QR, or cancels with a mandatory reason. The deposit is not deducted from the fee. Verified timely full payment assigns the class, triggers reserve notices and creates a deposit-return obligation due within 24 hours of verification; Admin transfers manually and records reference/private proof. A cancelled and reopened trial returns to Learner candidate selection.
* The 30-day insurance period ends at 23:59 on the 30th calendar day after official start, Vietnam time. Eligible early-stoppage refunds deduct commission only for sessions taught: fee paid minus commission rate times sessions taught times tuition per session; tuition is recorded per session.
* After fee settlement and class assignment (`assigned`), matched Learners and Tutors exchange real-time text-only messages and view conversation history; cancelling the class closes chat and hard-deletes stored messages. Learners submit 1-to-5-star ratings and written reviews within 30 days of assignment (revoked if cancelled), editable within 7 days; public profiles (`UC-13`) mask part of the Learner's name and award `Featured Tutor` badges at `>= 4.0` stars.
* Learners and Tutors submit support or refund tickets with reasons. General support and insurance accept factual text with optional photos. Parent-fault deposit refunds require evidence or an Admin parent-contact record and verification. Administrators review authorized evidence, arbitrate disputes, approve eligible refunds and send resolution emails; reopening requires the Learner to want a replacement tutor. Exceptional deposit arbitration is separate from ordinary deposit-return obligations followed by manual Admin transfers.
* Gemini AI converts Learner natural-language needs into search filters and answers policy questions. AI CV assistance generates downloadable PNG CV images from approved profiles for verified Tutors.
* Conditional schedule reporting extends UC-17. Prepaid and postpaid specialize fee settlement. Optional evidence, eligible refunds and reopening extend their corresponding base use cases. Assignment emails occur after verified full payment.

```mermaid
flowchart LR
    ActorLearner["Learner"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]
    ActorQR["SePay (incoming QR and reconciliation)"]
    ActorEmail["Email Service"]
    ActorAI["Google Gemini AI"]

    subgraph SubsystemOperations ["Boundary: Class Confirmation, Financial Settlement & Disputes"]
        UC17(["UC-17: Report Schedule & Confirm Class Assignment"])
        UC17_Report(["UC-17a: Initial Schedule Report after Contact Release"]):::extended
        UC17_Confirm(["UC-17b: Confirm Continuation / Open Fee QR by Trial End + 24h"]):::specialized
        UC17_Cancel(["UC-17c: Cancel Class Assignment with Mandatory Reason"]):::specialized

        UC18(["UC-18: Settle Fee via SePay"])
        UC18_Prepaid(["Prepaid: Pilot 30%; New Commitments from 01/02/2027 35% (No Trial)"]):::specialized
        UC18_Postpaid(["Pilot 35% Postpaid: Separate 100k Deposit; Full 35% Fee"]):::specialized
        UC19(["UC-19: Claim 30-Day Insurance Refund"])
        UC20(["UC-20: Direct In-App Messaging"])
        UC21(["UC-21: Submit Dispute Ticket"])
        UC21_Evidence(["Upload Evidence Photos (Optional; Deposit Proof or Admin Log)"]):::extended
        UC22(["UC-22: Arbitrate Dispute & Deposit Refund"])
        UC22_Refund(["Approve Manual Refund and Record Transfer"]):::extended
        UC22_Reopen(["Reopen Class & Reactivate Reserve Queue"]):::extended
        UC23(["UC-23: Submit Rating & Review"])
        UC25(["UC-25: Generate AI Tutor CV Image (PNG)"]):::extended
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
    UC22_Reopen -.->|«extend»| UC22
    UC22_Reopen -.->|Triggers| UC16_Ref

    UC25 -.-> ActorAI

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f0f0f0,stroke:#666;
```

---

## 6. Functional Requirement Coverage

The matrix maps the nine functional groups to use cases shown in the embedded system and subsystem diagrams. The inventory retains all 26 top-level use cases and their scheduling and confirmation variants.

| Functional group | Required system behavior | Modeled use cases |
| :--- | :--- | :--- |
| Public landing, authentication and roles | Public orientation and protected entry; registration with email OTP; email/password or Google sign-in; sign-out; password reset; account/avatar management; eligible dual-role switching. | UC-01, UC-02, UC-03, UC-04, UC-05, UC-06, UC-26 |
| Tutor onboarding and verification | Multi-step applications and credentials; verification tracking and feedback; Admin audit; teaching-profile management. | UC-07, UC-08, UC-09, UC-10 |
| Search and Class Board | Multi-criteria search and detailed profiles; fixed or flexible requests with tuition, frequency and duration; four-week monthly fee calculation; tutor applications; Learner selection, payment-request email and reserve handling. | UC-12, UC-13, UC-14, UC-14a, UC-14b, UC-15, UC-16 |
| Calendar, reporting and class confirmation | Read recorded appointments and Learner availability; report required initial schedules; confirm continuation or cancel with reason after trial; return to candidate selection after reopening. | UC-11, UC-17, UC-17a, UC-17b, UC-17c |
| Fees and class insurance | Dated prepaid/postpaid options; separate deposit; SePay payment; 24-hour QR-opening and full 15-minute transfer windows; assignment and notices after verified payment; deposit return and eligible pro-rata insurance refunds. | UC-18, UC-19, coordinated with UC-16 and UC-17 |
| Direct messaging | Text-only chat unlocked after fee settlement and class assignment; hard-deleted upon class cancellation. | UC-20 |
| Dispute support | Submit reasons and appropriate evidence; Admin arbitration and eligible refund approval; resolution emails and conditional reopening. | UC-21, UC-22, coordinated with UC-16 |
| Verified ratings and reputation | 1–5 star ratings and comments open 30 days from assignment (revoked on cancel), editable for 7 days; `>= 4.0` Featured Tutor badge and partially masked Learner names. | UC-23, with public display in UC-13 |
| AI assistance | Natural-language search filters and policy answers; downloadable PNG CV image generation from an approved Tutor profile. | UC-24, UC-25 |
