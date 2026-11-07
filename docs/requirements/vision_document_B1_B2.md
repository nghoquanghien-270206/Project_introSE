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
* *CS300 / CSC13002 - Introduction to Software Engineering - PA2-2026*, Faculty of Information Technology, HCMUS.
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
| **Academic Instructors & TAs (HCMUS)** | Course evaluators for CS300. | Clean software design, proper Scrum workflow, good documentation, and solid teamwork. |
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
| **N-01** | Learner | Worry about fake degrees or unverified tutors. | Admins check student cards and transcripts before any profile goes live. |
| **N-02** | Learner | Typing long filters by hand is slow and tedious. | An AI chatbot understands natural questions like *"Find me a math tutor in District 5 for grade 9"* and finds matches automatically. |
| **N-03** | Tutor | Fear of losing fee money if a parent cancels the class early. | 30-Day Class Insurance: we only keep fees for sessions actually taught and refund the rest. |
| **N-04** | Tutor | Short on money to pay brokerage fees before meeting the student. | Postpaid option: pay 35% fee only after completing 1-2 successful trial lessons. |
| **N-05** | Tutor | Trouble writing a polished bio or CV. | AI CV Assistant turns rough bullet points into a clean, professional profile. |
| **N-06** | Both | Confusion or mismatched schedules when booking trial lessons. | Learners submit at least 2 free days/times per week, tutors pick a suitable slot on their interface, and the system notifies the learner to confirm the trial schedule. |
| **N-07** | Admin | Checking payments and resolving refund tickets manually is messy. | Dedicated admin dashboard to view payment statuses and calculate exact refund amounts with one click. |

### 3.5. Alternatives and Competitors
We compared TutorBridge with the major alternatives in the Vietnamese tutoring market, based on our PA1 survey:

| Criteria | Gia Sư Bảo Châu (Traditional Agency) | Blacasa (Online Tutoring App) | Facebook Groups (Group FB) | **TutorBridge (Our Platform)** |
| :--- | :--- | :--- | :--- | :--- |
| **Tutor Verification** | High barrier; manual in-person checks; tutors must visit physical center. | Automated phone/email verification; degree check is basic. | Zero verification; high risk of fake profiles and scammers. | **Direct upload & admin check** of student cards, transcripts, and diplomas. |
| **Search & Discovery** | Call staff to request; slow manual matching by center agents. | Mobile app search with preset filters; no conversational AI. | Messy post feeds; search is noisy and unorganized. | **Multi-criteria filters + 24/7 AI chatbot** understanding natural language queries. |
| **Tutor Fee Structure** | 35%–40% mandatory upfront fee; tutor takes 100% financial risk. | High platform commission charged on every paid lesson. | 0% commission, but no payment safety or escrow. | **Choice of 30% prepaid or 35% postpaid** (paid only after trial lessons). |
| **Cancellation & Refund Policy** | Very strict (few days only); difficult refund process; frequent disputes. | Platform credits refund; money remains locked in app wallet. | None; if a class cancels, tutors lose time and parents lose money. | **30-Day Class Insurance** with fair bank refunds based on actual taught sessions via VietQR. |
| **Communication & Booking** | Unmonitored private phone calls or Zalo chats. | In-app messaging and lesson booking. | Direct messaging on Facebook/Zalo without safety rules. | **Integrated in-app chat** and structured trial booking (learners provide 2+ free days, tutors select, learners confirm). |
| **Account Role Flexibility** | One fixed role per registration. | Separate student and tutor accounts. | N/A | **Dual-Role switching** (Learner and Tutor in one single account). |

---

## 4. Product Overview

### 4.1. Product Perspective
TutorBridge is an online web application that connects learners and tutors directly without middlemen. The system is built with three main parts (Frontend, Backend, and Database) and connects to external services:
* **Frontend:** Built with Next.js 15, React, and Tailwind CSS, providing a responsive interface for both desktop and mobile users.
* **Backend:** Built with Python FastAPI to handle business logic, VietQR payment checks, and AI requests.
* **Database & Storage:** Hosted on Supabase (PostgreSQL for structured data, Supabase Auth for login tokens, and Supabase Storage for private document uploads).
* **External Services:**
  * **VietQR:** Provides automated QR codes for instant bank payments and refund transfers.
  * **Email Service API (Resend / Brevo):** Sends free automated emails for account OTP verification, password resets, payment notifications, class confirmation updates, and dispute feedback.
  * **Google Gemini Pro API:** Powers the conversational search consultant and the tutor profile CV assistant.

### 4.2. Assumptions & Dependencies

#### Assumptions
1. **Device & Internet Access:** Users have a desktop, laptop, tablet, or smartphone connected to the internet and know how to use a standard web browser.
2. **VietQR / Mobile Banking:** Tutors and learners in Vietnam have active mobile banking applications capable of scanning VietQR codes for payment.
3. **Active Email Address:** Users have a valid email account to receive verification OTPs, password reset links, and notifications about classes, payments, and support tickets.
4. **Legitimate Academic Proof:** University students applying to tutor have valid physical or digital copies of their student cards, national IDs, and academic transcripts to submit for verification.

#### Dependencies
1. **Third-Party Service Uptime:** TutorBridge relies on the availability of external cloud providers, including Supabase (database and storage), Google Gemini API (AI features), and Email API services (OTP and system notifications).
2. **VietQR Banking Switch:** Automated payment confirmations depend on the normal operation of the National Payment Corporation of Vietnam (NAPAS) banking switch.
3. **Web Browser Standards:** The frontend depends on modern browser engines supporting HTML5, ECMAScript 6+, CSS Flexbox/Grid, and WebSockets for real-time messaging.

---

## 5. Product Features

### 5.1. Core Functional Groups

#### 5.1.1. Authentication & Dual-Role Switching
This feature allows users to sign up and log in securely using Google OAuth or email verification via OTP, and easily recover their accounts through email if they forget their passwords. Once logged in, users who are verified tutors can toggle between "Learner Mode" and "Tutor Mode" directly on the top navigation bar without creating multiple accounts. We need this because email OTP is free, easy to use for everyone without installing extra chat apps, and university students often tutor one subject while hiring a tutor for another. All users enjoy safe login and quick password recovery, while student tutors benefit from managing both their learning and teaching activities under a single account.

#### 5.1.2. Tutor Onboarding & Academic Verification
Students who want to become tutors fill in their personal information, university major, GPA, and teaching subjects, and upload photos of their student ID cards and official academic transcripts. System administrators inspect these uploaded proofs through a backend dashboard to either approve the profile or reject it with specific feedback. This check is essential to keep fake degrees, fake information, and unqualified tutors completely off the platform. Learners and parents gain total confidence that their tutor's academic background is genuine, while qualified student tutors gain credibility without having to visit a physical center.

#### 5.1.3. Multi-Criteria Search & Class Board
Learners can filter tutors by subject, grade level, district, and hourly budget, or post tuition requests to a public Class Board where verified tutors can apply. When multiple tutors apply for the same class, the system keeps their applications on hold until one tutor officially confirms the class, then automatically emails the remaining pending tutors to let them know the class has already been taken. Having both direct search and an organized application queue prevents confusion and ensures tutors are not left waiting without an answer. Parents easily find suitable tutors that fit their budget, while tutors get clear status updates on every class they apply for.

#### 5.1.4. Trial Booking & Calendar Management
Instead of tutors listing their own open slots, learners provide their available days and hours during the week (requiring at least 2 free days) so these options are displayed on the tutor's interface. The tutor then picks a suitable time slot from the learner's available schedule to set a trial date, and the system sends a notification back to the learner to confirm the final trial lesson. Coordinating schedules through back-and-forth messages often causes confusion and delays when trying to find a time that works for both sides. This booking flow helps learners and tutors agree on a trial session quickly and keeps their weekly schedules clear and synchronized.

#### 5.1.5. Fee Settlement & Class Insurance
Tutors settle their platform brokerage fee via VietQR by choosing either a 30% prepaid option before receiving student contact info or a 35% postpaid option after trial lessons, with automated email notifications sent for payment receipts and class confirmations. If a class stops early within the first month due to objective reasons, the platform calculates a fair refund by only charging commission on sessions actually taught. Traditional centers take 35%–40% fees upfront and refuse to return money when parents cancel, which puts student tutors in a very risky financial situation. Tutors are fully protected against losing their hard-earned money, while the platform maintains a fair, transparent revenue model.

#### 5.1.6. Direct In-App Messaging
Matched learners and tutors can send direct text messages to each other within the platform before their first session. The chat interface lets both sides discuss textbook requirements, learning goals, specific student weaknesses, and exact meeting locations. Having a dedicated in-app chat keeps personal phone numbers private initially and helps both parties get aligned before meeting in person. Learners feel comfortable asking questions about the tutor's teaching plan, and tutors can prepare suitable study materials before the first lesson.

#### 5.1.7. Dispute Support Center
When problems happen (such as a tutor skipping class without notice, poor teaching quality, or a class stopping early), either the learner or the tutor can submit a support ticket with attached evidence. To protect user privacy, administrators do not directly access private chat logs; instead, they review the submitted ticket and the evidence provided by both sides to make fair decisions, approve VietQR refund transfers, and send an email reply explaining the final resolution. Disagreements happen in private tutoring, and having an official dispute workflow prevents unresolved conflicts and unfair financial losses. Both parties have a reliable safety net with clear email updates, and administrators have an organized queue to handle complaints quickly and fairly.

#### 5.1.8. Verified Rating & Reputation System
After completing a trial lesson or regular teaching period, learners can submit a 1-to-5 star rating and write comments about the tutor's punctuality, attitude, and teaching effectiveness. The platform calculates an average rating score and awards "Featured Tutor" badges to tutors with consistently high ratings. Real feedback helps the community reward dedicated tutors and filters out unreliable ones over time. Parents make informed hiring choices based on honest reviews from other students, and hard-working tutors get recognized with higher profile visibility.

#### 5.1.9. AI Smart Consultant & CV Assistant
This feature integrates Google Gemini Pro into two practical tools: a conversational chatbot that turns natural language questions into database search filters for parents, and a profile writing helper that formats rough tutor notes into clean biographical summaries. Both tools only generate advisory text and cannot modify the database directly. Writing an attractive teaching CV is hard for first-year university students, and typing multiple search filters can be confusing for non-tech-savvy parents. Parents find matching tutors quickly just by chatting naturally, and student tutors save time presenting their skills in a clear, professional way.

