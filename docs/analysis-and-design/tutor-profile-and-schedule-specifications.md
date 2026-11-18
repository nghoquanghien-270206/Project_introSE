# Tutor Profile & Schedule Use-Case Specifications
**Author:** Nguyễn Trần Trọng Nhân · **Reviewer:** Nguyễn Thúy Hiền, Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển  · **Editor:** Nguyễn Trần Trọng Nhân

## UC-07 / TUT-01 · Submit Tutor Application & Credentials

**Actors** Registered User applying to become a Tutor.

**Description** The applicant submits personal information and the documents required for their applicant group. An Administrator evaluates the supplied identity, academic and professional evidence before deciding whether to verify the Tutor. A rejected applicant can correct the application and submit it again.

**Preconditions** The applicant is signed in, owns the application, and can submit a new application, resubmit a rejected one, or submit an update to an approved profile.

**Basic flow**

1. The applicant opens **Đăng ký làm gia sư**. TutorBridge shows the application form, available saved information, and the latest rejection feedback when applicable.
2. The applicant fills in personal information, selects an applicant group, and provides the corresponding required documents through UC-07.1. The form separates personal information, evidence, and final review into successive steps.
3. The applicant reviews the information and selects **Gửi hồ sơ xét duyệt**. TutorBridge displays **Đang gửi…**, checks the application and evidence, and saves them together with status **Pending**.
4. TutorBridge shows **Đã gửi hồ sơ · Chờ xét duyệt**. The applicant can open **Xem trạng thái xác minh** (UC-08).

**Alternative flows**

- **1a · Application already pending.** TutorBridge shows the current status and links to UC-08. A repeat submission returns the recorded result.
- **1b · Application already approved.** TutorBridge shows **Đã xác minh** and directs the user to their Tutor profile. The credential-update action opens a prefilled revision under the same account.
- **2a · Missing or invalid information or evidence.** TutorBridge preserves valid input, marks the affected fields, and lets the applicant correct the details, replace a file, or correct their applicant group.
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

**Description** This included use case collects mandatory identity documents and supporting academic or professional documents for the selected applicant group. Both sides of the citizen identity card (CCCD) are mandatory for every applicant. The Administrator evaluates the supplied documents; the form does not impose age, school-year or GPA/subject-score eligibility thresholds.

**Preconditions** The applicant is completing their own application in UC-07. The applicant has selected a group in UC-07. The form displays its required document categories and links to the system submission regulations.

**Basic flow**

1. TutorBridge displays the required document categories for the selected applicant group, including separate upload fields for CCCD front and back. A document type cannot be selected to bypass another required category.
2. The applicant enters the supporting details or attaches the required files. TutorBridge checks that the evidence is complete for every required category in the selected group and checks the format, size, and readability of any files.
3. TutorBridge displays the applicant group, entered details, document categories, and attached filenames for review. The applicant returns to the application with the evidence ready to submit.
4. When the applicant submits UC-07, TutorBridge stores the evidence privately and links it to the submitted application for Administrator review.

**Alternative flows**

- **2a · Required details or files are missing or invalid.** TutorBridge marks the affected field and allows the applicant to correct the details or replace the file.
- **2b · Applicant changes the group.** TutorBridge displays the new group’s requirements and retains personal information and common identity documents. Only documents applicable to the current group are submitted. Any missing required category blocks progression. Declaring teaching experience also makes its details and supporting file mandatory.
- **3a · Applicant replaces or removes an attachment.** TutorBridge updates the evidence shown for review. If the applicant closes the picker without selecting a file, the current selection stays visible.
- **4a · Evidence cannot be saved or application access changes.** TutorBridge offers retry for a save failure, or requests sign-in or denies access for a session or permission issue. No partial submission enters the review queue.

**Postconditions**

- **Success** The selected applicant group, supporting details, and categorized attachments are associated with the submitted application.
- **Failure** Previously submitted evidence is preserved. An incomplete submission stays out of the review queue.

**Special requirements** Keep submitted details and files private. Identify attachments by filename and display errors next to the affected fields.

**Evidence requirements**

| Applicant group | Required information | Required files |
|---|---|---|
| All applicants | Full name, phone, email, applicant group, related institution and academic/professional description | CCCD front **and** CCCD back, uploaded into separate categories |
| School / university students | Current school or university and relevant academic details | Student card **or** enrollment confirmation; **and** transcript **or** related academic material |
| Teachers / working professionals / other applicants | Related institution or place of activity and professional details | Degree, certificate **or** employment confirmation |
| Professional-group applicant declaring teaching experience | Teaching place and period (month/year to month/year, or ongoing) | Additional experience confirmation, contract or equivalent supporting document |

“Or” indicates alternatives within one category; “and” indicates separate mandatory categories. Student-card evidence alone is insufficient for the student group. Teaching experience is optional to declare; once declared, both its details and supporting file are required.

Accepted files are PDF, PNG and JPG/JPEG, at most **10 MB per file** (10 × 1024 × 1024 bytes). Empty, unreadable, unsupported and oversized files produce errors next to the affected category. Required categories are checked again when the applicant group or experience declaration changes, and at submission. Selecting a replacement file does not remove the existing attachment until the replacement passes validation.

Applicants can open [Quy định nộp hồ sơ gia sư của hệ thống (PDF)](tutor-verification-guidelines.pdf). This system document explains required documents, file requirements, private access, review, correction and update rules; its A4 page count follows the content length.

**Prototype screens**

![Student-group requirements, both CCCD sides and categorized attachments, basic flow steps 1 to 3](../images/tutor-profile-and-schedule/uc07-1-student-evidence.png)

![Applicant previews a previously submitted credential, basic flow step 3](../images/tutor-profile-and-schedule/uc07-1-owner-credential-preview.png)

![Professional-group requirements and conditional teaching-experience evidence, alternative flow 2b](../images/tutor-profile-and-schedule/uc07-1-teaching-evidence.png)

![Missing supporting details and attachment are identified beside their fields, alternative flow 2a](../images/tutor-profile-and-schedule/uc07-1-evidence-validation.png)

## UC-08 / TUT-02 · Track Verification Status

**Actors** Registered User who owns the application, including an approved Tutor.

**Description** The owner checks current verification separately from the status of a submitted update revision, consistent with UC-10. Pending or rejected updates preserve the last approved verification and published profile.

**Preconditions** The user is signed in and opens their own verification status from the account area or application receipt.

**Basic flow**

1. The owner opens **Trạng thái xác minh**. TutorBridge shows a loading state while retrieving the latest application and decision.
2. For an initial application, TutorBridge displays **Chờ xét duyệt** and identifies the Administrator as the next actor. For an update, it displays separate **Xác minh hiện tại** and **Yêu cầu cập nhật** sections. The first shows the effective approved verification and its audit details; the second shows the revision status, submission/decision time and any feedback.

**Alternative flows**

- **1a · Retrieval fails.** TutorBridge shows an error and **Thử lại**.
- **1b · Session expires or the requested application belongs to another user.** TutorBridge requires sign-in or denies access before displaying any details.
- **2a · No application has been submitted.** TutorBridge shows **Chưa gửi hồ sơ** and links to UC-07.
- **2b · Application approved.** TutorBridge shows **Đã xác minh** and offers access to Tutor Mode.
- **2c · Initial application rejected.** TutorBridge shows **Bị từ chối**, displays the recorded applicant-facing feedback, and offers correction and resubmission through UC-07.
- **2d · Update pending.** Current verification remains **Đã xác minh** while the separate update section shows **Đang chờ duyệt**. Tutor Mode and the approved public profile remain available.
- **2e · Update rejected.** Current verification remains **Đã xác minh**. The update section shows **Bản cập nhật bị từ chối**, the recorded reason and correction/resubmission action.
- **2f · Update approved.** The approved revision becomes effective. Current verification and the separate update decision show the recorded approval and audit details.

**Postconditions** The owner sees the recorded status and an available next action, or receives a retry or access message. Opening the page records no decision.

**Special requirements** Convey status in text. Display **Chờ xét duyệt** only after confirming that an application is recorded as pending.

**Prototype screens**

![Loading verification information, basic flow step 1](../images/tutor-profile-and-schedule/uc08-verification-loading.png)

![Pending application identifies the Administrator as the next actor, basic flow step 2](../images/tutor-profile-and-schedule/uc08-verification-pending.png)

![No application submitted and an action to register, alternative flow 2a](../images/tutor-profile-and-schedule/uc08-verification-none.png)

![Approved application offers access to Tutor Mode, alternative flow 2b](../images/tutor-profile-and-schedule/uc08-verification-approved.png)

![Rejected application shows recorded feedback and the correction action, alternative flow 2c](../images/tutor-profile-and-schedule/uc08-verification-rejected.png)

![Current verified status alongside a pending update, alternative flow 2d](../images/tutor-profile-and-schedule/uc08-update-pending.png)

![Current verified status alongside a rejected update and its feedback, alternative flow 2e](../images/tutor-profile-and-schedule/uc08-update-rejected.png)

![Verification retrieval failure offers retry, alternative flow 1a](../images/tutor-profile-and-schedule/uc08-verification-load-error.png)

![Expired session requires sign-in before displaying protected records, alternative flow 1b](../images/tutor-profile-and-schedule/shared-session-expired.png)

## UC-09 / TUT-03 · Review & Audit Tutor Credentials

**Actors** Authorized Administrator. The Tutor Applicant receives the result.

**Description** An Administrator verifies a Tutor Applicant by reviewing the submitted application and credentials in the Admin Portal. A recorded approval grants Verified Tutor status.

**Preconditions** The Administrator is signed in with a system-provisioned Administrator account and has permission to verify tutors. A pending application exists for the basic flow.

**Basic flow**

1. The Administrator selects **Quản trị Admin** in the header switch to open `/admin`, then selects **Xác minh gia sư**. TutorBridge verifies the session and permissions before displaying pending applications.
2. The Administrator opens an application and reviews its details and evidence against the requirements for the selected applicant group. The Administrator checks CCCD front and back, consistency with declared identity, the group’s academic/professional documents and any declared teaching experience. The Administrator evaluates suitability from the submitted information and records approval or actionable rejection feedback.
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

- **Success** The decision and audit details are recorded. Approval grants Verified Tutor status and enables Tutor Mode. Rejection makes feedback available in UC-08; rejecting an update preserves the existing approved verification and profile.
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
4. TutorBridge applies valid rate, format and area changes immediately, including when the same save contains fields requiring review. It confirms the pending revision for reviewed fields and keeps their approved values public. The Tutor can supplement evidence for a new subject while that revision is pending; UC-09 approval publishes the reviewed fields.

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
- Subject, level and experience changes require Administrator review. Their last approved values stay public until the revision is approved; immediate fields are not held back by the same save.
- New-subject evidence can be added to the same pending revision through a private supplement action, using the UC-07.1 file rules (PDF, PNG, JPG/JPEG, maximum 10 MB/file). The supplement updates the revision version and becomes available to Admin under UC-09. Admin reviews the new-subject evidence before approval. Supplements do not publish the new subject or create a second pending revision.
- Credential replacement starts an update application through UC-07 and UC-07.1, reviewed through UC-09. UC-08 displays current verification and update status separately.
- Existing valid Verified Tutor eligibility continues during update review. Rejecting an update preserves the approved decision and records feedback. Approval publishes the reviewed revision.
- A tutor seeking lessons switches the same account to Learner Mode through AUTH-05. Learning actions require Learner Mode. Teaching actions require Tutor Mode and verification.
- Show hourly rates in Vietnamese đồng, for example `200.000 ₫/giờ`.

**Mixed-save example for UI and backend**

Tutor A currently teaches **Toán** at **200.000 ₫/giờ**. In one edit, A adds **Vật lý**, changes the rate to **250.000 ₫/giờ**, and selects **Lưu hồ sơ** once.

| Moment | Public view seen by the Learner | Private pending revision |
|---|---|---|
| Before saving | Toán · 200.000 ₫/giờ | None |
| Save succeeds | **Toán · 250.000 ₫/giờ** | Proposed subjects: Toán, Vật lý; awaiting Admin review |
| A adds evidence during review | **Toán · 250.000 ₫/giờ** | Same revision, now including the new-subject evidence for Admin |
| Admin approves | **Toán, Vật lý · 250.000 ₫/giờ** | Approved decision and reviewed evidence recorded |
| Admin rejects instead | **Toán · 250.000 ₫/giờ** | Rejection feedback; current verification remains valid |

The backend saves the immediately effective fields and the review revision in one successful save operation. A failed save changes neither. Approval or rejection must not roll back the new rate or overwrite a later valid rate/format/area change. Public views read effective values; pending subjects and private evidence are visible only to the owner and authorized Admin.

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

![Mixed save publishes the new rate while preserving the approved subject](../images/tutor-profile-and-schedule/uc10-mixed-save-pending.png)

![Tutor supplements new-subject evidence on the same pending revision](../images/tutor-profile-and-schedule/uc10-subject-evidence.png)

![New subject appears after Admin approval, with the new rate retained](../images/tutor-profile-and-schedule/uc10-mixed-save-approved.png)

## UC-11 / TUT-05 · View Trial Calendar & Learner Availability

**Actors** Verified Tutor in Tutor Mode.

**Description** View recorded trial appointments and open availability published by the Learner through UC-14 / UC-REQ-02. Tutor applications originate from UC-15.

**Preconditions** Signed in, verified and in Tutor Mode. The Parent, acting in Learner Mode, has selected the Tutor for a trial and sent valid future trial-time options covering at least two different available days, consistent with Vision section 5.1.4. Two different time slots on the same day do not meet this minimum. These options belong to that selection; general availability alone does not enable the action.

**Basic flow**

1. Open **Lịch học** to view appointments and proposals with recorded dates, times and statuses.
2. After the Parent selects the Tutor and sends trial-time options covering at least two different available days, TutorBridge shows **Chọn giờ học thử** (**Choose Trial Time**) on the Tutor’s selected application in **Ứng tuyển của tôi**.
3. The Tutor opens the action and views the options sent by the Parent. The general availability source remains UC-14 / UC-REQ-02; Tutor browsing/application remains UC-15.
4. Continue to UC-17: the Tutor selects exactly one of those options and sends the selection. TutorBridge records **Pending confirmation** and notifies the Parent with the chosen date and time. The Parent confirms; only then does the appointment become **Confirmed**. UC-17 owns this selection submission, notification, confirmation, changes and cancellation.

**Alternative flows**

- **1a · Empty calendar or load failure.** Link to applications or offer retry.
- **2a · Application not selected or no longer eligible.** Display the current state and next action.
- **3a · Fewer than two different available days.** Hide **Chọn giờ học thử** and explain that the Parent must send valid future options covering at least two different days. Two slots on the same day count as one available day; duplicate or expired options do not satisfy the minimum. The UC-11 availability page also withholds the handoff action when this condition is unmet.
- **4b · Options change before selection is saved.** UC-17 rechecks eligibility and the selected option, then asks the Tutor to choose again. The Tutor cannot enter a custom interval outside or within an option; the selected date/start/end must match one complete option sent by the Parent.
- **4a · Session or permission changes.** Require sign-in or deny access before displaying private records.

**Postconditions** The Tutor sees the recorded calendar and Learner windows or continues to UC-17.

**Special requirements**

- Selection for trial arrangement precedes official class assignment. `selected_for_trial` is a temporary prototype code only, not an agreed backend status or API/database contract. Its mapping to Vo's pending, trial_scheduled and assigned contract still requires team agreement; UC-11 must not treat it as an official class assignment.
- Use **Choose Trial Time / Chọn giờ học thử**, replacing **Propose Trial Time** on the Tutor action. The order is Parent selection + valid options across at least two different available days → Tutor chooses one → system notifies Parent → Parent confirms. Tutor selection alone does not confirm the appointment. Count distinct calendar dates in Asia/Ho_Chi_Minh (UTC+7), not the number of time slots. For example, Monday 09:00–10:00 and Monday 18:00–19:00 are insufficient; Monday 09:00–10:00 and Tuesday 18:00–19:00 meet the day-count requirement.
- UC-11 reads calendar states and exposes the eligible action. UC-17 owns time-selection submission, Parent confirmation, rescheduling and cancellation, with concurrency checks and notifications. A Parent uses the existing Learner role; this flow introduces no separate account role.
- Only Learners publish availability under UC-14 / UC-REQ-02. UC-15 covers Tutor browsing and application.
- A tutor seeking lessons switches the same account to Learner Mode through AUTH-05. Calendar data and actions are scoped to that participant role.
- Display Asia/Ho_Chi_Minh (UTC+7) times and apply NFR-11. Regular teaching schedules are arranged outside TutorBridge.

**Prototype screens**

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-trial-calendar.png)

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-trial-list.png)

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-accepted-applications.png)

![UC-11 calendar and availability](../images/tutor-profile-and-schedule/uc11-empty-calendar.png)

![Two time slots on the same day do not enable the UC-11 trial-time action](../images/tutor-profile-and-schedule/uc11-no-availability.png)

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
