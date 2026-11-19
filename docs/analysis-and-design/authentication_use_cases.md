# Authentication and Account Use Cases

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

The [PA2 Vision](../../Submission/PA2-Group10/vision_document/vision_document.md#511-authentication--dual-role-switching) is the baseline. The agreed PA3 sign-in options are email and password or Google. Email OTP verifies new email registrations. New users begin in Learner Mode and may apply to become tutors from the home page. Tutor onboarding and approval are separate from personal account management.

The IDs below are provisional pending AV-02. The [interactive prototype](prototype_authentication.html) follows the NN-01 UI/UX guidelines supplied by Nguyễn Trần Trọng Nhân. It uses sample data and simulated outcomes. Use the demo menu to preview the Google outcomes, expired links, interrupted requests and tutor approval states. Prototype copy is in Vietnamese.

| Provisional ID | Use case | Actor | Vision coverage |
| --- | --- | --- | --- |
| AUTH-01 | Register | Visitor | Account creation and email verification |
| AUTH-02 | Sign in | Returning user, first-time Google user | Password and Google sign-in |
| AUTH-03 | Sign out | Signed-in user | Session termination |
| AUTH-04 | Recover password | Account owner with a password | Email-based password recovery |
| AUTH-05 | Switch active mode | Verified tutor | Learner and Tutor modes on one account |
| AUTH-06 | Manage account details | Signed-in user | Personal information, contact details and avatar |

## AUTH-01 · Register

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Visitor, email delivery service.

**Description:** Create a password-based account by verifying control of the submitted email. Google registration is the first-time branch of AUTH-02.

**Preconditions:** The visitor is signed out and can access the email inbox.

### Basic flow

1. The visitor opens Register and enters email, password and password confirmation.
2. The system validates the fields, requests a verification email and shows the masked destination on the verification screen.
3. The visitor enters the email code and submits it.
4. The system verifies the code, activates one account and starts a session in Learner Mode.
5. The system opens the signed-in home page. The user can start tutor onboarding there.

### Alternative flows

- **2a · Invalid email, weak password or mismatch.** Show field-level feedback and allow correction.
- **2b · Previously registered address.** Offer sign-in and recovery without confirming account existence publicly.
- **2c · Send fails.** Explain that the request did not complete and allow retry.
- **3a · Wrong code.** Keep the verification screen open and show an error beside the code.
- **3b · Expired code.** Offer to send a new code. The visitor can also return to change the email address.
- **3c · Resend.** Show progress, then confirm a successful resend. During cooldown show when retry is available.
- **4a · Verification or activation fails.** Explain that verification could not complete, and let the visitor retry. A retry must not create duplicate accounts.

**Postconditions:** On success, the user is signed in as a Learner. On failure, the protected application remains inaccessible.

**Special requirements:** Verify ownership of the email before granting access. Enforce code expiry and resend limits. The password rules displayed by the prototype are provisional.

![Registration form and validation, steps 1 and 2a](../images/authentication/register.png)
![Email verification and code errors, steps 2 to 4](../images/authentication/verify.png)
![Existing-email guidance and send failure, steps 2b and 2c](../images/authentication/register_errors.png)
![Learner home after verification, step 5](../images/authentication/home.png)

## AUTH-02 · Sign In

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Returning user or first-time Google user, Google as an external identity provider.

**Description:** Start a session with email and password or a Google account.

**Preconditions:** The visitor is signed out. Password sign-in requires a verified email account with a password.

### Basic flow

1. The user opens Sign In and enters email and password.
2. The system submits and checks credentials and email verification.
3. The system starts a session, restores an authorized mode and opens the home page.

### Alternative flows

- **1a · Forgot password.** The user opens AUTH-04.
- **2a · Invalid credentials.** Show a generic sign-in error and allow retry.
- **2b · Email not verified.** After validating credentials, guide the user back to email verification.
- **2c · Request unavailable.** Keep the email value and offer a retry.
- **1b · Continue with Google.** Open Google's consent flow. On success, sign in to the associated identity. For a new user, create one account in Learner Mode and open home.
- **1c · Google cancelled or failed.** Return to Sign In with feedback and allow another attempt.
- **1d · Existing account needs confirmation.** Direct the user to verify ownership through an existing sign-in method before connecting identities. The identity-linking policy is a QH-03 design decision.
- **3a · Previously active Tutor Mode is no longer allowed.** Continue in Learner Mode and display the current mode.
- **3b · Administrator sign-in (Admin Login).** At credential verification, the system detects administrative authorization (`profile.is_admin == true`). The system redirects the administrator directly to the Administrative Portal (`/admin`) instead of the standard learner home page. The application header displays the interface switcher: `[ 🏠 Trang chủ | 🛡️ Quản trị Admin ]` with the Administrator badge, enabling frictionless navigation between moderation duties and public application inspection.

**Postconditions:** On success, an authenticated session exists for one account. Failed attempts leave the visitor signed out.

**Special requirements:** Never request a Google password in TutorBridge. Keep password fields out of logs and feedback.

![Sign-in options and invalid credentials, steps 1 and 2a](../images/authentication/sign_in.png)
![Google handoff, cancellation and account confirmation, branches 1b to 1d](../images/authentication/google.png)
![Verification guidance and unavailable service, branches 2b and 2c](../images/authentication/sign_in_errors.png)
![Signed-in destination, step 3](../images/authentication/home.png)
![Admin quick sign-in shortcut, branch 3b](../images/authentication/admin_seed_signin.png)
![Admin navigation header switcher on home page, branch 3b](../images/authentication/admin_header_switcher.png)
![Admin portal dashboard and management console, branch 3b](../images/authentication/admin_portal_dashboard.png)

## AUTH-03 · Sign Out

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Signed-in user.

**Description:** End the current session and return to the public application.

**Preconditions:** The user has an active session.

### Basic flow

1. The user opens Account and selects Sign Out.
2. The system ends the current session and clears its local authenticated state.
3. The system opens the public page with a signed-out confirmation.

### Alternative flows

- **2a · Unable to confirm sign-out.** Keep the status visible and offer retry if the session is still active.
- **2b · Session already expired.** Clear stale local state and continue to the public page.
- **3a · Protected page reopened.** Require a valid session and offer Sign In.

**Postconditions:** After success or expiry, the former session no longer grants access through the current client.

![Sign-out action and retry state, steps 1 and 2a](../images/authentication/sign_out.png)
![Public page after sign-out and protected-page feedback, step 3 and branch 3a](../images/authentication/session.png)

## AUTH-04 · Recover Password

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Account owner, email delivery service.

**Description:** Recover access to a password-based account through an email reset link.

**Preconditions:** The user is signed out. Completion requires access to the registered inbox and a valid reset link.

### Basic flow

1. The user opens Forgot Password and enters an email address.
2. The system accepts the request and shows a generic confirmation. An eligible account receives a reset link.
3. The user opens the link from the email. The system validates it and shows New Password.
4. The user enters and confirms a new password.
5. The system saves the password and returns the user to Sign In with confirmation.

### Alternative flows

- **2a · Invalid address or interrupted request.** Show the field error or request feedback and allow retry.
- **2b · Unknown or Google-only account.** Show the same public confirmation. Google users can continue with Google from Sign In.
- **3a · Invalid, used or expired link.** Explain that it cannot be used and offer a new request.
- **4a · Weak password or mismatch.** Show the relevant field error.
- **5a · Save fails.** Explain that the change was not confirmed and provide a safe retry or new request if the link expired.

**Postconditions:** On success the new password can be used at Sign In. On failure no password change is confirmed.

**Special requirements:** Reset links are single-use and expire. Public responses do not disclose whether a particular account exists.

![Recovery request, generic confirmation and failed request, steps 1 to 2](../images/authentication/recovery.png)
![New password form, validation and expired link, steps 3 to 5](../images/authentication/reset.png)
![Password reset confirmation on Sign In, step 5](../images/authentication/reset_result.png)

## AUTH-05 · Switch Active Mode

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Verified tutor. A signed-in Learner without tutor approval may encounter restricted access.

**Description:** Switch between Learner Mode and Tutor Mode within the same account from the header.

**Preconditions:** An active session. Selecting Tutor Mode requires tutor approval.

### Basic flow

1. The user opens the mode control in the header.
2. The user selects the other mode.
3. The system checks authorization, saves the active mode and updates the header and available navigation.
4. The system shows the destination for the selected mode.

### Alternative flows

- **2a · Tutor approval missing.** Keep Learner Mode and provide a path to apply or track an existing application.
- **3a · Session expired.** Require Sign In. The attempted switch does not take effect.
- **3b · Save fails.** Keep the previous mode, explain the failure and offer retry.
- **3c · Approval no longer valid.** Deny Tutor Mode and show Learner access.

**Postconditions:** On success the same account has an authorized active mode. The switch does not confer tutor approval or change the user's profile.

![Verified tutor mode selection and Tutor destination, steps 1 to 4](../images/authentication/mode.png)
![Pending approval and failed switch, branches 2a and 3b](../images/authentication/mode_errors.png)
![Session expired, branch 3a](../images/authentication/session.png)

## AUTH-06 · Manage Account Details

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Signed-in user.

**Description:** Review and update personal account details, contact information and avatar. Account contact information is separate from sign-in credentials and tutor verification documents.

**Preconditions:** The user is signed in and has an account.

### Basic flow

1. The user opens Account and selects Edit Details.
2. The system shows existing details. The user changes display name, contact details or avatar and selects Save.
3. The system validates the values, confirms account ownership and saves the changes.
4. The account screen displays the updated values and a confirmation.

### Alternative flows

- **2a · User cancels with unsaved changes.** Offer to keep editing or discard the draft.
- **3a · Invalid value or avatar file.** Show a field-specific error and keep safe input.
- **3b · Storage or save request fails.** Keep the previous saved values and let the user retry.
- **3c · Session expired.** Ask the user to sign in again before editing.

**Postconditions:** On success only the user's own profile changes. Previously saved values remain intact after cancellation or failure.

**Special requirements:** Protect private contact details and show an avatar fallback. File limits in the prototype are provisional.

![Account settings and edit form, steps 1 to 2](../images/authentication/account.png)
![Invalid input, unsaved changes and failed save, branches 2a through 3b](../images/authentication/account_errors.png)
![Account after save, step 4](../images/authentication/account_saved.png)
![Session expired, branch 3c](../images/authentication/session.png)

## Review before PA3 packaging

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- Replace provisional IDs and reconcile actors with AV-02 when the inventory is available.
- Cross-check the final Vision and Changes.md for the approved email verification and sign-in distinction.
- Confirm the home-page destinations and password, avatar and identity-linking details before implementation. The prototype uses the public landing page after sign-out and the selected mode's home page after a mode switch.
