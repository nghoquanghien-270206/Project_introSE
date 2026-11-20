# Use-Case Model & System Inventory: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Introduction & Objectives
This document provides the consolidated **Use-Case Inventory** and **Mermaid Use-Case Models** for the **TutorBridge** platform in **Project Assignment 3 (PA3)**. It formally defines:
1. **System Actors** and actor generalization hierarchies.
2. **Consolidated Use-Case Inventory** spanning all 9 core functional groups from the Vision Document, mapped to team responsibilities and module specifications (including Quang Hiển's `HOME-01` and `AUTH-01` through `AUTH-06`).
3. **High-Level System Use-Case Model** illustrating key actor interactions and system boundaries.
4. **Decomposed Subsystem Use-Case Diagrams** detailing `«include»`, `«extend»`, and generalization relationships.
5. **Requirements Traceability Matrix** confirming 100% functional requirement coverage.

---

## 2. Actors & Generalization Hierarchy

### 2.1. Primary & Secondary Actors
* **Guest / Unregistered User:** A visitor browsing public tutor listings, viewing marketplace overviews, and registering accounts.
* **Registered User:** An authenticated user with verified credentials (base actor).
  * **Learner (Parent / Student):** A registered user seeking tutoring services, searching profiles, posting tuition requests, booking trial lessons, and submitting reviews.
  * **Tutor (Student, Teacher, or Qualified Educator):** Any eligible individual regardless of age or institution, verified flexibly via Student ID, Teacher Badge, Degree, or Teaching Qualification. Tutors review class requests, submit applications (`UC-15`), propose trial slots matching learner availability (`UC-17`), and receive payments. (Tutors do not post tuition requests; subsequent official teaching schedules are negotiated privately between Tutor and Learner).
  * **Administrator (Admin):** A specialized registered user (`is_admin = true`) platform operator responsible for credential verification, dispute arbitration, and platform oversight. Admin authenticates via standard sign-in and is routed directly to the dedicated Admin Portal (`/admin`).
* **External Systems / Services:**
  * **Google OAuth 2.0:** Third-party identity provider for fast single sign-on.
  * **Email Service (SMTP / Resend):** Automated delivery of 6-digit Email OTPs, password resets, receipts, and alert notifications.
  * **VietQR Gateway:** Dynamic QR payment generation and webhook transaction reconciliation.
  * **Google Gemini AI API:** LLM services powering query parsing and CV/bio generation.

### 2.2. Actor Hierarchy & Relationships

The visual UML diagram for Actor Specialization & Hierarchy is maintained in the dedicated diagram specification:
👉 **[`use_case_diagrams.md#2-actor-specialization--hierarchy-diagram`](use_case_diagrams.md#2-actor-specialization--hierarchy-diagram)**

---

## 3. Consolidated Use-Case Inventory

The table covers **26 top-level Use Cases**, plus the listed scheduling and confirmation variants. `HOME-01` is mapped to `UC-26` to preserve existing system IDs; the remaining module IDs retain their current mappings.
* **Quang Hiển:** Public Landing, Authentication & Role Management (`UC-26` / `HOME-01`, `UC-01` to `UC-06` / `AUTH-01` to `AUTH-06`).
* **Trọng Nhân:** Tutor Profile, Academic Verification & Schedule (`UC-07` to `UC-11`).
* **Anh Võ (Author):** Tuition Request, Search/Filter & Class Board (`UC-12` to `UC-16`).
* **Thúy Hiền:** Class Confirmation, Fee Settlement, Dispute & AI Assistant (`UC-17` to `UC-25`).

| System ID | Module ID | Use Case Name | Primary Actor | Functional Group (Vision Doc) | Responsible Member | Key Relationships |
| :---: | :---: | :--- | :---: | :--- | :---: | :--- |
| **UC-01** | `AUTH-01` | Register Account with Email OTP | Guest | 5.1.1. Authentication & Roles | Quang Hiển | `«include»` Send Email OTP |
| **UC-02** | `AUTH-02` | Sign In | Guest / User / Admin | 5.1.1. Authentication & Roles | Quang Hiển | Specializes: Email/Pass, Google OAuth; `«extend»` Redirect to Admin Portal (if is_admin) |
| **UC-03** | `AUTH-03` | Sign Out | User / Admin | 5.1.1. Authentication & Roles | Quang Hiển | Session termination & Cookie clearance |
| **UC-04** | `AUTH-04` | Reset Forgotten Password | Guest / User | 5.1.1. Authentication & Roles | Quang Hiển | `«include»` Verify Reset Token via Email |
| **UC-05** | `AUTH-05` | Toggle Dual-Role Mode | Tutor | 5.1.1. Authentication & Roles | Quang Hiển | Precondition: Verified Tutor Status; Switcher on Navigation Header |
| **UC-06** | `AUTH-06` | Manage Account Details & Avatar | User | 5.1.1. Authentication & Roles | Quang Hiển | Common base profile update & Avatar Crop |
| **UC-07** | `TUT-01` | Submit Tutor Application & Credentials | User | 5.1.2. Tutor Onboarding | Trọng Nhân | `«include»` Upload Student ID / Degree / Teacher Badge |
| **UC-08** | `TUT-02` | Track Verification Status | User / Tutor | 5.1.2. Tutor Onboarding | Trọng Nhân | Statuses: Pending, Approved, Rejected |
| **UC-09** | `TUT-03` | Review & Audit Tutor Credentials | Admin | 5.1.2. Tutor Onboarding | Trọng Nhân | `«extend»` Reject with Feedback |
| **UC-10** | `TUT-04` | Manage Tutor Teaching Profile | Tutor | 5.1.2. Tutor Onboarding | Trọng Nhân | Configure subjects, rates, locations |
| **UC-11** | `TUT-05` | View Calendar | Tutor | 5.1.4. Class Confirmation & Schedule | Trọng Nhân | Read recorded appointments and Learner availability from `UC-14` / `UC-REQ-02`; applications originate in `UC-15`; hand off eligible schedule actions to `UC-17` |
| **UC-12** | `UC-SRCH-01` | Multi-Criteria Search & Filter Tutors | Learner / Guest | 5.1.3. Search & Class Board | **Anh Võ** | `«extend»` Consult AI Search Assistant |
| **UC-13** | `UC-SRCH-02` | View Tutor Profile & Verified Ratings | Learner / Guest | 5.1.3. Search & Class Board | **Anh Võ** | Displays verified badges & reviews |
| **UC-14** | `UC-REQ-01` | Post Tuition Request to Class Board | Learner | 5.1.3. Search & Class Board | **Anh Võ** | `«include»` Select Schedule Option (`UC-REQ-02`: Fixed Schedule `UC-14a` or Flexible Free Slots `UC-14b`) |
| **UC-14a** | `UC-REQ-02a` | Specify Fixed Recurring Schedule | Learner | 5.1.3. Search & Class Board | **Anh Võ** | Learner selects weekly study days & custom time range |
| **UC-14b** | `UC-REQ-02b` | Select Flexible Free Slots & Negotiate | Learner / Tutor | 5.1.3. Search & Class Board | **Anh Võ** | Learner designates free hours; tutor coordinates directly |
| **UC-15** | `CLASS-01` | Browse Class Board & Apply for Class | Tutor | 5.1.3. Search & Class Board | **Anh Võ** | Tutor reviews requests & applies (cannot post classes) |
| **UC-16** | `UC-REQ-03` | Manage Applications Queue & Reserve Pool | Learner / System | 5.1.3. Search & Class Board | **Anh Võ** | Holds applicants `Pending` in reserve; automatically sends notification emails to all pending tutors when class is assigned (either immediately upon 30% prepaid or post-trial upon 35% postpaid settlement) |
| **UC-17** | `CONF-01` | Report Schedule & Confirm Class Assignment | Tutor | 5.1.4. Class Confirmation & Schedule | Thúy Hiền | Direct trial coordination without in-app booking; `«include»` Report Schedule (`UC-17a`); Specializes: Confirm Continuation (`UC-17b`) or Cancel with Reason (`UC-17c`) |
| **UC-17a** | `CONF-02` | Report Teaching Schedule & First Trial Date | Tutor | 5.1.4. Class Confirmation & Schedule | Thúy Hiền | For postpaid: tutor reports recurring days and exact trial date/time within 24h of 100k deposit |
| **UC-17b** | `CONF-03` | Confirm Class Continuation & Settle Fee | Tutor | 5.1.4. Class Confirmation & Schedule | Thúy Hiền | Within 24h post-trial: tutor agrees to take class, triggers 15m 35% fee payment, 24h deposit refund, assigns class, and triggers automated email to pending reserve tutors |
| **UC-17c** | `CONF-04` | Cancel Class Assignment with Reason | Tutor | 5.1.4. Class Confirmation & Schedule | Thúy Hiền | Within 24h post-trial: tutor cancels class with mandatory reason for center arbitration; reopens class for reserve pool (`UC-16`) |
| **UC-18** | `FEE-01` | Settle Brokerage Fee via VietQR | Tutor | 5.1.5. Fee Settlement | Thúy Hiền | Pilot (01/12/26-31/01/27): 30% Prepaid (Immediate assignment, NO trial, automatic email to pending tutors) / 35% Postpaid (100k Deposit + 24h schedule report + 24h post-trial settlement); Post-pilot (01/02/27+): 35% Prepaid only |
| **UC-19** | `FEE-02` | Claim 30-Day Insurance Refund | Tutor | 5.1.5. Fee Settlement | Thúy Hiền | Valid until 23:59 on 30th calendar day post start date (ICT / UTC+7); pro-rata refund |
| **UC-20** | `CHAT-01` | Direct In-App Messaging | Learner & Tutor | 5.1.6. In-App Messaging | Thúy Hiền | Precondition: Matched pair |
| **UC-21** | `DISP-01` | Submit Dispute / Support Ticket | Learner / Tutor | 5.1.7. Dispute Support | Thúy Hiền | `«extend»` Upload Evidence Photos (optional for insurance; mandatory for parent-fault deposit refund) |
| **UC-22** | `DISP-02` | Arbitrate Dispute & Approve Refund | Admin | 5.1.7. Dispute Support | Thúy Hiền | Center verifies with parent; triggers VietQR refund; handles parent-fault/late transfer deposit reviews; `«extend»` Reopen Class to reactivate Reserve Pool (`UC-16`) |
| **UC-23** | `RATE-01` | Submit Rating & Review | Learner | 5.1.8. Rating System | Thúy Hiền | Postcondition: Recalculate Score |
| **UC-24** | `AI-01` | Consult AI Smart Search Assistant | Learner | 5.1.9. AI Tools | Thúy Hiền | Integrates Google Gemini API |
| **UC-25** | `AI-02` | Generate AI Profile Bio / CV | Tutor | 5.1.9. AI Tools | Thúy Hiền | Primary Actor: Verified Tutor; integrates Google Gemini API |
| **UC-26** | `HOME-01` | Public Landing & Role-Based Entry | Guest / Learner / Tutor | 5.1.1. Authentication & Roles | Quang Hiển | Optional entry to `UC-01` / `UC-02`, sign-out via `UC-03`, eligible mode switching via `UC-05`; protect role actions with SignInRequired and preserve destinations for tutor onboarding (`UC-07`) or request creation (`UC-14`) |

---

## 4. High-Level System Use-Case Model

The High-Level System Use-Case Model establishes the platform boundary and captures interactions between the primary actors (Guest, Learner, Tutor, Administrator) and external services (Email Service, VietQR Gateway, Google Gemini AI).

The complete, interactive Mermaid diagram for the system boundary and actor allocations is maintained in:
👉 **[`use_case_diagrams.md#3-high-level-system-use-case-diagram`](use_case_diagrams.md#3-high-level-system-use-case-diagram)**

### 4.1. Core Architectural Allocations
* **Subsystem 1 (Quang Hiển):** Public Landing, Authentication, Role Switching & Admin Portal (`UC-26` / `HOME-01`, `UC-01` to `UC-06`).
* **Subsystem 2 (Trọng Nhân):** Tutor Onboarding, Profile Verification & Calendar (`UC-07` to `UC-11`).
* **Subsystem 3 (Anh Võ):** Tuition Request, Search/Filter & Class Board (`UC-12` to `UC-16`).
* **Subsystem 4 (Thúy Hiền):** Booking, Financial Settlement, Dispute & AI Assistant (`UC-17` to `UC-25`).

---

## 5. Decomposed Subsystem Specifications & Diagram References

Per PA3 guidelines and peer review recommendations, detailed UML Use-Case diagrams are factored into the dedicated diagram specification [`use_case_diagrams.md`](use_case_diagrams.md). Below are the structural boundaries and direct links to each subsystem diagram:

### 5.1. Subsystem 1: Authentication & Dual-Role Switching (Quang Hiển)
* **Scope:** Public landing and protected role entry (`HOME-01`), user registration with 6-digit Email OTP, login (Email/Password and Google OAuth 2.0) with preserved return destinations, password reset via email link, dual-role toggle, base account management, and admin authentication with automatic redirect to the Admin Portal (`/admin` via FR-017/018).
* **Diagram:** 👉 **[`use_case_diagrams.md#41-subsystem-1-authentication--dual-role-switching-quang-hiển`](use_case_diagrams.md#41-subsystem-1-authentication--dual-role-switching-quang-hiển)**

#### 5.1.1. HOME-01 · Public Landing & Role-Based Entry

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Visitor (Guest), authenticated Learner or Tutor.

**Description:** Introduce TutorBridge, its trust commitments, verified tutors and open classes, and provide Learner/Tutor entry with authentication and a preserved return path.

**Preconditions:** The user opens `/`.

**Basic flow**

1. View the Landing Page in the shared 1,200 px container. The sticky Header shows the logo, **Trang chủ**, **Tìm gia sư**, **Bảng tin lớp**, and one guest **Đăng nhập** button at the far right.
2. Review two balanced Hero actions: blue **Trở thành gia sư** and white **Đăng yêu cầu học**.
3. Review the responsive CSS Grid Trust Bar: **100% Student Card Verification** (curated academic records), **30-Day Tuition Insurance** (fair compensation for delivered lessons), **1 tài khoản, linh hoạt 2 vai trò**, and **Smart AI Assistant** (24/7 matching and inquiry support).
4. Browse featured verified tutors and recent open classes with the shared accent `border-t-4 border-t-[#214aa5]`.
5. Select Header **Đăng nhập**. Preserve `/` as the return destination and open `/sign-in` (AUTH-02).
6. After successful authentication, return to the Landing Page. Replace the guest button with the **Tài khoản** menu (name, avatar and navigation links) and the **[ Người học | Gia sư ]** switcher for eligible tutors (AUTH-05).

**Alternative flows**

* **2a · Guest selects Trở thành gia sư.** Show `SignInRequired`, preserving `next=/tutor/profile`.
* **2b · Guest selects Đăng yêu cầu học.** Show the same modal with `next=/requests/new`; resume request creation after authentication without duplicate entry.
* **4a · Guest selects Đặt học thử on a tutor card.** Show the same modal, preserving the selected tutor's booking destination. The owning feature defines the subsequent workflow.
* **2a/2b/4a · Modal choice.** Offer **Đăng nhập** (AUTH-02), **Tạo tài khoản** (AUTH-01), or **Quay lại**. Closing preserves page context and restores trigger focus. Authentication and required email verification resume the valid local destination after permission checks, without submitting the action automatically.
* **6a · User selects Đăng xuất.** Execute AUTH-03, clear the session and restore the public guest Landing Page.

**Postconditions:** The user understands the platform and can initiate authentication or a protected role action with the intended destination preserved.

**Special requirements:** Apply [shared UI/UX section 9](shared-ui-ux-guidelines.md#9-sign-in-required-interaction) for the modal and return flow. Tutor onboarding belongs to UC-07 and request creation to UC-14; opening either destination grants no additional permissions. Administrator sign-in retains the existing `/admin` redirect.

### 5.2. Subsystem 2: Tutor Onboarding, Academic Verification & Schedule (Trọng Nhân)
* **Scope:** Flexible tutor onboarding (supporting university students, school teachers, and qualified educators without age restriction), credential upload (Student ID, Degree, Teacher Badge), verification auditing by Admin, teaching profile setup, and viewing recorded appointments and Learner availability. UC-11 displays calendar information and hands off schedule actions to UC-17.
* **Diagram:** 👉 **[`use_case_diagrams.md#42-subsystem-2-tutor-onboarding-academic-verification--schedule-trọng-nhân`](use_case_diagrams.md#42-subsystem-2-tutor-onboarding-academic-verification--schedule-trọng-nhân)**

### 5.3. Subsystem 3: Tuition Request, Search/Filter & Class Board (Ức Nguyễn Anh Võ)
* **Scope:** Multi-criteria search and filtering for tutors, posting tuition requests with dual scheduling options (Option A: Fixed recurring schedule with custom session hours where applicant tutor selects 1 of the earliest 2 days for trial; Option B: Flexible free slots arrangement where tutor proposes trial and reports finalized recurring schedule within the 24-hour post-trial confirmation window), tutor application to posted classes, and management of candidate applications queue with the Trial Reserve Protocol.
* **Diagram:** 👉 **[`use_case_diagrams.md#43-subsystem-3-tuition-request-searchfilter--class-board-ức-nguyễn-anh-võ`](use_case_diagrams.md#43-subsystem-3-tuition-request-searchfilter--class-board-ức-nguyễn-anh-võ)**

### 5.4. Subsystem 4: Class Confirmation, Fee Settlement, Dispute & AI Assistant (Nguyễn Thúy Hiền)
* **Scope:** Elimination of in-app trial booking; schedule coordination is handled directly between tutor and learner. For the 35% postpaid plan: tutor reports recurring schedule (days) and first trial date/time within 24 hours of 100k deposit (`UC-17a`), and within 24 hours post-trial confirms continuation (`UC-17b` triggering a 15-minute 35% fee payment session and 24-hour deposit refund) or cancels with a mandatory reason (`UC-17c`). For the 30% prepaid plan: instant class assignment (`Assigned`) upon VietQR payment with NO trial lesson. In both plans, class assignment triggers automated emails to all pending reserve tutors (`UC-16`). Also covers 30-day class insurance refund claims (valid until 23:59 on the 30th calendar day post start date), direct in-app messaging, dispute support (evidence photos optional for insurance; mandatory for parent-fault deposit refund), dispute arbitration with deposit reviews and reserve queue reactivation (`UC-16`), verified ratings, AI search consultant, and AI CV generator (`UC-25` connected to Google Gemini AI).
* **Diagram:** 👉 **[`use_case_diagrams.md#44-subsystem-4-class-confirmation-fee-settlement-dispute--ai-assistant-nguyễn-thúy-hiền`](use_case_diagrams.md#44-subsystem-4-class-confirmation-fee-settlement-dispute--ai-assistant-nguyễn-thúy-hiền)**

---

## 6. Functional Requirements Traceability Matrix

This matrix guarantees that 100% of the functional requirements detailed in `docs/requirements/vision_document.md` (Section 5.1) are mapped to concrete Use Cases:

| Vision Document Section | Requirement Scope | Corresponding Use Cases | Traceability Status |
| :--- | :--- | :--- | :---: |
| **5.1.1** | Public Landing, Authentication & Dual-Role Switching | `UC-01`, `UC-02`, `UC-03`, `UC-04`, `UC-05`, `UC-06` (`AUTH-01`..`AUTH-06`), `UC-26` (`HOME-01`) | **100% Covered** |
| **5.1.2** | Tutor Onboarding & Academic Verification | `UC-07`, `UC-08`, `UC-09`, `UC-10` (`TUT-01`..`TUT-04`) | **100% Covered** |
| **5.1.3** | Multi-Criteria Search & Class Board | `UC-12` (Search/Filter), `UC-13` (Profile/Reviews), `UC-14` (Post Class), `UC-14a` (Fixed Schedule), `UC-14b` (Flexible Free Slots), `UC-15` (Apply for Class), `UC-16` (Candidate Queue & Reserve Pool) | **100% Covered** |
| **5.1.4** | Class Confirmation & Schedule Reporting | `UC-11` (View Calendar), `UC-17` (Report Schedule & Confirm Assignment), `UC-17a` (Report Schedule & Trial Date), `UC-17b` (Confirm Continuation), `UC-17c` (Cancel with Reason) | **100% Covered** |
| **5.1.5** | Fee Settlement & Class Insurance | `UC-18` (Pilot 30% Prepaid [no trial, immediate assignment] / 35% Postpaid + 100k Deposit; Post-pilot 35% Prepaid VietQR), `UC-19` (30-Day Insurance Refund) | **100% Covered** |
| **5.1.6** | Direct In-App Messaging | `UC-20` (`CHAT-01`) | **100% Covered** |
| **5.1.7** | Dispute Support Center | `UC-21` (Submit Dispute Ticket with Evidence), `UC-22` (Arbitrate Dispute & Refund) | **100% Covered** |
| **5.1.8** | Verified Rating & Reputation System | `UC-23` (`RATE-01`) | **100% Covered** |
| **5.1.9** | AI Smart Consultant & CV Assistant | `UC-24` (AI Search Assistant), `UC-25` (AI Profile CV Generator) | **100% Covered** |
