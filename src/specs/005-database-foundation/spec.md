# Feature Specification: Unified PA4 Database Foundation & Shared Data Architecture

**Feature Directory**: `specs/005-database-foundation`  
**Feature Branch**: `feat/pa4-database-foundation`  
**Created**: 2026-11-24  
**Status**: Needs cross-document alignment before planning  
**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển  
**Reference Specification**: PA3 Authentication Specification (`specs/001-authentication/spec.md`), Supabase Migration (`20261116090000_create_account_profiles.sql`), revised Vision Document (`../../../docs/requirements/vision_document.md`), Use-Case Model (`../../../docs/analysis-and-design/use_case_model.md`), and Insurance Use-Case Specifications (`../../../docs/analysis-and-design/insurance-specifications.md`). The Constitution still contains the superseded in-app trial-booking flow; align that conflict with the team before planning or implementing this feature.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Core Account Profile & Dual-Role Context Management (Priority: P1)

Every registered user possesses a unique profile linked to secure authentication. The database foundation enforces strict ownership, single profile per account, and dual-role context separation (`Learner Mode` vs. `Tutor Mode`) based on administrative verification (`is_tutor`). Unverified tutor applicants remain isolated from public tutor listings.

**Why this priority**: Serves as the immutable root of all user identity, role authorization, and access control across all TutorBridge modules.

**Independent Test**: Can be tested independently by verifying profile auto-provisioning upon user registration, checking RLS policies preventing cross-user access, and verifying that switching active roles respects administrative approval flags.

**Acceptance Scenarios**:

1. **Given** a newly registered user in `auth.users`, **When** the profile trigger executes, **Then** exactly one profile record is created in `profiles` with `active_role = 'learner'`, `is_parent = true`, `is_tutor = false`, and `is_admin = false`.
2. **Given** an authenticated user, **When** they attempt to read or update another user's profile, **Then** the Row-Level Security (RLS) policies strictly block the operation.
3. **Given** a user with `is_tutor = true`, **When** they switch active roles between `learner` and `tutor`, **Then** the database records the updated active role without altering identity or creating duplicate records.

---

### User Story 2 - Tutor Profiles & AI-Assisted CV Credentials (Priority: P2)

Verified and pending tutors maintain professional profiles containing academic majors, entrance exam scores, teaching philosophy, biography, and verification document references stored securely in private object storage. Tutors can save drafted profiles and submit them for administrative review.

**Why this priority**: Enables tutors to showcase academic credentials and teaching expertise to learners while maintaining strict privacy over sensitive document uploads.

**Independent Test**: Can be tested independently by submitting tutor profile details, verifying private storage bucket access policies, and checking that unverified tutor profiles are excluded from public discovery views.

**Acceptance Scenarios**:

1. **Given** an authenticated user submitting tutor credentials, **When** creation/update occurs, **Then** the tutor profile record correctly stores subjects, grades, rates, and reference metadata.
2. **Given** verification documents (student IDs, transcripts), **When** uploaded to storage, **Then** files are stored in private buckets accessible exclusively by the submitting tutor and system administrators.
3. **Given** a public visitor or learner searching tutors, **When** querying verified tutors, **Then** the secure view exposes only verified tutor identities and approved public profile attributes.

---

### User Story 3 - Tuition Requests & Learner Availability Scheduling (Priority: P2)

Learners post tuition requests specifying subject, grade, district, budget, and weekly free time availability (requiring at least 2 available days and specific hours). Tutors browse open requests, review learner availability, and apply by selecting compatible slots.

**Why this priority**: Drives the core marketplace matching engine, connecting learners with qualified tutors through transparent schedule alignment.

**Independent Test**: Can be tested independently by creating a tuition request with weekly availability slots, submitting tutor applications against those slots, and verifying queue progression.

**Acceptance Scenarios**:

1. **Given** a learner posting a tuition request, **When** availability slots are submitted, **Then** the system validates that at least 2 distinct available days and specific hours are provided.
2. **Given** multiple tutors applying for an open tuition request, **When** a learner selects one tutor, **Then** the selected application is recorded but the remaining applications stay `Pending`; selection alone is not class assignment.
3. **Given** a selected tutor, **When** an eligible full brokerage fee is verified on time, **Then** the class becomes `Assigned` and remaining pending applicants can be closed and notified. A verified postpaid deposit alone releases authorized contact details but does not assign the class.

---

### User Story 4 - Class Confirmation, Fee Settlement & 30-Day Insurance (Priority: P3)

Records direct coordination after authorized contact release, the official schedule report and postpaid first-trial date/time, fee-plan obligations, verified payments, class assignment, and 30-day insurance claims. The system does not provide an in-app trial-booking or learner trial-confirmation workflow.

**Why this priority**: Governs contact privacy, financial transparency, class assignment, and auditable insurance arbitration for learners and tutors.

**Independent Test**: Can be tested with a selected application, verified prepaid fee or postpaid deposit, a reported schedule/first-trial time, verified postpaid continuation fee, and an eligible insurance claim.

**Acceptance Scenarios**:

1. **Given** a selected tutor, **When** an eligible full prepaid fee or separate postpaid deposit is verified on time, **Then** authorized contact details are released. The full prepaid fee assigns the class; a postpaid deposit leaves reserve applicants pending and does not assign the class.
2. **Given** released contacts, **When** the tutor reports the agreed schedule, **Then** the system records the official weekly schedule when required and, for postpaid, the first-trial date, start and end time. A fixed schedule already recorded in the request need not be entered again if unchanged; any agreed change must be reported. No in-app booking or learner confirmation is created.
3. **Given** a postpaid first trial, **When** the tutor confirms continuation and opens the full fee payment session within 24 hours of the recorded trial end, **Then** only verified, timely full payment assigns the class. The separate deposit is not deducted from that fee.
4. **Given** an eligible class that stops within the insurance period, **When** an authorized refund is calculated, **Then** the amount is based on the paid brokerage fee less commission on sessions actually taught, with the coverage cutoff at 23:59 on the 30th calendar day after the official start date in Vietnam time.

---

### Edge Cases

- What happens when a user attempts to delete an account with an active class engagement or pending dispute? The database enforces foreign key constraints and prevents cascading orphans while preserving audit ledger integrity.
- How does the system handle concurrent tutor applications for the exact same tuition request? Unique composite constraints and database row-level locking prevent race conditions and double assignments.
- What occurs if VietQR payment webhook callbacks arrive out of order? Idempotency keys and transactional ledger state transitions ensure reliable duplicate prevention.
- What if the bank completes a transfer within the 15-minute QR session but the application reconciles it later? Eligibility uses the bank-recorded completion time; reconciliation does not extend the session or assign the class before verification.
- What if an already-posted fixed schedule changes after contact release? Preserve the original request and record the newly agreed official schedule as a report with an audit history.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The database MUST maintain strict physical and logical boundaries, supporting authentication, profiles, tutor credentials, tuition requests, applications, class engagements, financial ledgers, insurance claims, and audit logs.
- **FR-002**: The system MUST preserve existing authentication tables (`auth.users`, `public.profiles`) without altering existing column constraints or trigger functions.
- **FR-003**: The database MUST enforce Row-Level Security (RLS) policies across all tables, ensuring learners only view approved public tutor fields and participants only view their authorized applications, class records, transactions, and private contact data after the applicable verified payment.
- **FR-004**: Tutor verification status (`is_tutor`) MUST be strictly controlled by System Administrators; regular users MUST NOT self-assign tutor or administrator privileges.
- **FR-005**: Tuition requests MUST store learner weekly available time slots requiring a minimum of 2 free days and specific operational hours.
- **FR-006**: Tutor applications MUST preserve reserve applicants as `Pending` after selection and throughout a postpaid trial; they resolve only after verified eligible full fee settlement records `Assigned`.
- **FR-007**: Financial obligations, QR sessions, bank-recorded payment completion, application reconciliation, deposits, and refunds MUST remain separately auditable and protected against duplicate processing. The launch period allows 30% prepaid or 35% postpaid with a separate 100,000 VND deposit; new commitments from 01/02/2027 use 35% prepaid only, while valid pilot deposits retain their postpaid terms.
- **FR-008**: The database MUST support the 30-day class insurance refund calculation using the paid brokerage fee, applicable rate, agreed tuition per taught session, and actual sessions taught; the coverage ends at 23:59 on the 30th calendar day after the official start date in Vietnam time.
- **FR-011**: The database MUST distinguish a reported first-trial date/time from an in-app booking and MUST NOT require learner trial confirmation as a prerequisite for payment or assignment.
- **FR-012**: A QR payment session MUST retain its original creation time and full 15-minute deadline; on-time status MUST use the bank-recorded full-payment completion time, not the later reconciliation time.
- **FR-009**: All entity tables MUST include standard audit fields (`created_at`, `updated_at`) and foreign key constraints with appropriate cascade/restrict behaviors.
- **FR-010**: Sensitive identification document metadata and private contact channels MUST remain obscured from public access and protected via secure storage and RLS.

### Key Entities

- **Profile**: Extends Supabase Auth users with personal details, contact info, role flags (`is_parent`, `is_tutor`, `is_admin`), and active role context (`learner` vs. `tutor`).
- **TutorCredential**: Stores academic major, entrance exam scores, teaching philosophy, biography, verification document storage paths, and approval status.
- **TuitionRequest**: Represents learner class postings containing subject, grade, district, budget, description, status, and weekly available time slots.
- **TutorApplication**: Manages applications for tuition requests, preserving reserve-applicant status until actual class assignment.
- **ClassEngagement**: Links the selected application, learner, tutor, chosen fee plan, verified contact release, and eventual class-assignment result.
- **ScheduleReport**: Records the agreed official recurring schedule when needed and the reported postpaid first-trial date/time; it does not create an in-app booking.
- **PaymentObligation and PaymentSession**: Track the fee or separate deposit owed, QR creation, amount and 15-minute expiry without resetting deadlines on repeated views.
- **PaymentLedger**: Records verified VietQR transaction references, bank completion times, reconciliation results, payment exceptions, and deposit return outcomes without duplicate settlement.
- **InsuranceClaim and DisputeTicket**: Manage the 30-day coverage claim, evidence, administrative arbitration, decision and refund disbursement history.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of database tables enforce Row-Level Security (RLS) policies validated against unauthorized cross-user access attempts.
- **SC-002**: Zero modifications or regressions to existing authentication tables (`auth.users`, `public.profiles`) and trigger functions.
- **SC-003**: All foreign key relationships, composite indexes, and audit fields are fully defined and pass migration dry-runs without errors.
- **SC-004**: Payment eligibility and insurance calculations match the revised Vision and Insurance use cases, including plan eligibility dates, the 15-minute QR window, separate deposit, bank-recorded completion time and 30-day coverage cutoff.
- **SC-005**: No database requirement or acceptance scenario depends on an in-app trial booking or learner trial-confirmation action.

---

## Assumptions

- Assumes Supabase PostgreSQL is the target database engine supporting Row-Level Security, custom functions, triggers, and views.
- Assumes existing authentication (`auth.users`) is fully operational and managed by Supabase Auth.
- Assumes migration scripts will be executed in chronological order within `supabase/migrations/`.
- The revised Vision and Insurance use cases remove the in-app trial-booking workflow, while the current Constitution and older proposal still contain it. The team must reconcile this conflict before marking the shared database specification ready for planning.
