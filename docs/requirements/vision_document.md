# Vision Document: TutorBridge
> **Author:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân

---

## 1. Introduction
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

### 1.1. Purpose of the Document
This document describes the vision, main goals, and core features of **TutorBridge**. It explains the real problems that learners, student tutors, and administrators are facing, and outlines how our web platform solves them. This document serves as the guide for our team during development and sprint planning.

### 1.2. Project Overview
In Vietnam, many parents and students look for 1-on-1 tutors to help with school work and exam preparation. At the same time, many university students want to teach part-time to earn money and gain experience. 

However, both sides face big issues with the current options:
* **Parents and students** usually find tutors through unmoderated Facebook groups. It is almost impossible to know if a tutor's student card or qualifications are real.
* **Student tutors** struggle to prove their real qualifications on chaotic social media groups, or must pay mandatory upfront fees at traditional agencies before even meeting the student, with vague refund policies if the class is cancelled early.

**TutorBridge** is an online platform that connects learners and tutors directly and safely:
* **Verified Tutor Profiles:** Admins check student cards and qualifications before publishing any tutor profile.
* **Free for Learners:** Parents and students can freely search profiles, read reviews, and book trial lessons.
* **Fair Fees & 30-Day Insurance:** Tutors choose between a 30% prepaid commission or a 35% postpaid option with a 100,000 VND commitment deposit (reimbursed upon timely fee payment within 24 hours of first lesson confirmation). If a class stops within the first 30 days, we only charge for sessions actually taught and refund the rest under the 30-Day Class Insurance policy.
* **Helpful AI Tools:** An AI chatbot helps parents find matching tutors using everyday chat, and an AI CV assistant helps student tutors turn rough notes into clean bios.
* **Email Verification & Automated Alerts:** New users register with Email & Password and verify their accounts using a 6-digit **Email OTP**, or sign in instantly with Google OAuth 2.0. Automated emails also deliver password recovery links, payment receipts, class confirmations, and dispute updates.

### 1.3. References
* *CSC13002 - Introduction to Software Engineering - PA2-2026*, Faculty of Information Technology, HCMUS.
* [Team Contract](../management/team-contract.md), TutorBridge Team 10.
* [System Constitution](../../src/.specify/memory/constitution.md), TutorBridge Governance & Architecture.
* [Project Proposal](project-proposal.md) and [Existing App Survey](existing-app-survey.md), PA1 Deliverables.

---

## 2. Positioning
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

### 2.1. Problem Statements

#### Problem 1: Parents and Learners Looking for Tutors
| Element | Description |
| :--- | :--- |
| **The problem of** | Difficulty finding trusted tutors with real qualifications and fair prices. |
| **Affects** | Parents and students looking for 1-on-1 tutoring. |
| **The impact of which is** | Wasted time and money, poor learning results, and the risk of hiring unverified people from social media groups. |
| **A successful solution would be** | A platform with verified tutor credentials (checked student IDs and qualifications) and structured trial lesson booking. |

#### Problem 2: University Students and Tutors Looking for Classes
| Element | Description |
| :--- | :--- |
| **The problem of** | Lack of safe job channels, mandatory upfront payment before meeting students, and vague refund policies when classes are cancelled early. |
| **Affects** | University students and freelance teachers looking for part-time tutoring jobs. |
| **The impact of which is** | High financial risk if a class stops after a few sessions, difficulty standing out among unverified social media posts, and wasted time applying for classes that are already taken. |
| **A successful solution would be** | A verified tutoring marketplace offering a postpaid fee option (with a 100,000 VND commitment deposit and 24-hour continuation window after the first lesson), a 30-day class insurance policy that refunds unused fees, automated application status emails, and an AI CV assistant to build professional profiles. |

### 2.2. Product Position Statement

| Element | Description |
| :--- | :--- |
| **For** | Parents, students, and university student tutors in Vietnam. |
| **Who** | Need a safe, direct, and affordable way to find and hire 1-on-1 private tutors. |
| **The product name** | **TutorBridge** |
| **That** | Is a web platform featuring verified student profiles, flexible commission options, and a clear 30-day class insurance policy. |
| **Unlike** | Traditional tutoring agencies that force upfront payment without trial protection, and unmoderated Facebook/Zalo groups with fake profiles and no dispute support. |
| **Our product** | Verifies all tutor student IDs and qualifications, charges 0 VND to learners, offers flexible fee choices for tutors (30% prepaid or 35% postpaid with a refundable 100,000 VND commitment deposit), guarantees partial refunds if classes cancel within 30 days, and lets users switch between Learner and Tutor modes in one account. |

---

## 3. Stakeholder and User Descriptions
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

### 3.1. Stakeholder Summary
| Stakeholder | Description | What They Care About |
| :--- | :--- | :--- |
| **Platform Administrator (Admin)** | Internal operations team managing day-to-day platform workflows. | Easy-to-use verification tools to check tutor IDs and qualifications, monitor VietQR transaction receipts, and quickly resolve dispute/refund claims. |
| **Project Sponsors & Investors** | Project owners and financial supporters. | Platform growth, high user trust and retention, low running costs, and building a trusted user community. |
| **Payment Gateway Provider (VietQR / Banking)** | Banking service that processes QR code transfers. | Fast and safe bank transfers, accurate transaction codes, zero payment leaks, and payment notifications. |
| **Academic Instructors & TAs (HCMUS)** | Course evaluators for Introduction to Software Engineering. | Clean software design, proper Scrum workflow, good documentation, and solid teamwork. |
| **Learners & Tutors (End Users)** | The main community using the platform. | Direct connections, verified credentials, zero hidden fees, and fair refund protections. |

### 3.2. User Summary
| User Role | Description | Main Actions on the Platform |
| :--- | :--- | :--- |
| **Learner** (Parent / Student) | Looks for tutors for themselves or their kids. | Searches tutors using filters or AI chat, views verified credentials, chats with tutors, submits weekly free time slots for trial lessons, and leaves reviews after class. |
| **Tutor** (University Student / Teacher) | Applies to teach and manages classes. | Builds a profile with the AI CV assistant, uploads student ID and qualifications for admin check, picks a fee option (30% prepaid or 35% postpaid with a 100,000 VND deposit), selects trial dates from the learner's available time slots, and requests refunds if a class stops early. |
| **Administrator** | Manages platform quality and resolves disputes. | Checks and approves/rejects tutor IDs and qualifications, checks VietQR payments, and handles refund requests under the 30-day insurance rule. |

### 3.3. User Environment
* **Platform Type:** Web application running in modern web browsers.
* **Frontend & Backend Tech:** Next.js 15 (React, Tailwind CSS) for the user interface, Python FastAPI for business logic and APIs, and Supabase (PostgreSQL, Auth, Storage) for the database and files.
* **Devices Used:**
  * *Laptops / Desktops:* Used by Admins to review documents and by Tutors to write detailed profiles.
  * *Smartphones / Tablets:* Fully responsive so parents and students can easily search, chat, book lessons, scan VietQR codes, and log in on their phones.
* **Supported Browsers:** Chrome, Safari, Edge, and Firefox.
* **Login & Email Notifications:** Sign-in with Email & Password or Google OAuth 2.0; automated 6-digit Email OTP is used for email verification upon registration and account password recovery (along with automated emails for payment receipts, class confirmation, and dispute replies).

### 3.4. Key User Needs & Solutions
| ID | User Role | Problem / Need | How TutorBridge Solves It |
| :--- | :--- | :--- | :--- |
| **N-01** | Learner | Worry about fake degrees or unverified tutors. | Admins check student ID and qualifications before any profile goes live. |
| **N-02** | Learner | Typing long filters by hand is slow and tedious. | An AI chatbot understands natural questions like *"Find me a math tutor in District 5 for grade 9"* and finds matches automatically. |
| **N-03** | Tutor | Fear of losing fee money if a parent cancels the class early. | 30-Day Class Insurance: we only keep fees for sessions actually taught and refund the rest. |
| **N-04** | Tutor | Short on money to pay brokerage fees before meeting the student. | Postpaid option: pay a small 100,000 VND deposit to unlock contact details, then confirm continuation within 24h and settle the 35% fee after the first lesson to receive a full deposit refund. |
| **N-05** | Tutor | Trouble writing a polished bio or CV. | AI CV Assistant turns rough bullet points into a clean, professional profile. |
| **N-06** | Both | Confusion or mismatched schedules when booking trial lessons. | Flexible trial booking: Learners choose either a fixed recurring schedule (tutor picks 1 of the earliest 2 days for trial) or flexible free slots to negotiate with tutor (tutor is obligated to report the agreed fixed schedule within the 24h post-trial confirmation window). |
| **N-07** | Admin | Checking payments and resolving refund tickets manually is messy. | Dedicated admin dashboard to view payment statuses and calculate exact refund amounts with one click. |

### 3.5. Alternatives and Competitors
We compared TutorBridge with the two tutoring websites surveyed in PA1 ([Existing App Survey](existing-app-survey.md)) and unmoderated social media groups:

| Criteria | Gia Sư Ánh Sao | Gia Sư Thành Tài | Facebook Groups | **TutorBridge** |
| :--- | :--- | :--- | :--- | :--- |
| **Account & Role System** | Only supports tutor accounts; learners have no accounts and cannot switch roles. | No user account system at all; users only fill out static submission forms. | Personal social media accounts; no tutoring management tools. | **Unified account with Dual-Role switching** (`Learner Mode` and `Tutor Mode`). |
| **Tutor Verification & Onboarding** | One very long, overwhelming single-page form requiring degree/ID photo uploads. | Basic static registration form; no in-app profile builder or verification tracking. | Zero verification; high risk of fake profiles and scammers. | **Multi-step onboarding + AI CV Assistant** and strict admin check of student IDs and qualifications. |
| **Finding Tutors & Posting Classes** | Learners fill out a basic request form; no direct tutor search filters or AI help. | Learners cannot even post requests on the web (must call or email center staff manually). | Messy post feeds; noisy and hard to filter. | **Multi-criteria search filters, public Class Board, and 24/7 AI chatbot.** |
| **Tutor Fee & Refund Policy** | Traditional agency upfront fee; vague refund rules if a class stops early. | Traditional agency upfront fee handled manually by staff; hard to claim refunds. | 0% fee, but no payment safety or protection against scams. | **Choice of 30% prepaid or 35% postpaid** (after trial) + **30-Day Class Insurance** via VietQR. |
| **Communication & Trial Booking** | Handled manually outside the website via phone calls or Zalo. | Handled manually by calling center support staff. | Unmoderated private messaging with no scheduling tools. | **In-app chat + flexible trial booking** (learners choose fixed schedule or arrange free slots; tutor reports finalized schedule within 24h). |

---

## 4. Product Overview
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

### 4.1. Product Perspective
TutorBridge is an online web application that connects learners and tutors directly without middlemen. Based on our PA1 architecture, the system is built with three main parts and connects to external services:
* **Frontend:** Built with Next.js 15, Tailwind CSS, and shadcn/ui, providing a responsive interface for both desktop/laptop browsers (Windows, macOS, Linux) and mobile browsers (iOS, Android).
* **Backend:** Built with Python FastAPI, communicating with the frontend via RESTful APIs to handle business logic, VietQR payment processing, and AI requests.
* **Database & Storage:** Hosted on Supabase (PostgreSQL for structured data and Object Storage for uploaded verification documents).
* **External Services:**
  * **VietQR:** Generates QR codes for receiving tutor commission fees and processing class insurance refunds.
  * **Email Service:** Sends automated emails for account OTP verification, password recovery, payment receipts, class confirmation updates, and support ticket replies.
  * **Google Gemini API:** Powers the AI Smart Consultant for learners and the AI CV Assistant for tutors.

### 4.2. Assumptions & Dependencies

#### 4.2.1. Assumptions
1. **Device & Internet Access:** Users have a desktop, laptop, or mobile device (Windows, macOS, Linux, iOS, or Android) with an internet connection.
2. **VietQR / Mobile Banking:** Tutors and learners have mobile banking apps that can scan VietQR codes for fee payments and refund transfers.
3. **Active Email Address:** Users have a valid email account to receive verification OTPs, password reset links, and status notifications.
4. **Academic Documents:** University students applying to become tutors have valid photos or scans of their student IDs and qualifications to upload for admin review.

#### 4.2.2. Dependencies
1. **External Cloud & AI Services:** TutorBridge depends on the uptime and availability of Supabase (PostgreSQL and Object Storage), Google Gemini API, and the email notification service.
2. **VietQR Payment Service:** QR code generation and payment processing depend on the normal operation of the VietQR service and users' banking apps.
3. **Supported Web Browsers:** As specified in PA1, the web application depends on modern stable releases of **Google Chrome, Apple Safari, Microsoft Edge, and Mozilla Firefox**.

---

## 5. Product Features

### 5.1. Core Functional Groups
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

#### 5.1.1. Authentication & Dual-Role Switching
This feature allows users to register an account using Email & Password with mandatory 6-digit **Email OTP** verification to confirm their email address before activation, or sign in directly with Google OAuth 2.0. Existing users log in using Email & Password or Google sign-in, and can easily recover forgotten passwords via automated email reset links. Once logged in, verified tutors can toggle between `Learner Mode` and `Tutor Mode` directly on the top navigation bar using a single account without creating multiple credentials. We need this because email OTP is free, reliable, eliminates external SMS gateway fees, and university students often tutor one subject while hiring a tutor for another.
* Register with Email & Password with automated 6-digit Email OTP sent for account activation.
* Secure login via Email & Password or 1-click Google OAuth 2.0.
* Recover forgotten passwords through automated email reset links.
* Manage personal account details, contact information, and profile avatars.
* Switch seamlessly between `Learner Mode` and `Tutor Mode` on the navigation bar using a single unified account (unlocked after tutor verification).

#### 5.1.2. Tutor Onboarding & Academic Verification
Tutors complete a multi-step registration form and upload photos of their student ID cards and qualifications for administrators to review before their profiles become public. This solves the problem of fake credentials on unmoderated social media groups and builds immediate trust with parents. Verified tutors stand out with official badges, while parents gain peace of mind knowing every tutor's background has been checked.
* Multi-step tutor registration form (personal info, university, major, teaching subjects, hourly rates, and teaching areas).
* Upload verification photos of student ID cards and qualifications.
* Track application verification status (`Pending`, `Approved`, or `Rejected`).
* Admin verification dashboard to inspect uploaded documents and approve or reject applications with feedback.

#### 5.1.3. Multi-Criteria Search & Class Board
Learners can filter tutors by subject, grade level, district, and hourly budget, or post tuition requests to a public Class Board where verified tutors can apply. When multiple tutors apply for the same class, the system keeps their applications in a pending state until one tutor officially confirms the class, then automatically emails the remaining pending tutors that the class has been taken. Having both direct search and an organized application queue prevents confusion and ensures tutors are not left waiting without an answer.
* Search and filter verified tutors by subject, grade level, district, university, and budget.
* View detailed tutor profiles, verified credentials, and past ratings.
* Post new tuition requests to the public Class Board with subject, schedule, location, and salary details.
* Browse available classes on the Class Board with status badges (`Available`, `Assigned`) and submit teaching applications.
* Hold multiple tutor applications in a queue until one tutor confirms the class, then automatically send email notifications to the remaining applicants that the class has been taken.

#### 5.1.4. Trial Booking & Calendar Management
When requesting a class or booking a trial lesson, learners are no longer restricted by a mandatory minimum two-day rule. Instead, the platform offers two flexible scheduling options:
1. **Fixed Recurring Schedule:** The learner specifies their fixed weekly learning days and hours (e.g., Monday & Wednesday, 18:00 - 20:00). The applicant tutor selects one of the earliest two upcoming days within the learner's fixed schedule to conduct the trial lesson.
2. **Flexible Free Slots & Arrangement:** The learner submits general available hours to arrange a trial time with the tutor. Following the first trial lesson, the tutor is strictly obligated to report the mutually arranged official recurring schedule back to the center/platform. This reporting obligation operates in tandem with the 24-hour continuation-confirmation deadline (`first_lesson_end_at + 24h`).

This dual workflow eliminates back-and-forth scheduling confusion while accommodating both parents with strict recurring routines and those needing flexibility to negotiate with tutors on a shared calendar.
* Dual scheduling options for learners: specify a fixed recurring schedule or provide flexible free slots to arrange with the tutor.
* For fixed schedules, tutors select one of the earliest two upcoming days to conduct the trial lesson.
* For flexible arrangements, tutors are required to report the mutually agreed recurring schedule to the platform within the 24-hour post-trial confirmation window.
* Send automated notifications to the learner to confirm the scheduled trial lesson.
* View upcoming trial sessions, request rescheduling, or cancel bookings on a shared calendar.

#### 5.1.5. Fee Settlement & Class Insurance
Tutors settle their platform brokerage fee via VietQR by choosing either a 30% prepaid plan before receiving student contact info, or a 35% postpaid plan requiring a 100,000 VND commitment deposit before contact release. For postpaid matches, the tutor confirms continuation within 24 hours after the first lesson ends and settles the 35% fee within 15 minutes to trigger an automated full reimbursement of the 100,000 VND deposit. If a class stops early within the first 30 days due to objective reasons, the platform calculates a fair refund under the 30-Day Class Insurance policy by only charging commission on sessions actually taught. This protects student tutors from financial loss while maintaining a transparent, sustainable revenue model.
* Select a commission payment plan: **30% prepaid** (full payment before contact release) or **35% postpaid** (100,000 VND commitment deposit before contact release, followed by 35% fee settlement and full deposit refund upon continuation confirmation).
* Enforce a strict **24-hour continuation-confirmation window** post-lesson and a dedicated **15-minute dynamic payment session** (granting an on-time grace period even if confirmed right before the 24-hour mark) for postpaid matches.
* Generate dynamic VietQR codes for commission fee and deposit payments and verify transaction status.
* Send automated email receipts for completed payments, class confirmations, and deposit return notifications.
* Calculate pro-rata refunds under the **30-Day Class Insurance** policy if a class ends early within the first month (`Refund = Fee Paid - Commission Rate * Sessions Taught * Fee per Session`).
* Process refund transfers back to the tutor via VietQR.

#### 5.1.6. Direct In-App Messaging
Matched learners and tutors can exchange real-time text messages directly inside the web application to discuss learning goals, study materials, and lesson arrangements before classes begin. In-app messaging keeps personal phone numbers private until a match is confirmed and gives both sides a convenient communication channel.
* Send and receive real-time text messages between matched learners and tutors.
* View conversation history to discuss learning goals, study materials, and meeting locations.

#### 5.1.7. Dispute Support Center
When problems happen (such as a tutor skipping class without notice or a class stopping early), either the learner or the tutor can submit a support ticket with attached evidence photos. Administrators review the submitted evidence to make fair decisions, approve VietQR refund transfers, and send an email reply explaining the final resolution to both sides. This official dispute workflow protects both learners and tutors from unresolved conflicts and unfair financial losses.
* Submit support or refund tickets with reason categories and uploaded evidence photos.
* Admin ticket queue to review submitted evidence from both parties (without accessing private chat logs) and record arbitration decisions.
* Send automated email responses updating both parties on the ticket resolution and refund status.

#### 5.1.8. Verified Rating & Reputation System
After completing trial or regular lessons, learners can submit 1-to-5 star ratings and written reviews on the tutor's profile. The system calculates average reputation scores and awards `Featured Tutor` badges to top-rated tutors. Verified reviews help parents choose reliable tutors with confidence and reward good tutors with higher visibility on the marketplace.
* Submit 1-to-5 star ratings and written reviews after completing trial or regular lessons.
* Calculate average reputation scores and display `Featured Tutor` badges on top-rated profiles.

#### 5.1.9. AI Smart Consultant & CV Assistant
The platform integrates Google Gemini API to provide an AI Smart Consultant for learners and an AI CV Assistant for tutors. Learners can describe their tutoring needs in everyday language so the AI automatically extracts search filters, while student tutors can turn rough bullet points into polished profile biographies. These AI features save time for parents and help student tutors write professional profiles effortlessly.
* **AI Smart Consultant:** Parse natural language search queries from learners into structured search filters and answer common policy questions.
* **AI CV Assistant:** Generate structured, professional tutor biographies from raw academic notes and test scores during onboarding.

---

### 5.2. Mermaid Workflow Diagrams
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Trần Trọng Nhân

#### 5.2.1. Workflow 1: Tutor Verification & Onboarding

**Objective:** Describe how a registered user applies to become a tutor, submits academic credentials for verification, and gains access to Tutor Mode after administrator approval.

**Actors:** User (Tutor Applicant), System, Administrator.

```mermaid
flowchart TD
    A([Start]) --> B["Sign-up/Login"]
    B --> C["Apply to Become a Tutor"]
    C --> D["Fill in Personal and Academic Information"]
    D --> E["Upload Student ID and Qualifications"]
    E --> F["Submit Application"]
    F --> G["Application Status: Pending"]
    G --> H["Administrator Reviews Application"]
    H --> I{"Application Approved?"}

    I -->|No| J["Reject Application with Feedback"]
    J --> K["Applicant Edits and Resubmits"]
    K --> F

    I -->|Yes| L["Set Tutor Status to Verified"]
    L --> M["Enable Tutor Mode and Class Board Access"]
    M --> N([End])
```

#### Workflow Description

1. The user signs up/logs in through email.
2. Next, the user applies to become a tutor and provides personal and academic details.
3. Then the user uploads a student ID and qualifications, then submits the application.
4. The application remains *Pending* until an administrator reviews the submitted documents.
5. If rejected, the applicant receives feedback and can edit and resubmit the application.
6. If approved, the tutor's status becomes *Verified*, and Tutor Mode and Class Board access are enabled.

#### 5.2.2. Workflow 2: Class Application, Trial Booking & Fee Settlement

**Objective:** Illustrate the main Tutor Bridge matching workflow, from a learner posting a class request and verified tutors applying, through trial lesson scheduling and class confirmation, to brokerage fee settlement and email notifications.

**Actors:**
- **Learner:** Posts a class request, provides weekly availability, and confirms the proposed trial lesson.
- **Verified Tutor:** Applies for a class, proposes a trial lesson time, confirms the class, and selects a brokerage fee plan.
- **System:** Maintains application statuses, manages scheduling and payment records, and sends email notifications.

```mermaid
flowchart TD
    A([Start]) --> B["Learner Posts a Class Request<br/>(Fixed Schedule OR Free Slots)"]
    B --> C["Verified Tutors Apply<br/>(Status: Pending)"]
    C --> D["Tutor Picks 1 of Earliest 2 Fixed Days<br/>OR Proposes Trial from Free Slots"]
    D --> E{"Learner Confirms<br/>Trial Schedule?"}
    E -->|No| F["Revise Proposed Time"]
    F --> D
    E -->|Yes| G{"Tutor Selects<br/>Brokerage Fee Plan"}

    G -->|"Prepaid 30%"| H["Pay 30% via VietQR Before<br/>Contact Release & Email Receipt"]
    G -->|"Postpaid 35%"| H2["Pay 100.000 VND Deposit via VietQR<br/>Before Contact Release"]
    H --> I["Release Learner Contact Details<br/>& Conduct Trial / First Lesson"]
    H2 --> I

    I --> J{"First Lesson Held &<br/>Class Continued?"}
    J -->|No / Dispute| K["Matching Continues / Deposit Arbitrated<br/>(Remaining Tutors Stay Pending)"]
    K --> C
    J -->|Yes| L["Tutor Confirms Continuation & Reports<br/>Fixed Schedule within 24h (Class Filled)"]
    L --> M{"Selected Fee Plan?"}
    M -->|"Prepaid 30% (Already Paid)"| O["Send Class Confirmation Email"]
    M -->|"Postpaid 35%"| N["Pay 35% Fee via VietQR (within 15m)<br/>& Refund 100.000 VND Deposit within 24h"]
    N --> O
    O --> P([End])
```

#### Workflow Description

1. The learner posts a class request with one of two scheduling options: a **Fixed Recurring Schedule** or **Flexible Free Slots** to arrange with the tutor (eliminating the rigid requirement to select at least two days).
2. Verified tutors apply, and the system keeps their applications in a pending state.
3. For a fixed schedule, the tutor selects one of the earliest two upcoming days in the learner's schedule for the trial lesson. For flexible slots, the tutor proposes a trial time from the learner's availability, and the learner confirms the proposed schedule in the app.
4. **Before the trial lesson**, the tutor selects a brokerage fee plan:
   * **Prepaid 30%:** The tutor pays via VietQR before the system releases the learner's contact details. The system records the payment and sends an email receipt.
   * **Postpaid 35%:** The tutor pays a **100,000 VND commitment deposit** via VietQR before contact details are released.
5. After the relevant contact details are released, the tutor and learner proceed with the scheduled trial or first lesson.
6. Following the lesson:
   * If the tutor or learner chooses not to continue, the tutor records non-continuation (or files a dispute), and matching continues while the deposit is handled under arbitration rules.
   * If both parties agree to continue, the tutor confirms continuation in the app within a strict **24-hour deadline** (`continuation_due_at`). For classes arranged flexibly, this confirmation includes the mandatory obligation to report the finalized recurring schedule to the platform. The system marks the class as filled, records the official schedule, and notifies reserve tutors.
7. For the **postpaid 35%** plan, confirming continuation immediately opens a **15-minute fee payment window** to settle the full 35% brokerage fee via VietQR. Once reconciled, the system automatically schedules and issues a **full refund of the 100,000 VND commitment deposit** within 24 hours to the tutor's verified payout account. For the **prepaid 30%** plan, no additional fee payment is needed.
8. The system sends the final class confirmation email to all stakeholders.

---

## 6. Non-Functional Requirements
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

This section defines the non-functional requirements of the Tutor Bridge system, including applicable standards, performance, security, platform compatibility, and other quality attributes.

### 6.1. Applicable Standards

| ID | Requirement |
|---|---|
| NFR-01 | The system should use HTTPS to secure communication between users and the server. |
| NFR-02 | The backend should follow RESTful API principles and use JSON for data exchange between the frontend and backend. |

### 6.2. Performance Requirements

| ID | Requirement |
|---|---|
| NFR-03 | Main pages should load within 3 seconds under normal network conditions. |
| NFR-04 | Tutor search and filtering should return results within 2 seconds with a dataset of up to 1,000 tutor profiles. |
| NFR-05 | The system should support at least 100 concurrent users performing basic operations such as searching, viewing profiles, and booking lessons. |
| NFR-06 | AI Smart Consultant should respond within 5 seconds and AI CV Assistant should respond within 15 seconds under normal conditions, depending on the availability of external AI services. |
| NFR-07 | The system should send payment, class confirmation, and complaint response notifications within 1 minute after the event is recorded. |

### 6.3. Security Requirements

| ID | Requirement |
|---|---|
| NFR-08 | Users shall authenticate securely using Email & Password (with mandatory 6-digit Email OTP verification upon registration) or Google OAuth 2.0. |
| NFR-09 | The system should implement role-based access control for Learners, Tutors, and Administrators. |
| NFR-10 | Uploaded student IDs, academic transcripts, and certificates shall be stored securely and shall not be publicly accessible. Only the document owners and authorized administrators shall be allowed to access these documents. |
| NFR-11 | Payment records, personal contact information, and private messages shall be accessible only to authorized users based on their roles and permissions. Learner contact details shall only be disclosed to tutors after the required matching and payment conditions are satisfied. |

### 6.4. Platform Requirements

| ID | Requirement |
|---|---|
| NFR-12 | The frontend shall use Next.js 15, Tailwind CSS, and shadcn/ui. The backend shall use Python FastAPI, with Supabase (PostgreSQL and Object Storage) for data storage. |
| NFR-13 | The application shall support modern versions of Google Chrome, Microsoft Edge, Mozilla Firefox, and Safari. |
| NFR-14 | The user interface shall be responsive and usable on both desktop and mobile devices. |

### 6.5. Other Quality Attributes

| ID | Requirement |
|---|---|
| NFR-15 | The system shall handle concurrent requests safely to prevent multiple tutors from being assigned to the same class. |
| NFR-16 | If an external AI service is unavailable, users shall still be able to search for tutors manually and edit their profiles without AI assistance. |
| NFR-17 | The system shall validate user inputs and display clear error messages for invalid or missing information. |
