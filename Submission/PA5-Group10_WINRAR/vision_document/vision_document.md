# Vision Document: TutorBridge
> **Author:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền, Nguyễn Trần Trọng Nhân, Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ, Nguyễn Trần Trọng Nhân

---

## 1. Introduction
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

### 1.1. Purpose of the Document
This document describes the vision, main goals, and core features of **TutorBridge**. It explains the real problems that learners, student tutors, teachers, and administrators are facing, and outlines how our web platform solves them. This document serves as the guide for our team during development and sprint planning.

### 1.2. Project Overview
In Vietnam, many parents and students look for 1-on-1 tutors to help with school work and exam preparation. At the same time, many school and university students, teachers, and working professionals want to teach part-time to earn income and share their expertise.

However, both sides face big issues with the current options:
* **Parents and students** usually find tutors through unmoderated Facebook groups. It is almost impossible to know if a tutor's identity, student card, or qualifications are real.
* **Student tutors, teachers, and other applicants** struggle to prove their real qualifications on chaotic social media groups, or must pay mandatory upfront fees at traditional agencies before even meeting the student, with vague refund policies if the class is cancelled early.

**TutorBridge** is an online platform that connects learners and tutors directly and safely:
* **Public Landing & Role-Based Entry:** Guests explore the platform, verified tutors and open classes, then enter the Learner or Tutor journey with their intended destination preserved through authentication.
* **Verified Tutor Profiles:** Administrators check identity and the required academic or professional evidence before publishing a tutor profile.
* **Free for Learners:** Parents and students can freely search profiles, read reviews, and post tuition requests.
* **Fair Fees & 30-Day Insurance:** During 01/12/2026–31/01/2027 inclusive (Vietnam time), selected tutors may choose 30% prepaid or 35% postpaid with a separate 100,000 VND deposit. From 01/02/2027, new commitments use 35% prepaid only; valid deposits paid during the pilot retain the postpaid terms even if the first lesson occurs later. Fees use the four-week tuition estimate defined in §5.1.3. Prepaid assigns the class without a trial; postpaid requires timely full fee settlement after the first paid lesson. The deposit is separate from the fee and is returned manually by an Administrator within 24h of verification of timely full payment. Insurance refunds unused commission if the assigned class stops within its first 30 days.
* **Helpful AI Tools:** An AI chatbot helps parents find matching tutors using everyday chat, and an AI CV assistant lets verified tutors generate a downloadable CV image from their approved profiles.
* **Email Verification & Dual-Channel Notifications:** New users register with Email & Password and verify their accounts using a 6-digit **Email OTP**, or sign in instantly with Google OAuth 2.0. Automated emails also deliver password recovery links. For authenticated platform events (verification decisions, matching classes, candidate selection, schedule reports, payment receipts, selection expiry, support tickets, arbitration decisions, and completed payouts), TutorBridge delivers synchronized updates through both the **In-App Notification Bell** on the Header and **Transactional Email** alerts.

### 1.3. References
* *CSC13002 - Introduction to Software Engineering - PA2-2026*, Faculty of Information Technology, HCMUS.
* [Team Contract](../management/team-contract.md), TutorBridge Team 10.
* [System Constitution](../src/.specify/memory/constitution.md), TutorBridge Governance & Architecture.
* [Project Proposal](../requirements/project-proposal.md) and [Existing App Survey](../requirements/existing-app-survey.md), PA1 Deliverables.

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
| **A successful solution would be** | A platform that verifies tutors using identity and academic or professional evidence and supports direct class matching with transparent schedule reporting. |

#### Problem 2: University Students and Tutors Looking for Classes
| Element | Description |
| :--- | :--- |
| **The problem of** | Lack of safe job channels, mandatory upfront payment before meeting students, and vague refund policies when classes are cancelled early. |
| **Affects** | School and university students, freelance teachers, and working professionals looking for part-time tutoring jobs. |
| **The impact of which is** | High financial risk if a class stops after a few sessions, difficulty standing out among unverified social media posts, and wasted time applying for classes that are already taken. |
| **A successful solution would be** | A verified tutoring marketplace offering a launch-period postpaid fee option (with a separate 100,000 VND deposit, a 24-hour window to confirm continuation/open payment after the first lesson, and a full 15-minute QR session), a 30-day class insurance policy that refunds unused fees, automated application status emails, and an AI CV assistant to generate a downloadable CV image from an approved tutor profile. |

### 2.2. Product Position Statement

| Element | Description |
| :--- | :--- |
| **For** | Parents, learners, and qualified tutors (school and university students, teachers, and working professionals) in Vietnam. |
| **Who** | Need a safe, direct, and affordable way to find and hire 1-on-1 private tutors. |
| **The product name** | **TutorBridge** |
| **That** | Is a web platform featuring verified tutor profiles, flexible commission options, and a clear 30-day class insurance policy. |
| **Unlike** | Traditional tutoring agencies that force upfront payment without trial protection, and unmoderated Facebook/Zalo groups with fake profiles and no dispute support. |
| **Our product** | Verifies tutor identity and the evidence required for each applicant group, charges 0 VND to learners, offers launch-period fee choices (30% prepaid or 35% postpaid with a separate refundable 100,000 VND deposit), followed by 35% prepaid for new commitments from 01/02/2027, guarantees partial refunds if classes cancel within 30 days, and lets users switch between Learner and Tutor modes in one account. |

---

## 3. Stakeholder and User Descriptions
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

### 3.1. Stakeholder Summary
| Stakeholder | Description | What They Care About |
| :--- | :--- | :--- |
| **Platform Administrator (Admin)** | Internal operations team managing day-to-day platform workflows. | Easy-to-use verification tools to check tutor IDs and qualifications, monitor SePay transfer reconciliation, and quickly resolve dispute/refund claims. |
| **Project Sponsors & Investors** | Project owners and financial supporters. | Platform growth, high user trust and retention, low running costs, and building a trusted user community. |
| **SePay** | Incoming bank-transfer integration for payment QR codes and reconciliation. | Uses TutorBridge's configured receiving bank account and provides transfer notifications for reconciliation. |
| **Academic Instructors & TAs (HCMUS)** | Course evaluators for Introduction to Software Engineering. | Clean software design, proper Scrum workflow, good documentation, and solid teamwork. |
| **Learners & Tutors (End Users)** | The main community using the platform. | Direct connections, verified credentials, zero hidden fees, and fair refund protections. |

### 3.2. User Summary
| User Role | Description | Main Actions on the Platform |
| :--- | :--- | :--- |
| **Guest** | Unauthenticated visitor exploring the platform. | Browses the landing page, approved public tutor profiles, and open tuition requests; must sign in to post requests, apply to teach, or access role-specific workflows. |
| **Learner** (Parent / Student) | Looks for tutors for themselves or their kids. | Searches tutors using filters or AI chat, views approved public tutor profiles, posts tuition requests and tracks application status read-only, chats with assigned tutors (`UC-20`), agrees on lesson schedule, and leaves verified reviews after official class assignment (`UC-23`). |
| **Tutor Applicant** | Signed-in user applying for tutor verification. | Submits identity documents, personal and teaching details, and applicant-group evidence for Administrator review, tracks verification status, and revises rejected submissions. |
| **Tutor** (Student / Teacher / Other Applicant) | Verified educator who applies to teach and manages classes. | Manages the teaching profile and can generate a CV image in Tutor Mode. After Administrator candidate selection, picks an eligible fee option under the dated policy in §5.1.5, reports schedules after contact release, and—for postpaid classes—coordinates the first trial session directly with the learner and confirms class continuation or cancels with reason. Suspended tutors lose public visibility and cannot apply for new classes. |
| **Administrator** | Manages platform quality and resolves disputes. | Checks and approves/rejects tutor identity and qualifications, selects one verified non-suspended tutor candidate for open tuition requests (`/admin?view=selections`, distinct from credential verification), monitors incoming payments reconciled through SePay, manages tutor suspension (including severe-violation referrals from disputes) and reinstatement, and handles dispute arbitration and manual refund/deposit payouts. |

### 3.3. User Environment
* **Platform Type:** Web application running in modern web browsers.
* **Frontend & Backend Tech:** Next.js 15 (React, Tailwind CSS) for the user interface, Python FastAPI for business logic and APIs, and Supabase (PostgreSQL, Auth, Storage) for the database and files.
* **Devices Used:**
  * *Laptops / Desktops:* Used by Admins to review documents and by Tutors to write detailed profiles.
  * *Smartphones / Tablets:* Fully responsive so parents, learners, and tutors can easily search, chat, post or manage tuition requests, scan SePay payment QR codes, and log in on their phones.
* **Supported Browsers:** Chrome, Safari, Edge, and Firefox.
* **Login & Dual-Channel Notifications:** Sign-in with Email & Password or Google OAuth 2.0; automated 6-digit Email OTP is used strictly for email verification upon registration, and password recovery uses automated email reset links. Business alerts (tutor review decisions, matching class alerts, candidate selection, schedule reports, payment receipts, selection expiry, and dispute/refund updates) appear both in the Header **In-App Notification Bell** and via transactional email.

### 3.4. Key User Needs & Solutions
| ID | User Role | Problem / Need | How TutorBridge Solves It |
| :--- | :--- | :--- | :--- |
| **N-01** | Learner | Worry about fake degrees or unverified tutors. | Administrators check identity and applicant-group evidence before a tutor profile goes live. |
| **N-02** | Learner | Typing long filters by hand is slow and tedious. | An AI Smart Consultant understands natural questions specifying tutor group, subject, grade, and optional area (e.g., *"Find me a university student math tutor in District 5 for grade 9"*) and returns unbiased matches automatically. |
| **N-03** | Tutor | Fear of losing fee money if a parent cancels the class early. | 30-Day Class Insurance: we only keep fees for sessions actually taught and refund the rest. |
| **N-04** | Tutor | Short on money to pay brokerage fees before meeting the student. | Launch-period postpaid option (§5.1.5): pay a separate 100,000 VND deposit to unlock contact details, report the initial schedule within 24h of deposit receipt, then confirm continuation/open payment within 24h after the first paid lesson. Once timely full payment of the 35% fee is verified, an Administrator returns the deposit manually within 24h. |
| **N-05** | Tutor | Needs a shareable CV based on verified profile information. | AI CV Assistant generates a downloadable PNG from the approved tutor profile. |
| **N-06** | Both | Scheduling friction and lack of trial accountability. | Direct coordination without in-app trial booking. After contact release, prepaid flexible requests require an official schedule report within 24h of fee receipt; prepaid fixed requests use the posted schedule. Postpaid requests report the first trial date/time within 24h of deposit receipt and the official recurring schedule if flexible. Confirm continuation/open payment or cancel with reason within 24h after the trial (§5.1.4). |
| **N-07** | Admin | Checking payments and resolving refund tickets manually is messy. | Dedicated admin dashboard to monitor reconciled payments, review dispute evidence, calculate eligible refunds, and record manual payout references and proof. |

### 3.5. Alternatives and Competitors
We compared TutorBridge with the two tutoring websites surveyed in PA1 ([Existing App Survey](../requirements/existing-app-survey.md)) and unmoderated social media groups:

| Criteria | Gia Sư Ánh Sao | Gia Sư Thành Tài | Facebook Groups | **TutorBridge** |
| :--- | :--- | :--- | :--- | :--- |
| **Account & Role System** | Only supports tutor accounts; learners have no accounts and cannot switch roles. | No user account system at all; users only fill out static submission forms. | Personal social media accounts; no tutoring management tools. | **Unified account with Dual-Role switching** (`Learner Mode` and `Tutor Mode`). |
| **Tutor Verification & Onboarding** | One very long, overwhelming single-page form requiring degree/ID photo uploads. | Basic static registration form; no in-app profile builder or verification tracking. | Zero verification; high risk of fake profiles and scammers. | **Multi-step onboarding**, Administrator review of identity and applicant-group evidence, and downloadable AI CV images for verified tutors. |
| **Finding Tutors & Posting Classes** | Learners fill out a basic request form; no direct tutor search filters or AI help. | Learners cannot even post requests on the web (must call or email center staff manually). | Messy post feeds; noisy and hard to filter. | **Multi-criteria search filters, public Class Board, and 24/7 AI chatbot.** |
| **Tutor Fee & Refund Policy** | Traditional agency upfront fee; vague refund rules if a class stops early. | Traditional agency upfront fee handled manually by staff; hard to claim refunds. | 0% fee, but no payment safety or protection against scams. | **Launch-period 30% prepaid / 35% postpaid** (01/12/2026–31/01/2027); **35% prepaid** for new commitments from 01/02/2027, with valid pilot deposits grandfathered + **30-Day Class Insurance** with eligible refunds transferred manually by an Administrator. |
| **Communication & Class Scheduling** | Handled manually outside the website via phone calls or Zalo. | Handled manually by calling center support staff. | Unmoderated private messaging with no scheduling tools. | **Direct coordination + schedule reporting** after contact release: prepaid flexible schedule within 24h of fee receipt; postpaid first trial and flexible recurring schedule within 24h of deposit receipt; separate 24h post-trial decision/payment-opening window. |

---

## 4. Product Overview
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

### 4.1. Product Perspective
TutorBridge is an online web application that connects learners and tutors directly without middlemen. Based on our PA1 architecture, the system is built with three main parts and connects to external services:
* **Frontend:** Built with Next.js 15 and Tailwind CSS. The staging frontend runs on the Vercel project `tutorbridge-web` and provides a responsive interface for both desktop/laptop browsers (Windows, macOS, Linux) and mobile browsers (iOS, Android).
* **Backend:** Built with Python FastAPI. The staging API runs on a separate Vercel project, `tutorbridge-api`, and communicates with the frontend over HTTPS. It handles business logic, SePay payment reconciliation, and AI requests.
* **Database, Authentication & Storage:** Supabase provides PostgreSQL for structured data, account authentication, and Object Storage for uploaded verification documents.
* **External Services:**
  * **SePay:** Supplies payment QR codes for brokerage fees and deposits using TutorBridge's configured receiving bank account, amount, and payment reference. The same integration provides incoming-transfer notifications and transaction lookup for reconciliation. Staging uses sandbox payments. Live SePay webhook delivery and reconciliation still require verification.
  * **Notification System (In-App Bell + Transactional Email):** Pre-login verification secrets (6-digit Email OTP and password reset links) are delivered via Supabase Auth Email. Business-event notifications (`UC-09`/`UC-09.1`/`UC-09.2`, `UC-14`, `UC-16`, `UC-17a`, `UC-18`, `UC-21`, `UC-22`) enqueue deduplicated alerts simultaneously to the Header **In-App Notification Bell** (`public.user_notifications`) and the outbound **Transactional Email** outbox (`public.email_notifications` with exponential retry and role-separated templates).
  * **Google Gemini API:** Powers the AI Smart Consultant for learners and the AI CV Assistant for tutors.

### 4.2. Assumptions & Dependencies

#### 4.2.1. Assumptions
1. **Device & Internet Access:** Users have a desktop, laptop, or mobile device (Windows, macOS, Linux, iOS, or Android) with an internet connection.
2. **Mobile Banking:** Tutors use a supported mobile banking app to scan SePay payment QR codes when paying brokerage fees or deposits.
3. **Active Email Address:** Users have a valid email account to receive verification OTPs, password reset links, and status notifications.
4. **Verification Documents:** Applicants can provide both sides of their citizen identity card (CCCD) and the academic or professional evidence required for their applicant group.

#### 4.2.2. Dependencies
1. **External Cloud & AI Services:** TutorBridge depends on the availability of Vercel for the staging frontend and API, Supabase for authentication, PostgreSQL and object storage, Google Gemini API, and the email notification service.
2. **SePay Payment Service:** Live payment QR generation and incoming-transfer reconciliation depend on SePay, the configured receiving bank account, and the Tutor's banking app.
3. **Supported Web Browsers:** As specified in PA1, the web application depends on modern stable releases of **Google Chrome, Apple Safari, Microsoft Edge, and Mozilla Firefox**.

---

## 5. Product Features
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Ức Nguyễn Anh Võ

### 5.1. Core Functional Groups
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

#### 5.1.1. Authentication & Dual-Role Switching
The public Landing Page (`/`) introduces TutorBridge to guests and authenticated Learners or Tutors. It presents featured verified tutors, recent open classes and four trust commitments: Identity, Student Card, and Credential Verification for all applicant groups, 30-Day Tuition Insurance based on delivered lessons, one account with two roles, and a 24/7 Smart AI Assistant.

This feature allows users to register an account using Email & Password with mandatory 6-digit **Email OTP** verification to confirm their email address before activation, or sign in directly with Google OAuth 2.0. Existing users log in using Email & Password or Google sign-in, and can easily recover forgotten passwords via automated email reset links. Once logged in, verified tutors can toggle between `Learner Mode` and `Tutor Mode` directly on the top navigation bar using a single account without creating multiple credentials. We need this because email OTP is free, reliable, eliminates external SMS gateway fees, and school or university students and teachers often tutor one subject while hiring a tutor for another.
* Provide public navigation (**Trang chủ**, **Tìm gia sư**, **Bảng tin lớp**), a single guest **Đăng nhập** button, and Hero actions **Trở thành gia sư** and **Đăng yêu cầu học**.
* Protect guest actions that require authentication (such as posting a tuition request or applying to become a tutor) with a sign-in prompt offering sign-in, registration, or cancellation. Preserve the valid local destination through authentication and required verification, then recheck permissions and resume without duplicate entry or automatic submission. Closing the prompt restores page context and trigger focus.
* Return Header sign-in users to the Landing Page with the dual-role switcher (for verified tutors), the **In-App Notification Bell** (for all signed-in roles), and an authenticated **Tài khoản** menu (name, avatar and navigation links). Sign-out clears the session, notification state, and private drafts, restoring the guest page. Existing administrator sign-in routing remains `/admin`.
* Present the public content in a responsive layout with a single horizontal gold-bordered Trust Bar summarizing the four platform commitments (`Xác minh danh tính & hồ sơ`, `Bảo hiểm lớp học 30 ngày`, `Một tài khoản, hai vai trò`, `Trợ lý AI thông minh 24/7`) alongside `PREVIEW_LIMIT = 6` live tutor and class tabs.
* Register with Email & Password with automated 6-digit Email OTP sent for account activation.
* Secure login via Email & Password or 1-click Google OAuth 2.0.
* Recover forgotten passwords through automated email reset links.
* Manage personal account details, contact information, and profile avatars.
* Switch seamlessly between `Learner Mode` and `Tutor Mode` on the navigation bar using a single unified account (unlocked after tutor verification).

#### 5.1.2. Tutor Onboarding & Academic Verification
Signed-in applicants submit personal and teaching information and the evidence required for their applicant group. An Administrator verifies the application before TutorBridge publishes the approved teaching profile and enables Tutor Mode.
* The five steps cover applicant information (including optional gender), teaching details, profile narratives (introduction, methods, and strengths), categorized evidence, and final review. Teaching details cover subjects, grade levels, formats, and applicable teaching areas. Tutor onboarding and teaching profiles have no tuition field.
* Collect both sides of the citizen identity card (CCCD) from every applicant. School and university students provide a student card or enrollment confirmation, plus a transcript or related academic material. Teachers, working professionals, and other applicants provide a degree, certificate, or employment confirmation. Declared teaching experience requires the supporting evidence specified for the applicant group.
* Keep declared identity, unapproved initial-application optional gender, and uploaded evidence private to the applicant and authorized Administrators. Use the account display name on the public profile and publish only approved profile information (including approved optional gender, which can also be used for public tutor filtering).
* Track the initial application as `Pending`, `Approved`, or `Rejected`. Administrators review the submitted information and evidence and record their decision. Applicants can correct and resubmit a rejected application after receiving feedback.
* Verified tutors can edit their teaching profiles inside a unified self-profile workspace. Valid changes to public visibility, teaching formats, 17-district Ho Chi Minh City teaching areas, optional gender, subjects (including removable custom tags), grade levels, multi-entry teaching experience (1–5 milestones synchronized to summary fields), introduction, teaching methods, and strengths take effect immediately on save. Changes to identity- and credential-critical fields—dedicated 3:4 tutor card portrait, private declared CCCD full name, applicant group, institution, academic/degree details, and verification documents (including teaching proof)—await Administrator approval in a single pending revision. Pending or rejected revisions preserve existing verification and the last approved moderated values without overwriting newer immediate teaching updates.

#### 5.1.3. Multi-Criteria Search & Class Board
Learners search verified tutor profiles or post requests to the public Class Board and track application outcomes read-only. Verified tutors apply; an Administrator reviews the candidate queue (`/admin?view=selections`, distinct from `UC-09` credential verification) and explicitly selects one verified, non-suspended candidate before the tutor enters fee settlement.
* **Private Direct Registration:** The profile CTA **Đăng ký học với gia sư này** opens `/requests/new?preferredTutorProfileId={profile_id}`. The published request is private to its owning Learner, targeted Tutor and Admin, with a seven-day target response window. Only the targeted eligible Tutor accepts or declines; ordinary applications and Admin candidate selection do not apply to this branch. Acceptance creates the engagement and opens fee-plan selection; it does not by itself release contact, verify payment or assign the class.
* **Public application lifecycle:** A Withdrawn application may return to Pending through the guarded reapply RPC only while the public request remains open, unpaused and otherwise eligible. Reapplication retains the unique learner-request/tutor application relationship rather than creating a duplicate row.
* Tutor Search and Detail (UC-12 and UC-13) display approved teaching information and omit tuition fields, price filters, and price sorting.
* The Learner enters the subject, grade, teaching format, location, and tuition per session (VND/session) when posting a request. Show tuition and duration together. Each request uses one session duration for all lessons.
* For fixed weekly schedules, count the selected lessons and derive the shared duration from their start and end times. Weekdays and start times may differ. Reject unequal lesson durations. For flexible schedules, record the intended lessons per week and session duration separately from the available time windows. Verify the windows can accommodate the intended lessons. Confirmed teaching terms must match the displayed fee basis or be agreed and recalculated before payment.
* Four-week tuition estimate = tuition per session × sessions per week × 4. Use scheduled lessons for fixed requests and intended lessons for flexible requests. This estimate is the basis for the 30% or 35% brokerage fee.
* Example: 200,000 VND/session × 2 sessions/week × 4 = an estimated 1,600,000 VND for four weeks. The brokerage fee is 480,000 VND at 30% or 560,000 VND at 35%, with a separate deposit for the postpaid plan.
* Selection is not assignment. The selected tutor receives a payment-request email containing the class ID, four-week tuition estimate, eligible plans, payable amount, and opening deadline, and settles payment within the time-bounded QR session rules in §5.1.5.
* Keep unselected applications `Pending` while awaiting the selected tutor and throughout a postpaid trial. Close them and email assignment notices only after verified eligible full fee settlement records `Assigned`. After a cancelled trial and reopening, an Administrator can select another pending applicant.

#### 5.1.4. Class Confirmation, Schedule Reporting & Assignment
**View Calendar** lets verified Tutors read recorded appointments and the Learner availability published with tuition requests, alongside their class applications, and navigate directly to schedule reporting for eligible engagements. Any permitted schedule reporting or class confirmation follows the process defined below. Calendar viewing does not edit availability, create a trial booking or confirm assignment.

There is no in-app trial booking wizard. Tutor and Learner coordinate directly after contact release.
* Reporting starts after verified payment releases learner contact details, not at selection. Prepaid with flexible availability: agree and report the official recurring days and times within 24h of prepaid fee receipt (fee_paid_at + 24h); a fixed schedule already posted by the Learner needs no repeat report. Postpaid: within deposit_paid_at + 24h, report the official recurring schedule for flexible requests and the first trial date, start and end time for both fixed and flexible requests; retain the posted fixed recurring schedule. Initial reporting occurs before the trial, separately from the post-trial decision window.
* **Prepaid:** After timely full fee payment is verified, record `Assigned`, release contact details and notify remaining pending applicants. There is no trial. Flexible requests still require the schedule report above; fixed requests use the posted schedule.
* **Postpaid:** A verified separate 100,000 VND deposit releases contact details and starts initial reporting; it does not assign the class. The first trial lesson is charged normal tuition. Keep reserve applicants `Pending` throughout the trial.
* **After the trial:** By `first_trial_end_at + 24h`, confirm continuation and open the 35% fee QR, or cancel with a mandatory reason for center review. Each opened QR grants a full 15 minutes to pay. Only verified timely full fee payment records `Assigned` and closes/notifies reserve applications. After cancellation and reopening, an Administrator can choose another pending applicant from the reserve queue; deposit arbitration is separate.

#### 5.1.5. Fee Settlement & Class Insurance
During 01/12/2026–31/01/2027 inclusive (Vietnam time), selected tutors may choose 30% prepaid or 35% postpaid with a separate 100,000 VND deposit. From 01/02/2027, new commitments use 35% prepaid only; valid deposits paid during the pilot retain the postpaid terms even if the first lesson occurs later.

* Calculate commission from the four-week tuition estimate in §5.1.3. Before payment, show tuition per session, sessions per week, session duration, the four-week estimate, the applicable commission rate, and the resulting fee.
* Selection is not assignment. The selected tutor receives an email containing the class ID, four-week tuition estimate, eligible plans, amount payable (prepaid fee or 100,000 VND deposit), and deadline to open a payment session: selected_at + 24h. Each QR remains valid for a full 15 minutes from qr_created_at, including when opened at hour 23:59. For postpaid continuation, confirm and open the fee session by first_trial_end_at + 24h, then receive the same full 15 minutes to pay. A payment is on time only if the bank records successful completion of the full required transfer within 15 minutes of QR creation. The session ends when those 15 minutes expire. The application may receive the notification and reconcile the payment later; that delay neither changes the actual bank-recorded completion time nor extends or reopens the session. Actual late transfers require administrator arbitration rather than automatic assignment.
* **Successful transaction versus application update:** Successful completion is the time recorded by the bank for the full required transfer, not the time the application receives a notification or finishes reconciliation. Starting a transfer before expiry is insufficient if the bank records success only after expiry. A pending or delayed application response does not grant extra payment time; assignment and any deposit refund still wait for verification of the actual transaction.
* **Example:** QR created at 10:00 expires at 10:15. Bank-recorded success at 10:14, notified/reconciled by the application at 10:16, is on time. Bank-recorded success at 10:16 is late and requires administrator arbitration. In both cases, the session ended at 10:15.
* The 100,000 VND postpaid deposit is **not deducted** from the 35% fee. Verification of timely full fee receipt creates an ordinary deposit return due within 24h. An Administrator transfers the deposit manually to the Tutor's verified payout account and records the transfer reference and private proof before marking it complete. Parent-fault cases or genuinely late transfers require administrator arbitration. A transfer successfully completed within the session remains on time even if the application verifies it after expiry.
* Report schedules according to §5.1.4, separately from the post-trial confirmation/payment-opening deadline. The first postpaid trial lesson has normal tuition; prepaid has no trial.
* Use SePay to generate payment QR codes for fees and deposits from TutorBridge's configured receiving bank account and reconcile incoming transfers by reference, amount, and bank-recorded completion time. Send selected-tutor payment-request alerts, receipts, assignment notices to reserve applicants, role-separated 24-hour selection-expiry notices (never leaking Tutor fees or deposits to Learners), and deposit refund notifications via both the In-App Notification Bell and Email at their respective events.
* **30-Day Class Insurance:** Coverage starts at the first paid lesson actually taught (not assignment alone) and ends at 23:59 on the 30th calendar day after that official start date, Vietnam time. Refund unused commission for eligible early class stoppage using `Refund = Fee Paid - Commission Rate × Sessions Taught × Tuition per Session`, rounded half-up to the nearest `1,000 VND` and clamped to `[0, Fee Paid]`. If an assigned class is cancelled before any lesson is taught (`19-A1`, zero sessions taught), the tutor may request a full (100%) brokerage fee refund through administrator arbitration. Verified and suspended tutors manage their refund payout bank accounts on `/account/settings` (verified by Administrators). Process eligible refunds through the support/arbitration workflow.

#### 5.1.6. Direct In-App Messaging
Learners and tutors paired in an officially `Assigned` class (after verified full brokerage fee settlement) can exchange text-only messages (`1–2,000` characters) directly inside the web application to discuss learning goals, study materials, and lesson arrangements. Messaging stays locked prior to official assignment, Administrators cannot access private chat threads, and conversation records are hard-deleted if the class is cancelled.
* Unlock text-only messaging strictly upon verified full brokerage fee settlement (`Assigned`) and delete conversation records upon class cancellation.
* View chronological conversation history exclusively between the assigned Learner and Tutor (excluding Administrators and third parties).
* Count unread messages per participant and let each participant pin, mute or hide a thread, mark it unread and inspect the other person’s limited class identity. Hiding a thread or one’s own message does not remove it for the other person.
* Use the same keyboard controls and safe Markdown presentation for class and AI messages. The assistant does not read class conversations.

#### 5.1.7. Dispute Support Center
When problems happen (such as a tutor skipping class without notice or a class stopping early), either the learner or the tutor can submit a support ticket with supporting evidence (documents or images). Administrators review the submitted evidence to make fair decisions, approve eligible refunds and carry out the transfers manually, refer severe verified tutor violations to Tutor suspension review (`UC-09.2`), and send an email reply explaining the final resolution to both sides. This official dispute workflow protects both learners and tutors from unresolved conflicts and unfair financial losses.
* Submit support or refund tickets with reason categories and supporting evidence (documents or images).
* Admin ticket queue to review submitted evidence from both parties (without accessing private chat logs), record arbitration decisions, and escalate severe tutor violations to suspension review when warranted.
* Record the transfer reference and private proof before marking a manual payout complete. Send automated email responses updating both parties on the ticket resolution and refund status.

#### 5.1.8. Verified Rating & Reputation System
Upon official class assignment (`Assigned` — not after trial lessons), learners can submit 1-to-5 star ratings and optional written reviews (`<= 1,000` characters) within a 30-day submission window, with a 7-day post-submission edit window before locking. Public profiles partially mask Learner display names, revoke and exclude reviews if the class is cancelled, and recalculate average scores and `Featured Tutor` badges (`>= 1` valid review and average `>= 4.00`). Full-stack rating APIs, submission/edit UI and public Tutor review integration are present in PA5 source; live acceptance is a separate verification. Profiles without valid rating data display `"Chưa có đánh giá xác thực"`.
* Open 1-to-5 star ratings and written reviews strictly upon official `Assigned` status for 30 days (editable within 7 days; revoked and excluded upon class cancellation).
* Partially mask public Learner display names, recalculate verified reputation scores, and award `Featured Tutor` badges at `>= 1` valid review with average `>= 4.00`.

#### 5.1.9. AI Smart Consultant & CV Assistant
The platform integrates Google Gemini API to provide an AI Smart Consultant for learners and an AI CV Assistant for tutors. Learners can describe their tutoring needs in everyday language to discover verified tutors or ask platform policy questions. Verified tutors can generate a shareable CV image from their approved teaching profiles.
* **AI Smart Consultant:** Understand natural language requests specifying applicant group, subject, grade level, and optional teaching area to return unbiased, randomly selected verified tutor recommendations without ranking, and answer platform policy questions grounded in approved guidance while rejecting sensitive personal data.
* **AI CV Assistant (UC-25):** A verified tutor opens **Tạo CV bằng AI** (prototype label: **Tạo ảnh CV bằng AI**) from **Hồ sơ gia sư** in Tutor Mode. The feature loads approved profile data automatically and uses Gemini to select short excerpts for predefined layouts. The tutor can preview, browse previous/next saved versions, and download the resulting PNG. Private identity details, credential files, pending edits, and tuition amounts are excluded. Each account has up to three **successful** generations across distinct layouts (failed attempts consume zero quota); downloading any displayed CV again uses no attempt.

---

### 5.2. Mermaid Workflow Diagrams
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Trần Trọng Nhân

#### 5.2.1. Workflow 1: Tutor Verification & Onboarding

**Objective:** Describe how a registered user applies to become a tutor, submits academic credentials for verification, and gains access to Tutor Mode after administrator approval.

**Actors:** User (Tutor Applicant), System, Administrator.

```mermaid
flowchart TD
    A([Start]) --> B["Sign in or register and verify if required"]
    B --> C["Apply to Become a Tutor"]
    C --> D["Enter personal and teaching details and select applicant group"]
    D --> E["Upload both CCCD sides and the required group evidence"]
    E --> F["Review and submit the application"]
    F --> G["Application Status: Pending"]
    G --> H["Administrator Reviews Application"]
    H --> I{"Application Approved?"}

    I -->|No| J["Reject Application with Feedback"]
    J --> K["Applicant Edits and Resubmits"]
    K --> F

    I -->|Yes| L["Set Tutor Status to Verified"]
    L --> M["Publish approved profile and enable Tutor Mode"]
    M --> N([End])
```

#### Workflow Description

1. The user signs in with Email & Password or Google. Email/password registration requires email verification before the user can continue.
2. The user applies to become a tutor, selects an applicant group, and completes the personal and teaching information.
3. The applicant uploads both CCCD sides and the required evidence for their group, reviews the application, and submits it.
4. The application remains *Pending* until an administrator reviews the submitted documents.
5. If rejected, the applicant receives feedback and can edit and resubmit the application.
6. On approval, TutorBridge publishes the approved profile, records the tutor as *Verified*, and enables Tutor Mode. Verified tutors can apply for open classes.

#### 5.2.2. Workflow 2: Class Application, Schedule Reporting & Fee Settlement

**Objective:** Show Administrator candidate selection, the payment request, separate reporting and payment deadlines, and reserve closure only at official assignment. No in-app trial booking is created.

**Actors:** Learner, Verified Tutor, System, Email Service, SePay for incoming payments, and Administrator for candidate selection, exceptions, and manual refunds.

```mermaid
flowchart TD
    A([Start]) --> B["Learner posts request: tuition per session, weekly session count,<br/>uniform session duration, location and schedule"]
    B --> C["Verified tutors apply; applications Pending"]
    C --> S["Administrator selects one applicant; not Assigned"]
    S --> N["Email selected tutor: eligible plans, amount and deadline<br/>Open initial fee/deposit QR within 24h of selection"]
    N --> D{"Eligible fee plan?<br/>Pilot: 30% prepaid / 35% postpaid<br/>New commitments from 01/02/2027: 35% prepaid"}
    D -->|Prepaid| E1["Open SePay fee QR by selection + 24h<br/>Full 15 minutes from QR creation to pay"]
    E1 --> E2["Verify timely full fee; Assigned; release contact<br/>No trial; close and email pending applicants"]
    E2 --> E3{"Posted fixed schedule?"}
    E3 -->|Yes| Z([End])
    E3 -->|No| E4["Agree and report official recurring schedule<br/>within 24h of prepaid fee receipt"]
    E4 --> Z
    D -->|Eligible pilot postpaid| F1["Open SePay deposit QR by selection + 24h; 15 minutes to pay<br/>Verify separate 100,000 VND deposit; release contact"]
    F1 --> F2["Within deposit receipt + 24h: report first trial date/time<br/>and recurring schedule if flexible; retain posted fixed schedule"]
    F2 --> F3["First trial lesson at normal tuition<br/>Other applicants remain Pending"]
    F3 --> F4{"Decision by trial end + 24h?"}
    F4 -->|Cancel with reason| G["Center reviews cancellation and reopens request<br/>Administrator can select another pending applicant"]
    G --> S
    F4 -->|Confirm continuation| H1["Open SePay QR for the full 35% fee by trial end + 24h<br/>Full 15 minutes from QR creation; no deposit deduction"]
    H1 --> H2{"Full transfer succeeded within 15 minutes<br/>according to bank record, and verified?"}
    H2 -->|Yes, including delayed reconciliation| H3["Assigned; close and email pending applicants<br/>Record deposit return due within 24h of verification"]
    H3 --> H4["Administrator transfers deposit manually<br/>Record transfer reference and private proof"]
    H4 --> Z
    H2 -->|Uncertain or actually late| R["Check payment status; late transfer to administrator arbitration<br/>No automatic assignment or duplicate payment"]
```

#### Workflow Description

1. Record the per-session tuition, session count, and uniform session duration. Use the four-week tuition estimate to calculate the brokerage fee (§5.1.3).
2. Tutors apply; an Administrator reviews the candidate queue and public profiles (`/admin?view=selections`) and selects one verified, non-suspended candidate while Learners track status read-only. The target payment-request contract emails the selected tutor the amount payable, eligible fee plans, and the deadline to open payment; selection alone never assigns the class.
3. During 01/12/2026–31/01/2027 inclusive (Vietnam time), selected tutors may choose 30% prepaid or 35% postpaid with a separate 100,000 VND deposit. From 01/02/2027, new commitments use 35% prepaid only; valid deposits paid during the pilot retain the postpaid terms even if the first lesson occurs later.
4. The selected tutor receives the payment-request email and completes either the prepaid fee or postpaid deposit—and any post-trial continuation fee—within the opening deadlines and full 15-minute bank-recorded QR windows defined in §5.1.5. Actual late transfers require administrator arbitration rather than automatic assignment.
5. Verified prepaid full payment assigns the class without a trial, releases contact details and notifies the reserve queue. Reporting starts after verified payment releases learner contact details, not at selection. Prepaid with flexible availability: agree and report the official recurring days and times within 24h of prepaid fee receipt (fee_paid_at + 24h); a fixed schedule already posted by the Learner needs no repeat report. Postpaid: within deposit_paid_at + 24h, report the official recurring schedule for flexible requests and the first trial date, start and end time for both fixed and flexible requests; retain the posted fixed recurring schedule. Initial reporting occurs before the trial, separately from the post-trial decision window.
6. Postpaid deposit payment releases contact details and preserves other applicants as Pending. Conduct the first lesson at normal tuition. By trial end + 24h, confirm continuation/open the full 35% fee QR or cancel with reason. Timely full payment, once verified, assigns the class, triggers reserve notices, and creates a deposit return due within 24h of verification. An Administrator transfers the deposit manually and records the transfer reference and private proof. The deposit is not a fee deduction.
7. Cancelled trials return to the remaining pending candidate queue for Administrator selection after reopening. Deposit exceptions and genuinely late transfers require administrator arbitration; uncertain bank responses require status reconciliation before further action.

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
| NFR-05 | The system should support at least 100 concurrent users performing basic operations such as searching, viewing profiles, posting tuition requests, and applying to classes. |
| NFR-06 | AI Smart Consultant should respond within 5 seconds and AI CV Assistant should respond within 15 seconds under normal conditions, depending on the availability of external AI services. |
| NFR-07 | The system should record in-app bell notifications immediately and queue transactional payment, class confirmation, and complaint response email notifications within 1 minute after the event is recorded. |

### 6.3. Security Requirements

| ID | Requirement |
|---|---|
| NFR-08 | Users shall authenticate securely using Email & Password (with mandatory 6-digit Email OTP verification upon registration) or Google OAuth 2.0. |
| NFR-09 | The system shall enforce role-based access control across Guests, Learners, Tutor Applicants, Tutors, and Administrators, including restricting suspended tutors from public discovery and new class applications. |
| NFR-10 | Uploaded CCCD images, supporting academic or professional evidence, and private dispute or payout evidence shall be stored securely and kept private. Only the authorized owners and administrators shall be allowed to access these documents. |
| NFR-11 | Payment records, personal contact information, and private messages shall be accessible only to authorized users based on their roles and permissions. Learner contact details shall only be disclosed to tutors after the required matching and payment conditions are satisfied and shall be revoked if the engagement is cancelled. Tutor brokerage fee and payout records shall remain isolated from learners across APIs, emails, and in-app notifications. |

### 6.4. Platform Requirements

| ID | Requirement |
|---|---|
| NFR-12 | The frontend shall use Next.js 15, React 19, and Tailwind CSS (with Lucide icons). The backend shall use Python FastAPI. Separate Vercel projects shall host the staging frontend and API. Supabase shall provide authentication, PostgreSQL, and object storage. |
| NFR-13 | The application shall support modern versions of Google Chrome, Microsoft Edge, Mozilla Firefox, and Safari. |
| NFR-14 | The user interface shall be responsive and usable on both desktop and mobile devices. |

### 6.5. Other Quality Attributes

| ID | Requirement |
|---|---|
| NFR-15 | The system shall handle concurrent requests safely to prevent multiple tutors from being assigned to the same class. |
| NFR-16 | If an external AI service is unavailable, users shall still be able to search for tutors manually and manage their tutor profiles and teaching workflows without AI assistance. |
| NFR-17 | The system shall validate user inputs and display clear error messages for invalid or missing information. |
