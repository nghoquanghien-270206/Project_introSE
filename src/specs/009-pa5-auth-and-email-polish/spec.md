# Feature Specification: PA5 Auth Error Localization & X5 Email Delivery Hardening

**Created**: 2026-12-16

**Status**: Approved for Implementation

**Input**: User description: "Standardize Vietnamese authentication error messages with zero English leaks, align forgot-password and verification flows with anti-enumeration and retry rules, unify transactional email formatting to a clean minimalist left-aligned layout with zero duplicated details, harden serverless immediate email delivery and TLS/URL/UUID reliability, and verify all fixes end-to-end."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Accurate, Concise Vietnamese Auth Feedback & Safe Recovery Flows (Priority: P1)

A visitor or returning member registers an account, verifies an email OTP, signs in, requests a password reset, or sets a new password. Every failure or boundary condition displays a single concise, natural Vietnamese sentence explaining what happened and what to do next, without exposing raw English error strings, misclassifying network or server failures as wrong credentials, leaking whether an email exists during password recovery, or trapping users on an unfillable verification screen.

**Why this priority**: Authentication is the entry point to every Learner, Tutor, and Administrator workflow. Raw English messages, false password-blame on network outages, ignored rate-limit/service errors on password reset, and stuck verification screens directly block onboarding and account recovery.

**Independent Test**: Can be fully tested by exercising all six authentication error/boundary flows (sign-up duplicate & silent duplicate, OTP verification & resend cooldown/double-click, sign-in unverified & network failure, password reset transient vs non-existent account, and password update same-password/weak-password) and confirming accurate Vietnamese copy, form retention on transient errors, and zero English leakage.

**Acceptance Scenarios**:

1. **Given** a user submits a password-reset request while the authentication service returns a temporary rate-limit or service-unavailable error, **When** the submission completes, **Then** the page keeps the reset form visible and displays a concise Vietnamese error inviting the user to retry instead of hiding the form behind a false confirmation banner.
2. **Given** a user submits a password-reset request for an unregistered or ineligible email, **When** the submission completes, **Then** the page displays the neutral anti-enumeration confirmation without revealing whether an account exists.
3. **Given** a user registers with an email that already belongs to a confirmed account (including when the identity provider returns a silent obfuscated response without sending a code), **When** registration finishes, **Then** the page stays on registration and displays the existing-account guidance banner to sign in or reset password rather than redirecting to a dead-end verification page.
4. **Given** a user with an unverified account tries to sign in and clicks the verification link, **When** the verification page opens (even if an earlier typo email was saved in browser session storage), **Then** the page targets the newly attempted unverified email instead of a stale address or a demo placeholder, and prevents duplicate resend requests from double-clicks.
5. **Given** a user encounters any authentication error (including network disconnection, request timeout, server outage, weak password, same password, disabled signups, invalid email containing arbitrary substrings, or unknown provider errors), **When** the message is rendered, **Then** the UI displays an accurate Vietnamese sentence matching the true error category with zero raw English text.

---

### User Story 2 - Clean Minimalist Left-Aligned Transactional Emails Without Duplicated Details (Priority: P1)

A Learner or Verified Tutor receives transactional emails for tutoring milestones (tutor approval/rejection/suspension, class match, direct booking invite/accept/decline/expiry, candidate selection, payment receipt, payout completion, schedule report, and support updates). Every email uses natural, concise Vietnamese copy matching the live application UI, renders in a unified minimalist light-background white-card layout with all content left-aligned (matching the authentication emails), provides both rich HTML and plain-text alternatives, and displays dynamic details (rejection feedback, suspension reason/time, decline reason, weekly schedule) exactly once without repetition.

**Why this priority**: Consistent, concise, readable transactional emails build user trust across onboarding, payments, and class matching while avoiding spam filters and mobile layout breakage.

**Independent Test**: Can be fully tested by rendering all 28 notification templates (plain text and HTML), verifying concise Vietnamese copy, single-occurrence dynamic detail blocks, safe escaping of untrusted characters, cross-client mobile-safe email markup, and multipart delivery payloads across both configured email transport modes.

**Acceptance Scenarios**:

1. **Given** a notification includes dynamic context (rejection feedback, suspension reason/time, decline reason, or weekly schedule slots), **When** the HTML email is rendered, **Then** the introductory sentence does not repeat the dynamic value and the value appears exactly once inside the left-aligned detail block, while the in-app bell notification and plain-text email still contain the complete details.
2. **Given** any transactional email is rendered in HTML, **When** inspected, **Then** it displays the clean category label without technical prefixes (no `X5 ·` or `Auth ·`), uses left-aligned body/detail/button content inside a minimalist white card on a light neutral backdrop, declares mobile viewport and UTF-8 metadata, uses table-cell padding/borders compatible with major mail clients, wraps long unbroken text cleanly, and escapes all dynamic values against script or markup injection.
3. **Given** a direct-messaging unlock or message notification is generated, **When** its wording is rendered, **Then** it directs the user to the bottom-right Chat dock rather than an obsolete top-header link, and direct-message notifications continue to skip external email delivery to preserve participant-only privacy.
4. **Given** a transactional email is dispatched through either SMTP or HTTP email provider, **When** transmitted, **Then** both plain-text and HTML alternatives are included in the outgoing message with standard RFC date and message-identifier headers and strict TLS certificate verification enabled.

---

### User Story 3 - Reliable Serverless Immediate Email Delivery & Non-Blocking Broadcast Safety (Priority: P1)

When the platform operates in a serverless environment without a background polling worker, time-sensitive transactional emails (direct booking invitations, preferred-tutor invitations, direct booking accept/decline outcomes, candidate selection 24-hour payment alerts, closed-request notices, and matched-tutor class alerts) are dispatched promptly without dropping in-app notifications or wasting the immediate-delivery quota on tutors who lack a verified email address.

**Why this priority**: In serverless deployments where background loops are disabled, leaving transactional emails queued indefinitely breaks live user workflows, while running unguarded sequential SMTP calls inside a broadcast loop can time out the serverless invocation and lose in-app alerts.

**Independent Test**: Can be fully tested by simulating serverless mode (`background sweep disabled`) across single-recipient and multi-tutor broadcasts — including 10 tutors without verified emails followed by 1 tutor with a verified email, 11 tutors all with verified emails, and subsequent batch dispatch of the overflow outbox record.

**Acceptance Scenarios**:

1. **Given** serverless mode is active and 11 matching tutors exist where the first 10 have no confirmed email address and the 11th has a confirmed email address, **When** class-match notifications run, **Then** all 11 tutors receive in-app bell alerts, all 11 outbox steps complete before outbound email attempts begin, and the 11th tutor receives immediate email delivery without its quota being consumed by the 10 in-app-only entries.
2. **Given** serverless mode is active and 11 matching tutors all have confirmed email addresses, **When** class-match notifications run, **Then** all 11 tutors receive in-app bell alerts and outbox rows first (phase 1), up to 10 confirmed emails are attempted immediately (phase 2), and the 11th remains safely queued in the outbox to be delivered by the scheduled batch dispatcher.
3. **Given** serverless mode is active and an Admin selects a candidate (`candidate_selected`), a Learner closes a request (`tuition_request_closed_tutor`), or a Tutor accepts/declines a direct booking (`direct_booking_accepted`, `direct_booking_declined`), **When** the event completes, **Then** immediate delivery is triggered for the confirmed recipient email.
4. **Given** external email delivery is disabled while serverless mode is active, **When** notifications are enqueued, **Then** no redundant template rendering or extra status-update writes are performed for immediate delivery.

---

### User Story 4 - Security, Data-Integrity & Automated Verification Hygiene (Priority: P2)

Platform operators and reviewers rely on strict security boundaries and complete automated test execution: review-update bell notifications persist valid UUID identifiers in PostgreSQL, internal cron endpoints never fall back to a development secret in deployed production environments, notification action links cannot perform protocol-relative or parameter-injection redirects, malformed recipient addresses cannot inject extra recipients, and the default frontend test runner automatically executes all authentication helper and page unit tests.

**Why this priority**: Silent database rejections on review updates, unverified TLS connections, fail-open cron secrets, and unexecuted test suites create latent production failures and false confidence during code review.

**Independent Test**: Can be fully tested via automated backend unit tests (UUID validity, TLS context enforcement, cron secret enforcement under production env flags, URL sanitization/escaping, recipient validation, and overflow batch dispatch) and default frontend unit/component test runs verifying all new auth test files are discovered and pass.

**Acceptance Scenarios**:

1. **Given** a Learner updates a verified tutor review, **When** the in-app notification is enqueued, **Then** the notification's `source_event_id` is a deterministic valid UUID accepted by the database schema rather than a concatenated non-UUID string.
2. **Given** the internal scheduled-job endpoint runs in a deployed production environment without an explicit cron secret configured, **When** a caller supplies the default development secret, **Then** the request is rejected rather than accepted.
3. **Given** a notification carries a dynamic identifier or relative path (including protocol-relative `//`, backslash `/\`, or query-injection characters), **When** the in-app and email action links are constructed, **Then** unsafe paths collapse to `/` and dynamic IDs are strictly percent-encoded.
4. **Given** a developer runs the default frontend component/unit test command, **When** tests execute, **Then** the authentication error-mapping tests and forgot-password/verification page tests are automatically discovered and pass alongside all existing suites.

---

### Edge Cases

- What happens when a user enters an invalid email address containing `"otp"` (e.g., `info@hotpot.vn`) or `"expired"` during registration? The error mapper must classify it as an invalid email address rather than an expired verification code.
- What happens when an authentication request fails with network abort (`status: 0`), `408` timeout, or `500/503` outage during sign-in? The user sees a connection/system retry error rather than being told their email or password is wrong.
- What happens when an outgoing email recipient contains commas (multiple addresses) or CR/LF newline characters? Delivery immediately rejects/abandons the malformed address instead of sending to unintended recipients or retrying five times.
- What happens when an email sender configuration variable is present but blank? The sender cleanly falls back to the default no-reply address rather than emitting an empty `From` header.
- What happens when user-entered feedback or a decline reason contains HTML tags, quotes, newlines, or a very long unbroken URL? HTML output escapes all markup, converts newlines into line breaks, and wraps long words without breaking mobile layout.
- What happens when the 11th matched tutor in a serverless class broadcast is left in `pending` state? Invoking the batch notification dispatcher transitions that 11th record out of `pending` to `sent` cleanly.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Authentication error translation MUST evaluate structured error codes, network/server status codes (`0`, `408`, `429`, `>= 500`), and specific failure classes in strict precedence order so server outages, invalid emails (even when echoed emails contain substrings like `"otp"`, `"network"`, `"timeout"`, `"aborted"`, or `"rate limit"`), disabled signups, and expired sessions are never misclassified as network outages, rate limits, expired OTPs, existing accounts, or wrong passwords.
- **FR-002**: Sign-up MUST expose a structured existing-account indicator (covering both provider duplicate-user errors and silent zero-identity responses when email confirmation is enabled) rather than inferring duplicate status by substring matching translated messages, and MUST only persist `pendingEmail` on valid registration/unverified-login transitions.
- **FR-003**: The forgot-password workflow MUST inspect the structured result of password-reset requests: temporary failures (rate limits, server/network errors) MUST retain the form and show a concise Vietnamese retry error, while account-absence or non-eligible-account errors MUST still display the neutral anti-enumeration confirmation.
- **FR-004**: The email verification workflow MUST initialize state deterministically across SSR and client hydration (reading/writing browser session storage only inside an effect with error handling), MUST prioritize an explicit query/fresh authentication-state pending email over stale browser session storage, MUST never target a demo email placeholder when live authentication is configured, MUST guard resend clicks with a synchronous in-flight ref lock to prevent same-tick double-click rate-limit errors, and MUST distinguish missing-email disabled cursor styling (`cursor-not-allowed`) from in-flight submission (`cursor-wait`).
- **FR-005**: All 28 transactional notification templates MUST use concise, natural Vietnamese phrasing aligned with the live application UI (referencing the bottom-right Chat dock for messaging and Vietnam local time instead of raw UTC+7 labels) while strictly preserving role-isolated learner/tutor boundaries and participant-only messaging privacy (`in_app_only`).
- **FR-006**: Transactional HTML emails MUST follow a unified minimalist light-card layout (`#f6f9fc` backdrop, `#ffffff` card, left-aligned headings/copy/details/CTA button, clean category labels without `X5 ·`/`Auth ·` prefixes), include UTF-8 and mobile viewport metadata, apply spacing/borders via mail-client-safe table cells, wrap long unbroken text, preserve line breaks, and escape all dynamic fields.
- **FR-007**: For notifications with structured dynamic metadata (rejection feedback, suspension reason/time, decline reason, weekly schedule slots), the HTML email MUST render each dynamic value exactly once inside the detail block without duplicating it in the opening paragraph, while plain-text emails and in-app bell alerts retain the complete details.
- **FR-008**: Outbound email dispatch MUST transmit both plain-text and HTML alternatives (`multipart/alternative` for SMTP; `text` and `html` for HTTP email providers), include standard `Date` and `Message-ID` headers, reject/abandon malformed recipient addresses containing commas or newline characters, fall back safely when sender configuration is blank, and enforce default TLS certificate and hostname verification on SMTP connections.
- **FR-009**: When the background maintenance worker is disabled (serverless mode), immediate delivery MUST apply to all single-recipient transactional notifications (`direct_booking_invite`, `preferred_tutor_invite`, `direct_booking_accepted`, `direct_booking_declined`, `candidate_selected`, `tuition_request_closed_tutor`) as well as matched-tutor broadcasts (`class_match_alert`).
- **FR-010**: Matched-tutor broadcast notifications MUST execute in two phases — first recording in-app bell alerts and email outbox rows for all matched tutors using a shared database client, and second attempting immediate delivery only for newly created email outbox records up to the per-request immediate cap (10 confirmed email attempts, never counting in-app-only entries toward the cap) while reusing the database client and skipping delivery work entirely when email delivery is disabled.
- **FR-011**: Review-update in-app notifications MUST generate a valid deterministic UUID for `source_event_id` compatible with the relational database schema.
- **FR-012**: Internal scheduled-job authentication MUST treat deployed environments (`APP_ENV` in `production`/`staging` or `VERCEL_ENV` in `production`/`preview`) as fail-closed so empty, default (`dev-cron-secret`), or placeholder (`CHANGE_ME_CRON_SECRET`) cron secrets are rejected with HTTP 503, and MUST compare header secrets as UTF-8 bytes so non-ASCII inputs return HTTP 401 rather than HTTP 500.
- **FR-013**: All notification action links MUST enforce a shared relative-path sanitizer (blocking `//` and `/\`) and percent-encode every dynamic route parameter (`engagement_id`, `tutor_profile_id`, `request_id`, `ticket_id`) across both in-app bell alerts and emails.
- **FR-014**: The default frontend unit/component test configuration MUST automatically discover and run all authentication utility and page tests alongside existing component suites, and deployment documentation and environment templates MUST accurately document serverless immediate delivery and external cron scheduling for overflow/retry email dispatch.

### Key Entities *(include if feature involves data)*

- **AuthResult**: Structured outcome of an authentication operation carrying `success`, optional concise Vietnamese `error`, and explicit boolean flags (`unverified`, `existingAccount`, `retryable`) so UI pages make deterministic flow decisions without parsing display strings.
- **EmailOutboxRecord**: Durable transactional email record (`email_notifications`) tracking `source_event_type`, valid UUID `source_event_id`, `recipient_id`, validated `recipient_email`, `template_key`, optional `body_context`, `status` (`pending`/`sent`/`failed`/`abandoned`), and retry schedule.
- **InAppNotificationRecord**: Durable role-scoped bell notification (`user_notifications`) persisted independently of external email availability with validated relative `action_href` and `target_area`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of authentication error categories (including network disconnect, timeout, 5xx outage, rate limit, same password, weak password, duplicate account, silent duplicate sign-up, invalid email, disabled signup, expired OTP/session, and unknown provider errors) produce accurate, concise Vietnamese messages with 0% raw English leakage verified by automated tests.
- **SC-002**: 100% of dynamic detail fields in HTML transactional emails appear exactly once in rendered HTML output and escape injected markup safely with zero raw `<script>` or attribute injection.
- **SC-003**: In serverless broadcast simulations, 100% of matched tutors receive in-app bell alerts before outbound email attempts begin, 10 in-app-only tutors consume 0 immediate email quota so the 11th confirmed tutor receives immediate delivery, and an 11-confirmed-tutor broadcast delivers exactly 10 immediately and 1 via batch dispatch.
- **SC-004**: 100% of backend unit tests, frontend lint checks, frontend unit/component tests (including all newly added auth test files), and the production frontend build pass with zero regressions.

## Assumptions

- No new PostgreSQL database migrations are required; all existing 27 migrations remain untouched and immutable.
- Supabase Dashboard authentication email templates (`Confirm signup`, `Reset password`, `Change email address`) are configured externally on Supabase Cloud to visually match the minimalist left-aligned HTML layout implemented here for transactional emails.
- Overflow emails beyond the per-request serverless broadcast cap (10) and failed-attempt retries remain durably persisted in `email_notifications` for processing by an external scheduler calling `/api/internal/jobs/notifications-dispatch` with `X-Cron-Secret`.
