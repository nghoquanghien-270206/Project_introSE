# B - Project Proposal: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **PA5-08 reconciliation, 17/12/2026:** Product behavior below is aligned with the [Vision](vision_document.md), current Tuition/Insurance specifications, and the finalized PA5 `main` baseline. This is a source/document update pending peer review; live deployment, provider delivery and final acceptance are tracked separately under PA5-01, PA5-07 and X5.

## 1. Introduction
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

In Vietnam, the demand for private tutoring has been growing rapidly. Many parents actively look for 1-on-1 tutors to help their children understand difficult school subjects, improve test scores, and prepare for important exams. At the same time, many university students and teachers want part-time tutoring jobs to earn extra income and gain valuable experience.

However, finding the right tutor or student remains difficult and stressful. Most people still connect through unmoderated social media groups or traditional tutoring centers. On social media, parents cannot verify whether a tutor's student card, university degree, or grades are real. On the other hand, traditional agencies often charge tutors high upfront commissions with little support or protection if a class gets cancelled.

**Tutor Bridge** is built to solve these problems by providing a direct, safe, and transparent online matching platform:
* **For Learners:** Free to search approved public tutor profiles, post public tuition requests or privately register with a selected tutor, and track class progress. Detailed identity evidence remains private to its authorized review workflow; direct chat opens after official assignment.
* **For Tutors:** A reliable marketplace to find teaching jobs with clear policies and class protection during their first month.
* **AI Assistance:** A policy-grounded AI consultant helps learners discover verified tutors. Approved tutors can generate downloadable CV images from approved public teaching information.

## 2. Target Users and Environments
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

### 2.1. Target Actors
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

1. **Learners:** Parents hiring for their children or users seeking tutoring themselves. They search approved teaching information and verified ratings, publish requests with fixed or flexible official schedules, or privately register with a specific tutor. They track public candidate queues read-only, communicate after assignment and submit eligible verified reviews.
2. **Tutors:** Student, teacher and other applicant groups supported by onboarding. After approval, tutors can switch modes, manage profiles, apply to public classes or accept/decline targeted private registrations, choose an eligible fee plan and report agreed schedules after contact release. Trial coordination is external; the app records reports rather than booking a trial from a learner availability grid.
3. **System Administrators:** Review identity and applicant-group evidence, approve/reject profiles, select a candidate for public requests, manage suspension/reinstatement, monitor reconciled incoming payments, arbitrate support/insurance claims and record manual refunds. Private class chat excludes Admin access.

### 2.2. Target Operating Environments
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

* **Application Architecture:** Next.js 15, React 19 and Tailwind CSS with local shared UI components, communicating with a Python FastAPI REST backend and Supabase Auth, PostgreSQL/PostgREST and Storage. Frontend and backend are separate Vercel staging projects.
* **Client Devices & Operating Systems:** Desktop and laptop browsers (Windows, macOS, Linux) for administrative verification and profile onboarding; mobile browsers (iOS, Android) for responsive browsing, chat, and QR payment processing.
* **Supported Web Browsers:** Modern stable releases of Google Chrome, Apple Safari, Microsoft Edge, and Mozilla Firefox.

## 3. Core Operational Workflows
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

```mermaid
flowchart TD
    SEARCH["Browse verified tutors or consult AI"] --> PATH{"Recruitment path"}
    PATH -->|"Public"| PUBLIC["Learner posts fixed/flexible request"]
    PUBLIC --> APPLY["Verified tutors apply"]
    APPLY --> ADMIN["Admin selects one; reserves stay Pending"]
    PATH -->|"Private direct"| DIRECT["Learner registers with one tutor"]
    DIRECT --> TARGET{"Target tutor accepts within 7 days?"}
    TARGET -->|"No / declined / expired"| CLOSED["Direct request closes"]
    TARGET -->|"Yes"| ENG["Atomic engagement; not yet Assigned"]
    ADMIN --> ENG
    ENG --> PLAN{"Eligible dated fee plan"}
    PLAN -->|"Prepaid"| PRE["Verify full brokerage fee payment"]
    PRE --> ASSIGNED["Assigned; contact released"]
    PLAN -->|"Launch postpaid"| DEP["Verify separate 100,000 VND deposit"]
    DEP --> CONTACT["Contact released; coordinate and report trial"]
    CONTACT --> TRIAL["Complete trial and record continuation decision"]
    TRIAL -->|"Continue"| FEE["Verify full 35% brokerage fee"]
    FEE --> ASSIGNED
    ASSIGNED --> CHAT["Private chat and eligible verified rating"]
    ASSIGNED --> EARLY{"Class ends within insurance window?"}
    EARLY -->|"Yes"| CLAIM["Claim / arbitration; Admin records eligible manual payout"]
    EARLY -->|"No"| REGULAR["Continue agreed recurring schedule"]
```

---

## 4. Key Features
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

### 4.1. Authentication and Identity Management
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Users can register and authenticate using Google OAuth or email verification via OTP. The module handles session tokens, password recovery via email, and initial account setup. Requiring email OTP verification limits duplicate accounts, eliminates SMS costs, and establishes a reliable email channel for payment notices, class confirmations, and dispute updates.

### 4.2. Profile Management and Dual-Role Switching
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Users manage personal information, update contact details, and change avatars within account settings. Once a user receives tutor approval from an administrator, a mode switch (`Learner Mode <-> Tutor Mode`) appears on the navigation bar. This enables university students who tutor to also hire instructors for other subjects using a single account.

### 4.3. Tutor Onboarding and Credential Verification
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Applicants submit personal and teaching information through a five-step form, both sides of their CCCD and the academic/professional evidence required for their applicant group. Tutor profiles have no tuition field. Administrators approve or reject with feedback; approved public fields are separated from private evidence and pending revisions. Suspension removes public eligibility and new-class access while preserving authorized settlement/refund workflows.

### 4.4. Multi-Criteria Search and Marketplace Matching
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Learners search verified tutors using non-price teaching/profile criteria. Public requests carry their own tuition per session and official schedule; verified non-suspended tutors apply, and Admin selects one while preserving other Pending candidates until official assignment. Separately, **Đăng ký học với gia sư này** creates a private targeted registration with a seven-day response window; the target tutor accepts or declines, bypassing ordinary applications and Admin selection. Withdrawn public applications can reapply only while current eligibility permits. Selection or acceptance creates an engagement but does not itself settle fees, release contact or assign the class.

### 4.5. Official Schedules and Trial Reporting
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Requests support at least one day per week and one positive shared lesson duration. Fixed lessons must have equal durations; flexible requests record intended sessions/week separately from availability windows with sufficient capacity. The four-week estimate uses intended lessons, not the number of free windows. There is no in-app trial booking wizard. After verified payment releases contact, the parties coordinate externally and tutors submit required schedule/trial reports under the deadlines in Vision §5.1.4. The teaching calendar is read-only.

### 4.6. Fee Payment Management and 30-Day Class Insurance
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Matching is free for learners. The fee basis is tuition/session × sessions/week × 4, explicitly an estimate rather than an actual monthly invoice. During the launch policy, tutors choose eligible 30% prepaid or 35% postpaid with a separate 100,000 VND deposit and a verified payout account for postpaid. New commitments from 01/02/2027 use 35% prepaid, as defined by Vision §5.1.5. VietQR provides the transfer QR format; SePay reconciles incoming bank transfers. Refunds/deposit returns are manual Admin-confirmed transfers.
* The insurance window begins at the first paid teaching session, not selection or a free trial. Eligible early cessation is assessed from delivered sessions and the engagement's agreed fee basis.
* A claim or pre-start cancellation requires review; it does not automatically issue a refund. Eligible pre-start cases may receive 100% of the paid brokerage fee through the prescribed arbitration workflow.
* Refund estimates deduct the applicable commission on actual delivered tuition, apply the documented 1,000 VND half-up rounding and clamp to [0, fee paid]. Deposit handling is separate. Vision §5.1.5 and the Insurance specification govern edge cases and final decisions.

---

### 4.7. Direct Messaging and Dispute Support Center
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Private text-only class messaging opens only after official Assigned status. The Floating Chat Dock and /messages fallback expose conversations only to the assigned Learner–Tutor pair; Admin and third parties are excluded, and cancellation deletes the class conversation. Either participant may submit a separate evidence-based support ticket for authorized arbitration. In-app business notifications and transactional email are implemented as separate delivery channels; live provider delivery requires operational verification.

### 4.8. Verified Review and Reputation System
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Only an Assigned class opens the learner's 30-day submission window for a 1–5 star review, with an optional comment of up to 1,000 characters. Reviews can be edited within seven days of submission and are revoked on class cancellation. Public display partially masks learner names; a Featured Tutor requires at least one valid review and an average of at least 4.00. Trial completion alone does not unlock a rating.

### 4.9. AI Smart Consultant and CV Assistant
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

Google Gemini powers a policy-grounded verified-tutor search assistant and an approved-profile CV image generator. Both are server-side integrations with privacy and quota controls; source availability does not prove hosted API availability.

## 5. AI-Powered Features
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

### 5.1. AI Smart Consultant
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

* **How It Works:** Guests and learners describe applicant group, subject, grade and optional teaching area, for example: *"I need a Math tutor for a ninth grader in District 5."* FastAPI uses Google Gemini with approved public tutor and policy grounding, rejects sensitive personal data and unsupported requests, and returns unbiased verified-tutor recommendations without ranking. Tutor-price filtering, trial booking and unrestricted SQL generation are outside this assistant's contract.
* **Practical Benefit:** Learners can find matching candidates directly through natural language input without manually configuring multiple filter dropdowns or searching through policy pages.

### 5.2. AI CV Assistant
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

* **How It Works:** A verified tutor opens **Tạo CV bằng AI** in Tutor Mode. The app loads approved teaching-profile fields, asks Gemini to select concise excerpts for predefined layouts, and generates a downloadable PNG. Identity details, evidence files, pending changes and tuition are excluded. Each account has at most three successful generations across distinct layouts; failed attempts do not consume quota, and redownloading does not consume another attempt.
* **Practical Benefit:** Tutors can share a consistent visual summary of approved teaching information. CV generation does not approve an application or publish unreviewed profile changes.
