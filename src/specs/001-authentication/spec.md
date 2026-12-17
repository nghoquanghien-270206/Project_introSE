# Feature Specification: Public Landing Portal & Authentication Management

**Feature Directory**: `specs/001-authentication`  
**Created**: 2026-11-16  
**Status**: Ready for Planning  
**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển  
**Reference Specification:** Use Case QH-02 (`docs/analysis-and-design/authentication_use_cases.md` - HOME-01, AUTH-01 through AUTH-06) and Vision Document (§ 5.1.1).

---

## User Scenarios & Testing *(mandatory)*

### User Story 0 - Public Landing Portal & Role Onboarding (Priority: P1)

A visitor accesses the platform's public landing page (`/`) to understand TutorBridge's service offerings, explore verified tutor profiles, and discover open tuition requests. The landing page provides balanced, distinct entry points for the two core user journeys: Learners (posting tuition requests) and Tutors (applying to become verified tutors). Attempting protected actions prompts the visitor with an accessible contextual sign-in dialog (`SignInRequired`) that preserves their intended task upon authentication.

**Why this priority**: Essential top-of-funnel entry point for visitor orientation and conversion. Directly funnels visitors into authentication and onboarding without dead ends or information loss.

**Independent Test**: Can be tested independently by browsing the homepage as a guest, verifying the Hero section, integrated quick-search bar (routing filters to `/tutors`), and 2-tab live marketplace previews (`Gia sư tiêu biểu` and `Lớp học đang tuyển`), clicking the Hero action buttons ("Đăng yêu cầu học" and "Trở thành gia sư"), and confirming proper sign-in interception with return path preservation.

**Acceptance Scenarios**:

1. **Given** a guest visitor on `/`, **When** the page loads, **Then** the system renders the 3-cluster sticky header (Logo, Public Nav, and single "Đăng nhập" button), the Hero section with two balanced CTA buttons and integrated quick-search bar (Subject, Grade Level, Area, Format), the single horizontal gold-bordered **Trust Bar** summarizing the 4 PA4 commitments (`Xác minh danh tính & hồ sơ`, `Bảo hiểm lớp học 30 ngày`, `Một tài khoản, hai vai trò`, `Trợ lý AI thông minh 24/7`, `>= 14 px`, non-interactive, responsive), and the 2-tab live marketplace previews (`Gia sư tiêu biểu` and `Lớp học đang tuyển`, `PREVIEW_LIMIT = 6`) backed by real public APIs, with uniform `var(--accent)` top accent borders on verified tutor cards and zero demo fixtures, fake ratings, or tutor pricing.
2. **Given** a guest visitor, **When** they click "Đăng nhập" on the header, **Then** the system preserves the current destination and navigates directly to the Sign In page.
3. **Given** a guest visitor, **When** they click "Đăng yêu cầu học" or "Trở thành gia sư" on the Hero section, **Then** the system presents the `SignInRequired` modal dialog over the current page, trapping focus and offering "Đăng nhập" (with relative `next` return path `/requests/new` or `/tutor/profile`), "Tạo tài khoản", and "Quay lại" (restoring focus), while clicking verified tutor or open-class cards navigates directly to `/tutors/[profile_id]` or `/classes/[id]`.
4. **Given** an authenticated user on `/`, **When** the page loads, **Then** the header renders the dual-role switcher `[ Người học | Gia sư ]` (for verified tutors), the shared **In-App Notification Bell** (`NotificationBell`, with unread badge, role-scoped items, `Escape` focus return, and `44 × 44 px` touch target), and the Account dropdown menu with avatar and personal settings link.

---

### User Story 1 - Registration with Email/Password & Email OTP Verification (Priority: P1)

A visitor creates a new account using an email address, password, and password confirmation. To confirm ownership of the email address and prevent fake registrations, the system sends a time-limited one-time password (OTP) to the submitted email. The visitor enters this OTP on the verification screen to activate the account. Upon successful email verification, the account has exactly one profile in `Learner Mode` and is granted access to the application. The specific timing and technical mechanism for creating the physical profile row are deferred to the implementation plan (`plan.md`).

**Why this priority**: Essential foundation for user acquisition and secure onboarding. Email OTP verification ensures email address authenticity without requiring third-party SMS services.

**Independent Test**: Can be tested independently by submitting new registration credentials, retrieving the OTP from the email delivery log/inbox, submitting the OTP, and verifying that the account is granted access with exactly one profile in `Learner Mode`.

**Acceptance Scenarios**:

1. **Given** a signed-out visitor with a valid unregistered email, **When** the visitor submits email, password, and matching password confirmation, **Then** the system validates inputs, generates a time-limited email OTP, and displays the OTP verification screen with the masked email address.
2. **Given** the OTP verification screen is open, **When** the visitor submits the correct, unexpired OTP code, **Then** the system marks the email as verified, the account has exactly one profile in `Learner Mode` (`active_role = 'learner'`, `is_parent = true`, `is_tutor = false`, `is_admin = false`), an authenticated session is started granting access to the application, and the user is directed to the signed-in home page.
3. **Given** a visitor submitting registration details, **When** the email format is invalid, the password does not meet security rules, or the password confirmation does not match, **Then** the system displays specific field-level validation errors and retains valid input without creating an account.
4. **Given** a visitor submitting an email address that is already registered, **When** the form is submitted, **Then** the system provides a safe response offering sign-in or password recovery without disclosing whether the account already exists (preventing user enumeration).
5. **Given** the visitor is on the OTP verification screen, **When** the visitor enters an incorrect OTP code, **Then** the system keeps the screen open and displays an inline error message indicating an invalid code.
6. **Given** the visitor is on the OTP verification screen, **When** the OTP code has expired, **Then** the system notifies the visitor that the code has expired and provides an option to request a new code.
7. **Given** the visitor requests a new OTP code, **When** the cooldown period has not elapsed, **Then** the system displays a countdown timer indicating when a new code may be requested.
8. **Given** a network or system interruption occurs during verification, **When** the visitor retries verification, **Then** the system completes verification granting access to the account with exactly one profile in `Learner Mode`, without creating duplicate accounts or multiple profiles.

---

### User Story 2 - User Authentication via Email/Password or Google OAuth & Sign Out (Priority: P1)

Returning users (Learners, Verified Tutors, and Administrators) authenticate into the application using their registered email and password, or via Google OAuth. A first-time user may also sign up instantly via Google OAuth. Once authenticated, the system establishes a secure session, restores the user's previously authorized active mode, and directs them to their authorized destination (the home view `/` for Learners/Tutors, or the dedicated Admin Portal `/admin` for Administrators with `is_admin = true` when no explicit `next` path is supplied). Signed-in users (including Administrators) can end their session at any time via Sign Out.

**Why this priority**: Core authentication pathway required for returning visitors to access protected personal and learning data, and provides convenient one-click Google OAuth access.

**Independent Test**: Can be tested independently by logging in with valid email/password credentials and via Google OAuth, verifying session token issuance and active role restoration, attempting login with unverified or wrong credentials, and verifying complete session termination upon sign out.

**Acceptance Scenarios**:

1. **Given** a registered user with a verified email and password, **When** the user submits valid email and password credentials at Sign In, **Then** the system starts an authenticated session, loads the user's profile and authorized active mode, and opens the appropriate home page.
2. **Given** a user submitting credentials, **When** the email or password is incorrect, **Then** the system displays a generic authentication error message ("Invalid email or password") and does not disclose which field was incorrect.
3. **Given** a user who registered with email and password but has not verified their email OTP, **When** the user attempts to sign in, **Then** the system rejects authentication and guides the user to the email OTP verification screen to complete verification.
4. **Given** a visitor selecting "Continue with Google", **When** Google authentication succeeds for a returning user, **Then** the system establishes a session, restores the user's profile and active mode, and opens the home page.
5. **Given** a visitor selecting "Continue with Google" for the first time, **When** Google authentication succeeds, **Then** the user identity is established, the account has exactly one profile in `Learner Mode` (`is_parent = true`, `is_tutor = false`, `is_admin = false`), an authenticated session is started granting application access, and the user is directed to the signed-in home page.
6. **Given** an authenticated user, **When** the user selects "Sign Out", **Then** the system invalidates the current session, clears all local authentication state/tokens, and redirects to the public landing page with a signed-out confirmation.
7. **Given** an authenticated user whose session has expired, **When** the user attempts an action or reopens a protected page, **Then** the system prompts the user to sign in again without crashing or exposing stale data.
8. **Given** an Administrator account (`is_admin = true`), **When** the Administrator signs in with email and password without an explicit `next` return destination (or visits `/sign-in` or `/register` while already authenticated without `next`), **Then** the system routes directly to the Admin Portal (`/admin`), displays Admin navigation in the Header without the Learner/Tutor mode switcher, and redirects unauthenticated access to `/admin/*` to `/` (`307`) and shows signed-in non-admin users **Bạn không có quyền truy cập trang này** without loading Admin data.

---

### User Story 3 - Dual-Role Switching & Strict Context Isolation (Priority: P2)

TutorBridge supports a dual-role concept allowing users to learn and tutor on the same account. Every newly created account starts strictly in `Learner Mode`. Only users whose tutor applications have been formally verified and approved by a System Administrator (`is_tutor = true`) can access `Tutor Mode`. A verified tutor can switch between `Learner Mode` and `Tutor Mode` directly from the top navigation bar. Switching modes updates the active workspace context on the existing account without modifying the user ID, creating duplicate profiles, or granting unearned privileges.

**Why this priority**: Fulfills Constitution Principle II and Vision § 5.1.1, allowing university student tutors to hire tutors for other subjects without maintaining multiple accounts, while preventing unverified users from accessing tutor features.

**Independent Test**: Can be tested independently by verifying that an unverified account cannot switch to Tutor Mode, having an administrator set `is_tutor = true`, executing a mode switch, verifying header and navigation updates, and ensuring `account_id` remains unchanged.

**Acceptance Scenarios**:

1. **Given** a newly registered or unapproved user (`is_tutor = false`), **When** the user checks available modes or attempts to select `Tutor Mode`, **Then** the system denies access to Tutor Mode, maintains `Learner Mode`, and displays guidance to complete or check tutor onboarding application status.
2. **Given** an approved tutor (`is_tutor = true`) currently in `Learner Mode`, **When** the user selects `Tutor Mode` from the top navigation bar mode control, **Then** the system verifies tutor authorization, updates `active_role = 'tutor'`, updates the navigation bar to Tutor views, and directs the user to the Tutor workspace.
3. **Given** an approved tutor currently in `Tutor Mode`, **When** the user selects `Learner Mode` from the mode control, **Then** the system updates `active_role = 'learner'`, updates navigation to Learner views, and directs the user to the Learner workspace.
4. **Given** an active session, **When** mode switching occurs, **Then** the underlying `account_id` remains strictly identical, and no new profile or identity records are created.
5. **Given** a tutor whose verification status is revoked by an administrator (`is_tutor` set to `false`), **When** the user next interacts with the system or attempts to switch to Tutor Mode, **Then** the system automatically resets `active_role = 'learner'` and prohibits access to Tutor Mode.

---

### User Story 4 - Account Profile Management, Ownership Privacy & Privilege Protection (Priority: P2)

Each authenticated account has exactly one associated profile record containing personal details (display name, contact phone number, avatar) and authorization flags (`is_parent`, `is_tutor`, `is_admin`). The system enforces strict ownership (quyền chính chủ): a user can only read their own full private profile and edit permitted personal fields. Regular users are strictly prevented from self-assigning tutor or administrator rights (`is_tutor`, `is_admin`). Other users in the marketplace can only view public tutor identities (display name and account ID) for verified tutors, while personal contact phone numbers and emails remain protected.

**Why this priority**: Critical for data protection, personal privacy (Constitution Principle III), and platform security. Prevents horizontal privilege escalation, unauthorized PII exposure, and self-promotion attacks.

**Independent Test**: Can be tested independently by:
- Verifying that upon successful email verification or first-time Google sign-in, the account has exactly one profile in `Learner Mode`.
- Having User A read/update their own display name, contact phone number, and avatar.
- Having User A attempt to read or modify User B's profile (verifying rejection).
- Having User A attempt to update `is_tutor = true` or `is_admin = true` directly (verifying rejection).
- Querying public tutor listings to confirm only approved display names are returned without personal contact numbers or emails.

**Acceptance Scenarios**:

1. **Given** a new account activated via successful email verification or first-time Google OAuth, **When** access is granted, **Then** the account has exactly one associated profile in `Learner Mode` with `is_parent = true`, `is_tutor = false`, and `is_admin = false`.
2. **Given** an authenticated user viewing their account settings, **When** the user requests their profile, **Then** the system returns their personal details (display name, contact phone number, avatar, active role, authorization status).
3. **Given** an authenticated user editing their profile, **When** the user updates valid personal information (display name, contact phone number, or avatar), **Then** the system persists the changes to their own profile and displays an update confirmation.
4. **Given** User A and User B, **When** User A attempts to view or update User B's private profile details, **Then** the system rejects the operation with an authorization error (403 Forbidden / Not Found).
5. **Given** an authenticated user editing profile data, **When** the user or client payload attempts to modify authorization flags (`is_tutor = true`, `is_admin = true`, or `is_parent`), **Then** the system strictly rejects the update or ignores the protected fields, ensuring regular users cannot self-promote to Tutor or Administrator.
6. **Given** a public or peer user querying marketplace tutor listings, **When** viewing tutor profiles, **Then** the system exposes only the public tutor identity (account ID and display name of verified tutors), and withholds personal phone numbers and emails until official platform matching conditions are fulfilled.
7. **Given** an administrator performing verification in a trusted backend process, **When** the administrator approves or revokes tutor status, **Then** the system updates `is_tutor` accordingly, which is the only authorized path to alter tutor status.

---

### User Story 5 - Password Recovery via Automated Email Reset Link (Priority: P3)

An account owner who has forgotten their password can request a password recovery email. The system validates the request and sends an email containing a secure, time-limited, single-use password reset link. Clicking the link takes the user to a secure New Password screen where they enter and confirm their new password. Upon saving, the new password becomes active immediately, and the user is redirected to Sign In.

**Why this priority**: Standard self-service account recovery mechanism that reduces administrative support overhead while maintaining security.

**Independent Test**: Can be tested independently by requesting a reset link for an email address, verifying the link's receipt, following the link to submit a new password, and verifying successful login using the new password.

**Acceptance Scenarios**:

1. **Given** a user on the "Forgot Password" screen, **When** the user enters their email address and submits the request, **Then** the system displays a confirmation message ("If an account exists for this email, a reset link has been sent") and dispatches a single-use reset link to the registered address if it exists.
2. **Given** a user requesting password recovery for an unregistered or Google-only email, **When** the request is submitted, **Then** the system displays the identical generic confirmation message without disclosing whether an account exists.
3. **Given** a user receiving a valid reset link, **When** the user opens the link before it expires, **Then** the system displays the New Password form.
4. **Given** a user on the New Password form, **When** the user enters and confirms a valid new password, **Then** the system updates the account credentials, invalidates the reset link, and redirects the user to Sign In with a success message.
5. **Given** a password reset link, **When** the link has expired, has already been used, or contains an invalid token, **Then** the system rejects the request, displays an explanation, and offers a link to request a new reset link.

---

### Edge Cases

- **Rapid OTP resend requests**: When a user rapidly clicks "Resend OTP", the system enforces a cooldown period and limits total resend attempts per time window to prevent email spamming.
- **Concurrent registration attempts**: If network retries cause multiple registration submissions for the same email address in flight, the system handles requests idempotently so that the account has exactly one associated profile without duplicate user records.
- **Sign in with unverified email**: If a user attempts password sign-in after registering but before email OTP confirmation, the system rejects sign-in with a specific prompt directing them back to the verification step.
- **Existing email conflict with Google OAuth**: If a user previously registered via email/password and later attempts "Continue with Google" using the same email address, the system links the identity securely or prompts the user according to the configured identity provider linking policy, without creating duplicate profiles.
- **Direct API tampering on authorization fields**: If an attacker submits a raw HTTP PATCH/PUT request containing `{"is_tutor": true, "is_admin": true}`, backend validation and database security rules immediately reject or discard the unauthorized fields.
- **Tutor status revocation during active session**: If an administrator revokes a user's tutor verification while the tutor is actively in `Tutor Mode`, subsequent protected tutor actions fail authorization, and the active session resets the mode to `Learner Mode`.
- **Session expiration mid-workflow**: If a user's session token expires while editing their profile or switching modes, the system prevents partial writes, preserves entered data where feasible, and prompts for re-authentication.
- **Unsaved profile draft cancellation**: When a user cancels profile editing, all modified fields revert to their previously saved values without leaving partial or dirty state.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST allow visitors to register by providing an email address, password, and password confirmation.
- **FR-002**: The system MUST generate and send a time-limited numeric OTP code to the visitor's email address upon registration submission. Email OTP MUST be used exclusively for verifying email ownership during registration and MUST NOT serve as an ongoing login mechanism.
- **FR-003**: The system MUST activate the registered account only after the visitor submits the valid, unexpired email OTP code corresponding to their registration request.
- **FR-004**: The system MUST allow registered users with verified email addresses to authenticate using their email address and password.
- **FR-005**: The system MUST allow users to authenticate and register via Google OAuth.
- **FR-006**: Upon successful email verification (or first-time Google sign-in), the account MUST have exactly one associated profile in `Learner Mode` (`active_role = 'learner'`, `is_parent = true`, `is_tutor = false`, `is_admin = false`) and be granted application access. The exact timing and technical mechanism for creating the physical profile row are defined in `plan.md`.
- **FR-007**: The system MUST allow authenticated users with `is_tutor = true` to switch their active role between `learner` and `tutor` from the navigation header.
- **FR-008**: The system MUST strictly prohibit users with `is_tutor = false` from switching to or operating in `Tutor Mode`.
- **FR-009**: Mode switching MUST persist the updated `active_role` without changing the account ID or creating duplicate profiles.
- **FR-010**: The system MUST allow authenticated users to read their own complete private profile and edit permitted personal details (display name, contact phone number, avatar).
- **FR-011**: The system MUST enforce strict data ownership (quyền chính chủ): users MUST NOT be able to read or modify private profile details belonging to other users.
- **FR-012**: The system MUST strictly prohibit regular users from modifying their own or other users' authorization flags (`is_tutor`, `is_admin`, `is_parent`). Any attempt to alter these fields via client requests MUST be blocked.
- **FR-013**: The system MUST provide an automated password recovery workflow via a single-use, time-limited reset link delivered to the user's registered email address.
- **FR-014**: The system MUST protect against user enumeration by returning generic confirmation messages for existing-email registration attempts and password recovery requests.
- **FR-015**: The system MUST allow authenticated users to terminate their active session (Sign Out), invalidating session credentials and clearing local authentication state.
- **FR-016**: The system MUST expose only public tutor identities (account ID and display name of verified tutors) to marketplace queries, strictly withholding personal contact phone numbers and emails from unauthorized users.
- **FR-017**: The system MUST route authenticated Administrators (`is_admin = true`) directly to the Admin Portal (`/admin`) upon email/password sign-in (and upon visiting `/sign-in` or `/register` while already signed in) when no explicit `next` destination is provided, display Admin area navigation without the Learner/Tutor mode switcher, and enforce server-side middleware redirecting unauthenticated access to `/admin/*` to `/` (`307`) and client-side guards showing signed-in non-admin users **Bạn không có quyền truy cập trang này** without loading Admin data.

---

### Key Entities

- **Account Identity**: Represents the authentication principal. Key attributes include unique user identifier (UUID), primary email address, authentication provider (`email` or `google`), email verification status (boolean/timestamp), created timestamp, and last sign-in timestamp.
- **Account Profile**: Represents the user's business profile linked in a strict 1:1 relationship with the Account Identity. Key attributes include account ID (matches identity UUID), display name, contact phone number, avatar reference/URL, current active role (`learner` or `tutor`), tutor authorization flag (`is_tutor`, default `false`), administrator authorization flag (`is_admin`, default `false`), created timestamp, and updated timestamp *(all authenticated users hold baseline Learner access by default; the legacy `is_parent` check constraint was dropped in Migration `#2`)*.
- **Authentication Session**: Represents an active authenticated context. Key attributes include access token, expiration timestamp, associated account ID, and verified active role.
- **Email Verification OTP**: Represents a temporary, time-bound registration verification secret. Key attributes include target email address, hashed verification token/code, expiration timestamp, and resend cooldown timestamp.
- **Password Reset Token**: Represents a single-use token for account recovery. Key attributes include target account ID, secure reset token hash, expiration timestamp, and consumed status.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: **Single Profile & Access Grant upon Email Verification**: 100% of successfully verified accounts (via email OTP or first-time Google sign-in) possess exactly one associated profile initialized in `Learner Mode` and are granted application access, with 0 duplicate profiles and 0 orphaned identities.
- **SC-002**: **Strict Tutor Mode Access Gate**: 100% of attempts by accounts without administrator approval (`is_tutor = false`) to switch to or operate in `Tutor Mode` are rejected.
- **SC-003**: **Privilege Protection & Anti-Self-Promotion**: 100% of client-initiated requests attempting to modify authorization fields (`is_tutor`, `is_admin`, `is_parent`) are blocked and rejected.
- **SC-004**: **Data Ownership & PII Privacy**: 100% of unauthorized cross-account read or write attempts to private profile fields (contact phone number, email) are denied.
- **SC-005**: **Public Tutor Directory Protection**: 100% of public directory queries return only the public tutor identity (account ID and display name of verified tutors), with 0% leakage of personal contact phone numbers or emails.
- **SC-006**: **Unverified Account Access Gate**: 100% of sign-in attempts using unverified email credentials are blocked from accessing protected resources and guided to verification.
- **SC-007**: **One-Time Token Enforcement**: 100% of expired or previously consumed email OTP codes and password reset links are rejected upon submission.

---

## Assumptions

### Shared UI alignment, 20 November 2026 (PA4 UI Polish Sync, 4 December 2026)

Authentication screens and the prototype follow the [shared UI/UX standards](../../../docs/analysis-and-design/shared-ui-ux-guidelines.md). The shared header uses Guest, Learner, Tutor, and Admin navigation (Administrators omit the dual-role switcher, receive **Quản trị** in the account menu, and are routed directly to `/admin` upon email/password sign-in without an explicit `next` path, with `/admin/*` guarded against non-admin access). Guest identity controls show one **Đăng nhập** action. Signed-in controls show **Người học / Gia sư** (for verified tutors), the **In-App Notification Bell**, and **Tài khoản**. Protected guest actions open the **Yêu cầu đăng nhập** dialog with sign-in, registration and return choices. Authentication preserves a validated local return destination and rechecks permission before returning. Password fields across `/sign-in`, `/register`, and `/reset-password` use the shared accessible `PasswordInput` visibility toggle (`Eye`/`EyeOff`, suppressing Edge native reveal icons), and `/sign-in` and `/register` use a stacked two-tier OAuth section (`Hoặc` divider + full-width **Tiếp tục với Google** button + centered account-switch link) with **Quên mật khẩu?** placed directly beneath the password field on `/sign-in`. The public landing page (`/`) renders the Hero + quick-search bar, the single horizontal gold-bordered **Trust Bar** (`>= 14 px`, 4 PA4 commitments), and the live-data 2-tab `HomeMarketplace` (`Gia sư tiêu biểu` / `Lớp học đang tuyển`, `PREVIEW_LIMIT = 6` backed by real public APIs, without static demo cards or fake ratings). Account settings (`/account/settings`) provide view/edit states, avatar crop/zoom (PNG/JPEG up to 10 MB), confirmation before discarding edits, `"Chưa cập nhật"` fallback when email metadata is absent, and self-service Tutor payout bank account management with a mandatory confirmation `<Dialog>` before **Gỡ tài khoản**. Mode switches validate live server authorization (`PATCH /api/account/role` with `is_tutor` sync for verified tutor profiles) and redirect cleanly off role-exclusive routes. Typography uses **Inter** (`400`–`800` weights with full Vietnamese support via `next/font/google`) and shared CSS tokens (`var(--*)`).

- **Target Audience & Connectivity**: Users access TutorBridge through standard modern web browsers on desktop or mobile devices with internet access capable of receiving emails.
- **Email Service Availability**: The platform utilizes an email delivery service capable of delivering OTP verification codes and password reset links to valid destination inboxes.
- **Email OTP Scope**: As ratified in the project constitution and Use Case QH-02, email OTP is used strictly for verifying email ownership during registration to avoid recurring SMS costs. It is not an ongoing multi-factor or passwordless sign-in mechanism.
- **Profile Row Creation Timing**: The functional requirement guarantees that upon successful email verification (or first-time Google sign-in), the account has exactly one profile in `Learner Mode` and is granted access. The exact architectural timing and database mechanism for creating the physical profile row (e.g., identity lifecycle hook vs application service provisioning) are intentionally defined in `plan.md`.
- **Tutor Verification Boundaries**: Formal review of tutor identity documents (CCCD), student cards, transcripts, degrees, and applicant-group credentials belongs to the separate Tutor Onboarding & Academic Verification module. The Authentication feature is strictly responsible for inspecting the resulting `is_tutor` flag and enforcing access control based on its value.
- **External Identity Provider**: Google OAuth credentials and redirect callbacks are configured and maintained in the Google Cloud Console and identity platform.
- **Session Transport Security**: All authentication credentials, session tokens, and profile data are transmitted exclusively over encrypted HTTPS connections.
