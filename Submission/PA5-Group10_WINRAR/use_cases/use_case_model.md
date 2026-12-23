# Use-Case Model: TutorBridge
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

---

## 1. Purpose & Modeling Conventions
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

This document models TutorBridge's functional requirements, retaining the PA3 use-case identifiers and incorporating the PA4 Vision requirements. It contains the system actors, use-case inventory, system boundary, one system overview and four subsystem use-case diagrams, all embedded directly in Markdown using Mermaid. The actor hierarchy is retained as a supporting diagram. The model states required behavior; it does not certify implementation or live-service completion.

Each system or subsystem use-case diagram identifies the participating actors, their use cases and the relationships that apply. Functional requirements are stated in the subsystem descriptions and mapped to modeled use cases in the coverage matrix.

Product scope, actor eligibility, and business policies follow the [Vision Document](../vision_document/vision_document.md). The model preserves the Vision's distinction between Administrator candidate selection, contact release, schedule reporting, verified full fee settlement, and official class assignment.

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

### 1.1. Linked Module Specifications & Shared Standards

As the top-level functional SSoT referenced by [`constitution.md`](../src/.specify/memory/constitution.md), this model links to the authoritative module-level specifications and shared UI/UX standards:

| Scope | Use Cases | Authoritative Specification |
| :--- | :---: | :--- |
| Public Landing, Authentication & Role Management | `UC-01`–`UC-06`, `UC-26` | [`authentication_use_cases.md`](authentication_use_cases.md) |
| Tutor Profile, Academic Verification & Schedule | `UC-07`–`UC-11` | [`tutor-profile-academic-verification-and-schedule-specifications.md`](tutor-profile-academic-verification-and-schedule-specifications.md) |
| Tuition Request, Search/Filter & Class Board | `UC-12`–`UC-16` | [`tuition_request_search_specifications.md`](tuition_request_search_specifications.md) |
| Class Confirmation, Fee Settlement, Insurance & Disputes | `UC-17`–`UC-19`, `UC-21`–`UC-22` | [`insurance-specifications.md`](insurance-specifications.md) |
| Direct In-App Messaging | `UC-20` | [`direct_messaging_specifications.md`](direct_messaging_specifications.md) |
| Verified Ratings & Reviews | `UC-23` | [`rating_and_review_specifications.md`](rating_and_review_specifications.md) |
| AI Smart Search & Policy Assistant | `UC-24` | [`ai_tutor_search_specifications.md`](ai_tutor_search_specifications.md) |
| AI Tutor CV Image Generator | `UC-25` | [`ai_tutor_cv_specifications.md`](ai_tutor_cv_specifications.md) |
| Shared UI/UX Standards | All UI modules | [`shared-ui-ux-guidelines.md`](../share-ui-ux-guidelines/shared-ui-ux-guidelines.md) |

---

## 2. Actors & Generalization Hierarchy
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

### 2.1. Primary & Secondary Actors

* **Guest / Unregistered User:** A visitor browsing the public landing page, approved public tutor profiles, and open tuition requests on the Class Board (read-only), and registering accounts.
* **Registered User:** An authenticated account (base actor).
  * **Learner (Parent / Student):** A registered user seeking tutoring services, searching profiles, posting public tuition requests or private targeted direct tutor registrations (`UC-14`), tracking public request outcomes read-only, coordinating lessons directly after contact release, messaging assigned tutors (`UC-20`), and submitting verified reviews (`UC-23`). Learners do not directly select a tutor candidate on public requests; private direct registrations route solely to the targeted verified Tutor for explicit acceptance or decline within 7 days.
  * **Verified Tutor (School or University Student, Teacher, Working Professional, or Other Qualified Applicant):** An approved applicant whose verification includes both CCCD sides and the academic or professional evidence required for their applicant group. In Tutor Mode, verified Tutors manage their teaching profile (`UC-10`), view teaching schedules and compare Learner availability (`UC-11`), generate AI CV images (`UC-25`), review public class requests, submit/withdraw/reapply applications or accept/decline targeted private direct registrations (`UC-15`), choose an eligible fee plan and pay brokerage fees or deposits via SePay (`UC-18`), coordinate and report lesson schedules and class confirmation after contact release (`UC-17`), and receive manual deposit or insurance refunds from an Administrator when eligible. An eligible account can switch between Learner and Tutor modes; Tutor actions require Tutor Mode. Tutors do not post tuition requests in Tutor Mode. Suspended tutors lose public visibility and cannot apply for new classes or accept direct registrations.
  * **Administrator (Admin):** A specialized registered user (`is_admin = true`) platform operator responsible for credential verification and tutor suspension (`UC-09`), reviewing public class applications and selecting one Verified Tutor candidate per open public tuition request (`UC-16`; private direct registrations bypass ordinary Admin candidate selection), monitoring incoming payments reconciled via SePay and executing manual deposit returns (`UC-18`), dispute arbitration, and manual refund payouts (`UC-22`). Admin authenticates via standard sign-in and is routed directly to the dedicated Admin Portal (`/admin`) and is strictly excluded from private `UC-20` class chats (`NFR-11`).
  * **Tutor Applicant:** A Registered User preparing or tracking a tutor application (`UC-07`/`UC-08`). Applicant is an onboarding status, not a separate active-role mode; it does not grant access to UC-25 before verification.
* **External Systems / Services:**
  * **Google OAuth 2.0:** Third-party identity provider for fast single sign-on.
  * **Dual-Channel Notification Service (In-App Notification Bell + Transactional Email `SMTP / Resend`):** Pre-login verification secrets (`UC-01` 6-digit Email OTP and `UC-04` password-reset links) are delivered strictly via Email. All authenticated business events (`UC-09`/`UC-09.1`/`UC-09.2`, `UC-14`, `UC-16`, `UC-17a`, `UC-18`, `UC-21`, `UC-22`) record immediate, deduplicated role-scoped alerts in the shared Header **In-App Notification Bell** (`public.user_notifications`) alongside asynchronous outbound **Transactional Email** delivery (`public.email_notifications`).
  * **SePay Incoming Payment Service:** Payment QR generation using TutorBridge's configured receiving bank account and incoming-transfer reconciliation through notifications or lookup. It does not execute outgoing refunds; Administrators transfer refunds manually and record the transfer reference and private proof.
  * **Google Gemini AI API:** LLM services powering search-query parsing, policy Q&A grounded in approved guidance, and selection of approved profile excerpts for downloadable Tutor CV images.

### 2.2. Actor Hierarchy & Relationships

Learner, Verified Tutor, Tutor Applicant and Administrator specialize Registered User. Learner and Tutor modes share one account; Tutor Applicant identifies the onboarding state rather than a third mode. The activation transition from Guest is shown separately from these generalization relationships.

```mermaid
flowchart TD
    Guest["Guest / Visitor"]
    User["Registered User"]
    Learner["Learner (Parent/Student)"]
    Tutor["Verified Tutor (Tutor Mode)"]
    Applicant["Tutor Applicant (Onboarding Status)"]
    Admin["Administrator"]

    Guest -.->|Signs up & Activates| User
    Learner -->|Generalization| User
    Tutor -->|Generalization| User
    Applicant -->|Generalization| User
    Admin -->|Generalization| User

    classDef actor fill:#f9f9f9,stroke:#333,stroke-width:2px;
    class Guest,User,Learner,Tutor,Applicant,Admin actor;
```

---

## 3. Consolidated Use-Case Inventory
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

The table covers **26 top-level Use Cases**, plus the listed scheduling and confirmation variants. `HOME-01` is mapped to `UC-26` to preserve existing system IDs; the remaining module IDs retain their current mappings.
* **Quang Hiển:** Public Landing, Authentication & Role Management (`UC-26` / `HOME-01`, `UC-01` to `UC-06` / `AUTH-01` to `AUTH-06`).
* **Trọng Nhân:** Tutor Profile, Academic Verification & Schedule (`UC-07` to `UC-11`); implements the UC-24 AI Search & Policy chatbot.
* **Anh Võ (Author):** Tuition Request, Search/Filter & Class Board (`UC-12` to `UC-16`).
* **Thúy Hiền:** Class Confirmation, Fee Settlement, Insurance, Messaging, Disputes, Ratings & AI (`UC-17` to `UC-25`; owns specification and implementation of `UC-25` AI CV; authors `UC-24` AI Search specification while **Trọng Nhân** implements the `UC-24` chatbot).

| System ID | Module ID | Use Case Name | Primary Actor | Functional Group | Responsible Member | Key Relationships |
| :---: | :---: | :--- | :---: | :--- | :---: | :--- |
| **UC-01** | `AUTH-01` | Register Account with Email OTP | Guest | Authentication & Roles | Quang Hiển | `«include»` Send Email OTP |
| **UC-02** | `AUTH-02` | Sign In | Guest / User / Admin | Authentication & Roles | Quang Hiển | Specializes: Email/Pass, Google OAuth; `«extend»` Redirect to Admin Portal (if is_admin) |
| **UC-03** | `AUTH-03` | Sign Out | User / Admin | Authentication & Roles | Quang Hiển | Session termination & Cookie clearance |
| **UC-04** | `AUTH-04` | Reset Forgotten Password | Guest / User | Authentication & Roles | Quang Hiển | `«include»` Verify Reset Token via Email |
| **UC-05** | `AUTH-05` | Toggle Dual-Role Mode | Tutor | Authentication & Roles | Quang Hiển | Precondition: Verified Tutor Status; Switcher on Navigation Header |
| **UC-06** | `AUTH-06` | Manage Account Details & Avatar | User | Authentication & Roles | Quang Hiển | Common base profile update, Avatar Crop, and Tutor payout bank account (`tutor_payout_accounts` for `UC-18` / `UC-22`) |
| **UC-07** | `TUT-01` | Submit Tutor Application & Credentials | Tutor Applicant | Tutor Onboarding | Trọng Nhân | Five-step application; `«include»` Upload both CCCD sides and applicant-group credentials for every application (`UC-07.1` attachment & verification storage); experience evidence required only when experience is declared; rejected applicants correct and resubmit via UC-07 to UC-09 |
| **UC-08** | `TUT-02` | Track Verification Status | Tutor Applicant / Verified Tutor | Tutor Onboarding | Trọng Nhân | Applicant tracks initial Pending/Approved/Rejected results and feedback, then corrects/resubmits via UC-07; Verified Tutor tracks the separate reviewed revision without losing current Verified status |
| **UC-09** | `TUT-03` | Review & Audit Tutor Credentials | Admin | Tutor Onboarding | Trọng Nhân | Audit initial applications and reviewed-field revisions; `«extend»` Reject with Feedback (`UC-09.1`); pending/rejected revisions preserve Verified status and last approved values; also anchors Admin tutor suspension/reinstatement (`UC-09.2`, including `UC-22` referrals; suspended tutors lose public visibility and cannot apply for new classes). Notify the owner via In-App Notification Bell and Email after saved initial/revision approval, rejection, suspension, or reinstatement; initial Admin approval grants Verified status, not email confirmation. |
| **UC-10** | `TUT-04` | Manage Tutor Teaching Profile | Tutor | Tutor Onboarding | Trọng Nhân | No tuition field; public visibility, formats, 17-district HCMC areas, optional gender, subjects (with removable custom tags), grade levels, multi-entry teaching experience (1–5 milestones synced to summary fields), bio, teaching methods and strengths apply immediately on valid save; dedicated `3:4` tutor portrait (`tutor_avatar_url`), private declared CCCD full name, applicant group, institution, academic details and verification credentials (including teaching proof) share at most one `moderated_only` pending revision reviewed through UC-09 without overwriting later immediate teaching saves; entry to UC-25 |
| **UC-11** | `TUT-05` | View Calendar | Tutor | Class Confirmation & Schedule | Trọng Nhân | Read recorded lessons from UC-17/UC-17a and fee-plan context from UC-18; compare read-only posted schedule/availability from UC-14a/UC-14b (`UC-REQ-02a`/`UC-REQ-02b`) for informational overlap warnings. Handoff to UC-17a only for the authorized Tutor's contact-released, actively monitored, non-cancelled class with no report; exclude prepaid fixed classes; postpaid verified deposit suffices without final assignment/full fee |
| **UC-12** | `UC-SRCH-01` | Multi-Criteria Search & Filter Tutors | Learner / Guest | Search & Class Board | **Anh Võ** | Subject, grade, approved optional gender, school, format and area filters; omit Tutor tuition and price filtering/sorting; `«extend»` Consult AI Search Assistant |
| **UC-13** | `UC-SRCH-02` | View Tutor Profile & Verified Ratings | Learner / Guest | Search & Class Board | **Anh Võ** | Displays approved teaching information, `tutor_code`, verified badges and verified `UC-23` reviews (masked learner names, or honest unrated state); no Tutor tuition or private credentials; **Đăng ký học với gia sư này** CTA launches private direct registration (`UC-14` with `preferredTutorProfileId`) for Guests/Learners (hidden on own profile and Admin contexts) |
| **UC-14** | `UC-REQ-01` | Post Tuition Request (Public or Private Direct Registration) | Learner | Search & Class Board | **Anh Võ** | Tuition per session (`VND/session`), weekly session count, uniform session duration (`session_minutes`), four-week tuition estimate (`budget × sessions_per_week × 4`), and public/private address separation; `«include»` Select Schedule Option (`UC-14a` fixed / `UC-14b` flexible). Public requests (`is_direct_booking = false`) publish to Class Board and send dual-channel `class_match_alert`; targeted requests with `preferredTutorProfileId` (`is_direct_booking = true`, Migration `#24`) are private to owner/target/Admin with a 7-day response window and send exclusive `direct_booking_invite` without public broadcast |
| **UC-14a** | `UC-REQ-02a` | Specify Fixed Recurring Schedule | Learner | Search & Class Board | **Anh Võ** | Learner selects `1`–`7` weekly study days with 15-minute bidirectional same-day (`00:00–23:59`) start/end calculation and one uniform lesson duration; reject unequal durations and midnight overflow without silent clamping |
| **UC-14b** | `UC-REQ-02b` | Select Flexible Free Slots & Negotiate | Learner | Search & Class Board | **Anh Võ** | Record intended weekly session count and uniform duration separately from free availability windows; verify capacity (unused windows are never billed); Tutor coordination occurs externally after contact release under `UC-17a` |
| **UC-15** | `CLASS-01` | Browse Class Board, Apply / Reapply & Respond to Direct Registration | Tutor | Search & Class Board | **Anh Võ** | Verified, non-suspended Tutors in Tutor Mode browse public requests, apply once (matching request rate unit, no arbitrary rate override), withdraw (`Pending -> Withdrawn`), or reapply (`Withdrawn -> Pending`, Migration `#25` guarded RPC preserving original ID/history while class remains open/unpaused). For private targeted direct registrations (`Migration #24`), only the targeted Tutor views the pinned card and chooses **Xác nhận dạy** (atomically creating `selected` application & `class_engagements` and opening fee-plan selection, not yet `Assigned`/paid) or **Từ chối dạy** within 7 days; Guests browse public requests read-only and never see direct bookings |
| **UC-16** | `UC-REQ-03` | Manage Public Applications Queue & Reserve Pool | Admin / System | Search & Class Board | **Anh Võ** | Distinct from `UC-09` (credential verification). Applies strictly to **public requests** (private direct registrations bypass Admin selection). Admin inspects open public requests, applicant queues and public tutor profiles, then selects one verified, non-suspended Tutor (atomically provisioning `class_engagements` in `selected` status; Learner tracks read-only). Notify the selected Tutor (`candidate_selected` via In-App Bell & Email) with payable amount and 24h payment-opening deadline. Selection is not `Assigned` and does not release contact; other applications remain `Pending` in reserve without email during selection, deposit/payment waiting, postpaid trial, expiry, or reopening, and close/notify only when `UC-18` verified full fee settlement records `Assigned` |
| **UC-17** | `CONF-01` | Report Schedule & Confirm Class Assignment | Tutor | Class Confirmation & Schedule | Thúy Hiền | Direct coordination without in-app booking; conditional schedule reporting (`UC-17a`), postpaid continuation (`UC-17b`) or cancellation (`UC-17c`); initial report is separate from post-trial decision |
| **UC-17a** | `CONF-02` | Report Teaching Schedule & First Trial Date | Tutor | Class Confirmation & Schedule | Thúy Hiền | Prepaid flexible: recurring weekdays and start/end times within fee_paid_at + 24h; prepaid fixed: no repeat report. Postpaid: first trial date/start/end within deposit_paid_at + 24h for both modes, plus recurring weekdays and times if flexible. Email the Learner after a saved report and remind the responsible Tutor only when a required report is overdue. |
| **UC-17b** | `CONF-03` | Confirm Class Continuation & Settle Fee | Tutor | Class Confirmation & Schedule | Thúy Hiền | By trial end + 24h: confirm/open full 35% fee QR; full 15m from QR creation to pay. Verified timely full payment assigns class, closes/emails reserves and creates a deposit return due within 24h of verification; Admin transfers manually and records reference/private proof; deposit not deducted |
| **UC-17c** | `CONF-04` | Cancel Class Assignment with Reason | Tutor | Class Confirmation & Schedule | Thúy Hiền | Within 24h post-trial: Tutor cancels with a mandatory reason for center arbitration; revokes Tutor access to Learner contact details (`NFR-11`); reopening through UC-16 requires the Learner to want a replacement |
| **UC-18** | `FEE-01` | Settle Brokerage Fee via SePay | Tutor (Admin: manual deposit return & payout-account review) | Fee Settlement | Thúy Hiền | Vietnam time: 01/12/2026–31/01/2027 pilot 30% prepaid / 35% postpaid with separate 100k deposit; new commitments from 01/02/2027: 35% prepaid; valid pilot deposits retain postpaid. Tutor registers/verifies a payout bank account via `UC-06` (reviewed by Admin). Tutor pays fee/deposit via SePay (fee = four-week tuition estimate × rate; initial QR opening within selection + 24h, then full 15m to pay; bank-recorded full transfer determines timeliness). Authoritative 24h expiry notifies **both Tutor and Learner via separate role-specific templates** (Learner notification omits all Tutor fee/deposit terms). Ordinary deposit return is due within 24h of verified timely full fee receipt; Admin transfers manually and records reference/private proof. Send `payment_receipt` and `payout_completed` via In-App Notification Bell and Email. |
| **UC-19** | `FEE-02` | Claim 30-Day Insurance Refund | Tutor | Fee Settlement | Thúy Hiền | 30-day window starts from the first paid lesson actually taught (valid until 23:59 on the 30th calendar day, ICT / UTC+7); deduct commission for taught sessions; an assigned, fee-paid class cancelled before any lesson is taught may qualify for a full (100%) fee refund via Admin arbitration (the 30-day clock does not start at assignment); support/arbitration precedes manual Admin transfer |
| **UC-20** | `CHAT-01` | Direct In-App Messaging | Learner & Tutor | In-App Messaging | Thúy Hiền | Precondition: Assigned class after verified full fee settlement (not merely matched); text messages with safe Markdown, unread counts, personal controls and a limited counterpart view; cancellation closes the channel and deletes conversation/message records |
| **UC-21** | `DISP-01` | Submit Dispute / Support Ticket | Learner / Tutor | Dispute Support | Thúy Hiền | `«extend»` Attach Evidence Documents or Images (optional for general support/insurance); parent-fault deposit refund requires evidence or Admin parent-contact record, verified by Admin. Email the submitting participant after durable ticket acceptance. |
| **UC-22** | `DISP-02` | Arbitrate Dispute & Complete Manual Refund | Admin | Dispute Support | Thúy Hiền | Center verifies with parent; Admin approves eligible refunds, transfers manually and records reference/private proof before completion; handles parent-fault/late transfer deposit reviews; `«extend»` Reopen Class to reactivate Reserve Pool (`UC-16`); severe violations may trigger tutor suspension under `UC-09`. Email saved arbitration decisions and separately verified completed refunds; serious violations refer to UC-09 for an Admin suspension decision. |
| **UC-23** | `RATE-01` | Submit Rating & Review | Learner | Rating System | Thúy Hiền | Opens immediately upon class assignment; 30-day submission window from assignment; editable within 7 days of submission; class cancellation revokes submission/edit rights, excludes the review from public scores and recalculates score/badges; Featured Tutor requires ≥ 1 valid review and average ≥ 4.00; public learner name is partially masked |
| **UC-24** | `AI-01` | Consult AI Smart Search Assistant | Learner | AI Tools | Thúy Hiền (spec) / Trọng Nhân (impl) | Learner primary actor; Guests use public discovery/policy only. Clarify required applicant group (student/professional or explicit both), subject and grade, plus ambiguous optional area; at most 3 distinct random verified non-suspended Tutors, no ranking. Explicit selection opens UC-13; compatible filters/fallback use UC-12. Current approved policy only; unsupported/personal cases go to UC-21. Temporary session context, no history; block sensitive identifiers before Gemini; read-only assistant on public/Learner pages including UC-26, hidden in Tutor/Admin contexts |
| **UC-25** | `AI-02` | Generate & Download AI Tutor CV Image | Verified Tutor in Tutor Mode | AI Tools | Thúy Hiền | Approved profile only; Gemini selects excerpts for three distinct layouts; maximum three successful generation attempts/account (failed attempts do not consume quota); browse generated versions via **Xem bản trước / Xem bản sau** and download any displayed PNG without using an attempt; exclude private identity/evidence, pending edits and tuition |
| **UC-26** | `HOME-01` | Public Landing & Role-Based Entry | Guest / Learner / Tutor | Authentication & Roles | Quang Hiển | Optional entry to `UC-01` / `UC-02`, sign-out via `UC-03`, eligible mode switching via `UC-05`; SignInRequired protects tutor onboarding (`/tutor/profile`, UC-07) and request creation (`/requests/new`, UC-14), preserving the intended destination |

---

## 4. High-Level System Use-Case Model
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

The system boundary groups four subsystems. Guests browse public content and authenticate (and may access `UC-24` via the public search extension from `UC-12` shown in §5.3 for public tutor discovery and public policy answers only, with `Learner` as primary actor); Learners seek tutoring, post public tuition requests or private targeted direct registrations (`UC-14`), track public request outcomes read-only, message assigned tutors (`UC-20`), and submit verified reviews (`UC-23`); Tutor Applicants submit credentials; verified Tutors apply/withdraw/reapply on public classes or accept/decline targeted private direct registrations (`UC-15`), manage teaching activities and generate CV images in Tutor Mode; Administrators audit credentials and manage tutor suspension (`UC-09`), select one verified candidate per open **public** class (`UC-16`; excluding private direct registrations), monitor incoming payments and execute ordinary manual deposit returns (`UC-18`), and handle disputes and complete manual refunds (`UC-22`, without accessing private `UC-20` chats). Dual-Channel Notifications (In-App Bell + Email), SePay for incoming payments, and Gemini provide the external/platform services shown in the diagram.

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
        subgraph Sub1 ["1 - Authentication & Roles"]
            HOME01(["UC-26 (HOME-01): Public Landing & Role-Based Entry"])
            UC01(["UC-01: Register with Email OTP"])
            UC02(["UC-02: Sign In"])
            UC03(["UC-03: Sign Out"])
            UC04(["UC-04: Reset Password"])
            UC05(["UC-05: Toggle Dual-Role Mode"])
            UC06(["UC-06: Manage Account Details"])
        end

        subgraph Sub2 ["2 - Tutor Onboarding, Verification & Schedule"]
            UC07(["UC-07: Submit Tutor Verification"])
            UC09(["UC-09: Audit Tutor Credentials"])
            UC11(["UC-11: View Calendar"])
        end

        subgraph Sub3 ["3 - Search & Class Board"]
            UC12(["UC-12: Search & Filter Tutors"])
            UC14(["UC-14: Post Tuition Request"])
            UC15(["UC-15: Apply for Class"])
            UC16(["UC-16: Manage Applications Queue"])
        end

        subgraph Sub4 ["4 - Class Operations & AI"]
            UC17(["UC-17: Report Schedule & Confirm Assignment"])
            UC18(["UC-18: Settle Fee via SePay"])
            UC21(["UC-21: Submit Dispute Ticket"])
            UC22(["UC-22: Arbitrate Dispute & Manual Refund"])
            UC24(["UC-24: AI Search Assistant"])
            UC25(["UC-25: Generate & Download AI CV Image"])
        end
    end

    subgraph External ["External Services"]
        direction TB
        ExtEmail["Email Service (OTP/Alerts)"]
        ExtSePay["SePay (Incoming Payments Only)"]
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
    L --- UC21
    L --- UC24

    %% Tutor associations (Tutor applies for class, does NOT post tuition request)
    T --- HOME01
    T --- UC02
    T --- UC03
    T --- UC05
    T --- UC06
    Applicant --- UC07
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
    A --- UC16
    A ---|Monitor & manual deposit return| UC18
    A --- UC22

    %% External associations
    UC01 --- ExtEmail
    UC04 --- ExtEmail
    UC14 ---|Matching-class alerts after publication| ExtEmail
    UC17 ---|Schedule reports and overdue reminders| ExtEmail
    UC21 ---|Ticket acceptance confirmation| ExtEmail
    UC09 ---|Recorded application and revision decisions| ExtEmail
    UC22 ---|Arbitration decisions and completed refunds| ExtEmail
    UC22 -.->|Serious violation: Admin suspension review| UC09
    UC16 ---|Selected-Tutor payment request and verified assignment notices| ExtEmail
    UC18 ---|Payment and confirmed expiry notices| ExtEmail
    UC18 --- ExtSePay
    UC24 --- ExtAI
    UC25 --- ExtAI
```

### 4.1. Core Architectural Allocations

* **Subsystem 1:** Public landing, authentication, account management and role switching (`UC-01` to `UC-06`, `UC-26`).
* **Subsystem 2:** Tutor applications, verification, teaching profiles and calendar viewing (`UC-07` to `UC-11`).
* **Subsystem 3:** Tutor search, tuition requests, applications and Administrator candidate selection (`UC-12` to `UC-16`).
* **Subsystem 4:** Schedule reporting, class confirmation, fees, insurance, messaging, disputes, ratings and AI (`UC-17` to `UC-25`).

---

## 5. Subsystem Use-Case Diagrams
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

Each subsystem below states its actors, use-case coverage, functional requirements and diagram directly.

---

### 5.1. Subsystem 1: Authentication & Dual-Role Switching (Quang Hiển)

* **Actors:** Guest, Registered User, Verified Tutor and Administrator; Email Service supports OTP and password-reset delivery.
* **Use cases:** `UC-01` to `UC-06`, and `UC-26` / `HOME-01`.
* **Scope:** Public orientation, authentication, account management and eligible role switching. Protected entry preserves the intended destination without submitting an action automatically.

**Functional requirements and relationships**

* Public landing introduces the platform, featured verified tutors and open classes. Guest entry to tutor onboarding (`/tutor/profile`) and request creation (`/requests/new`, including direct-registration intent `/requests/new?preferredTutorProfileId={id}` from `UC-13`) uses SignInRequired, preserving the intended destination through authentication; authentication does not submit that action automatically. Public tutor profiles (`UC-13`) display approved teaching information without in-app trial booking, and expose the **Đăng ký học với gia sư này** direct-registration CTA only for eligible Guests/Learners (hidden on a Tutor's own profile and in Administrator / Admin-selection contexts).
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
    UC01 -.->|«include»| UC01_OTP
    UC01_OTP --- ActorEmail

    UC02_Email -->|Generalization| UC02
    UC02_Google -->|Generalization| UC02
    UC02_Admin -.->|«extend»| UC02

    UC04 -.->|«include»| UC04_Email
    UC04_Email --- ActorEmail

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f0f0f0,stroke:#666;
```

#### 5.1.1. HOME-01 · Public Landing & Role-Based Entry

UC-26 is the public entry point for Guests, Learners and Tutors. It introduces tutoring services and provides access to authentication, account actions, tutor onboarding and request creation. SignInRequired protects Guest entry to `/tutor/profile` and `/requests/new`. It offers sign-in, registration or cancellation; valid local destinations survive authentication and required verification, and permissions are rechecked before resuming. Cancellation restores page context and trigger focus. Tutor cards open public profiles; they do not initiate trial booking. Browsing or completing sign-in does not submit or assign a class.

---

### 5.2. Subsystem 2: Tutor Onboarding, Academic Verification & Schedule (Trọng Nhân)

* **Actors:** Registered User (Tutor Applicant), Verified Tutor and Administrator; Email Service delivers recorded review decisions.
* **Use cases:** `UC-07` to `UC-11`.
* **Scope:** Credential submission and verification for school and university students, teachers, working professionals and other qualified applicants; teaching-profile management and calendar viewing. UC-11 hands schedule actions to UC-17a without editing availability.

**Functional requirements and relationships**

* Registered applicants complete five application steps: applicant information including optional gender and a mandatory dedicated `3:4` tutor portrait card photo (`tutor_avatar_url`, auto-cropped via `AvatarCropModal` and stored in Supabase Storage `avatars` bucket independent of the account avatar); teaching details; introduction, methods and strengths; categorized evidence; final review. Every applicant submits both CCCD sides. School and university students provide a student card or enrollment confirmation plus transcript or related academic material; teachers, working professionals and other qualified applicants provide a degree, certificate or employment confirmation. Declared teaching experience requires the supporting evidence for that applicant group.
* Declared identity, unapproved initial-application optional gender and uploaded evidence remain private to the owner and authorized Administrators. Public profiles use the account display name and approved teaching information. Optional gender submitted during initial registration becomes public and filterable after initial Admin approval, and verified Tutors can subsequently update or clear optional gender directly under UC-10.
* Tutor Applicants track initial Pending, Approved or Rejected results and rejection feedback in UC-08. After rejection they correct and resubmit through UC-07, returning to the UC-09 review queue. Verified Tutors use UC-08 to track a separate moderated identity, academic, or credential revision while their current Verified status and approved values remain effective. Administrators inspect the latest submitted version and approve or reject with feedback; only initial approval publishes the teaching profile and enables Tutor Mode.
* After UC-09 saves an approval or rejection, email the applicant or profile owner the decision and a link to UC-08; rejection includes the participant-facing feedback. This applies to both initial applications and reviewed-field revisions. An initial approval grants Verified status through the recorded Admin decision, not through opening an email or confirming a link. Revision approval publishes the approved changes; revision rejection does not revoke existing Verified status. Keep identity documents and private evidence out of email. Retry failed delivery independently without repeating the review or changing its result.
* A serious violation established during UC-22 arbitration may refer the Tutor to the existing UC-09 suspension process. An authorized Administrator records the suspension decision; a ticket or referral alone does not suspend the Tutor. Suspension removes public visibility and blocks new applications under the existing rules; UC-09.2 also lets an authorized Admin reinstate a suspended Tutor after permission/state checks, restoring verified status, last approved public profile visibility and Tutor Mode eligibility. Record the reviewer, timestamp and optional restoration note. Reinstatement does not itself assign a class.
* Tutor onboarding and teaching profiles have no tuition field. Verified Tutors receive an auto-generated sequential immutable `tutor_code` (`100001+`) on `tutor_profiles`. On **Hồ sơ gia sư** (a 5-card public teaching overview alongside a private identity rail), Verified Tutors manage immediate teaching settings on valid save—public visibility, teaching formats, 17-district Ho Chi Minh City teaching areas, optional gender, subjects (including removable custom subjects), grade levels, multi-entry teaching experience (`1–5` milestones synced to legacy summary fields for search/CV compatibility), introduction, teaching methods and strengths—while updates to their dedicated `3:4` portrait card photo (`tutor_avatar_url`), private declared CCCD full name, applicant group, institution, academic/degree details and verification credentials (including teaching-proof evidence) share at most one `moderated_only` pending revision reviewed under UC-09. Pending or rejected revisions preserve Verified status and last approved moderated values; approval publishes the latest moderated snapshot without overwriting later immediate teaching saves. UC-10 provides the entry to UC-25; Auth account details and account avatars remain under UC-06. UC-09 models Admin suspension: suspended tutors lose public visibility and cannot apply for new classes.
* UC-09.2 emails the affected Tutor after suspension or reinstatement is saved, in addition to updating UC-08. Suspension requires a reason; reinstatement permits an optional restoration note. Email failure never rolls back the recorded moderation state, and reading email never changes verification. Private credentials and internal evidence remain excluded.
* UC-11 reads recorded lessons from UC-17/UC-17a and stored fee-plan context from UC-18, then compares them read-only with the posted fixed schedule or Learner availability from UC-14a/UC-14b (`UC-REQ-02a`/`UC-REQ-02b`). Overlap warnings are informational; UC-14 does not create recorded appointments. The **Báo lịch học** action hands an authorized engagement to UC-17a only when contact is released after verified fee/deposit, monitoring is active, the class is not cancelled and no schedule report exists. Prepaid fixed classes retain their posted schedule and are excluded; prepaid flexible and both postpaid modes may qualify. Verified postpaid deposit and contact release suffice; final assignment/full fee settlement is not an extra entry condition. UC-11 does not collect private Tutor availability, edit Learner availability, book trials, assign classes or persist reports.

```mermaid
flowchart LR
    ActorUser["Registered User (Tutor Applicant)"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]
    ActorEmail["Email Service"]

    subgraph SubsystemTutor ["Boundary: Tutor Onboarding, Verification & Schedule"]
        UC07(["UC-07 (TUT-01): Submit Application"])
        UC07_Upload(["Upload Both CCCD Sides + Group Evidence; Experience Evidence if Declared"]):::included
        UC08(["UC-08 (TUT-02): Track Verification Status"])
        UC09(["UC-09 (TUT-03): Review & Audit Credentials"])
        UC09_Reject(["Reject with Feedback"]):::extended
        UC09_Suspend(["UC-09.2: Suspend or Reinstate Tutor"]):::extended
        UC09_DecisionEmail(["Email Saved Initial or Revision Review Decision"]):::included
        UC09_ModerationEmail(["Email Saved Suspension or Reinstatement Decision"]):::included
        UC10(["UC-10 (TUT-04): Manage Teaching Profile"])
        UC10_Immediate(["Save Immediate Teaching & Experience Fields"]):::extended
        UC10_Review(["Submit Moderated Identity, Academic & Credential Revision"]):::extended
        UC11(["UC-11 (TUT-05): View Calendar"])
    end

    ActorUser --- UC07
    ActorUser --- UC08
    ActorTutor --- UC08
    ActorTutor --- UC10
    ActorTutor --- UC11
    ActorAdmin --- UC09

    %% Relationships
    UC07 -.->|«include»| UC07_Upload
    UC09_Reject -.->|«extend»| UC09
    UC09_Reject -.->|Correct and resubmit| UC07
    UC09_Suspend -.->|«extend»| UC09
    UC09 -.->|«include»: after approval or rejection is saved| UC09_DecisionEmail
    UC09_DecisionEmail --- ActorEmail
    UC09_Suspend -.->|«include»: suspension or reinstatement saved| UC09_ModerationEmail
    UC09_ModerationEmail --- ActorEmail
    DisputeReferral["UC-22: Serious Violation Referral"] -.->|Admin suspension review| UC09_Suspend
    UC10_Immediate -.->|«extend»: immediate fields changed| UC10
    UC10_Review -.->|«extend»: moderated fields or credentials changed| UC10
    UC10_Review -.->|Requires Admin review; keep last approved values| UC09
    UC10 -.->|Open AI CV generator| CVAction["UC-25: Generate AI CV Image"]
    UC11 -.->|Read recorded lessons and fee plan| RecordedSource["UC-17 / UC-17a: Recorded Lessons; UC-18: Fee Plan"]
    UC11 -.->|Compare posted schedule and availability| AvailabilitySource["UC-14a–b (UC-REQ-02a–b): Posted Schedule & Learner Availability"]
    UC11 -.->|Contact released; active; not cancelled; unreported; exclude prepaid fixed| ScheduleAction["UC-17a: Report Teaching Schedule"]

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
```

---

### 5.3. Subsystem 3: Tuition Request, Search/Filter & Class Board (Ức Nguyễn Anh Võ)
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

* **Actors:** Guest, Learner, Verified Tutor and Administrator; Google Gemini AI API and Dual-Channel Notification Service (In-App Notification Bell + Transactional Email) support AI search and recruitment/queue notifications.
* **Use cases:** `UC-12` to `UC-16`, including `UC-14a` and `UC-14b`.
* **Scope:** Non-rate tutor search and public profiles, fixed or flexible tuition requests across two distinct recruitment paths (**Public Class Board + Admin Selection** vs. **Private Direct Tutor Registration**, Migration `#24`), public applications with guarded withdrawn reapplication (`Migration #25`), and Administrator selection from the public candidate queue (distinct from `UC-09` tutor credential verification). Fee settlement (`UC-18`), schedule reporting (`UC-17a`), direct messaging (`UC-20`), and verified ratings (`UC-23`) belong to Subsystem 4.

**Functional requirements and relationships**

* **Tutor Discovery & Public Profiles (`UC-12`, `UC-13`):** Guests and Learners search and filter verified, public, non-suspended tutors directly from the full-width role-tailored homepage (`/` with a sticky featured portrait rail on desktop, an inline row on mobile, and `limit=10`) or standalone `/tutors` (`limit=12`) by keyword/immutable `tutor_code`, subject, 14 distinct grades, approved optional `approved_gender` (never private applicant gender), school/training institution, teaching format, and teaching area/district, and inspect approved public profiles rendered in the structured **THÔNG TIN GIA SƯ** card layout (`3:4` portrait photo, `Mã số`, verified metadata, and `UC-23` verified ratings with masked learner names or honest `"Chưa có đánh giá xác thực"` state). Opening a profile (`UC-13`) extends searching (`UC-12`), preserving return context (`returnTo` sanitized against external/protocol-relative redirects) and scroll position; `UC-24` AI Search Assistant optionally extends `UC-12` in Guest/Learner contexts only (hidden in Tutor Mode and Admin Portal). Tutor search and detail omit Tutor pricing, price filters, price sorting, private identity/evidence, and in-app trial booking.
* **Direct-Registration Entry CTA (`UC-13 -> UC-14`):** On another verified Tutor's public profile (`UC-13`), Guests and Learners (strictly excluding Administrators, Admin candidate-selection profile views, and the Tutor's own profile) may click **Đăng ký học với gia sư này** to launch `UC-14` at `/requests/new?preferredTutorProfileId={profile_id}`. Guests pass through `SignInRequired` preserving the intended destination without auto-submitting; dual-role accounts currently in Tutor Mode confirm switching to Learner Mode before proceeding.
* **Posting Requests — Two Distinct Paths (`UC-14`, `UC-14a`, `UC-14b`):** Learners in Learner Mode post requests containing title, main/optional subjects, grade, teaching format, tuition per session (`VND/session`, positive `> 0`, `10,000 VND` UI spinner step without an invented `100,000 VND` floor; legacy `'hour'` rows remain readable without silent conversion), required sessions per week (`1`–`7`), one uniform session duration (`session_minutes`), mandatory `student_information` and `tutor_requirements`, and idempotent `publication_key` reconciliation. For `in_person` requests, public street/district/city (`public_area`) are separated from the mandatory private full address (`tuition_request_private_details`, excluding house numbers from public views and deduplicating composed segments); Online requests require no physical address and never leak prior address drafts.
  * **Schedule Options (`«include»` `UC-14a` / `UC-14b`):** Fixed schedules (`UC-14a`) use 15-minute bidirectional same-day (`00:00–23:59`) start/end auto-calculation with one uniform duration across selected days, rejecting unequal durations or midnight overflow without silent clamping to `23:59`. Flexible schedules (`UC-14b`) record intended sessions/week and uniform duration separately from availability windows and verify sufficient capacity; unused windows are never counted as payable lessons.
  * **Uniform Four-Week Tuition Estimate:** Both fixed (selected lessons) and flexible (intended lessons) schedules compute the four-week estimate as `tuition per session × sessions per week × 4` (for legacy hourly rates, multiply by the session duration in hours; show **Chưa xác định** for missing or invalid inputs), explicitly labeled as an estimate rather than a calendar-month invoice, serving as the brokerage fee basis (`30%` / `35%`) for `UC-18`. Confirmed teaching terms must match this basis or be recalculated before payment.
  * **Path A — Public Recruitment (`is_direct_booking = false`):** Publishes to the public Class Board (`/` Tutor home with in-place filters and `/classes`) and enqueues fault-isolated dual-channel `class_match_alert` notifications (In-App Bell + Email) to eligible verified, public, non-suspended Tutors matching subject, grade, format, and effective district (excluding the owner and paused/review-flagged requests).
  * **Path B — Private Direct Tutor Registration (`is_direct_booking = true`, Migration `#24`):** When `preferred_tutor_profile_id` targets an eligible verified, public, non-self Tutor (immutable after publication), Migration `#24` sets `is_direct_booking = true` and `direct_booking_expires_at = created_at + 7 days`. RLS (`is_targeted_direct_tutor()`) restricts visibility strictly to the owning Learner, the single targeted Tutor, and authorized Admin oversight (invisible to Guests and all other Tutors). Notification dispatch enqueues exclusively one deduplicated `direct_booking_invite` to the targeted Tutor and fires **zero** `class_match_alert` broadcasts.
* **Class Board, Public Apply / Withdraw / Reapply & Direct Acceptance (`UC-15`):**
  * **Public Requests:** Verified, non-suspended Tutors in Tutor Mode browse classes on `/` (filtering cards by subject, grade, area, schedule, and tuition per session in place) or `/classes` (paginated via Migration `#26` RPC); Guests browse open public classes read-only. Eligible Tutors (never the request owner) apply (`POST /api/classes/{id}/apply`) with at most one row per `(request_id, tutor_id)`, no arbitrary proposed-rate override, rate-unit parity (`proposed_rate_unit = request.price_unit`), and uncertain-outcome reconciliation (`Kiểm tra trạng thái đơn`) before retry. Tutors may withdraw a `Pending` application (`DELETE /api/applications/{id}` -> `withdrawn`). Under **Migration `#25`**, a Tutor whose application is `withdrawn` may reapply (`Withdrawn -> Pending`) through the guarded `SECURITY DEFINER` RPC `reapply_tuition_application()` only while the public request remains `available`, unpaused, non-direct, and without an active candidate — restoring the original application ID and `applied_at`, preserving `UNIQUE (request_id, tutor_id)` and strict update RLS, and logging an `application_reapplied` audit event.
  * **Private Direct Registrations (`Migration #24`):** On `/classes` (pinned at top of page 1) and `/classes/{id}`, only the targeted verified Tutor in Tutor Mode sees **Xác nhận dạy** and **Từ chối dạy** instead of ordinary apply. Ordinary `apply` and Admin `select` are rejected at API and database layers. Clicking **Xác nhận dạy** (`POST /api/classes/{id}/direct-accept` -> `accept_direct_tuition_request()`) atomically creates the `selected` application and `class_engagements` (`selected`) record within the 7-day window and routes to `/transactions/{engagementId}/plans` for fee-plan selection (`UC-18`). Clicking **Từ chối dạy** (`POST /api/classes/{id}/direct-decline` -> `decline_direct_tuition_request()`) or exceeding the 7-day window (`expire_direct_tuition_requests()`) cancels the direct request (`status = 'cancelled'`) with a clear Vietnamese `closure_reason` and privately notifies the owning Learner (rather than reopening publicly).
* **Admin Public Candidate Selection & Reserve Pool (`UC-16`):** Distinct from `UC-09` (credential verification) and scoped strictly to **public requests** (`is_direct_booking = false`; private direct registrations are excluded from `/admin?view=selections`). Learners own their requests and track status/queues read-only (`/requests`, `/requests/[id]/applications`); they cannot select a candidate. Administrators review public requests and applicant queues (with 10-second visibility- and modal-safe status-aware polling detecting both new applicants and same-count `withdrawn -> pending` reapplications) and select one verified, non-suspended `Pending` applicant (`POST /api/requests/{id}/select` -> `select_tuition_candidate()`). Selection atomically provisions one `class_engagements` record in `selected` status (Migration `#17`), logs `candidate_selected` in `tuition_request_events`, and enqueues `candidate_selected` (In-App Bell + Email) with the 24-hour payment-opening deadline (`UC-18`). Reading an existing engagement link never creates a duplicate engagement.
* **Selection vs. Contact Release vs. Official Assignment (`UC-16` -> `UC-18`, `UC-20`, `UC-23`):** Selection (public `UC-16`) or target acceptance (direct `UC-15`) is **not** `Assigned`, does not settle fees, and does not release private contact details. On public classes, unselected applicants remain `Pending` in reserve without email during selection, payment waiting, postpaid deposit/trial, selection expiry, or authorized reopening. Contact release follows verified fee/deposit under `UC-18` (revoked upon cancellation). Only verified full prepaid fee settlement or verified full 35% postpaid fee settlement records `Assigned`, which closes and notifies public reserve applicants (`closed_unselected`) and unlocks participant-only `UC-20` Direct Messaging (Admin excluded per `NFR-11`) and `UC-23` Verified Ratings.
* **Closure & Recovery:** Learners may close eligible open requests (`PATCH /api/requests/{id}/close`) with confirmation and a reason (notifying pending public applicants on a best-effort basis without mutating payments/refunds). Failed notification delivery never rolls back committed publication, selection, acceptance, or closure. Detailed field contracts and edge cases are documented in the [Tuition specification](tuition_request_search_specifications.md).

```mermaid
flowchart LR
    ActorGuest["Guest"]
    ActorLearner["Learner"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]
    ActorAI["Gemini AI API"]
    ActorNotify["Dual-Channel Notifications (In-App + Email)"]

    subgraph SubsystemSearch ["Boundary: Tuition Request, Search & Class Board"]
        UC12(["UC-12: Search & Filter Tutors"])
        UC24(["UC-24: Consult AI Search Assistant"]):::extended
        UC13(["UC-13: View Detailed Profile & Ratings"])
        UC14(["UC-14: Post Tuition Request"])
        UC14_Sched(["Select Schedule Option (Fixed / Flexible)"]):::included
        UC14_Fixed(["UC-14a: Specify Fixed Recurring Schedule"]):::specialized
        UC14_Flex(["UC-14b: Select Flexible Free Slots"]):::specialized
        UC14_Direct(["Private Direct Registration (preferredTutorProfileId, 7d)"]):::extended
        UC14_MatchNotify(["Notify Eligible Tutors (Public class_match_alert)"]):::included
        UC14_DirectNotify(["Notify Targeted Tutor Only (direct_booking_invite)"]):::included
        UC15(["UC-15: Browse Class Board & Apply / Withdraw"])
        UC15_Reapply(["Reapply After Withdrawal (Withdrawn to Pending)"]):::extended
        UC15_DirectResp(["Accept / Decline Private Direct Registration"]):::extended
        UC16(["UC-16: Manage Public Applications Queue"])
        UC16_Select(["Admin Selects One Applicant (Atomic Engagement)"]):::included
        UC16_PaymentNotify(["Notify Selected Tutor: Amount & 24h Deadline"]):::included
        UC16_Reserve(["Hold Reserves Pending Until Verified Assignment"]):::included
        UC16_CloseReserve(["Close & Notify Reserves Upon Verified Assignment"]):::extended
    end

    %% Public browsing
    ActorGuest --- UC12
    ActorGuest --- UC13
    ActorGuest ---|"Read-only public classes"| UC15

    %% Learner interactions
    ActorLearner --- UC12
    ActorLearner --- UC13
    ActorLearner --- UC14
    ActorLearner ---|"Read-only queue tracking"| UC16

    %% Admin interaction (Public requests only)
    ActorAdmin --- UC13
    ActorAdmin ---|"Public requests only"| UC16

    %% Tutor interaction (Applies/Reapplies public; Accepts/Declines private direct)
    ActorTutor --- UC15

    %% Relationships
    UC24 -.->|"«extend»: Guest/Learner only"| UC12
    UC24 --- ActorAI

    UC13 -.->|"«extend»: open a profile"| UC12
    UC14_Direct -.->|"«extend»: direct CTA from profile"| UC13
    UC14_Direct -.->|"«extend»: private target-only branch"| UC14

    UC14 -.->|"«include»"| UC14_Sched
    UC14_Fixed -->|Generalization| UC14_Sched
    UC14_Flex -->|Generalization| UC14_Sched
    UC14 -.->|"«include»: public publication"| UC14_MatchNotify
    UC14_MatchNotify --- ActorNotify
    UC14_Direct -.->|"«include»: private publication"| UC14_DirectNotify
    UC14_DirectNotify --- ActorNotify

    UC15_Reapply -.->|"«extend»: withdrawn & eligible"| UC15
    UC15_DirectResp -.->|"«extend»: targeted Tutor only (bypasses UC-16)"| UC15
    UC15_DirectResp -.->|"Accept -> Atomic Engagement (UC-18 plans)"| DownstreamUC18["UC-18: Fee Settlement (Not Yet Assigned)"]

    UC16 -.->|"«include»"| UC16_Select
    UC16_Select -.->|"Atomic Engagement (UC-18 plans)"| DownstreamUC18
    UC16_Select -.->|"«include»"| UC16_PaymentNotify
    UC16_PaymentNotify --- ActorNotify
    UC16 -.->|"«include»"| UC16_Reserve
    UC16_CloseReserve -.->|"«extend»: verified full fee -> Assigned"| UC16
    UC16_CloseReserve --- ActorNotify

    classDef included fill:#e6f3ff,stroke:#0066cc,stroke-dasharray: 5 5;
    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f3e8ff,stroke:#7c3aed;
```

---

### 5.4. Subsystem 4: Class Confirmation, Fee Settlement, Dispute & AI Assistant (Nguyễn Thúy Hiền)

* **Actors:** Learner, Verified Tutor in Tutor Mode and Administrator; Email Service, SePay for incoming payments and Google Gemini AI support the relevant use cases.
* **Use cases:** `UC-17` to `UC-25`, including `UC-17a` to `UC-17c` (`UC-24` is diagrammed in §5.3 as an extension of `UC-12`).
* **Scope:** Direct schedule reporting, class confirmation, fee settlement, insurance, messaging, disputes, ratings and AI assistance. There is no in-app trial booking wizard. AI CV image generation is available only to verified Tutors in Tutor Mode using their approved profiles.

**Functional requirements and relationships**

* Tutors coordinate with Learners after payment releases contact details. Prepaid flexible requests require recurring weekdays and start/end times to be reported within fee_paid_at + 24 hours; prepaid fixed requests retain the posted schedule. Postpaid requests report the first trial date, start and end time within deposit_paid_at + 24 hours for both modes, and recurring weekdays and start/end times if flexible. Initial reporting precedes the trial.
* During 01/12/2026–31/01/2027 inclusive, Vietnam time, selected Tutors may choose 30% prepaid or 35% postpaid with a separate 100,000 VND deposit. New commitments from 01/02/2027 use 35% prepaid; valid pilot deposits retain their postpaid terms. Prepaid payment assigns the class without a trial; the postpaid first trial is charged normal tuition.
* The initial fee or deposit QR must be opened within 24 hours of selection. Each generated QR grants a full 15 minutes to pay, including when opened at hour 23:59. A payment is on time only if the bank records successful completion of the full required transfer within 15 minutes of QR creation. The session ends when those 15 minutes expire. The application may receive the notification and reconcile the payment later; that delay neither changes the actual bank-recorded completion time nor extends or reopens the session. For a QR created at 10:00, bank-recorded success at 10:14 with an application update at 10:16 is on time; bank-recorded success at 10:16 is late. Actually late transfers require Admin review rather than automatic assignment.
* By first_trial_end_at + 24 hours, the postpaid Tutor confirms continuation and opens the full 35% fee QR, or cancels with a mandatory reason. The deposit is not deducted from the fee. Verified timely full payment assigns the class, sends payment-receipt and reserve notices, and creates an ordinary deposit return due within 24 hours of verification. An Administrator transfers the deposit manually to the Tutor's verified payout account, records the transfer reference and private proof before marking completion, and triggers a deposit-return notification email. A cancelled and reopened trial returns to Administrator candidate selection (`UC-16`).
* UC-18 sends a `payment_receipt` email to the paying Tutor after a deposit or brokerage-fee payment is verified. For ordinary deposit return, email completion only after the Administrator transfers manually and saves the transfer reference and private proof; approval or a pending return does not trigger a completed-return email.
* SePay generates fee/deposit QR codes from TutorBridge's configured receiving bank account and reconciles incoming transfers by reference, amount and bank-recorded completion time through notifications or lookup. SePay does not execute outgoing deposit or insurance refunds.
* The 30-day insurance period starts from the **first paid lesson actually taught** and ends at 23:59 on the 30th calendar day after that lesson, Vietnam time. Eligible early-stoppage refunds deduct commission only for sessions taught: `Refund = Fee Paid - Commission Rate × Sessions Taught × Tuition per Session`. If an assigned, fee-paid class is cancelled before any lesson is taught, the 30-day insurance clock has not started and the Tutor may request a full (100%) brokerage fee refund through Admin arbitration.
* In `UC-20`, reading, marking unread, pinning, muting or hiding a conversation affects only the acting participant. Senders can hide their own messages from their view without recalling them. Profile access is limited to the counterpart’s class identity and any eligible public tutor profile. The AI assistant (`UC-24`) shares keyboard and safe Markdown behavior, not class history or unread counts.
* Only the Learner and Tutor of an **assigned class** (after verified full fee settlement) may exchange real-time text-only messages and view conversation history; when a class is cancelled, the chat channel closes and its conversation/message records are deleted. Learner review eligibility (`UC-23`) opens immediately upon class assignment (within 30 days of assignment, editable within 7 days of submission). Cancelling a class revokes submission/edit rights, excludes that review from public scores, and recalculates reputation scores and badges. Featured Tutor status requires at least one valid review and an average rating of at least 4.00; publicly displayed learner names are partially masked.
* Learners and Tutors submit support or refund tickets with reasons and supporting evidence (documents or images). General support and insurance accept factual text with optional attachments. Parent-fault deposit refunds require evidence or an Admin parent-contact record and verification. Administrators review authorized evidence, arbitrate disputes, approve eligible refunds and carry out transfers manually, recording the transfer reference and private proof before completion; resolution/refund emails notify the relevant parties. Reopening requires the Learner to want a replacement tutor. Exceptional deposit arbitration is separate from the ordinary deposit return under UC-18, which also requires a manual Admin transfer.
* Private dispute evidence and payout proof are accessible only to authorized owners and Administrators. Learner contact access is revoked when an engagement is cancelled, and Tutor brokerage fee and payout records remain isolated from Learners.
* UC-17a emails the Learner after a valid schedule report is saved; an overdue-report reminder goes to the responsible Tutor only when the applicable reporting deadline is missed and reporting remains required. Prepaid fixed classes need no duplicate report/reminder. UC-21 emails the submitting participant after a ticket is durably accepted, with a protected status link. These emails acknowledge recorded actions or deadlines, not class assignment or an approved refund. Failed delivery is retried independently of reporting and ticket creation.
* UC-22 emails the relevant case participants after an arbitration decision is saved, including rejection or a decision that no transfer is due. Approval of a refund is communicated as approved and awaiting transfer; a completed-refund email is sent only after the Administrator verifies the outward bank transfer and saves its reference and private proof. Email contains the participant-facing outcome and a protected case/transaction link, not private evidence or bank proof. Delivery failure does not roll back the decision or repeat a payout. A serious Tutor violation may trigger an authorized Admin suspension review under UC-09; arbitration does not grant Verified status or automatically suspend a Tutor.
* For UC-24 (specification authored by Thúy Hiền; chatbot implemented by Trọng Nhân), the primary actor is Learner; Guests may use public tutor discovery and public policy answers only, with private actions requiring sign-in. The read-only assistant is available on public browsing and Learner pages, including UC-26; it is hidden in Tutor Mode and the Admin Portal. It remains an optional extension of UC-12.
  * **Clarification and search:** Require applicant group (`student`, `professional`, or explicitly accepting both), subject and grade before searching; an omitted group never means both. Ask focused follow-up questions for missing/ambiguous required criteria or an ambiguous optional teaching area, preserving valid temporary criteria. Study times, teaching format and budget are unsupported assistant filters: disclose that they were not applied and require the Learner to check them. From the complete matching pool of approved, public, verified, non-suspended Tutor profiles, choose at most three distinct Tutors randomly without replacement or ranking. Show one or two matches honestly, or a no-results state without fabricated profiles.
  * **Profile, filters and fallback:** Receiving results does not navigate automatically. Selecting a suggestion opens its public profile (UC-13). The Learner can hand compatible criteria to ordinary search (UC-12), with unsupported preselection disclosed; the same ordinary filters remain available when Gemini fails or times out. Preserve entered text/criteria for retry and distinguish search failure from a confirmed empty result.
  * **Policy and privacy:** Answer only from approved policy content effective for the question, without exposing internal source metadata. If guidance is unconfirmed or case-specific, decline to infer an outcome and offer the support channel (UC-21). Keep only temporary context in the current session, without storing conversation/search history. Block phone numbers, email addresses and CCCD before sending text to Google Gemini AI. The assistant does not check actual Tutor availability, create requests, contact Tutors, calculate refunds or arbitrate disputes.
* For UC-25 (specification and implementation owned by Thúy Hiền), a verified Tutor opens **Tạo ảnh CV bằng AI** from **Hồ sơ gia sư** in Tutor Mode. Approved profile data loads automatically; Gemini selects short excerpts for a predefined layout. Each account has at most **three successful generation attempts** using three distinct layouts; failed generations do not consume an attempt. The Tutor can browse generated versions with **Xem bản trước / Xem bản sau** and download any displayed PNG without consuming an attempt. Private identity details, CCCD and other credential files, pending edits, and tuition are excluded.
* Conditional schedule reporting extends UC-17. Prepaid and postpaid specialize fee settlement. Optional evidence, eligible refunds and reopening extend their corresponding base use cases. Assignment notifications occur after verified full payment. UC-18 confirms selection expiry only after the applicable deadlines and authoritative payment checks, not merely a missing callback, and notifies **both** the selected Tutor and the Learner via strictly separated role-specific templates (In-App Notification Bell + Email; Learner notifications never expose Tutor fee or deposit amounts). No reserve notification is sent for selection, deposit, trial, expiry or reopening; reserves are notified only upon verified assignment (full prepaid fee or full 35% postpaid fee). All business notifications (`UC-09`, `UC-14`, `UC-16`, `UC-17a`, `UC-18`, `UC-21`, `UC-22`) persist to the Header In-App Notification Bell alongside the outbound Email outbox (`UC-01` OTP and `UC-04` reset links remain Email-only).

> **Sub-variant Traceability Note:** For PA5 test-case mapping, `UC-07.1` denotes private credential upload/validation inside `UC-07`, `UC-09.1` denotes Administrator rejection with feedback inside `UC-09`, and `UC-09.2` denotes Administrator tutor suspension/reinstatement and `UC-22` referral handling inside `UC-09`.

```mermaid
flowchart LR
    ActorLearner["Learner"]
    ActorTutor["Verified Tutor"]
    ActorAdmin["Administrator"]
    ActorSePay["SePay (Incoming Payments Only)"]
    ActorEmail["Email Service"]
    ActorAI["Google Gemini AI"]

    subgraph SubsystemOperations ["Boundary: Class Confirmation, Financial Settlement, Disputes & AI"]
        UC17(["UC-17: Report Schedule & Confirm Class Assignment"])
        UC17_Report(["UC-17a: Initial Schedule Report after Contact Release"]):::extended
        UC17_ReportEmail(["Email Learner after Saved Schedule Report"]):::included
        UC17_OverdueEmail(["Email Responsible Tutor: Required Report Overdue"]):::extended
        UC17_Confirm(["UC-17b: Confirm Continuation / Open Fee QR by Trial End + 24h"]):::specialized
        UC17_Cancel(["UC-17c: Cancel Class Assignment with Mandatory Reason"]):::specialized

        UC18(["UC-18: Settle Fee via SePay"])
        UC18_Prepaid(["Prepaid: Pilot 30%; New Commitments from 01/02/2027 35% (No Trial)"]):::specialized
        UC18_Postpaid(["Pilot 35% Postpaid: Separate 100k Deposit; Full 35% Fee"]):::specialized
        UC18_DepositReturn(["Manually Return Deposit; Record Reference & Private Proof"]):::extended
        UC18_ReceiptEmail(["Email Paying Tutor: Verified Deposit or Fee Receipt"]):::included
        UC18_DepositReturnEmail(["Email Tutor: Recorded Manual Deposit Return Completed"]):::included
        UC18_Expiry(["Confirm Selection Expiry after Deadline and Payment Checks"]):::extended
        UC19(["UC-19: Claim 30-Day Insurance Refund"])
        UC20(["UC-20: Direct In-App Messaging"])
        UC21(["UC-21: Submit Dispute Ticket"])
        UC21_Evidence(["Attach Evidence Documents / Images (Optional; Deposit Proof or Admin Log)"]):::extended
        UC21_AcceptEmail(["Email Submitter after Ticket Acceptance"]):::included
        UC22(["UC-22: Arbitrate Dispute & Manual Refund"])
        UC22_Refund(["Approve & Complete Manual Refund; Reference & Private Proof"]):::extended
        UC22_Reopen(["Reopen Class & Reactivate Reserve Queue"]):::extended
        UC22_DecisionEmail(["Email Saved Arbitration Decision"]):::included
        UC22_PayoutEmail(["Email Verified Completed Refund"]):::included
        UC22_Suspension(["Refer Serious Tutor Violation for Admin Suspension Review"]):::extended
        UC23(["UC-23: Submit Rating & Review"])
        UC25(["UC-25: Generate & Download AI CV Image"])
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

    ActorAdmin --- UC18_DepositReturn
    ActorAdmin --- UC22

    %% Schedule & Confirmation relationships
    UC17_Report -.->|«extend»: prepaid flexible or postpaid| UC17
    UC17_Report -.->|«include»: valid report saved| UC17_ReportEmail
    UC17_ReportEmail --- ActorEmail
    UC17_OverdueEmail -.->|«extend»: required report deadline missed| UC17
    UC17_OverdueEmail --- ActorEmail
    UC17_Confirm -->|Generalization| UC17
    UC17_Cancel -->|Generalization| UC17
    UC17_Confirm -.->|Triggers| UC18_Postpaid

    %% Payment & Dispute relationships
    UC18_Prepaid -->|Generalization| UC18
    UC18_Postpaid -->|Generalization| UC18
    UC18 --- ActorSePay
    UC18 -.->|«include»: deposit or fee verified| UC18_ReceiptEmail
    UC18_ReceiptEmail --- ActorEmail
    UC18_DepositReturn -.->|«include»: manual transfer and reference recorded| UC18_DepositReturnEmail
    UC18_DepositReturnEmail --- ActorEmail
    UC18_DepositReturn -.->|«extend»: timely full fee verified; due within 24h| UC18_Postpaid
    UC18_Expiry -.->|«extend»: no qualifying payment at applicable deadline| UC18
    UC18_Expiry ---|Notify selected Tutor of cancelled selection| ActorEmail
    UC19 -.->|Submit insurance claim through support| UC21

    %% Email Notifications upon Class Assignment
    UC18_Postpaid ---|Only after verified full fee: assignment email| ActorEmail
    UC18_Prepaid ---|Only after verified full fee: assignment email| ActorEmail
    ActorEmail -.->|Notifies Assignment| UC16_Ref["UC-16 (Pending Reserve Tutors)"]


    UC21_Evidence -.->|«extend»| UC21
    UC21 -.->|«include»: ticket accepted| UC21_AcceptEmail
    UC21_AcceptEmail --- ActorEmail
    UC22_Refund -.->|«extend»| UC22
    UC22 -.->|«include»: after decision is saved| UC22_DecisionEmail
    UC22_DecisionEmail --- ActorEmail
    UC22_Refund -.->|«include»: after completed transfer is verified and recorded| UC22_PayoutEmail
    UC22_PayoutEmail --- ActorEmail
    UC22_Suspension -.->|«extend»: serious Tutor violation established| UC22
    UC22_Suspension -.->|Admin decision required| UC09_Ref["UC-09.2: Suspend or Reinstate Tutor"]
    UC22_Reopen -.->|«extend»| UC22
    UC22_Reopen -.->|Triggers authorized reopening; no reserve email| UC16_Ref

    UC25 --- ActorAI

    classDef extended fill:#fff0e6,stroke:#e65c00,stroke-dasharray: 5 5;
    classDef specialized fill:#f0f0f0,stroke:#666;
```

---

## 6. Functional Requirement Coverage
> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân, Nguyễn Thúy Hiền, Nguyễn Hồ Quang Hiển | **Editor:** Ức Nguyễn Anh Võ

The matrix maps the nine functional groups to use cases shown in the embedded system and subsystem diagrams. The inventory retains all 26 top-level use cases and their scheduling and confirmation variants.

| Functional group | Required system behavior | Modeled use cases |
| :--- | :--- | :--- |
| Public landing, authentication and roles | Public orientation and protected entry; registration with email OTP; email/password or Google sign-in; sign-out; password reset; account/avatar management; eligible dual-role switching. | UC-01, UC-02, UC-03, UC-04, UC-05, UC-06, UC-26 |
| Tutor onboarding and verification | Eligible applicant groups; mandatory two-sided CCCD/group evidence and conditional declared-experience evidence; rejected applicants correct/resubmit; separate initial/revision status tracking; immediate publication of valid teaching and multi-entry experience updates alongside at most one shared pending moderated identity/portrait/academic/credential revision, preserving later valid immediate teaching saves and last approved moderated values; suspension and UC-10 entry to AI CV. Recorded initial/revision review decisions are emailed to the owner; UC-22 serious-violation referrals require an Admin suspension decision under UC-09. | UC-07, UC-08, UC-09, UC-10 |
| Search and Class Board | Non-rate tutor search/detail (`tutor_code`, approved public gender, `limit=12` on `/tutors` & `limit=10` on `/`, verified `UC-23` reviews or honest empty state, no tutor tuition/price filters/trial booking); fixed/flexible requests with per-session tuition, uniform `session_minutes`, select-only primary subject (free-text additional subjects), public/private address separation and uniform four-week tuition estimate; two distinct recruitment paths — (a) **public recruitment** with verified Tutor Mode applications, withdrawal, guarded `Withdrawn -> Pending` reapplication (`Migration #25`), Administrator-only candidate selection (`UC-16`, distinct from `UC-09`, atomically creating `class_engagements` in `selected` status), Learner read-only tracking, and `Pending` reserves held until verified full-fee `Assigned`, and (b) **private Direct Tutor Registration** (`Migration #24`, `preferredTutorProfileId`, owner/target/Admin visibility, 7-day response window, target-only accept/decline bypassing ordinary apply and Admin selection, atomic engagement handoff to `UC-18`). Selection/acceptance never equates to `Assigned` or contact release; `UC-20` and `UC-23` unlock strictly upon `Assigned`. | UC-12, UC-13, UC-14, UC-14a, UC-14b, UC-15, UC-16 |
| Calendar, reporting and class confirmation | Recorded lessons from UC-17/UC-17a and fee-plan context from UC-18; informational comparison with UC-14a/UC-14b schedule/availability. Report handoff requires contact release, active monitoring, no cancellation/report; exclude prepaid fixed; verified postpaid deposit suffices. Preserve reporting deadlines, post-trial decision and conditional reopening. Email saved schedule reports and applicable overdue reminders. | UC-11, UC-17, UC-17a, UC-17b, UC-17c |
| Fees and class insurance | Dated prepaid/postpaid options; separate deposit; SePay incoming payments; 24-hour QR-opening and full 15-minute transfer windows; assignment/notices after verified payment; deposit return due within 24h of timely full fee verification, completed by manual Admin transfer with reference/private proof; 30-day insurance starting from the first paid lesson actually taught (pro-rata deduction for taught sessions), or a full (100%) fee refund via Admin arbitration if cancelled before any lesson is taught. Email the paying Tutor a deposit/fee payment receipt after verification; email ordinary deposit-return completion only after the manual transfer and reference/private proof are recorded. | UC-18, UC-19, coordinated with UC-16, UC-17 and UC-22 |
| Direct messaging | Assigned Learner–Tutor pairs (after verified full fee settlement) exchange real-time text-only messages; cancellation closes the channel and deletes conversation/message records. | UC-20 |
| Dispute support | Submit reasons and evidence documents/images; Admin arbitration, eligible refunds and manual transfers with private reference/proof; email saved decisions separately from verified completed refunds; conditional Learner-authorized reopening and serious-violation referral to UC-09 for an Admin suspension decision; contact access revoked on cancellation; Tutor brokerage/payout records isolated from Learners. Email the submitting participant after ticket acceptance. | UC-21, UC-22, coordinated with UC-09 and UC-16 |
| Verified ratings and reputation | Review eligibility opens upon class assignment (30-day submission window, 7-day edit window); cancellation revokes rights, excludes the review and recalculates scores/badges; Featured Tutor requires ≥ 1 valid review and average ≥ 4.00; public learner names are partially masked. | UC-23, with public display in UC-13 |
| AI assistance | UC-24 clarifies required group/subject/grade and optional area, returns at most three distinct random verified non-suspended Tutors without ranking, links explicit selection to UC-13 and compatible filters/error fallback to UC-12; current approved policy only with UC-21 support fallback, temporary session context/no history, pre-Gemini identifier blocking and read-only limits. Available in public/Learner contexts including UC-26, hidden in Tutor/Admin modes (spec: Thúy Hiền; impl: Trọng Nhân). UC-25 verified Tutors generate up to three successful distinct-layout PNGs from approved profiles, navigate previous/next versions and download without consuming quota; failed attempts do not consume quota, private identity/evidence, pending edits and tuition excluded (spec/impl: Thúy Hiền). | UC-24, UC-25 |
