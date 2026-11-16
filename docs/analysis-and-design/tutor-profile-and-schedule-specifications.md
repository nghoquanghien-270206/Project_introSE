# Tutor Profile & Schedule Use-Case Specifications
**Author:** Nguyễn Trần Trọng Nhân · **Reviewer:** Nguyễn Thúy Hiền  · **Editor:** Nguyễn Trần Trọng Nhân

## UC-07 / TUT-01 · Submit Tutor Application & Credentials

**Actors** Registered User applying to become a Tutor.

**Description** The applicant submits personal information and verification evidence for Administrator review. School students, university students, teachers, and other registered users may apply at any age. A rejected applicant can correct the application and submit it again.

**Preconditions** The applicant is signed in, owns the application, and can submit a new application or resubmit a rejected one.

**Basic flow**

1. The applicant opens **Đăng ký làm gia sư**. TutorBridge shows the application form, available saved information, and the latest rejection feedback when applicable.
2. The applicant fills in the required personal information and provides evidence through UC-07.1. The form requests supporting details and files according to the evidence type the applicant selects.
3. The applicant reviews the information and selects **Gửi hồ sơ xét duyệt**. TutorBridge displays **Đang gửi…**, checks the application and evidence, and saves them together with status **Pending**.
4. TutorBridge shows **Đã gửi hồ sơ · Chờ xét duyệt**. The applicant can open **Xem trạng thái xác minh** (UC-08).

**Alternative flows**

- **1a · Application already pending.** TutorBridge shows the current status and links to UC-08. A repeat submission returns the recorded result.
- **1b · Application already approved.** TutorBridge shows **Đã xác minh** and directs the user to their Tutor profile.
- **2a · Missing or invalid information or evidence.** TutorBridge preserves valid input, marks the affected fields, and lets the applicant correct the details, replace a file, or select another accepted evidence type.
- **2b · Applicant leaves with unsaved changes.** TutorBridge asks whether to continue editing or discard the changes. Confirming discard ends the flow.
- **3a · Save fails.** TutorBridge preserves the in-page draft and offers **Thử lại**. An incomplete application stays out of the review queue.
- **3b · Session expires or permission changes.** TutorBridge requests sign-in or displays an access message. The attempt ends without submitting the application.

**Postconditions**

- **Success** One complete application is recorded as **Pending** and available to authorized Administrators.
- **Failure** No new application enters the review queue. The last recorded application remains available.

**Special requirements** Only the applicant and authorized Administrators may access submitted credentials (NFR-10).

**Prototype screens**

![Personal information in the three-step application, basic flow step 1](../images/tutor-profile-and-schedule/uc07-personal-information.png)

![Review personal information and credentials before submission, basic flow step 3](../images/tutor-profile-and-schedule/uc07-review-application.png)

![Recorded application awaiting Administrator review, basic flow step 4](../images/tutor-profile-and-schedule/uc08-verification-pending.png)

![Error summary and field-level validation, alternative flow 2a](../images/tutor-profile-and-schedule/uc07-personal-validation.png)

![Confirm whether to continue editing or discard unsaved changes, alternative flow 2b](../images/tutor-profile-and-schedule/uc07-discard-changes.png)

![Submission failure preserves the application draft and offers retry, alternative flow 3a](../images/tutor-profile-and-schedule/uc07-submit-error.png)

### UC-07.1 · Provide Verification Evidence

**Actors** Registered User applying to become a Tutor.

**Description** This included use case lets the applicant provide evidence suitable for their background. Accepted evidence may include a teacher ID, details about current teaching activities, a school or university ID, a transcript, a degree, or other evidence accepted for Tutor verification.

**Preconditions** The applicant is completing their own application in UC-07. The form displays the accepted evidence types and the requirements for each type.

**Basic flow**

1. The applicant selects an accepted evidence type. TutorBridge displays the details or files required for that type.
2. The applicant enters the supporting details or attaches the required files. TutorBridge checks that the evidence is complete for the selected type and checks the format, size, and readability of any files.
3. TutorBridge displays the evidence type, entered details, and any attached filenames for review. The applicant returns to the application with the evidence ready to submit.
4. When the applicant submits UC-07, TutorBridge stores the evidence privately and links it to the submitted application for Administrator review.

**Alternative flows**

- **2a · Required details or files are missing or invalid.** TutorBridge marks the affected field and allows the applicant to correct the details or replace the file.
- **2b · Applicant changes the evidence type.** TutorBridge displays the requirements for the new type and retains the rest of the application. The applicant reviews the evidence for the new type before submitting.
- **3a · Applicant replaces or removes an attachment.** TutorBridge updates the evidence shown for review. If the applicant closes the picker without selecting a file, the current selection stays visible.
- **4a · Evidence cannot be saved or application access changes.** TutorBridge offers retry for a save failure, or requests sign-in or denies access for a session or permission issue. No partial submission enters the review queue.

**Postconditions**

- **Success** The selected evidence type, supporting details, and any attachments are associated with the submitted application.
- **Failure** Previously submitted evidence is preserved. An incomplete submission stays out of the review queue.

**Special requirements** Keep submitted details and files private. Identify attachments by filename and display errors next to the affected fields.

**Prototype screens**

![Evidence type, supporting details and selected attachment filename, basic flow steps 1 to 3](../images/tutor-profile-and-schedule/uc07-1-student-evidence.png)

![Applicant previews a previously submitted credential, basic flow step 3](../images/tutor-profile-and-schedule/uc07-1-owner-credential-preview.png)

![Requirements change when the applicant selects teaching activity evidence, alternative flow 2b](../images/tutor-profile-and-schedule/uc07-1-teaching-evidence.png)

![Missing supporting details and attachment are identified beside their fields, alternative flow 2a](../images/tutor-profile-and-schedule/uc07-1-evidence-validation.png)

## UC-08 / TUT-02 · Track Verification Status

**Actors** Registered User who owns the application, including an approved Tutor.

**Description** The owner checks the current verification status and available next action.

**Preconditions** The user is signed in and opens their own verification status from the account area or application receipt.

**Basic flow**

1. The owner opens **Trạng thái xác minh**. TutorBridge shows a loading state while retrieving the latest application and decision.
2. TutorBridge displays **Chờ xét duyệt** for a submitted application awaiting a decision and identifies the Administrator as the next actor.

**Alternative flows**

- **1a · Retrieval fails.** TutorBridge shows an error and **Thử lại**.
- **1b · Session expires or the requested application belongs to another user.** TutorBridge requires sign-in or denies access before displaying any details.
- **2a · No application has been submitted.** TutorBridge shows **Chưa gửi hồ sơ** and links to UC-07.
- **2b · Application approved.** TutorBridge shows **Đã xác minh** and offers access to Tutor Mode.
- **2c · Application rejected.** TutorBridge shows **Bị từ chối**, displays the recorded applicant-facing feedback, and offers correction and resubmission through UC-07.

**Postconditions** The owner sees the recorded status and an available next action, or receives a retry or access message. Opening the page records no decision.

**Special requirements** Convey status in text. Display **Chờ xét duyệt** only after confirming that an application is recorded as pending.

**Prototype screens**

![Loading verification information, basic flow step 1](../images/tutor-profile-and-schedule/uc08-verification-loading.png)

![Pending application identifies the Administrator as the next actor, basic flow step 2](../images/tutor-profile-and-schedule/uc08-verification-pending.png)

![No application submitted and an action to register, alternative flow 2a](../images/tutor-profile-and-schedule/uc08-verification-none.png)

![Approved application offers access to Tutor Mode, alternative flow 2b](../images/tutor-profile-and-schedule/uc08-verification-approved.png)

![Rejected application shows recorded feedback and the correction action, alternative flow 2c](../images/tutor-profile-and-schedule/uc08-verification-rejected.png)

![Verification retrieval failure offers retry, alternative flow 1a](../images/tutor-profile-and-schedule/uc08-verification-load-error.png)

![Expired session requires sign-in before displaying protected records, alternative flow 1b](../images/tutor-profile-and-schedule/shared-session-expired.png)

## UC-09 / TUT-03 · Review & Audit Tutor Credentials

**Actors** Authorized Administrator. The Tutor Applicant receives the result.

**Description** An Administrator verifies a Tutor Applicant by reviewing the submitted application and credentials in the Admin Portal. A recorded approval grants Verified Tutor status.

**Preconditions** The Administrator is signed in with a system-provisioned Administrator account and has permission to verify tutors. A pending application exists for the basic flow.

**Basic flow**

1. The Administrator selects **Quản trị Admin** in the header switch to open `/admin`, then selects **Xác minh gia sư**. TutorBridge verifies the session and permissions before displaying pending applications.
2. The Administrator opens an application and reviews its details and evidence against the requirements for the selected evidence type.
3. The Administrator selects **Phê duyệt**. TutorBridge rechecks permission and application status, records the approval, reviewer, and decision time, grants the applicant **Verified Tutor** status, and enables Tutor Mode.
4. TutorBridge shows the saved decision. The applicant can see it through UC-08 and receives a decision notification.

**Alternative flows**

- **1a · Queue empty.** TutorBridge shows **Không có hồ sơ chờ duyệt**.
- **1b · No valid session.** When a user opens `/admin` or a verification page directly without a valid session, TutorBridge prompts the user to sign in. The same response applies if the session expires during review.
- **1c · Insufficient permissions.** When a signed-in user lacks access to the Admin Portal or the verification page, TutorBridge shows **Bạn không có quyền truy cập trang này** and offers a link to an accessible page. Restricted records and actions remain hidden. If verification permission is lost during review, TutorBridge denies the action.
- **2a · A credential cannot load.** TutorBridge shows the affected document and offers **Thử lại**. The application remains pending.
- **3a · Administrator chooses to reject.** Follow UC-09.1 after the credential review in step 2.
- **3b · Another Administrator already recorded a decision.** TutorBridge shows the current decision and prevents a duplicate write.
- **3c · Saving fails.** TutorBridge shows an error and allows retry while the application is eligible for review.
- **4a · Notification delayed or failed.** The recorded result remains available to the applicant in UC-08.

**Postconditions**

- **Success** The decision and audit details are recorded. Approval grants Verified Tutor status and enables Tutor Mode. Rejection makes feedback available in UC-08.
- **Failure** The failed review attempt records no new decision. TutorBridge retains the most recent valid application state.

**Special requirements**

- The Admin Portal is available at `/admin`. Administrator accounts are provisioned by the system. Public registration creates accounts without the Administrator role.
- Signed-in Administrators see **Trang chủ** and **Quản trị Admin** in the header. The switch marks the active view. **Trang chủ** opens the public-facing home page and **Quản trị Admin** opens `/admin`. Switching views preserves the account role and permissions.
- A route guard checks access to the Admin Portal and its subroutes. Server-side role-based access control (RBAC) checks access to Admin review records and credentials (NFR-10) and permission to approve or reject an application.
- Verified Tutor status and Tutor Mode eligibility must reflect the same recorded verification decision.

**Prototype screens**

![Admin verification queue with filters and plain-text application status, basic flow step 1](../images/tutor-profile-and-schedule/uc09-verification-queue.png)

![Application details and private verification evidence, basic flow step 2](../images/tutor-profile-and-schedule/uc09-application-detail.png)

![Administrator previews the submitted sample credential, basic flow step 2](../images/tutor-profile-and-schedule/uc09-credential-preview.png)

![Approval confirmation explains Verified Tutor status and Tutor Mode access, basic flow step 3](../images/tutor-profile-and-schedule/uc09-approve-confirmation.png)

![Saved approval identifies the reviewer and decision time, basic flow step 4](../images/tutor-profile-and-schedule/uc09-approved-decision.png)

![Empty verification queue, alternative flow 1a](../images/tutor-profile-and-schedule/uc09-empty-queue.png)

![Insufficient permission hides restricted records and actions, alternative flow 1c](../images/tutor-profile-and-schedule/shared-access-denied.png)

![Affected credential cannot load and offers retry, alternative flow 2a](../images/tutor-profile-and-schedule/uc09-credential-load-error.png)

![Current decision is shown after another Administrator completes the review, alternative flow 3b](../images/tutor-profile-and-schedule/uc09-decision-conflict.png)

### UC-09.1 · Reject with Feedback

**Actors** Authorized Administrator. The Tutor Applicant receives the rejection feedback.

**Description** This extension of UC-09 records a rejection with a reason the applicant can use to correct the application.

**Preconditions** The Administrator meets UC-09 access requirements, has reviewed a pending application, and selects **Từ chối**.

**Basic flow**

1. TutorBridge opens a rejection form with a required **Phản hồi cho gia sư** field.
2. The Administrator enters feedback and submits the decision. TutorBridge rechecks permission and application status, then records **Rejected**, the feedback, reviewer, and decision time.
3. TutorBridge shows the saved rejection and makes the feedback and resubmission action available in UC-08.

**Alternative flows**

- **1a · Administrator cancels.** TutorBridge closes the form and returns to the pending application.
- **2a · Feedback is blank.** TutorBridge displays an inline error and keeps the form open for correction.
- **2b · Permission changes, the decision is stale, or saving fails.** The access, conflict, or retry response from UC-09 applies. TutorBridge records no additional decision.
- **3a · Notification delayed or failed.** The applicant can still read the recorded feedback in UC-08.

**Postconditions**

- **Success** The application is rejected and the applicant can correct and resubmit it through UC-07.
- **Failure** TutorBridge preserves the latest recorded decision state.

**Special requirements** Store the feedback with the decision and display the applicant-facing reason in the owner's verification status.

**Prototype screens**

![Rejection form requires applicant-facing feedback, basic flow steps 1 and 2](../images/tutor-profile-and-schedule/uc09-1-rejection-form.png)

![Blank rejection feedback produces an inline error, alternative flow 2a](../images/tutor-profile-and-schedule/uc09-1-feedback-validation.png)

![Recorded rejection feedback is available to the applicant with a resubmission action, basic flow step 3](../images/tutor-profile-and-schedule/uc08-verification-rejected.png)

## UC-10 / TUT-04 · Manage Tutor Teaching Profile

**Actors** Verified Tutor.

**Description** The Tutor views and updates their teaching profile, including subjects, levels, formats, teaching areas, hourly rates, and experience.

**Preconditions** The Tutor is signed in, in Tutor Mode, and authorized to edit their own teaching profile.

**Basic flow**

1. The Tutor opens **Hồ sơ gia sư**. TutorBridge displays the saved teaching profile and available actions.
2. The Tutor selects **Chỉnh sửa hồ sơ**. TutorBridge opens the editor with the current values.
3. The Tutor updates the editable values and selects **Lưu hồ sơ**. TutorBridge checks ownership and validates and saves the changes.
4. TutorBridge shows the updated profile and the confirmation **Đã lưu hồ sơ**.

**Alternative flows**

- **1a · The profile cannot be loaded.** TutorBridge shows the error and offers **Thử lại**.
- **1b · Session expires, or the account loses edit permission.** TutorBridge requests sign-in or denies access. The current save attempt ends.
- **2a · Tutor changes their avatar.** TutorBridge opens the shared account-avatar flow (UC-06) and returns to the teaching-profile editor with current inputs.
- **3a · A value is missing, invalid, or restricted.** TutorBridge shows a reason below the affected field and retains valid edits.
- **3b · Tutor leaves with unsaved edits.** TutorBridge offers **Tiếp tục chỉnh sửa** or **Bỏ thay đổi**. Confirming discard returns to the saved profile.
- **3c · Save fails.** TutorBridge preserves the editor input, reports the failure, and offers **Thử lại**.

**Postconditions**

- **Success** The Tutor can reopen the updated teaching profile. Public profile views expose fields approved for display.
- **Failure** The previously saved profile remains available.

**Special requirements** Teaching profile changes follow the verification and publication rules for the fields being edited. Credentials use the private upload flow. Show hourly rates in Vietnamese đồng, for example `200.000 ₫/giờ`.

**Prototype screens**

![Saved teaching profile with verified status and hourly rate, basic flow step 1](../images/tutor-profile-and-schedule/uc10-teaching-profile.png)

![Edit subjects, levels, formats and teaching areas, basic flow step 2](../images/tutor-profile-and-schedule/uc10-edit-teaching-details.png)

![Edit hourly rate, introduction and teaching experience, basic flow step 3](../images/tutor-profile-and-schedule/uc10-edit-rate-experience.png)

![Updated teaching profile and saved confirmation, basic flow step 4](../images/tutor-profile-and-schedule/uc10-profile-saved.png)

![Shared account-avatar dialog returns to the profile editor, alternative flow 2a](../images/tutor-profile-and-schedule/uc10-avatar-dialog.png)

![Invalid hourly rate is identified while other edits are retained, alternative flow 3a](../images/tutor-profile-and-schedule/uc10-profile-validation.png)

![Confirm whether to continue editing or discard profile changes, alternative flow 3b](../images/tutor-profile-and-schedule/uc10-discard-profile-changes.png)

![Profile save failure preserves input and offers retry, alternative flow 3c](../images/tutor-profile-and-schedule/uc10-profile-save-error.png)

## UC-11 / TUT-05 · View Trial Calendar & Propose Trial Time

**Actors** Verified Tutor. The Learner publishes availability (UC-15), accepts the Tutor's application (UC-16), and confirms the proposed trial time (UC-17).

**Description** A Tutor views trial appointments and proposals. After the Learner accepts the Tutor's application in TutorBridge, the Tutor can propose a trial time from the Learner's published availability.

**Preconditions** The Tutor is signed in and in Tutor Mode. To propose a trial time, the Learner must have published availability with the class request (UC-15), and the Tutor's application for that request must be `Accepted` after the Learner approves it in TutorBridge (UC-16).

**Basic flow**

1. The Tutor opens **Lịch học**. TutorBridge shows the Tutor's trial appointments and pending proposals with their date, time, and status.
2. The Tutor opens an accepted application from **Ứng tuyển của tôi**. TutorBridge shows the Learner's current availability for that class request.
3. The Tutor selects a future date, start time, and end time within one Learner window, then selects **Đề xuất lịch học thử**. TutorBridge checks the Tutor's access, the application's `Accepted` status, the latest Learner availability, and trial calendar conflicts.
4. TutorBridge saves the proposal as **Chờ người học xác nhận** and notifies the Learner.
5. The Learner opens the proposal and confirms the proposed time through UC-17. TutorBridge rechecks ownership, application eligibility, proposal validity, and time conflicts before displaying **Đã xác nhận** in both calendars.

**Alternative flows**

- **1a · Calendar empty or unavailable.** TutorBridge shows an empty calendar with a link to **Ứng tuyển của tôi**, or a load error and **Thử lại**.
- **2a · Application awaiting acceptance or no longer eligible.** TutorBridge shows the current application status and makes the proposal action available only for an eligible accepted application.
- **2b · No usable Learner window.** TutorBridge explains that no current Learner window is available and returns the Tutor to the application or calendar.
- **3a · Time is outside a window, stale, past, or conflicting.** TutorBridge explains the problem and reloads available windows before the Tutor selects another time.
- **3b · Tutor exits or saving fails.** Exiting returns to the application. A failed save offers retry and repeated submissions cannot create duplicate proposals.
- **4a · Notification delayed or failed.** The saved proposal remains available from the Learner's calendar.
- **5a · Learner requests a different time.** TutorBridge shows **Yêu cầu đổi giờ**. The Tutor can send a replacement proposal from the latest windows, which the Learner can confirm.
- **5b · Learner opens a revised, invalid, canceled, or conflicting proposal.** TutorBridge shows the current state and available actions. Acceptance requires a valid pending proposal.
- **5c · An authorized participant cancels.** TutorBridge shows a confirmation with the appointment date and time. **Giữ lịch** closes the dialog. Confirming **Hủy lịch học thử** records **Đã hủy** in both calendars.
- **5d · Confirmation or cancellation cannot be saved.** TutorBridge preserves the last recorded state and offers retry or shows the updated permissions or status.

**Postconditions**

- **Success** A saved proposal awaits the Learner's confirmation. One confirmed trial appointment appears in both calendars only after the Learner confirms the proposed time.
- **Failure** A failed or stale action creates no additional appointment. The calendar shows the latest recorded state.

**Special requirements**

- Only the Learner publishes and updates availability for the class request. The Tutor selects an interval within one current Learner window.
- The TutorBridge calendar covers trial lessons. The Tutor and Learner arrange regular teaching schedules outside TutorBridge.
- Display exact times in `Asia/Ho_Chi_Minh` (UTC+7). Apply contact visibility rules (NFR-11) and distinguish pending, confirmed, and canceled trial status in text.

**Prototype screens**

![Weekly trial calendar with exact times and plain-text appointment statuses, basic flow step 1](../images/tutor-profile-and-schedule/uc11-trial-calendar.png)

![Trial appointments and proposals in list view, basic flow step 1](../images/tutor-profile-and-schedule/uc11-trial-list.png)

![Accepted applications offer the trial proposal action, basic flow step 2](../images/tutor-profile-and-schedule/uc11-accepted-applications.png)

![Tutor chooses an interval within Learner-published availability, basic flow step 3](../images/tutor-profile-and-schedule/uc11-propose-trial.png)

![Saved proposal awaits Learner confirmation, basic flow step 4](../images/tutor-profile-and-schedule/uc11-proposal-pending.png)

![Learner reviews the proposed date and time before confirming, basic flow step 5](../images/tutor-profile-and-schedule/uc11-learner-confirmation.png)

![Confirmed trial appointment after Learner acceptance, basic flow step 5](../images/tutor-profile-and-schedule/uc11-trial-confirmed.png)

![Empty calendar links to Tutor applications, alternative flow 1a](../images/tutor-profile-and-schedule/uc11-empty-calendar.png)

![Accepted application has no usable Learner availability window, alternative flow 2b](../images/tutor-profile-and-schedule/uc11-no-availability.png)

![Interval outside the Learner window produces a field-level error, alternative flow 3a](../images/tutor-profile-and-schedule/uc11-invalid-trial-time.png)

![Learner requests another time and Tutor can propose a replacement, alternative flow 5a](../images/tutor-profile-and-schedule/uc11-change-time-request.png)

![Cancellation confirmation includes the appointment date and time and initially focuses Keep appointment, alternative flow 5c](../images/tutor-profile-and-schedule/uc11-cancel-confirmation.png)

![Saved cancellation updates the trial appointment status, alternative flow 5c](../images/tutor-profile-and-schedule/uc11-trial-cancelled.png)
