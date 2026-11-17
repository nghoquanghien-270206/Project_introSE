# Tutor Profile & Schedule Use-Case Specifications
**Author:** Nguyễn Trần Trọng Nhân · **Reviewer:** Nguyễn Thúy Hiền  · **Editor:** Nguyễn Trần Trọng Nhân

## UC-07 / TUT-01 · Submit Tutor Application & Credentials

**Actors** Registered User applying to become a Tutor.

**Description** The applicant submits personal information and verification evidence for Administrator review. Applicants must be at least 15. High-school applicants must be in grades 10–12 with a latest-term subject score of at least 8.0/10 or a subject award. University students may apply from year 1. Teachers and other professionals must be at least 18. Other professionals need relevant qualifications and teaching experience. A rejected applicant can correct the application and submit it again.

**Preconditions** The applicant is signed in, owns the application, and can submit a new application, resubmit a rejected one, or submit an update to an approved profile.

**Basic flow**

1. The applicant opens **Đăng ký làm gia sư**. TutorBridge shows the application form, available saved information, and the latest rejection feedback when applicable.
2. The applicant fills in the required personal information and provides evidence through UC-07.1. The form requests supporting details and files according to the evidence type the applicant selects.
3. The applicant reviews the information and selects **Gửi hồ sơ xét duyệt**. TutorBridge displays **Đang gửi…**, checks the application and evidence, and saves them together with status **Pending**.
4. TutorBridge shows **Đã gửi hồ sơ · Chờ xét duyệt**. The applicant can open **Xem trạng thái xác minh** (UC-08).

**Alternative flows**

- **1a · Application already pending.** TutorBridge shows the current status and links to UC-08. A repeat submission returns the recorded result.
- **1b · Application already approved.** TutorBridge shows **Đã xác minh** and directs the user to their Tutor profile. The credential-update action opens a prefilled revision under the same account.
- **2a · Missing or invalid information or evidence.** TutorBridge preserves valid input, marks the affected fields, and lets the applicant correct the details, replace a file, or select another accepted evidence type.
- **2b · Applicant leaves with unsaved changes.** TutorBridge asks whether to continue editing or discard the changes. Confirming discard ends the flow.
- **3a · Save fails.** TutorBridge preserves the in-page draft and offers **Thử lại**. An incomplete application stays out of the review queue.
- **3b · Session expires or permission changes.** TutorBridge requests sign-in or displays an access message. The attempt ends without submitting the application.

**Postconditions**

- **Success** One complete application or update revision is recorded as **Pending** and available to authorized Administrators. An existing approved verification is tracked separately during update review.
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

**Evidence requirements**

| Evidence | Required information | Required files |
|---|---|---|
| Student card | School/university and grade/year | Readable card or enrollment confirmation |
| High-school applicant | Current grade 10–12 and intended subject | Enrollment evidence and transcript meeting 8.0/10 or subject award |
| Teacher card | Employer and subject | Teacher card or employment confirmation |
| Degree / transcript | Issuer and qualification | Degree, certificate or transcript |
| Teaching experience | Location, activities and start/end month/year or ongoing status | Confirmation, contract or equivalent supporting record |
| Other professional | Qualification and teaching experience | Qualification and experience evidence |

Accepted files are PDF, PNG and JPG/JPEG, at most 5 MB each. Empty, unreadable, unsupported and oversized files produce inline errors. Requirements are checked again when the evidence type changes.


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
3. For revisions, the Administrator compares the proposed fields and credentials against the approved profile. The Administrator selects **Phê duyệt**. TutorBridge rechecks permission and application status, records the approval, reviewer, and decision time, grants the applicant **Verified Tutor** status, and enables Tutor Mode.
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
3. The Tutor updates the editable values and selects **Lưu hồ sơ**. TutorBridge checks ownership and validates the changes. Rate, format and area updates publish on save. Changes to subjects, levels or experience create a revision for Administrator review.
4. TutorBridge shows **Đã lưu hồ sơ** for immediate updates, or confirms the pending revision and continues showing the approved public profile. UC-09 approval publishes a reviewed revision.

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

**Special requirements**

- Valid hourly-rate, teaching-format and area changes publish on save.
- Subject, level and experience changes require Administrator review. The last approved profile is public until the revision is approved.
- Credential replacement starts an update application through UC-07 and UC-07.1, reviewed through UC-09. UC-08 displays current verification and update status separately.
- Existing valid Verified Tutor eligibility continues during update review. Rejecting an update preserves the approved decision and records feedback. Approval publishes the reviewed revision.
- A tutor seeking lessons switches the same account to Learner Mode through AUTH-05. Learning actions require Learner Mode. Teaching actions require Tutor Mode and verification.
- Show hourly rates in Vietnamese đồng, for example `200.000 ₫/giờ`.

**Prototype screens**

![Saved teaching profile with verified status and hourly rate, basic flow step 1](../images/tutor-profile-and-schedule/uc10-teaching-profile.png)

![Edit subjects, levels, formats and teaching areas, basic flow step 2](../images/tutor-profile-and-schedule/uc10-edit-teaching-details.png)

![Edit hourly rate, introduction and teaching experience, basic flow step 3](../images/tutor-profile-and-schedule/uc10-edit-rate-experience.png)

![Updated teaching profile and saved confirmation, basic flow step 4](../images/tutor-profile-and-schedule/uc10-profile-saved.png)

![Shared account-avatar dialog returns to the profile editor, alternative flow 2a](../images/tutor-profile-and-schedule/uc10-avatar-dialog.png)

![Invalid hourly rate is identified while other edits are retained, alternative flow 3a](../images/tutor-profile-and-schedule/uc10-profile-validation.png)

![Confirm whether to continue editing or discard profile changes, alternative flow 3b](../images/tutor-profile-and-schedule/uc10-discard-profile-changes.png)

![Profile save failure preserves input and offers retry, alternative flow 3c](../images/tutor-profile-and-schedule/uc10-profile-save-error.png)

![Administrator compares proposed profile changes with the approved version](../images/tutor-profile-and-schedule/uc10-update-admin-review.png)

## UC-11 / TUT-05 · View Trial Calendar & Learner Availability

**Actors** Verified Tutor in Tutor Mode.

**Description** View recorded trial appointments and open availability published by the Learner through UC-14 / UC-REQ-02. Tutor applications originate from UC-15.

**Preconditions** Signed in, verified and in Tutor Mode. Scheduling requires an application selected by the Learner for trial arrangement and a current published availability window.

**Basic flow**

1. Open **Lịch học** to view appointments and proposals with recorded dates, times and statuses.
2. Open **Ứng tuyển của tôi** and select an application chosen for trial arrangement.
3. TutorBridge displays current Learner windows from UC-14 / UC-REQ-02.
4. Continue to UC-17 to arrange the trial. UC-17 owns proposal submission, confirmation, changes and cancellation.

**Alternative flows**

- **1a · Empty calendar or load failure.** Link to applications or offer retry.
- **2a · Application not selected or no longer eligible.** Display the current state and next action.
- **3a · No usable availability.** Explain that the Learner must publish a current window and provide a return action.
- **4a · Session or permission changes.** Require sign-in or deny access before displaying private records.

**Postconditions** The Tutor sees the recorded calendar and Learner windows or continues to UC-17.

**Special requirements**

- Selection for trial arrangement precedes official class assignment. The prototype uses provisional code selected_for_trial. Its mapping to Vo's pending, trial_scheduled and assigned contract needs team agreement.
- UC-11 reads calendar states. UC-17 owns proposal submission, Learner confirmation, rescheduling and cancellation, with concurrency checks and notifications.
- Only Learners publish availability under UC-14 / UC-REQ-02. UC-15 covers Tutor browsing and application.
- A tutor seeking lessons switches the same account to Learner Mode through AUTH-05. Calendar data and actions are scoped to that participant role.
- Display Asia/Ho_Chi_Minh (UTC+7) times and apply NFR-11. Regular teaching schedules are arranged outside TutorBridge.

**Prototype screens**

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-trial-calendar.png)

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-trial-list.png)

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-accepted-applications.png)

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-empty-calendar.png)

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-no-availability.png)

![UC-11 opens published Learner windows before the UC-17 handoff](../images/tutor-profile-and-schedule/uc11-learner-availability.png)

![Same tutor account switches to Learner Mode to study](../images/tutor-profile-and-schedule/uc11-study-mode.png)

**Related UC-17 prototype handoff**

These integration screens illustrate scheduling owned by the shared UC-17 specification.

![UC-17 scheduling interaction](../images/tutor-profile-and-schedule/uc17-propose-trial.png)

![UC-17 scheduling interaction](../images/tutor-profile-and-schedule/uc17-proposal-pending.png)

![UC-17 scheduling interaction](../images/tutor-profile-and-schedule/uc17-learner-confirmation.png)

![UC-17 scheduling interaction](../images/tutor-profile-and-schedule/uc17-trial-confirmed.png)

![UC-17 scheduling interaction](../images/tutor-profile-and-schedule/uc17-invalid-trial-time.png)

![UC-17 scheduling interaction](../images/tutor-profile-and-schedule/uc17-change-time-request.png)

![UC-17 scheduling interaction](../images/tutor-profile-and-schedule/uc17-cancel-confirmation.png)

![UC-17 scheduling interaction](../images/tutor-profile-and-schedule/uc17-trial-cancelled.png)
