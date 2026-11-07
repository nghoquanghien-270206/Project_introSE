# Vision Document: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Introduction

### 1.1. Purpose of the Document
This document describes the vision, main goals, and core features of **TutorBridge**. It explains the real problems that learners, student tutors, and administrators are facing, and outlines how our web platform solves them. This document serves as the guide for our team during development and sprint planning.

### 1.2. Project Overview
In Vietnam, many parents and students look for 1-on-1 tutors to help with school work and exam preparation. At the same time, many university students want to teach part-time to earn money and gain experience. 

However, both sides face big issues with the current options:
* **Parents and students** usually find tutors through unmoderated Facebook groups. It is almost impossible to know if a tutor's student card, degree, or grades are real.
* **Student tutors** struggle to prove their real qualifications on chaotic social media groups, or must pay mandatory upfront fees at traditional agencies before even meeting the student, with vague refund policies if the class is cancelled early.

**TutorBridge** is an online platform that connects learners and tutors directly and safely:
* **Verified Tutor Profiles:** Admins check student cards, grades, and certificates before publishing any tutor profile.
* **Free for Learners:** Parents and students can freely search profiles, read reviews, and book trial lessons.
* **Fair Fees & 30-Day Insurance:** Tutors can choose to pay 30% upfront or 35% after trial lessons via VietQR. If a class stops within the first 30 days, we only charge for sessions actually taught and refund the rest.
* **Helpful AI Tools:** An AI chatbot helps parents find matching tutors using everyday chat, and an AI CV assistant helps student tutors turn rough notes into clean bios.
* **Email Verification & Automated Alerts:** Users sign in with Google or verify their accounts via Email OTP, and receive automated emails for password recovery, fee payments, class confirmations, and dispute updates.

### 1.3. References
* *CSC13002 - Introduction to Software Engineering - PA2-2026*, Faculty of Information Technology, HCMUS.
* [Team Contract](../management/team-contract.md), TutorBridge Team 10.
* [System Constitution](../../src/.specify/memory/constitution.md), TutorBridge Governance & Architecture.
* [Project Proposal](project-proposal.md) and [Existing App Survey](existing-app-survey.md), PA1 Deliverables.

---

## 2. Positioning

### 2.1. Problem Statements

#### Problem 1: Parents and Learners Looking for Tutors
| Element | Description |
| :--- | :--- |
| **The problem of** | Difficulty finding trusted tutors with real qualifications and fair prices. |
| **Affects** | Parents and students looking for 1-on-1 tutoring. |
| **The impact of which is** | Wasted time and money, poor learning results, and the risk of hiring unverified people from social media groups. |
| **A successful solution would be** | A platform with verified tutor credentials (checked student IDs and qualifications), trial lesson booking. |

#### Problem 2: University Students and Tutors Looking for Classes
| Element | Description |
| :--- | :--- |
| **The problem of** | Lack of safe job channels, mandatory upfront payment before meeting students, and vague refund policies when classes are cancelled early. |
| **Affects** | University students and freelance teachers looking for part-time tutoring jobs. |
| **The impact of which is** | High financial risk if a class stops after a few sessions, difficulty standing out among unverified social media posts, and wasted time applying for classes that are already taken. |
| **A successful solution would be** | A verified tutoring marketplace offering a postpaid fee option (paying only after trial lessons), a 30-day class insurance policy that refunds unused fees, automated application status emails, and an AI CV assistant to build professional profiles. |

### 2.2. Product Position Statement

| Element | Description |
| :--- | :--- |
| **For** | Parents, students, and university student tutors in Vietnam. |
| **Who** | Need a safe, direct, and affordable way to find and hire 1-on-1 private tutors. |
| **The product name** | **TutorBridge** |
| **That** | Is a web platform featuring verified student profiles, flexible commission options, and a clear 30-day class insurance policy. |
| **Unlike** | Traditional tutoring agencies that force upfront payment without trial protection, and unmoderated Facebook/Zalo groups with fake profiles and no dispute support. |
| **Our product** | Verifies all tutor IDs and degrees, charges 0 VND to learners, offers a choice between 30% prepaid or 35% postpaid fees for tutors, guarantees partial refunds if classes cancel within 30 days, and lets users switch between Learner and Tutor modes in one account. |

---

## 3. Stakeholder and User Descriptions

### 3.1. Stakeholder Summary
| Stakeholder | Description | What They Care About |
| :--- | :--- | :--- |
| **Platform Administrator (Admin)** | Internal operations team managing day-to-day platform workflows. | Easy-to-use verification tools to check tutor IDs/transcripts, monitor VietQR transaction receipts, and quickly resolve dispute/refund claims. |
| **Project Sponsors & Investors** | Project owners and financial supporters. | Platform growth, high user trust and retention, low running costs, and building a trusted user community. |
| **Payment Gateway Provider (VietQR / Banking)** | Banking service that processes QR code transfers. | Fast and safe bank transfers, accurate transaction codes, zero payment leaks, and payment notifications. |
| **Academic Instructors & TAs (HCMUS)** | Course evaluators for Introduction to Software Engineering. | Clean software design, proper Scrum workflow, good documentation, and solid teamwork. |
| **Learners & Tutors (End Users)** | The main community using the platform. | Direct connections, verified credentials, zero hidden fees, and fair refund protections. |

### 3.2. User Summary
| User Role | Description | Main Actions on the Platform |
| :--- | :--- | :--- |
| **Learner** (Parent / Student) | Looks for tutors for themselves or their kids. | Searches tutors using filters or AI chat, views verified credentials, chats with tutors, submits weekly free time slots for trial lessons, and leaves reviews after class. |
| **Tutor** (University Student / Teacher) | Applies to teach and manages classes. | Builds a profile with the AI CV assistant, uploads student ID and transcripts for admin check, picks a fee option (30% prepaid or 35% postpaid), selects trial dates from the learner's available time slots, and requests refunds if a class stops early. |
| **Administrator** | Manages platform quality and resolves disputes. | Checks and approves/rejects tutor IDs and degrees, checks VietQR payments, and handles refund requests under the 30-day insurance rule. |

### 3.3. User Environment
* **Platform Type:** Web application running in modern web browsers.
* **Frontend & Backend Tech:** Next.js 15 (React, Tailwind CSS) for the user interface, Python FastAPI for business logic and APIs, and Supabase (PostgreSQL, Auth, Storage) for the database and files.
* **Devices Used:**
  * *Laptops / Desktops:* Used by Admins to review documents and by Tutors to write detailed profiles.
  * *Smartphones / Tablets:* Fully responsive so parents and students can easily search, chat, book lessons, scan VietQR codes, and log in on their phones.
* **Supported Browsers:** Chrome, Safari, Edge, and Firefox.
* **Login & Email Notifications:** Sign-in with Google or Email OTP verification (used for account verification, password recovery, payment receipts, class confirmation, and dispute replies).

### 3.4. Key User Needs & Solutions
| ID | User Role | Problem / Need | How TutorBridge Solves It |
| :--- | :--- | :--- | :--- |
| **N-01** | Learner | Worry about fake degrees or unverified tutors. | Admins check student ID and qualifications before any profile goes live. |
| **N-02** | Learner | Typing long filters by hand is slow and tedious. | An AI chatbot understands natural questions like *"Find me a math tutor in District 5 for grade 9"* and finds matches automatically. |
| **N-03** | Tutor | Fear of losing fee money if a parent cancels the class early. | 30-Day Class Insurance: we only keep fees for sessions actually taught and refund the rest. |
| **N-04** | Tutor | Short on money to pay brokerage fees before meeting the student. | Postpaid option: pay 35% fee only after completing 1 successful trial lessons. |
| **N-05** | Tutor | Trouble writing a polished bio or CV. | AI CV Assistant turns rough bullet points into a clean, professional profile. |
| **N-06** | Both | Confusion or mismatched schedules when booking trial lessons. | Learners submit at least 2 free days and times per week, tutors pick a suitable slot on their interface, and the system notifies the learner to confirm the trial schedule. |
| **N-07** | Admin | Checking payments and resolving refund tickets manually is messy. | Dedicated admin dashboard to view payment statuses and calculate exact refund amounts with one click. |

### 3.5. Alternatives and Competitors
We compared TutorBridge with the two tutoring websites surveyed in PA1 ([Existing App Survey](existing-app-survey.md)) and unmoderated social media groups:

| Criteria | Gia Sư Ánh Sao | Gia Sư Thành Tài | Facebook Groups | **TutorBridge** |
| :--- | :--- | :--- | :--- | :--- |
| **Account & Role System** | Only supports tutor accounts; learners have no accounts and cannot switch roles. | No user account system at all; users only fill out static submission forms. | Personal social media accounts; no tutoring management tools. | **Unified account with Dual-Role switching** (`Learner Mode` and `Tutor Mode`). |
| **Tutor Verification & Onboarding** | One very long, overwhelming single-page form requiring degree/ID photo uploads. | Basic static registration form; no in-app profile builder or verification tracking. | Zero verification; high risk of fake profiles and scammers. | **Multi-step onboarding + AI CV Assistant** and strict admin check of student IDs and transcripts. |
| **Finding Tutors & Posting Classes** | Learners fill out a basic request form; no direct tutor search filters or AI help. | Learners cannot even post requests on the web (must call or email center staff manually). | Messy post feeds; noisy and hard to filter. | **Multi-criteria search filters, public Class Board, and 24/7 AI chatbot.** |
| **Tutor Fee & Refund Policy** | Traditional agency upfront fee; vague refund rules if a class stops early. | Traditional agency upfront fee handled manually by staff; hard to claim refunds. | 0% fee, but no payment safety or protection against scams. | **Choice of 30% prepaid or 35% postpaid** (after trial) + **30-Day Class Insurance** via VietQR. |
| **Communication & Trial Booking** | Handled manually outside the website via phone calls or Zalo. | Handled manually by calling center support staff. | Unmoderated private messaging with no scheduling tools. | **In-app chat + structured trial booking** (learners submit 2+ free days, tutors pick, learners confirm). |

---

## 4. Product Overview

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
4. **Academic Documents:** University students applying to become tutors have valid photos or scans of their student IDs and academic certificates/transcripts to upload for admin review.

#### 4.2.2. Dependencies
1. **External Cloud & AI Services:** TutorBridge depends on the uptime and availability of Supabase (PostgreSQL and Object Storage), Google Gemini API, and the email notification service.
2. **VietQR Payment Service:** QR code generation and payment processing depend on the normal operation of the VietQR service and users' banking apps.
3. **Supported Web Browsers:** As specified in PA1, the web application depends on modern stable releases of **Google Chrome, Apple Safari, Microsoft Edge, and Mozilla Firefox**.

---

## 5. Product Features

### 5.1. Core Functional Groups

#### 5.1.1. Authentication & Dual-Role Switching
* Register and log in via Google OAuth or email OTP verification.
* Recover forgotten passwords through automated email reset links.
* Manage personal account details, contact information, and profile avatars.
* Switch between `Learner Mode` and `Tutor Mode` on the navigation bar using a single account (unlocked after tutor verification).

#### 5.1.2. Tutor Onboarding & Academic Verification
* Multi-step tutor registration form (personal info, university, major, GPA, teaching subjects, hourly rates, and teaching areas).
* Upload verification photos of student ID cards and academic certificates/transcripts.
* Track application verification status (`Pending`, `Approved`, or `Rejected`).
* Admin verification dashboard to inspect uploaded documents and approve or reject applications with feedback.

#### 5.1.3. Multi-Criteria Search & Class Board
* Search and filter verified tutors by subject, grade level, district, university, and budget.
* View detailed tutor profiles, verified credentials, and past ratings.
* Post new tuition requests to the public Class Board with subject, schedule, location, and salary details.
* Browse available classes on the Class Board with status badges (`Available`, `Assigned`) and submit teaching applications.
* Hold multiple tutor applications in a queue until one tutor confirms the class, then automatically send email notifications to the remaining applicants that the class has been taken.

#### 5.1.4. Trial Booking & Calendar Management
* Learners submit their weekly available days and time slots (minimum 2 free days per week) when requesting a trial lesson.
* Tutors view the learner's available slots on their interface and select a suitable date and time for the trial session.
* Send automated notifications to the learner to confirm the scheduled trial lesson.
* View upcoming trial sessions, request rescheduling, or cancel bookings on a shared calendar.

#### 5.1.5. Fee Settlement & Class Insurance
* Select a commission payment plan: **30% prepaid** (before receiving learner contact info) or **35% postpaid** (settled after the trial session).
* Generate dynamic VietQR codes for commission fee payment and verify transaction status.
* Send automated email receipts for completed payments and class confirmation updates.
* Calculate pro-rata refunds under the **30-Day Class Insurance** policy if a class ends early within the first month (`Refund = Fee Paid - Commission Rate * Sessions Taught * Fee per Session`).
* Process refund transfers back to the tutor via VietQR.

#### 5.1.6. Direct In-App Messaging
* Send and receive real-time text messages between matched learners and tutors.
* View conversation history to discuss learning goals, study materials, and meeting locations.

#### 5.1.7. Dispute Support Center
* Submit support or refund tickets with reason categories and uploaded evidence photos.
* Admin ticket queue to review submitted evidence from both parties (without accessing private chat logs) and record arbitration decisions.
* Send automated email responses updating both parties on the ticket resolution and refund status.

#### 5.1.8. Verified Rating & Reputation System
* Submit 1-to-5 star ratings and written reviews after completing trial or regular lessons.
* Calculate average reputation scores and display `Featured Tutor` badges on top-rated profiles.

#### 5.1.9. AI Smart Consultant & CV Assistant
* **AI Smart Consultant:** Parse natural language search queries from learners into structured search filters and answer common policy questions.
* **AI CV Assistant:** Generate structured, professional tutor biographies from raw academic notes and test scores during onboarding.

