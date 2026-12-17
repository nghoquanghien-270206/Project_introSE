<!-- File: authentication_use_cases.md (Canonical Use-Case Specification for Subsystem 1: Public Landing, Authentication & Account Management; filename retained from PA3 baseline for cross-reference continuity) -->
# Public Landing Portal, Authentication and Account Use Cases

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân

The [Vision Document](../requirements/vision_document.md#511-authentication--dual-role-switching) is the baseline. Subsystem 1 delivers the **Public Landing Portal (Trang chủ)**, full **Authentication flows**, **Dual-Role Switching (Người học / Gia sư)**, and **Account Profile Management** for TutorBridge. The production frontend is built on Next.js 15 App Router (`src/frontend/`) backed by Supabase Auth and PostgreSQL, conforming strictly to the official [Shared UI/UX Guidelines](shared-ui-ux-guidelines.md).

The Public Landing Page acts as the primary orientation hub and gateway into the platform. New users register via email with a 6-digit verification OTP or Google OAuth, initializing in Learner Mode. Verified tutors can switch between Learner and Tutor modes seamlessly from the header. All customer-facing copy is in Vietnamese, using the self-hosted **Inter** typography (`400`–`800` weights with full Vietnamese diacritics). Interactive demonstrations are available in both the Next.js frontend application and the standalone [interactive prototype](prototype_authentication.html).

## Shared Auth Presentation and Navigation

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- One shared root layout owns the Header, outer content container and Footer. The sticky Header uses three groups, with the logo on the left, permitted area navigation in the center and identity controls on the right. Its baseline height is 76 px on desktop and 64 px in compact navigation. Containers include their 24 px desktop/tablet or 16 px mobile gutters within a maximum width of 1,200 px. Standard forms have a maximum width of 720 px.
- The compact menu applies below 1,024 px and whenever desktop controls no longer fit. It exposes the same permitted actions, supports Escape, closes after navigation and restores focus when dismissed. Active links use their actual destination and `aria-current="page"`.
- Guests see one far-right primary pill labeled **Đăng nhập**, 44 px high. Account creation is available in Auth page content and the sign-in-required dialog. Signed-in Learners and Tutors see **Người học / Gia sư** (for verified tutors), the **In-App Notification Bell** (`NotificationBell`, displaying unread business notifications mirrored from the shared notification engine, excluding pre-login `UC-01` registration OTP and `UC-04` password-reset emails), followed by the fixed **Tài khoản** account-menu trigger (selected modes use `aria-pressed="true"`). Administrators omit the dual-role switcher and see the **In-App Notification Bell**, **Quản trị viên**, and **Quản trị** (`/admin`) in the account menu instead of tutor onboarding links. The account menu contains avatar/name, account settings and red **Đăng xuất**. Tutor application and verification status are separate account destinations for non-admin accounts.
- Public navigation is **Trang chủ**, **Tìm gia sư**, **Bảng tin lớp**. Learners see **Tìm gia sư**, **Yêu cầu học của tôi**, **Lịch học**, **Tin nhắn**. Tutors see **Bảng tin lớp**, **Ứng tuyển của tôi**, **Lịch dạy**, **Tin nhắn**, **Giao dịch**. Administrators see **Xác minh gia sư**, **Chọn gia sư cho lớp**, **Giao dịch**, **Tranh chấp và hoàn phí**. Each route independently checks its permissions.
- All page text and controls use the **Inter** family (`400`, `500`, `600`, `700`, `800` weights with Vietnamese glyph support self-hosted via `next/font/google`; offline HTML prototypes retain their bundled `Bridge Sans` asset). Shared tokens are `--paper: #fbf4e8`, `--surface: #ffffff`, `--ink: #1d2943`, `--muted: #46526a`, `--accent: #214aa5`, `--warning: #805400`, `--error: #8a242b`, `--line: #d4dbe8` and `--soft: #edf0f8`. The linked guidelines define the remaining semantic colors, radii and shadows. Required labels, statuses and step labels remain at least 14 px.
- Customer-facing mode names are **Người học** and **Gia sư**. Technical values `learner` and `tutor` retain their meaning in API and database contracts. Forms use **Lưu**, **Hủy**, **Quay lại** and contextual submitting labels such as **Đang lưu…**. Show a recorded success only after confirmation and keep errors or follow-up instructions visible. Dates use `DD/MM/YYYY`, times use 24-hour `HH:mm`, and decision-relevant timestamps indicate UTC+7.
- During session resolution, preserve identity-control space and withhold private content. Session expiry or an account change clears private drafts, selected files, temporary preview URLs and stale account state. Ignore late responses from a previous account.

### Shared Extension · Sign-In Required

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors and trigger:** A guest attempts a protected action, such as applying to become a tutor, posting a tuition request, or applying to teach a class. A signed-out user may also open a protected route directly.

1. Keep the current page and scroll position when a protected action is selected. Open one dialog titled **Yêu cầu đăng nhập** with **Bạn cần đăng nhập để [tên hành động].** Private fields and records stay hidden.
2. Offer **Đăng nhập** (primary) and **Tạo tài khoản** (secondary), linking respectively to `/sign-in?next=...` and `/register?next=...`. Preserve a validated, same-origin relative destination through the Auth flow. Do not put credentials or private draft values in the URL.
3. Offer **Quay lại** (ghost). Closing the dialog, including Escape, leaves the page and scroll position intact and restores focus to the original action. A direct protected-route visit shows an accessible page shell and this prompt.
4. After successful authentication and authorization, return to the allowed destination. Present the attempted action again where applicable so the user can review and explicitly submit it. When no return destination exists or it is invalid, use the authorized home destination.
5. Render the dialog in the shared full-viewport overlay, lock background scrolling, move and trap focus inside, and restore focus on dismissal. Close navigation disclosures before opening the dialog. Backend permission checks remain required.

![Sign-in-required dialog preserves the protected-action context and offers three actions](../images/authentication/sign_in_required.png)

| System ID | Module ID | Use case | Actor | Vision coverage |
| :---: | :---: | --- | --- | --- |
| **UC-26** | `HOME-01` | Public Landing & Role-Based Entry | Visitor | Platform discovery, Trust Bar, dual Hero CTAs, and authentication gateway |
| **UC-01** | `AUTH-01` | Register | Visitor | Account creation and email OTP verification (Email-only) |
| **UC-02** | `AUTH-02` | Sign in | Returning user (Learner, Verified Tutor, Administrator), first-time Google user | Password and Google OAuth sign-in; Admin redirect to `/admin` |
| **UC-03** | `AUTH-03` | Sign out | Signed-in user (Learner, Verified Tutor, Administrator) | Session termination and cleanup |
| **UC-04** | `AUTH-04` | Recover password | Account owner with a password | Email-based password recovery and reset link (Email-only) |
| **UC-05** | `AUTH-05` | Switch active mode | Verified tutor | Learner and Tutor modes on one account |
| **UC-06** | `AUTH-06` | Manage account details | Signed-in user | Personal information, contact details, avatar, and Tutor payout bank account (`verified`/`suspended`) |

## UC-26 / HOME-01 · Public Landing & Role-Based Entry

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Visitor (Guest), authenticated Learner or Tutor.

**Description:** The Public Landing Page (`/`) serves as the introductory gateway and central orientation hub for TutorBridge. It presents the core value proposition with balanced Learner and Tutor CTAs, an integrated quick-search bar, and 2-tab live marketplace previews of verified tutors and open classes backed by real public APIs. Interacting with role actions either guides visitors into explicit authentication or triggers contextual sign-in protection.

**Preconditions:** The user navigates to the platform root URL (`/`).

### Basic flow

1. The visitor views the Public Landing Page within the shared 1,200 px container. The sticky Header displays the brand logo on the left, public area navigation in the center (**Trang chủ**, **Tìm gia sư**, **Bảng tin lớp**), and a single primary **Đăng nhập** button on the far right.
2. The visitor reviews the Hero Section presenting two balanced, role-specific action buttons:
   - Primary Blue: **Đăng yêu cầu học** (Learner action → `/requests/new`).
   - Secondary White: **Trở thành gia sư** (Tutor onboarding action → `/tutor/profile`).
3. Inside the Hero stage, the visitor can select quick-search filters (**Môn học**, **Cấp học**, **Khu vực**, **Hình thức**) and submit **Tìm kiếm** to jump directly into the filtered verified tutor directory (`/tutors?subject=...&grade=...&area=...&format=...`).
4. Immediately below the Hero, the visitor sees a compact horizontal gold-bordered **Trust Bar** (`>= 14 px`, non-interactive, responsive across `390 px` mobile and `200%` text zoom) summarizing the four core commitments from the [Vision Document](../requirements/vision_document.md#511-authentication--dual-role-switching): *(1) Xác minh danh tính & hồ sơ; (2) Bảo hiểm lớp học 30 ngày; (3) Một tài khoản, hai vai trò; (4) Trợ lý AI thông minh 24/7*.
5. Below the Trust Bar, the visitor switches between two live marketplace preview tabs (**Gia sư tiêu biểu** and **Lớp học đang tuyển**, `PREVIEW_LIMIT = 6`) backed directly by `/api/tutors` and `/api/classes` (with independent loading, empty, and retry states, no static demo fallback, no fake ratings, and no tutor pricing or price filtering per Vision §5.1.2–§5.1.3). Verified tutor cards use uniform brand top accent borders (`border-t-4 border-t-[var(--accent)]`), display an honest **Đã xác minh** pill, and link directly to `/tutors/[profile_id]`; open-class cards display per-session tuition (preserving legacy hourly units where applicable), four-week estimates, distinct recruitment status badges (*Đang tuyển gia sư* vs. *Tạm dừng tuyển*), and link directly to `/classes/[id]`.
6. To sign in directly, the visitor selects the **Đăng nhập** action on the sticky Header. The system retains the current location and navigates to `/sign-in` (`UC-02` / `AUTH-02`).
7. Upon successful authentication, the user is returned to the Landing Page. The Header automatically transitions to the authenticated state:
   - The far-right guest button is replaced with the dual-mode switcher **[ Người học | Gia sư ]** (for eligible tutors), the **In-App Notification Bell** (showing unread count and role-scoped alerts), and the **Tài khoản** dropdown menu displaying the user's name, avatar, and navigation links.

### Alternative flows

- **2a · Visitor clicks "Trở thành gia sư" on Hero.** The system intercepts the protected action using the shared `SignInRequired` modal (Section 9), preserving `next=/tutor/profile`. The user may choose **Đăng nhập** (AUTH-02), **Tạo tài khoản** (AUTH-01), or **Quay lại** (closing the modal and restoring focus).
- **2b · Visitor clicks "Đăng yêu cầu học" on Hero.** The system intercepts the protected action using the shared `SignInRequired` modal, preserving the tuition request destination (`next=/requests/new`). The user authenticates and resumes request creation without duplicate entry.
- **4a · Visitor interacts with Featured Tutor or open-class cards.** Verified tutor cards link directly to `/tutors/[profile_id]` without an in-app trial booking action or tutor pricing; open-class cards link directly to `/classes/[id]`, where any protected application action enforces authentication and Verified Tutor Mode authorization.
- **6a · User selects "Đăng xuất" from Account Menu.** The system executes AUTH-03, clears the session, and re-renders the Landing Page in the public guest state.

**Postconditions:** The user understands the platform offerings and initiates an authenticated session or protected role action with a preserved return path.

![Landing page visual reference](../images/authentication/home.png)

## UC-01 / AUTH-01 · Register

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Visitor, email delivery service.

**Description:** Create a password-based account by verifying control of the submitted email. Google registration is the first-time branch of AUTH-02.

**Preconditions:** The visitor is signed out and can access the email inbox.

### Basic flow

1. The visitor selects **Đăng nhập** in the shared Header and follows the **Tạo tài khoản** option in Auth content, selects that option in the sign-in-required dialog, or opens the registration route directly. The visitor enters email, password and password confirmation.
2. The system validates the fields, requests a verification email and shows the masked destination on the verification screen.
3. The visitor enters the email code and submits it.
4. The system verifies the code, activates one account and starts a session in Learner Mode.
5. The system returns to an allowed destination preserved by the sign-in-required interaction, or opens the signed-in home page (see HOME-01 for public/signed-in landing presentation). The shared Header now shows **Người học** and **Tài khoản**. The user can start tutor onboarding from the home page or account menu.

### Alternative flows

- **2a · Invalid email, weak password or mismatch.** Show field-level feedback and allow correction.
- **2b · Previously registered address.** Offer sign-in and recovery without confirming account existence publicly.
- **2c · Send fails.** Explain that the request did not complete and allow retry.
- **3a · Wrong code.** Keep the verification screen open and show an error beside the code.
- **3b · Expired code.** Offer to send a new code. The visitor can also return to change the email address.
- **3c · Resend.** Show progress, then confirm a successful resend. During cooldown show when retry is available.
- **4a · Verification or activation fails.** Explain that verification could not complete, and let the visitor retry. A retry must not create duplicate accounts.
- **5a · Return destination is invalid or unauthorized.** Discard the unsafe destination and open the authorized home page. Do not grant the permissions of the originally attempted action.

**Postconditions:** On success, the user is signed in as a Learner. On failure, the protected application remains inaccessible.

**Special requirements:** Verify ownership of the email before granting access. Enforce code expiry and resend limits (60-second cooldown timer). Preserve the safe return destination through email verification without storing a password in its URL. Show step and error labels at least 14 px and prevent duplicate submissions. Form inputs are validated on blur and submit via Zod schema (`registerSchema`). Passwords require at least 8 characters with matching confirmation, and both password inputs provide an accessible show/hide visibility toggle (`PasswordInput`) with consistent cross-browser behavior. The Google OAuth option sits in a stacked two-tier section below the submit action (`Hoặc` divider → full-width **Tiếp tục với Google** → centered sign-in link).

![Registration form and validation, steps 1 and 2a](../images/authentication/register.png)
![Email verification and code errors, steps 2 to 4](../images/authentication/verify.png)
![Existing-email guidance and send failure, steps 2b and 2c](../images/authentication/register_errors.png)

## UC-02 / AUTH-02 · Sign In

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân

**Actors:** Returning user (Learner, Verified Tutor, or Administrator), first-time Google user, Google as an external identity provider.

**Description:** Start a session with email and password or a Google account.

**Preconditions:** The visitor is signed out. Password sign-in requires a verified email account with a password.

### Basic flow

1. The user selects the single **Đăng nhập** action in the shared Header or the contextual sign-in-required dialog, or opens the route directly. The sign-in page retains an allowed return destination where provided. The user enters email and password.
2. The system submits and checks credentials and email verification.
3. The system starts a session, restores an authorized mode and opens the permitted return destination or the account's authorized default destination (home page `/` for Learners/Tutors, see HOME-01; or Admin Portal `/admin` for Administrators per branch 3c). The Header updates its area navigation and identity controls after session resolution.

### Alternative flows

- **1a · Forgot password.** The user opens AUTH-04.
- **2a · Invalid credentials.** Show a generic sign-in error and allow retry.
- **2b · Email not verified.** After validating credentials, guide the user back to email verification.
- **2c · Request unavailable.** Keep the email value and offer a retry.
- **1b · Continue with Google.** Open Google's consent flow. On success, sign in to the associated identity and restore an allowed return destination. For a new user, create one account in Learner Mode.
- **1c · Google cancelled or failed.** Return to Sign In with feedback and allow another attempt.
- **1d · Existing account needs confirmation.** Direct the user to verify ownership through an existing sign-in method before connecting identities. The identity-linking policy is a QH-03 design decision.
- **3a · Previously active Tutor Mode is no longer allowed.** Continue in Learner Mode and display the current mode.
- **3b · Unsafe or unauthorized return destination.** Open the account's authorized default destination (`/` for Learners/Tutors or `/admin` for Administrators). Reject external return URLs and keep private routes inaccessible until their permission checks succeed.
- **3c · Authenticated administrator (`«extend»` Redirect to Admin Portal).** When an account with `is_admin = true` signs in with email and password without an explicit `next` return path (or opens `/sign-in` or `/register` while already authenticated without `next`), the system routes directly to the dedicated Admin Portal (`/admin`). The Header renders Admin area navigation (**Xác minh gia sư**, **Chọn gia sư cho lớp**, **Giao dịch**, **Tranh chấp và hoàn phí**), omits the Learner/Tutor mode switcher, and provides **Quản trị** (`/admin`) in the account menu. Unauthenticated requests to `/admin` or `/admin/*` are redirected to `/` (`307`) by middleware. Signed-in non-admin accounts reach the page shell, where the client guard shows **Bạn không có quyền truy cập trang này** with a link to the home page and loads no Admin data.

**Postconditions:** On success, an authenticated session exists for one account. Failed attempts leave the visitor signed out.

**Special requirements:** Never request a Google password in TutorBridge. Keep password fields out of logs and feedback. The password field provides an accessible show/hide visibility toggle (`PasswordInput`, suppressing browser-native duplicate reveal controls) with the **Quên mật khẩu?** link placed directly beneath it, and the Google OAuth option sits in a stacked two-tier section below the submit button (`Hoặc` divider → full-width **Tiếp tục với Google** → centered registration link).

![Sign-in options and invalid credentials, steps 1 and 2a](../images/authentication/sign_in.png)
![Google handoff, cancellation and account confirmation, branches 1b to 1d](../images/authentication/google.png)
![Verification guidance and unavailable service, branches 2b and 2c](../images/authentication/sign_in_errors.png)

## UC-03 / AUTH-03 · Sign Out

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Signed-in user (Learner, Verified Tutor, or Administrator).

**Description:** End the current session and return to the public application.

**Preconditions:** The user has an active session.

### Basic flow

1. The user opens the far-right **Tài khoản** disclosure menu and selects its red **Đăng xuất** action.
2. The system requests session termination, clears session cookies and authenticated state, removes private in-memory drafts and selected files, revokes temporary avatar-preview URLs, closes private previews and ignores late responses from the previous session.
3. The system opens the public page with a signed-out confirmation.

### Alternative flows

- **2a · Unable to confirm sign-out.** Keep the status visible and offer retry if the session is still active.
- **2b · Session already expired.** Clear stale local state and continue to the public page.
- **3a · Protected page reopened.** Withhold private content and use the shared **Yêu cầu đăng nhập** interaction to offer sign-in, account creation and **Quay lại**.

**Postconditions:** After success or expiry, the former session no longer grants access through the current client.

![Sign-out action and retry state, steps 1 and 2a](../images/authentication/sign_out.png)
![Public page after sign-out and protected-page feedback, step 3 and branch 3a](../images/authentication/session.png)

## UC-04 / AUTH-04 · Recover Password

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

**Special requirements:** Reset links are single-use and expire. Public responses do not disclose whether a particular account exists. Both **Mật khẩu mới** and **Xác nhận mật khẩu mới** provide the shared accessible show/hide visibility toggle (`PasswordInput`) with consistent cross-browser behavior.

![Recovery request, generic confirmation and failed request, steps 1 to 2](../images/authentication/recovery.png)
![New password form, validation and expired link, steps 3 to 5](../images/authentication/reset.png)
![Password reset confirmation on Sign In, step 5](../images/authentication/reset_result.png)

## UC-05 / AUTH-05 · Switch Active Mode

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Verified tutor. A signed-in Learner without tutor approval may encounter restricted access.

**Description:** Switch between Learner Mode and Tutor Mode within the same account from the header.

**Preconditions:** An active session. Selecting Tutor Mode requires tutor approval.

### Basic flow

1. The user finds the **Người học / Gia sư** segmented pill immediately before **Tài khoản** in the shared Header, or within its compact menu.
2. The user selects the other mode. The selected button exposes `aria-pressed="true"` with a white surface, dark blue text and the shared subtle shadow.
3. The system checks live server authorization (`PATCH /api/account/role`, synchronizing verified `tutor_profiles` status onto `profiles.is_tutor` when needed so newly approved tutors are never blocked by stale client state), saves the active mode and updates the header and available navigation.
4. The system shows the authorized destination (redirecting cleanly to `/` when switching to Learner Mode from Tutor-exclusive workspace routes, or to `/classes` when switching to Tutor Mode from Learner-exclusive `/requests*` routes) and updates the role-specific area navigation. The account and its private profile remain the same.

### Alternative flows

- **2a · Tutor approval missing.** Keep **Người học** active and open an explanatory dialog only when attempting to enter Tutor Mode without server-verified tutor approval (never when switching back to **Người học**). State that the platform verification team must review the applicant's identity document (CCCD) and required group credentials (student card, degree, or teaching/employment confirmation) before teaching access is enabled. Provide the relevant **Hồ sơ và trạng thái xác minh** (`/verification-status`) destination for the recorded application state. Allow closing the dialog with focus restored to the role control.
- **3a · Session expired.** Withhold private controls and use the shared sign-in-required interaction with an allowed return destination (see session expired evidence in AUTH-03). The attempted switch does not take effect.
- **3b · Save fails.** Keep the previous mode, explain the failure and offer retry.
- **3c · Approval no longer valid.** Deny Tutor Mode and show Learner access.

**Postconditions:** On success the same account has an authorized active mode. The switch does not confer tutor approval or change the user's profile.

![Verified tutor mode selection and Tutor destination, steps 1 to 4](../images/authentication/mode.png)
![Pending approval and failed switch, branches 2a and 3b](../images/authentication/mode_errors.png)

## UC-06 / AUTH-06 · Manage Account Details & Payout Bank Account

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

**Actors:** Signed-in user.

**Description:** Review and update personal account details, contact information and avatar. Account contact information is separate from sign-in credentials and tutor verification documents.

**Preconditions:** The user is signed in and has an account.

### Basic flow

1. The user opens **Tài khoản → Thông tin tài khoản** (`/account/settings`). The read view shows a round avatar or fallback, display name, sign-in email (rendering **Chưa cập nhật** when email metadata is absent rather than a placeholder email), contact phone, applicable role labels such as **Người học**, **Gia sư đã duyệt** or **Quản trị viên**, and—for accounts with a `verified` or `suspended` Tutor profile—the **Tài khoản ngân hàng nhận hoàn phí / hoàn cọc** management panel (`tutor_payout_accounts` for Postpaid unlocking and pending deposit/insurance refunds).
2. The user selects Edit Details. In a form no wider than 720 px, the system shows the existing display name, contact phone and avatar. The user may select an image, drag or zoom the crop, review its preview and apply it before saving. The image crop changes only the local draft until saved.
3. The user selects **Lưu**. The control shows **Đang lưu…**, retains its size and prevents duplicate submission while the system validates the values, confirms account ownership and saves.
4. The account screen displays the updated values and a confirmation. For Tutor payout bank accounts, saving submits/updates the active `pending` record (`upsert_tutor_payout_account`) for Administrator review (`Bị từ chối` displays any saved rejection reason), and clicking **Gỡ tài khoản** opens a mandatory confirmation `<Dialog>` naming the bank and last four digits (`****1234`), warning of Postpaid deactivation, and defaulting focus to **Giữ lại** before calling `deactivate_tutor_payout_account`.

### Alternative flows

- **2a · User selects Hủy with unsaved changes.** Open **Bỏ thay đổi chưa lưu?** with **Tiếp tục chỉnh sửa** and **Bỏ thay đổi**. Keep editing preserves the draft. Discard restores the saved values and releases temporary file previews.
- **2b · Crop or replacement selection cancelled.** Keep the last valid draft avatar and safe form values. Closing a crop does not save the profile.
- **3a · Invalid value or avatar file.** Show a field-specific error and keep safe input. Enforce the PNG/JPEG upload limit of 10 MB (matching Supabase `avatars` bucket policy); reject unsupported, oversized or unreadable images before applying a crop.
- **3b · Storage or save request fails.** Keep the previous saved values and let the user retry.
- **3c · Session expired.** Withhold private information, clear session-scoped drafts and previews, and offer the shared sign-in-required interaction before editing resumes (see session expired evidence in AUTH-03).

**Postconditions:** On success only the user's own profile changes. Previously saved values remain intact after cancellation or failure.

**Special requirements:** Protect private contact details. Keep the sign-in email read-only in this personal-details flow. Show an avatar fallback for missing or failed images. Crop dialogs use the shared overlay and support keyboard zoom/move controls alongside dragging. Validate fields on blur and submit, retain safe values after validation errors and use a linked error summary for long forms. Avatar uploads accept PNG and JPEG up to 10 MB, offering client-side cropping before saving. When a response is lost after saving, check the recorded account state before offering another save. Format displayed dates and times according to the shared rules.

![Account settings and edit form, steps 1 to 2](../images/authentication/account.png)
![Avatar crop with zoom and keyboard-adjustable position controls, step 2](../images/authentication/avatar_crop.png)
![Invalid input, unsaved changes and failed save, branches 2a through 3b](../images/authentication/account_errors.png)
![Account after save, step 4](../images/authentication/account_saved.png)

## Review before PA5 baseline synchronization

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

- Reconciled with Subsystem 1 production implementation in `src/frontend/` and aligned with the updated [Shared UI/UX Guidelines](shared-ui-ux-guidelines.md).
- Synced `UC-26` (`HOME-01`) and `UC-01`–`UC-06` (`AUTH-01`–`AUTH-06`) with PA5 baseline behavior and `use_case_model.md`: restored single horizontal gold-bordered Trust Bar (4 PA4 commitments), `PREVIEW_LIMIT = 6`, shared Header **In-App Notification Bell** (`NotificationBell`), `tutor_payout_accounts` management + `<Dialog>` removal confirmation on `/account/settings` (for both `verified` and `suspended` tutors), `"Chưa cập nhật"` email fallback, `Administrator` actor and `/admin` redirect/guard on `UC-02`/`UC-03`, shared `PasswordInput` visibility toggles, stacked 2-tier Google OAuth layout, and 10 MB avatar upload limit.
- Removed all mock/demo privilege escalation code to enforce true role-based access control.
- Confirmed module destinations with teammate owners: `/admin`, `/applications`, `/bookings`, `/requests`, `/classes`, `/tutors`, `/tutors/schedule`, `/messages`, `/transactions`, `/tutor/profile`, `/verification-status`.
- Maintained validated relative return-destination contract (`/sign-in?next=...`, `/register?next=...`) preventing open redirects or auth loops.
- Verified visual fidelity and responsive behavior at 390, 768, 1,024 and 1,440 px with **Inter** typography (`next/font/google`) and shared design tokens (offline prototypes retain bundled `Bridge Sans`).
- Validated TypeScript types (`npx tsc --noEmit`), Vitest suites (`PasswordInput.test.tsx`, `HomePage.test.tsx`), and production build (`npm run build`) passing with zero errors.

## Current screen behavior
**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển, Nguyễn Trần Trọng Nhân

Sign-in describes email, password and Google access. Long account details and actions wrap on narrow screens. Session handling remains unchanged; `/admin/*` access feedback displays **Bạn không có quyền truy cập trang này** for signed-in non-admin accounts while still redirecting unauthenticated guests to `/` (`307`).
