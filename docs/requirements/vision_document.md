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
* **Public Landing & Role-Based Entry:** Guests explore the platform, verified tutors and open classes, then enter the Learner or Tutor journey with their intended destination preserved through authentication.
* **Verified Tutor Profiles:** Admins check student cards and qualifications before publishing any tutor profile.
* **Free for Learners:** Parents and students can freely search profiles, read reviews, and post tuition requests.
* **Fair Fees & 30-Day Insurance:** Tutors choose between a 30% prepaid commission (direct class assignment without trial) or a 35% postpaid option with a 100,000 VND commitment deposit (reimbursed upon timely fee payment within 24 hours of first lesson confirmation). If a class stops within the first 30 days, we only charge for sessions actually taught and refund the rest under the 30-Day Class Insurance policy.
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
| **A successful solution would be** | A platform with verified tutor credentials (checked student IDs and qualifications) and direct class matching with transparent schedule reporting. |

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
| **Learner** (Parent / Student) | Looks for tutors for themselves or their kids. | Searches tutors using filters or AI chat, views verified credentials, chats with tutors, agrees on lesson schedule, and leaves reviews after class. |
| **Tutor** (University Student / Teacher) | Applies to teach and manages classes. | Builds a profile with the AI CV assistant, uploads student ID and qualifications for admin check, picks a fee option (30% prepaid for immediate assignment without trial or 35% postpaid with a 100,000 VND deposit), coordinates the first trial session directly with the learner, reports schedule to the center, and confirms class continuation or cancels with reason. |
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
| **N-04** | Tutor | Short on money to pay brokerage fees before meeting the student. | Postpaid option: pay a small 100,000 VND deposit to unlock contact details, coordinate the first trial session, then confirm continuation within 24h and settle the 35% fee after the first lesson to receive a full deposit refund. |
| **N-05** | Tutor | Trouble writing a polished bio or CV. | AI CV Assistant turns rough bullet points into a clean, professional profile. |
| **N-06** | Both | Scheduling friction and lack of trial accountability. | Streamlined schedule coordination without in-app trial booking: Tutors communicate directly with learners to arrange the first trial session. For postpaid matches, tutors must report the official recurring schedule (days) and first trial session (exact date/time) to the center within 24 hours of placing the deposit, then confirm continuation or cancel with reason within 24h post-trial. |
| **N-07** | Admin | Checking payments and resolving refund tickets manually is messy. | Dedicated admin dashboard to view payment statuses and calculate exact refund amounts with one click. |

### 3.5. Alternatives and Competitors
We compared TutorBridge with the two tutoring websites surveyed in PA1 ([Existing App Survey](existing-app-survey.md)) and unmoderated social media groups:

| Criteria | Gia Sư Ánh Sao | Gia Sư Thành Tài | Facebook Groups | **TutorBridge** |
| :--- | :--- | :--- | :--- | :--- |
| **Account & Role System** | Only supports tutor accounts; learners have no accounts and cannot switch roles. | No user account system at all; users only fill out static submission forms. | Personal social media accounts; no tutoring management tools. | **Unified account with Dual-Role switching** (`Learner Mode` and `Tutor Mode`). |
| **Tutor Verification & Onboarding** | One very long, overwhelming single-page form requiring degree/ID photo uploads. | Basic static registration form; no in-app profile builder or verification tracking. | Zero verification; high risk of fake profiles and scammers. | **Multi-step onboarding + AI CV Assistant** and strict admin check of student IDs and qualifications. |
| **Finding Tutors & Posting Classes** | Learners fill out a basic request form; no direct tutor search filters or AI help. | Learners cannot even post requests on the web (must call or email center staff manually). | Messy post feeds; noisy and hard to filter. | **Multi-criteria search filters, public Class Board, and 24/7 AI chatbot.** |
| **Tutor Fee & Refund Policy** | Traditional agency upfront fee; vague refund rules if a class stops early. | Traditional agency upfront fee handled manually by staff; hard to claim refunds. | 0% fee, but no payment safety or protection against scams. | **Choice of 30% prepaid (no trial) or 35% postpaid (with trial)** + **30-Day Class Insurance** via VietQR. |
| **Communication & Class Scheduling** | Handled manually outside the website via phone calls or Zalo. | Handled manually by calling center support staff. | Unmoderated private messaging with no scheduling tools. | **Direct messaging + schedule reporting to center** (tutor reports recurring schedule and first trial session within 24h of deposit; 24h post-trial continuation confirmation). |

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
The public Landing Page (`/`, **HOME-01 / UC-26**) introduces TutorBridge to guests and authenticated Learners or Tutors. It presents featured verified tutors, recent open classes and four trust commitments: Student Card Verification with curated academic records, 30-Day Tuition Insurance based on delivered lessons, one account with two roles, and a 24/7 Smart AI Assistant.

This feature allows users to register an account using Email & Password with mandatory 6-digit **Email OTP** verification to confirm their email address before activation, or sign in directly with Google OAuth 2.0. Existing users log in using Email & Password or Google sign-in, and can easily recover forgotten passwords via automated email reset links. Once logged in, verified tutors can toggle between `Learner Mode` and `Tutor Mode` directly on the top navigation bar using a single account without creating multiple credentials. We need this because email OTP is free, reliable, eliminates external SMS gateway fees, and university students often tutor one subject while hiring a tutor for another.
* Provide public navigation (**Trang chủ**, **Tìm gia sư**, **Bảng tin lớp**), a single guest **Đăng nhập** button, and Hero actions **Trở thành gia sư** and **Đăng yêu cầu học**.
* Protect guest Hero actions and tutor-card **Đặt học thử** actions with `SignInRequired`, offering sign-in, registration or cancellation. Preserve the valid local destination (`/tutor/profile`, `/requests/new`, or the selected tutor destination) through authentication and required verification, then recheck permissions and resume without duplicate entry or automatic submission. Closing the modal restores page context and trigger focus.
* Return Header sign-in users to the Landing Page with an authenticated **Tài khoản** menu (name, avatar and navigation links) and the dual-role switcher for eligible tutors. Sign-out clears the session and restores the guest page. Existing administrator sign-in routing remains `/admin`.
* Follow the shared 1,200 px layout and responsive Trust Bar; see the [condensed HOME-01 specification](../analysis-and-design/use_case_model.md#511-home-01--public-landing--role-based-entry) for the detailed flow and presentation requirements.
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

#### 5.1.4. Class Confirmation, Schedule Reporting & Assignment
**View Calendar (UC-11 / TUT-05)** lets verified Tutors read recorded appointments, dates, times and statuses, and Learner availability published through **UC-14 / UC-REQ-02**, with applications originating in **UC-15**. UC-11 displays calendar information and hands off eligible schedule actions to **UC-17**. Calendar viewing does not edit availability, submit schedule changes or confirm class assignment.

The platform eliminates complex in-app trial booking mechanisms. Instead, scheduling coordination and class assignment follow a clear, accountable protocol depending on the tutor's selected fee settlement plan:
1. **Postpaid Plan (35% Commission + 100,000 VND Commitment Deposit - Pilot Window):**
   * Upon paying the 100,000 VND commitment deposit via VietQR, the platform releases the learner's contact details to the tutor.
   * **24-Hour Schedule Reporting Deadline (`deposit_paid_at + 24h`):** The tutor has strictly 24 hours to communicate directly with the learner and report back to the center on the platform:
     - **Official Recurring Schedule:** Designating the agreed recurring days of the week for ongoing classes.
     - **First Trial Lesson:** Designating the exact date and time (hour and day), establishing the precise baseline timeline for trial completion.
   * **24-Hour Post-Trial Decision Window (`first_trial_end_at + 24h`):** Within 24 hours after the first trial lesson ends, the tutor is responsible for taking one of two formal actions with the center:
     - **Agree to Take Class (Confirm Continuation):** Triggers a dedicated 15-minute dynamic VietQR payment session to settle the full 35% fee. Upon successful payment verification, the class officially transitions to `Assigned`, the 100,000 VND commitment deposit is automatically refunded within 24 hours, and the system automatically sends notification emails to all reserve applicants holding `Pending` status that the class has been assigned.
     - **Cancel Class Assignment:** The tutor submits a cancellation request with a mandatory explanation of reasons (e.g., student level mismatch, scheduling deadlock, parent withdrawal). The center reviews the cancellation, arbitrates the deposit, and reopens the class to activate candidates in the Reserve Pool.
2. **Prepaid Plan (30% Commission - Pilot Window):**
   * The tutor settles the 30% brokerage fee immediately via VietQR.
   * Upon payment confirmation, the class is **immediately Assigned** (`Đã giao lớp`).
   * **There is NO trial lesson in the prepaid plan.**
   * The system immediately dispatches automated notification emails to all candidate tutors holding `Pending` status that the class has been assigned, and releases learner contact details for direct commencement of regular classes under 30-Day Class Insurance protection.

* Eliminate in-app trial booking; scheduling coordination is negotiated directly between tutor and learner.
* Enforce a strict **24-hour schedule reporting window** post-deposit for postpaid tutors to submit official recurring days and the exact trial date/time.
* Enforce a **24-hour post-trial decision deadline** post-trial for tutors to confirm continuation (followed by a 15-minute 35% fee payment session) or cancel with a mandatory reason.
* Automatically transition class status to `Assigned` upon full fee settlement, release full deposit refund within 24 hours, and automatically notify all pending reserve applicants by email.
* Immediate class assignment and pending applicant email notifications for the 30% prepaid plan without trial sessions.

#### 5.1.5. Fee Settlement & Class Insurance
Tutors settle their platform brokerage fee via VietQR by choosing either a 30% prepaid plan (immediate assignment without trial) or a 35% postpaid plan requiring a 100,000 VND commitment deposit before contact release (with direct trial arrangement and post-trial confirmation). For postpaid matches, the tutor reports schedule details within 24 hours of deposit, confirms continuation within 24 hours after the trial lesson ends, and settles the 35% fee within 15 minutes to trigger an automated full reimbursement of the 100,000 VND deposit within 24 hours. If an assigned class stops early within the first 30 days due to objective reasons, the platform calculates a fair refund under the 30-Day Class Insurance policy by only charging commission on sessions actually taught. This protects student tutors from financial loss while maintaining a transparent, sustainable revenue model.
* Select a commission payment plan during the pilot launch (01/12/2026 - 31/01/2027): **30% prepaid** (full payment before contact release, immediate assignment, no trial) or **35% postpaid** (100,000 VND commitment deposit, direct trial arrangement, post-trial 35% fee settlement, and full deposit refund upon continuation confirmation). From 01/02/2027 onwards, new commitments adopt 35% prepaid only.
* Enforce a strict **24-hour continuation-confirmation window** post-trial and a dedicated **15-minute dynamic payment session** (granting an on-time grace period even if confirmed right before the 24-hour mark) for postpaid matches.
* Require a mandatory cancellation reason if a postpaid tutor cancels class assignment after the first trial session.
* Generate dynamic VietQR codes for commission fee and deposit payments and verify transaction status.
* Send automated email receipts for completed payments, class confirmations, and deposit return notifications, as well as automatic assignment notices to pending applicant tutors.
* Calculate pro-rata refunds under the **30-Day Class Insurance** policy if an assigned class ends early within the first month (`Refund = Fee Paid - Commission Rate * Sessions Taught * Fee per Session`).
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

#### 5.2.2. Workflow 2: Class Application, Schedule Reporting & Fee Settlement

**Objective:** Illustrate the streamlined TutorBridge matching workflow, from a learner posting a class request and verified tutors applying, through fee plan selection, direct tutor-learner coordination with mandatory schedule reporting, to class confirmation/cancellation and email notifications.

**Actors:**
- **Learner:** Posts a class request, coordinates lesson times directly with the tutor, and conducts lessons.
- **Verified Tutor:** Applies for a class, selects a fee plan (30% prepaid or 35% postpaid), coordinates and reports schedule details, confirms continuation or cancels with reason, and settles fees.
- **System:** Maintains application statuses, verifies VietQR transactions, enforces 24-hour reporting/confirmation deadlines, issues automated deposit refunds, and sends email notifications.

```mermaid
flowchart TD
    A([Start]) --> B["Learner Posts a Class Request<br/>(Subject, Budget, Location & Schedule)"]
    B --> C["Verified Tutors Apply<br/>(Status: Pending in Reserve Pool)"]
    C --> D{"Tutor Selects<br/>Brokerage Fee Plan"}

    %% Prepaid Branch
    D -->|"Prepaid 30%"| E1["Pay 30% Fee via VietQR<br/>(Immediate Assignment)"]
    E1 --> E2["Class Assigned & Contact Released<br/>(NO Trial Lesson)"]
    E2 --> E3["Send Email to Pending Tutors:<br/>Class Has Been Assigned"]
    E3 --> Z([End])

    %% Postpaid Branch
    D -->|"Postpaid 35%"| F1["Pay 100.000 VND Deposit via VietQR<br/>to Unlock Learner Contact"]
    F1 --> F2["Tutor Contacts Learner Directly<br/>& Coordinates First Trial Session"]
    F2 --> F3["Tutor Reports to Center (within 24h):<br/>1. Official Recurring Days<br/>2. First Trial Date & Time"]
    F3 --> F4["First Trial Lesson Conducted"]
    F4 --> F5{"Tutor Action<br/>within 24h Post-Trial?"}

    F5 -->|"Cancel Class"| G1["Submit Cancellation with Reason<br/>(Deposit Arbitrated by Admin)"]
    G1 --> G2["Class Reopened & Reserve Pool Reactivated"]
    G2 --> C

    F5 -->|"Agree / Accept Class"| H1["Open 15-Minute Dynamic VietQR<br/>to Settle 35% Fee"]
    H1 --> H2{"Payment<br/>Reconciled?"}
    H2 -->|No / Expired| G1
    H2 -->|Yes| H3["Class Assigned & 100.000 VND Deposit<br/>Refunded Automatically within 24h"]
    H3 --> H4["Send Email to Pending Tutors:<br/>Class Has Been Assigned"]
    H4 --> Z
```

#### Workflow Description

1. The learner posts a class request detailing academic subject, hourly budget, teaching format, district/location, and schedule preferences.
2. Verified tutors browse the public Class Board and submit applications, which are held in `Pending` status in the candidate reserve queue.
3. The tutor selects a brokerage fee settlement plan:
   * **Prepaid 30% Plan (Pilot Window):** The tutor settles the 30% brokerage fee immediately via VietQR. Upon payment confirmation, the class is **immediately Assigned** (`Đã giao lớp`). **There is NO trial lesson.** The system immediately sends automated email notifications to all candidate tutors in `Pending` status that the class has been assigned, and releases learner contact details for direct commencement of regular classes under 30-Day Class Insurance protection.
   * **Postpaid 35% Plan (Pilot Window):**
     a. The tutor pays a **100,000 VND commitment deposit** via VietQR to unlock learner contact details.
     b. **Within 24 hours of deposit (`deposit_paid_at + 24h`)**, the tutor communicates directly with the learner (outside the app or via chat) to coordinate the first trial session, and reports back to the center on the platform:
        - **Official Recurring Schedule:** Designating the agreed recurring days of the week.
        - **First Trial Lesson:** Designating the exact date and time (establishing the timeline for trial completion).
     c. The first trial lesson takes place as mutually arranged.
     d. **Within 24 hours after the trial lesson ends (`first_trial_end_at + 24h`)**, the tutor completes formal class confirmation:
        - **If Agreeing to Take Class:** The tutor confirms continuation, which immediately opens a dedicated **15-minute dynamic payment session** to pay the full 35% fee via VietQR. Once verified, the class status officially transitions to `Assigned`, the 100,000 VND deposit is automatically refunded within 24 hours, and the system automatically sends email notifications to all remaining pending tutors that the class has been assigned.
        - **If Cancelling Class:** The tutor submits a cancellation request with a mandatory explanation of reasons. The center reviews the case, arbitrates the deposit, and reopens the class to activate candidates in the Reserve Pool.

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
