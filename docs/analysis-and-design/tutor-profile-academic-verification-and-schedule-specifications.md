# Tutor Profile, Academic Verification & Schedule Use-Case Specifications
**Author:** Nguyễn Trần Trọng Nhân · **Reviewer:** Nguyễn Thúy Hiền · **Editor:** Nguyễn Trần Trọng Nhân

## Shared Requirements for These Use Cases

These requirements apply to the Tutor Profile and Schedule screens in this document and adopt the [shared UI/UX guidelines](shared-ui-ux-guidelines.md) and [shared reference](prototype-shared-ui-ux.html). The shared contract governs presentation and interaction; this document retains authority for Tutor-specific fields, permissions and business transitions. Inner page composition remains with the feature author. Use-case IDs and technical contracts below are documentation for developers and reviewers.

**Access and authentication**

| Screen or action | Required access |
|---|---|
| Browse published Tutor listings and approved public profile fields | Public access; private credentials remain hidden |
| Open or submit a Tutor application; view verification status and submitted evidence | Signed-in owner; becoming an applicant does not require existing Verified Tutor status |
| Manage the teaching profile or access private teaching calendar data | Signed-in, verified Tutor in Tutor Mode, with ownership checks |
| Review applications and credentials; approve or reject | Authorized Administrator |

- Check the session before displaying restricted forms or records, including direct URL access. While the session is being resolved, show a loading state rather than a form that briefly appears before redirecting.
- The entry action **Trở thành gia sư** may be visible to guests; it does not grant access to the application form. Follow UC-07 alternative flow 1c for guests.
- Backend APIs independently validate the authenticated account, ownership and permissions. A client-side role, demo cookie or hidden button is not sufficient authorization. Private requests carry a valid session access token; expired sessions require sign-in or session renewal before retrying.
- A public Tutor listing or public profile must not expose CCCD, private evidence, pending revisions or other restricted application data.

**Recorded results and API feedback**

- Show submission, upload, update or review success only after the backend confirms that the intended data or file has been saved. Confirmed unsuccessful API/database responses show an actionable error. Losing a response after sending is an unknown outcome, not proof that saving failed; reconcile it before allowing another submission. Neither case may be presented as simulated success.
- Private application, verification and profile screens retrieve the signed-in owner's recorded data. Loading failures must not display sample data as the user's current record or decision.
- Saved application, evidence and profile data must remain available after a page reload or service restart. Demonstration fixtures may be used in explicitly identified development tests, but do not satisfy the recorded-success postconditions.

**Typography and user-facing language**

- Match the shared HTML layout and approved Tutor prototype: use the same **Bridge Sans** font asset across body text, headings, navigation, form controls, buttons, status cards and dialogs. Package the font with the application so rendering does not depend on whether it is installed on the user's computer. Avoid unrelated serif headings or competing page-level font families.
- Load the shared local Regular **400** and Bold **700** assets; do not synthesize 600 or introduce arbitrary weights. Use 16 px body/field values, 14 px labels/actions/status badges/step names and required instructions, 20 px section headings, and 32 px desktop / 24 px compact page titles. Reserve 12 px for nonessential metadata. Use shared typography tokens for font family, size, weight and line height, following the shared UI/UX guidelines. Vietnamese accents and the characters `Đ`, `đ` and `₫` must render correctly at normal and bold weights on desktop and mobile.
- User-facing titles, labels, instructions, notifications and errors must use clear Vietnamese. Do not display use-case IDs such as `UC-07` or `UC-10`, module labels such as **Phân hệ 2**, API paths, mock-state notes or developer implementation instructions. Keep these identifiers in specifications, code comments and test documentation for traceability.
- For example, display **Đăng ký làm gia sư** instead of **Đăng ký gia sư (UC-07)**. For a mixed profile update, display **Hình thức và khu vực giảng dạy đã được cập nhật. Thay đổi môn dạy đang chờ xét duyệt.** instead of an explanation beginning **Theo quy tắc UC-10...**
- The HTML prototype and its linked screenshots illustrate Tutor-owned screens and user-facing copy. Authentication is supplied by the shared/Auth layer; real session validation, API authorization and durable storage remain implementation requirements. Reviewer controls may select an authenticated fixture without implementing sign-in, sign-out or account-management screens.

**Shared header, layout and components**

- Reuse one shared Header, outer main container, Footer and overlay host. The container is at most **1,200 px including gutters**; use 24 px gutters at tablet/desktop and 16 px on mobile, with a standard form at most 720 px. Inner layouts may differ without duplicating the outer container.
- The logo returns home. Guests have **Đăng nhập** at the far right; signed-in Learners/Tutors have the same-account **Người học / Gia sư** switch followed by **Tài khoản**. Schedule navigation adapts to the active mode per [shared guideline section 3](shared-ui-ux-guidelines.md#3-header-states-and-navigation): Learner mode uses **Lịch học**, whereas Tutor mode opens **Lịch dạy** directly from the **Lịch dạy** tab in the Tutor Mode header navigation (no duplicate **Xem lịch dạy** link is placed inside **Hồ sơ gia sư**). Applicants can open their application/status without Tutor Mode. Admin has no home/Admin or Learner/Tutor toggle and opens **Tài khoản → Quản trị**. Keep the fixed account label fully visible; the full personal name is available inside the menu.
- Account information, teaching profile and verification status are distinct destinations. Match active navigation to its actual destination; opening verification must not highlight Learner requests. Sign-out clears private in-memory drafts, selected files, review/submission state and preview URLs. Late responses from the old session cannot restore them. Persisted records remain server-owned and account-scoped.
- Use the shared tokens and semantic Button/Input/Select/Textarea/Card/Badge/Alert/Dialog/Toast variants, rather than copying legacy colors, weights or border styles. Buttons retain their size during loading and prevent duplicate activation.
- Adopt [shared guideline section 5 & section 12](shared-ui-ux-guidelines.md#12-micro-animations-and-reduced-motion) for micro-animations: consume shared motion tokens (`--motion-fast: 150ms`, `--motion-base: 200ms`, `--motion-slow: 280ms`, `--ease-standard: cubic-bezier(0.22, 1, 0.36, 1)`), animate GPU-composited properties only (`transform`, `opacity`, color/border/shadow, skeleton `background-position`), avoid persistent `transform`/`filter` stacking-context traps on `<main>` or overlay ancestors, keep functional transitions `<= 300ms`, and honor `@media (prefers-reduced-motion: reduce)`.
- Below 1,024 px, move navigation and identity controls into the compact menu. Collapse earlier if desktop labels or enlarged text no longer fit. Enter/Space toggles disclosure controls, Tab/Shift+Tab traverses links, and Escape closes and restores trigger focus. Tabbing outside closes without pulling focus back.
- Dialogs cover the full viewport, lock background scrolling, keep 16 px clearance, and use the shared 560 px width (720 px only for the approved wide variant). Scroll content without losing access to the title/actions. Move focus inside, trap Tab, support Escape and restore focus on close. Error/rejection feedback remains inline; a short toast is supplementary.
- Validate edited fields on blur and on submit. A multi-step form preserves values going back and validates before advancing. Final review includes all decision-relevant details and lets the owner preview attachments. Canceling/replacing a file preserves the last valid attachment until a valid replacement is ready.
- For a lost submission response, keep the safe draft and operation reference in the authenticated session. Block repeating that submission, while allowing safe home/account navigation with a way back to **Kiểm tra trạng thái**. A confirmed saved result opens the existing record; confirmed absence allows explicit retry with the same reference; an inconclusive check keeps the result unknown. Backend ownership, lookup and duplicate-safe processing are required; disabling a button alone is insufficient. Sign-out clears private local recovery data; recovery across reload/restart needs the authenticated backend contract.
- Reopening a processed application shows its saved status, feedback and permitted actions, not an empty review form. Tutor verification retains approval/rejection only: `rejected` is **Bị từ chối** (error), not **Cần bổ sung**. No new backend state is introduced by the shared component examples.
- Verify presentation at 390, 768, 1,024 and 1,440 px and 200% text enlargement, including Vietnamese glyphs, normal-text contrast of at least 4.5:1, accessible focus and mobile hit areas of at least 44 × 44 px. Calendar state labels remain read-only mappings of the existing scheduling contract.

The prototype is a local simulation of UC-07 to UC-11 and reuses shared presentation assets. The public home, sign-in-required modal, sign-in/account-management screens, account-avatar editor and UC-17 scheduling screens belong to their respective owners and are not part of this document's screen inventory. Tutor screens retain access guards and handoff contracts to those modules; they do not reimplement their interfaces or change production frontend/backend behavior. A documented handoff is an integration boundary, not evidence that another owner's flow or a production return route is wired end to end.

## UC-07 / TUT-01 · Submit Tutor Application & Credentials

**Actors** Registered User applying to become a Tutor.

**Description** The applicant submits personal information and the documents required for their applicant group. An Administrator evaluates the supplied identity, academic and professional evidence before deciding whether to verify the Tutor. A rejected applicant can correct the application and submit it again.

**Preconditions** The applicant is signed in, owns the application, and can submit a new application, resubmit a rejected one, or submit an update to an approved profile.

**Basic flow**

1. The user selects **Trở thành gia sư** or opens the application route. TutorBridge checks the session before showing **Đăng ký làm gia sư**. For the signed-in owner, it shows available saved information and the latest rejection feedback when applicable. Guests follow alternative flow 1c.
2. The applicant fills in personal information, selects an applicant group, and provides the corresponding required documents through UC-07.1. The form has five steps: personal/academic information; teaching details; introduction/methods/strengths; categorized evidence; final review.
3. The applicant reviews the information and selects **Gửi hồ sơ xét duyệt**. Step 5 includes all declared teaching details and categorized files. If teaching experience was declared, show **Nơi giảng dạy**, **Thời gian giảng dạy** and its supporting files together, with an action back to step 4 (**Minh chứng**) to correct them without losing other draft values. If experience is not declared, do not show retained experience values as current claims. TutorBridge displays **Đang gửi…**, checks the application and evidence, and saves them together with status **Pending**. A new profile has no sample experience: after approval, show **Chưa kê khai kinh nghiệm giảng dạy** when no experience was declared. Declared experience comes from the submitted information and becomes public only after approval.
4. TutorBridge shows **Đã gửi hồ sơ · Chờ xét duyệt**. The applicant can open **Xem trạng thái xác minh** (UC-08).

**Alternative flows**

- **1a · Application already pending.** TutorBridge shows the current status and links to UC-08. A repeat submission returns the recorded result.
- **1b · Application already approved.** TutorBridge shows **Đã xác minh** and directs the user to their Tutor profile. The credential-update action opens a prefilled revision under the same account.
- **1e · A verified Tutor already has a pending update.** Credential replacement and further teaching edits continue the same pending update under UC-10, rather than discarding it or creating another pending record. Reopen its latest submitted teaching fields and retained evidence, together with the latest effective immediate fields. An initial unverified application remains subject to 1a.
- **1c · Guest opens the application.** Withhold the restricted form and delegate to the shared/Auth sign-in-required interaction defined by [shared guideline section 9](shared-ui-ux-guidelines.md#9-sign-in-required-interaction). Supply the protected application destination as a validated local return target. After Auth reports successful authentication and any required verification, recheck access and application state, then open the owned application for explicit review/submission; do not auto-submit. Cancellation leaves the protected form inaccessible and returns through the shared navigation contract. The public home, prompt, account-creation and sign-in interfaces are outside Tutor ownership.
- **1d · Session is still loading.** TutorBridge shows a loading state and postpones the access decision until the session check finishes; it must not briefly expose the restricted form or incorrectly treat a signed-in applicant as a guest.
- **2a · Missing or invalid information or evidence.** TutorBridge preserves valid input, marks the affected fields, and lets the applicant correct the details, replace a file, or correct their applicant group.
- **2b · Applicant leaves with unsaved changes.** TutorBridge asks whether to continue editing or discard the changes. Confirming discard ends the flow.
- **3a · Save is confirmed to have failed.** TutorBridge preserves the in-page draft and offers **Thử lại**. An incomplete application stays out of the review queue. A lost response follows 3c instead.
- **3b · Session expires or permission changes.** Stop further protected actions and delegate reauthentication or deny access. A request confirmed rejected for invalid authorization records no application and must not show success. If the result of a request already sent is unknown, expiry does not prove that saving failed: retain its reference and follow 3c after valid access is restored. Reauthentication does not automatically resubmit; the owner reviews the reconciled state before any explicit retry.
- **3c · Result unknown after sending.** Display **Chưa xác định được kết quả gửi**, preserve the operation reference and safe draft, and offer **Kiểm tra trạng thái**. Safe navigation stays available. Reconciliation opens an existing saved application, allows explicit retry with the same reference only after confirmed absence, or retains the unresolved state and blocks another send.

**Postconditions**

- **Success** One complete application or update revision is recorded as **Pending** and available to authorized Administrators. An existing approved verification is tracked separately during update review.
- **Failure** A confirmed unsuccessful save adds no application to the review queue. The last recorded application remains available. An unknown outcome stays unresolved until checked; the UI must not assert that no record exists merely because the response was lost.

**Special requirements** Only the applicant and authorized Administrators may access submitted credentials (NFR-10). **Họ và tên theo CCCD** is private declared identity for review, not the account display name. The latter is read-only input from the Auth/account owner (Hiển) and remains the source for the header and displayed Tutor name. Submission, correction or approval of an application never updates the account name or avatar. **Giới tính** is collected in step 1 as optional application information: **Nam**, **Nữ**, **Khác**, or **Không muốn chia sẻ**; an empty value displays **Chưa cung cấp**. It is preserved when navigating steps and reopening the application, and appears in the final review, submitted receipt and authorized Admin review. It does not modify the Auth account; once approved by an Administrator, approved gender becomes part of the verified public tutor profile and can be filtered on public tutor discovery, while unapproved pending or rejected updates remain private. Gender is not an eligibility condition.

**Prototype screens**

**Five-step registration walkthrough**

The following screenshots show one sample application progressing through all five steps in order. Each image captures the complete page, not just the first viewport. Desktop and mobile use the same data. These are Tutor-owned screens; the public home is not part of this walkthrough.

**Step 1/5 · Personal and academic information**

Declared full name matching the CCCD, optional gender, application contact information, applicant group, institution and academic/professional details. The account display name is supplied by Auth and shown read-only; submitting an application does not change it.

![Step 1 of 5 — Personal and academic information, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-01-desktop.png)

<details>
<summary>Step 1/5 — mobile 390 px</summary>

![Step 1 of 5 — Personal and academic information, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-01-mobile.png)

</details>

**Step 2/5 · Teaching information**

Subjects, grades, teaching formats and teaching areas. This example selects both online and offline, so the area control is enabled. Desired hourly tuition is not collected.

![Step 2 of 5 — Teaching information, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-02-desktop.png)

<details>
<summary>Step 2/5 — mobile 390 px</summary>

![Step 2 of 5 — Teaching information, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-02-mobile.png)

</details>

**Step 3/5 · Introduction and teaching approach**

Personal introduction, teaching methods and optional strengths.

![Step 3 of 5 — Introduction and teaching approach, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-03-desktop.png)

<details>
<summary>Step 3/5 — mobile 390 px</summary>

![Step 3 of 5 — Introduction and teaching approach, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-03-mobile.png)

</details>

**Step 4/5 · Verification evidence**

Categorized evidence for the selected applicant group: both CCCD sides, enrollment and academic documents. Only sample PDFs are used.

![Step 4 of 5 — Verification evidence, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-04-desktop.png)

<details>
<summary>Step 4/5 — mobile 390 px</summary>

![Step 4 of 5 — Verification evidence, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-04-mobile.png)

</details>

**Step 5/5 · Review and submit**

All entered details and each evidence category with its files directly underneath. The sample is shown before selecting Submit.

![Step 5 of 5 — Review and submit, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-05-desktop.png)

<details>
<summary>Step 5/5 — mobile 390 px</summary>

![Step 5 of 5 — Review and submit, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-05-mobile.png)

</details>

**Entry, validation and result examples**

![Session resolution does not expose the application form, alternative flow 1d](../images/tutor-profile-and-schedule/uc07-session-loading.png)

![Recorded application awaiting Administrator review, basic flow step 4](../images/tutor-profile-and-schedule/uc08-verification-pending.png)

![Error summary and field-level validation, alternative flow 2a](../images/tutor-profile-and-schedule/uc07-personal-validation.png)

![Confirm whether to continue editing or discard unsaved changes, alternative flow 2b](../images/tutor-profile-and-schedule/uc07-discard-changes.png)

![Submission failure preserves the application draft and offers retry, alternative flow 3a](../images/tutor-profile-and-schedule/uc07-submit-error.png)

![Compact layout keeps shared typography, step names and action sizes](../images/tutor-profile-and-schedule/uc07-shared-mobile.png)

![Unknown submission result retains its reference before reconciliation, alternative flow 3c](../images/tutor-profile-and-schedule/uc07-outcome-unknown.png)

![Confirmed absence permits explicit retry using the same reference, alternative flow 3c](../images/tutor-profile-and-schedule/uc07-outcome-not-recorded.png)

![Inconclusive lookup keeps resubmission blocked, alternative flow 3c](../images/tutor-profile-and-schedule/uc07-outcome-still-unknown.png)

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
| All applicants | Declared full name matching the CCCD, application phone/email, applicant group, related institution and academic/professional description | CCCD front **and** CCCD back, uploaded into separate categories |
| School / university students | Current school or university and relevant academic details | Student card **or** enrollment confirmation; **and** transcript **or** related academic material |
| Teachers / working professionals / other applicants | Related institution or place of activity and professional details | Degree, certificate **or** employment confirmation |
| Professional-group applicant declaring teaching experience | Teaching place and period (month/year to month/year, or ongoing) | Additional experience confirmation, contract or equivalent supporting document |

“Or” indicates alternatives within one category; “and” indicates separate mandatory categories. Student-card evidence alone is insufficient for the student group. Teaching experience is optional to declare; once declared, both its details and supporting file are required.

Accepted files are PDF, PNG and JPG/JPEG, at most **10 MB per file** (10 × 1024 × 1024 bytes). Empty, unreadable, unsupported and oversized files produce errors next to the affected category. Required categories are checked again when the applicant group or experience declaration changes, and at submission. Selecting a replacement file does not remove the existing attachment until the replacement passes validation.

Applicants can open [Quy định nộp hồ sơ gia sư của hệ thống (PDF)](../policies/tutor-application-policy.pdf). This system document explains required documents, file requirements, private access, review, correction and update rules; its A4 page count follows the content length.

**Prototype screens**

![Student-group requirements, both CCCD sides and categorized attachments, basic flow steps 1 to 3](../images/tutor-profile-and-schedule/uc07-1-student-evidence.png)

![Applicant previews a previously submitted credential, basic flow step 3](../images/tutor-profile-and-schedule/uc07-1-owner-credential-preview.png)

![Professional-group requirements and conditional teaching-experience evidence, alternative flow 2b](../images/tutor-profile-and-schedule/uc07-1-teaching-evidence.png)

![Missing supporting details and attachment are identified beside their fields, alternative flow 2a](../images/tutor-profile-and-schedule/uc07-1-evidence-validation.png)

**Professional applicant declaring teaching experience**

These branch screenshots supplement the student-group five-step walkthrough. Step 4 collects the required place, period and supporting document; step 5 keeps those values and their files visible together, with a return action to step 4 for corrections.

![Professional step 4: declared teaching experience and required supporting evidence, desktop](../images/tutor-profile-and-schedule/uc07-professional-step-04-desktop.png)

![Professional step 5: experience place, period, files and correction action, desktop](../images/tutor-profile-and-schedule/uc07-professional-step-05-desktop.png)

<details>
<summary>Professional experience branch — mobile 390 px</summary>

![Professional step 4: declared experience and evidence, mobile](../images/tutor-profile-and-schedule/uc07-professional-step-04-mobile.png)

![Professional step 5: complete experience review, mobile](../images/tutor-profile-and-schedule/uc07-professional-step-05-mobile.png)

</details>

## UC-08 / TUT-02 · Track Verification Status

**Actors** Registered User who owns the application, including an approved Tutor.

**Description** The owner checks current verification separately from the status of a submitted update revision, consistent with UC-10. Pending or rejected updates preserve the last approved verification and published profile.

**Preconditions** The user is signed in and opens their own verification status from the account area or application receipt.

**Basic flow**

1. The owner opens **Trạng thái xác minh**. TutorBridge shows a loading state while retrieving the latest application and decision.
2. For an initial application, TutorBridge displays **Chờ xét duyệt** and identifies the Administrator as the next actor. For an update, it displays separate **Xác minh hiện tại** and **Yêu cầu cập nhật** sections. The first shows the effective approved verification and its audit details; the second shows the revision status, submission/decision time and any feedback.
3. **Xem hồ sơ đã gửi / Xem hồ sơ cập nhật** opens the recorded version, including declared identity, all teaching fields, experience and categorized evidence with previews. Label the submitted version separately from the current effective public profile. Do not show unsaved editor values as submitted data.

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

**Special requirements** Convey status in text using 14 px shared semantic badges. Map `pending` to **Chờ xét duyệt** (warning), `approved` to **Đã xác minh** (success), and `rejected` to **Bị từ chối** (error). Keep current verification and update decisions separate as above. Display **Chờ xét duyệt** only after confirming that an application is recorded as pending.

**Prototype screens**

![Loading verification information, basic flow step 1](../images/tutor-profile-and-schedule/uc08-verification-loading.png)

![Pending application identifies the Administrator as the next actor, basic flow step 2](../images/tutor-profile-and-schedule/uc08-verification-pending.png)

![No application submitted and an action to register, alternative flow 2a](../images/tutor-profile-and-schedule/uc08-verification-none.png)

![Approved application offers access to Tutor Mode, alternative flow 2b](../images/tutor-profile-and-schedule/uc08-verification-approved.png)

![Rejected application shows recorded feedback and the correction action, alternative flow 2c](../images/tutor-profile-and-schedule/uc08-verification-rejected.png)

![Current verified status alongside a pending update, alternative flow 2d](../images/tutor-profile-and-schedule/uc08-update-pending.png)

![Current verified status alongside a rejected update and its feedback, alternative flow 2e](../images/tutor-profile-and-schedule/uc08-update-rejected.png)

![Verification retrieval failure offers retry, alternative flow 1a](../images/tutor-profile-and-schedule/uc08-verification-load-error.png)

## UC-09 / TUT-03 · Review & Audit Tutor Credentials

**Actors** Authorized Administrator. The Tutor Applicant receives the result.

**Description** An Administrator verifies a Tutor Applicant by reviewing the submitted application and credentials in the Admin Portal. A recorded approval grants Verified Tutor status.

**Preconditions** The Administrator is signed in with a system-provisioned Administrator account and has permission to verify tutors. A pending application exists for the basic flow.

**Basic flow**

1. The Administrator opens **Tài khoản → Quản trị** to access `/admin`, then selects **Xác minh gia sư**. TutorBridge verifies the session and permissions before displaying pending applications.
2. The Administrator opens an application and reviews its details and evidence against the requirements for the selected applicant group. The Administrator checks CCCD front and back, consistency with declared identity, the group’s academic/professional documents and any declared teaching experience. The Administrator evaluates suitability from the submitted information and records approval or actionable rejection feedback.
3. For revisions, the Administrator compares the proposed fields and credentials against the approved profile. The Administrator selects **Phê duyệt**. TutorBridge rechecks permission and application status, records the approval, reviewer, and decision time, grants the applicant **Verified Tutor** status, and enables Tutor Mode. A revision approval publishes all reviewed fields according to the authoritative UC-10 field-publication table before clearing the pending revision; it preserves later valid immediate-field updates. This applies equally to an update submitted through the teaching editor and to teaching information submitted with replacement credentials. The comparison and approval must use the same latest submitted version; never approve the documents while silently retaining old teaching fields. Unsaved editor values are not part of the reviewed version.
4. TutorBridge shows the saved decision. The applicant can see it through UC-08 and receives a decision notification.

**Alternative flows**

- **1a · Queue empty.** TutorBridge shows **Không có hồ sơ chờ duyệt**.
- **1b · No valid session.** When a user opens `/admin` or a verification page directly without a valid session, TutorBridge prompts the user to sign in. The same response applies if the session expires during review.
- **1c · Insufficient permissions.** When a signed-in user lacks access to the Admin Portal or the verification page, TutorBridge shows **Bạn không có quyền truy cập trang này** and offers a link to an accessible page. Restricted records and actions remain hidden. If verification permission is lost during review, TutorBridge denies the action.
- **2a · A credential cannot load.** TutorBridge shows the affected document and offers **Thử lại**. The application remains pending.
- **3a · Administrator chooses to reject.** Follow UC-09.1 after the credential review in step 2.
- **3b · Another Administrator already recorded a decision.** TutorBridge shows the current decision and prevents a duplicate write.
- **3c · Saving fails.** TutorBridge shows an error and allows retry while the application is eligible for review.
- **3d · Review result is unknown.** Retain the operation reference and safe decision input, withhold success and block repeating the decision. Check the saved decision first: a recorded result reopens that result; confirmed absence permits an explicit retry after checking the latest permission/version; an inconclusive check keeps the outcome unknown. Safe navigation and a route back to the same status check remain available.
- **4a · Notification delayed or failed.** The recorded result remains available to the applicant in UC-08.

**Postconditions**

- **Success** The decision and audit details are recorded. Approval grants Verified Tutor status and enables Tutor Mode. Rejection makes feedback available in UC-08; rejecting an update preserves the existing approved verification and profile.
- **Failure** The failed review attempt records no new decision. TutorBridge retains the most recent valid application state.

**Special requirements**

- The Admin Portal is available at `/admin`. Administrator accounts are provisioned by the system. Public registration creates accounts without the Administrator role.
- Signed-in Administrators use the shared header without a home/Admin or Learner/Tutor mode switch. The logo opens home and **Tài khoản → Quản trị** opens `/admin`, preserving the same account and permissions.
- A route guard checks access to the Admin Portal and its subroutes. Server-side role-based access control (RBAC) checks access to Admin review records and credentials (NFR-10) and permission to approve or reject an application.
- Verified Tutor status and Tutor Mode eligibility must reflect the same recorded verification decision.

**Prototype screens**

![Admin enters verification through the shared account menu, basic flow step 1](../images/tutor-profile-and-schedule/uc09-account-menu.png)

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

**Description** The Tutor views and updates their teaching profile, including subjects, levels, formats, teaching areas, experience, introduction, teaching methods and strengths. Desired hourly tuition is neither collected nor displayed on the Tutor profile. The Tutor profile also provides a pre-wired **Tạo CV bằng AI** entry button serving as the integration slot for the AI CV Generator feature (`UC-25` / `AI-02`) without implementing AI generation inside UC-10. The field-publication table below is authoritative for this use case and its review flow. Account-name and avatar editing are outside UC-10 and are not offered in its prototype screens. The displayed account name comes read-only from Hiển's account module; declared CCCD identity remains private application data.

**Preconditions** The Tutor is signed in, in Tutor Mode, and authorized to edit their own teaching profile.

**Basic flow**

1. The Tutor opens **Hồ sơ gia sư**. TutorBridge displays the saved teaching profile (without desired hourly tuition) and available actions, including **Chỉnh sửa hồ sơ** and **Tạo CV bằng AI** (pre-wired handoff entry for `UC-25` / `AI-02`). Teaching schedule access is reached directly from the **Lịch dạy** tab in the Tutor Mode header navigation rather than duplicated inside **Hồ sơ gia sư**.
2. The Tutor selects **Chỉnh sửa hồ sơ**. With no pending update, TutorBridge opens the editor with the effective profile. With a pending update, reviewed fields come from its latest submitted version, while format and area come from the latest effective profile. Explain **Bạn đang chỉnh tiếp bản chờ duyệt**; do not replace submitted proposals with older public values.
3. The Tutor updates the editable values and reviews all proposed changes, including introduction, methods and strengths, before selecting **Lưu hồ sơ**. An online-only profile shows **Không áp dụng** for the effective teaching area in this summary while retaining its inactive area choice in the draft. TutorBridge checks ownership and validates the changes, then applies the field-publication table below.
4. TutorBridge applies valid format and area changes immediately, including when the same save contains fields requiring review. It confirms the pending revision for reviewed fields and keeps their approved values public. The Tutor can supplement evidence for a new subject while that revision is pending; UC-09 approval publishes the reviewed fields.

**Alternative flows**

- **1a · The profile cannot be loaded.** TutorBridge shows the error and offers **Thử lại**.
- **1b · Session expires, or the account loses edit permission.** TutorBridge requests sign-in or denies access and stops further protected actions. Only a confirmed authorization rejection means the save made no change. If a save was already sent and its result is unknown, reconcile the saved result after valid access is restored before any explicit retry, following the shared uncertain-outcome rules; reauthentication does not automatically retry.
- **1c · Tutor opens Tạo CV bằng AI.** Selecting the pre-wired **Tạo CV bằng AI** button on **Hồ sơ gia sư** hands off to the `UC-25` / `AI-02` integration point owned by the AI CV feature. While that feature is not yet connected in the current system, the button remains visible in the shared layout and displays a clear Vietnamese integration-pending dialog without altering the saved profile or calling external AI services.
- **2a · Account identity is displayed.** Read the account display name from the shared account context. No Tutor form changes that name or the account avatar; do not supply an avatar-change button, upload, cropper or separate account editor in UC-10. Editing the name declared for CCCD verification through UC-07 changes only the application data.
- **3a · A value is missing, invalid, or restricted.** TutorBridge shows a reason below the affected field and retains valid edits.
- **3b · Tutor leaves with unsaved edits.** TutorBridge offers **Tiếp tục chỉnh sửa** or **Bỏ thay đổi**. Confirming discard returns to the saved profile.
- **3c · Save fails or its result is unknown.** TutorBridge preserves the editor input and offers **Thử lại** only after confirming that no save occurred. If the outcome is uncertain, retain the operation reference and check the saved result under the shared uncertain-outcome rules before permitting another save; a lost response alone is not confirmation of failure.
- **3d · Continue editing a pending update.** A valid save of reviewed changes updates the same pending revision and advances its review version. Retain unchanged proposals and evidence. A save containing only immediate-field changes, or no reviewed changes, must not replace the pending revision, clear files, reset its status or restart its review. Discarding unsaved edits affects only the current editor draft, not the submitted revision. Admin must recheck the version before deciding; a changed version requires another review.
- **3e · Subjects change again during review.** Retain previously submitted files. Require evidence appropriate to the newly proposed subjects before approval; evidence for an earlier subject proposal does not automatically verify another subject. A supplement belongs to the same pending update and must not erase other evidence.

**Postconditions**

- **Success** The Tutor can reopen the updated teaching profile. Public profile views expose fields approved for display.
- **Failure** The previously saved profile remains available.

**Special requirements**

**Field-publication table — authoritative for UC-09 and UC-10**

| Field group | Publication rule |
|---|---|
| Teaching format and effective teaching area (`formats`, `areas`) | Publish after a valid save, including when the same save contains reviewed fields. Online-only teaching has no effective area; its retained draft choice is inactive. |
| Applicant group (through credential update), subjects, grades/levels, teaching experience, introduction, methods and strengths (`subjects`, `levels`, `experience`, `introduction`, `methods`, `strengths`) | Save as a pending revision. The last approved values remain public until Admin approval. This also applies when only introduction, methods or strengths are edited. |

- The final review and Admin comparison include every changed reviewed field. Approval publishes all reviewed fields from the approved revision before clearing it. It must not copy an old snapshot of `formats` or `areas` over a later valid immediate-field save. Rejection preserves the approved public values and current verification, with recorded feedback. The same table applies to both a single-field save and a mixed save; no parallel field list may redefine it.
- New-subject evidence can be added to the same pending revision through a private supplement action, using the UC-07.1 file rules (PDF, PNG, JPG/JPEG, maximum 10 MB/file). The supplement updates the revision version and becomes available to Admin under UC-09. Admin reviews the new-subject evidence before approval. Supplements do not publish the new subject or create a second pending revision.
- Applicant group is published from the latest approved verification only. UC-07 retains a proposed group privately; UC-08 displays its update status separately. UC-09 compares and approves the proposed group and its required evidence. Pending or rejected updates never change the public group. Account identity remains owned by Auth.
- Evidence supplementation follows the same uncertain-outcome protocol as profile saving: preserve selected files and the operation reference, check the recorded result before retry, and apply a confirmed supplement exactly once. Only confirmed storage advances the visible revision version. Recheck ownership and revision before applying a result; an unresolved result must not show success or permit duplicate upload.
- Credential replacement starts an update application through UC-07 and UC-07.1, reviewed through UC-09. UC-08 displays current verification and update status separately.
- At most one update is pending per Tutor in this flow. Teaching edits and credential replacement share its latest submitted teaching snapshot and private evidence. Reopening either entry point preserves that snapshot; saving one must not erase changes submitted through the other. The effective public profile, submitted revision and unsaved editor draft are distinct. A successful credential-update submission applies valid immediate fields, while all six reviewed fields remain pending under the same table.
- Existing valid Verified Tutor eligibility continues during update review. Rejecting an update preserves the approved decision and records feedback. Approval publishes the reviewed revision.
- A tutor seeking lessons switches the same account to Learner Mode through AUTH-05. Learning actions require Learner Mode. Teaching actions require Tutor Mode and verification.
- Desired hourly tuition is omitted from Tutor registration, profile editing, public Tutor cards and profile details; lesson pricing is negotiated/specified via Learner tuition requests (`UC-14`).
- The **Tạo CV bằng AI** entry button on **Hồ sơ gia sư** uses standard shared button styling and acts as a clean integration boundary (`UC-25` / `AI-02`) so another team member can connect the AI CV generator directly without restructuring UC-10. User-facing copy must not expose use-case IDs (`UC-25`, `AI-02`) or developer notes.

**Mixed-save example for UI and backend**

Tutor A currently teaches **Toán** with format **Trực tuyến và trực tiếp** in **Quận 5**. In one edit, A adds **Vật lý**, updates teaching areas to **Quận 3, Quận 5**, and selects **Lưu hồ sơ** once.

| Moment | Public view seen by the Learner | Private pending revision |
|---|---|---|
| Before saving | Toán · Trực tuyến và trực tiếp · Quận 5 | None |
| Save succeeds | **Toán · Trực tuyến và trực tiếp · Quận 3, Quận 5** | Proposed subjects: Toán, Vật lý; awaiting Admin review |
| A adds evidence during review | **Toán · Trực tuyến và trực tiếp · Quận 3, Quận 5** | Same revision, now including the new-subject evidence for Admin |
| Admin approves | **Toán, Vật lý · Trực tuyến và trực tiếp · Quận 3, Quận 5** | Approved decision and reviewed evidence recorded |
| Admin rejects instead | **Toán · Trực tuyến và trực tiếp · Quận 3, Quận 5** | Rejection feedback; current verification remains valid |

The backend saves the immediately effective fields (`formats`, `areas`) and the review revision in one successful save operation. A failed save changes neither. Approval or rejection must not roll back or overwrite a later valid format/area change. Public views read effective values; pending subjects and private evidence are visible only to the owner and authorized Admin.

**Continue-editing example:** A has submitted **Toán, Vật lý** with a supporting file while the public subject remains **Toán**. Reopening the editor shows **Toán, Vật lý**. A changes only strengths and saves: the same pending update retains Vật lý and the file. A later changes only teaching format to **Trực tuyến**: the updated format (and inactive area) becomes public without resetting that update. Canceling another unsaved edit preserves all submitted proposals. Admin approval publishes the reviewed subjects and strengths while keeping **Trực tuyến**.

**Current prototype walkthrough**

Open `#/profile` and `#/profile/edit` in the Tutor HTML. Confirm that desired hourly tuition is no longer collected or displayed, that **Tạo CV bằng AI** is pre-wired on **Hồ sơ gia sư** as the `UC-25` / `AI-02` handoff slot, that **Xem lịch dạy** is removed from **Hồ sơ gia sư** (Tutors open **Lịch dạy** from the Tutor Mode header), and that there is no account-name or avatar editing action.

![Verified tutor profile without desired hourly tuition and with the pre-wired Tạo CV bằng AI entry button, desktop 1440 px](../images/tutor-profile-and-schedule/uc10-profile-gencv-desktop.png)

<details>
<summary>Verified tutor profile with Tạo CV bằng AI — mobile 390 px</summary>

![Verified tutor profile without desired hourly tuition and with the pre-wired Tạo CV bằng AI entry button, mobile 390 px](../images/tutor-profile-and-schedule/uc10-profile-gencv-mobile.png)

</details>

![Tutor profile editor step 2 — introduction, experience, methods and strengths without desired hourly tuition, desktop 1440 px](../images/tutor-profile-and-schedule/uc10-edit-profile-no-rate-desktop.png)

<details>
<summary>Earlier Tutor illustrations — historical, not the current UI contract</summary>

The following images were captured before account/avatar editing and desired hourly tuition were removed from Tutor and before the **Tạo CV bằng AI** entry button was added. They are retained as historical assets only; any avatar-change action or desired hourly tuition visible in them is obsolete. Use the current HTML, screenshots above and rules above for implementation.

**Prototype screens**

![Saved teaching profile with verified status and hourly rate, basic flow step 1](../images/tutor-profile-and-schedule/uc10-teaching-profile.png)

![Edit subjects, levels, formats and teaching areas, basic flow step 2](../images/tutor-profile-and-schedule/uc10-edit-teaching-details.png)

![Edit hourly rate, introduction and teaching experience, basic flow step 3](../images/tutor-profile-and-schedule/uc10-edit-rate-experience.png)

![Updated teaching profile and saved confirmation, basic flow step 4](../images/tutor-profile-and-schedule/uc10-profile-saved.png)

![Invalid hourly rate is identified while other edits are retained, alternative flow 3a](../images/tutor-profile-and-schedule/uc10-profile-validation.png)

![Confirm whether to continue editing or discard profile changes, alternative flow 3b](../images/tutor-profile-and-schedule/uc10-discard-profile-changes.png)

![Profile save failure preserves input and offers retry, alternative flow 3c](../images/tutor-profile-and-schedule/uc10-profile-save-error.png)

![Administrator compares proposed profile changes with the approved version](../images/tutor-profile-and-schedule/uc10-update-admin-review.png)

![Mixed save publishes the new rate while preserving the approved subject](../images/tutor-profile-and-schedule/uc10-mixed-save-pending.png)

![Tutor supplements new-subject evidence on the same pending revision](../images/tutor-profile-and-schedule/uc10-subject-evidence.png)

![New subject appears after Admin approval, with the new rate retained](../images/tutor-profile-and-schedule/uc10-mixed-save-approved.png)

**Continue the same pending update — alternative flow 3d**

![Editor reopens the submitted subject proposal instead of the older public subject](../images/tutor-profile-and-schedule/uc10-continue-pending-desktop.png)

<details>
<summary>Mobile: continue editing the pending update</summary>

![Pending-update notice and retained subjects on mobile](../images/tutor-profile-and-schedule/uc10-continue-pending-mobile.png)

</details>

![A later tuition-only save preserves the pending subject, strengths and previously submitted evidence](../images/tutor-profile-and-schedule/uc10-pending-preserved.png)

**Teaching information submitted with replacement credentials — UC-07 / UC-09 / UC-10**

![Admin reviews the submitted teaching changes together with replacement credentials](../images/tutor-profile-and-schedule/uc10-credential-teaching-review.png)

![Approval publishes the teaching information submitted with credentials and keeps the latest tuition](../images/tutor-profile-and-schedule/uc10-credential-teaching-approved.png)

<details>
<summary>Mobile: approved credential and teaching update</summary>

![Approved teaching information and declared experience on mobile](../images/tutor-profile-and-schedule/uc10-credential-teaching-approved-mobile.png)

</details>

**New profile without declared experience**

![Approved new profile uses only the submitted information and shows no invented experience](../images/tutor-profile-and-schedule/uc10-no-experience-desktop.png)

<details>
<summary>Mobile: experience not declared</summary>

![The mobile profile explicitly shows that teaching experience was not declared](../images/tutor-profile-and-schedule/uc10-no-experience-mobile.png)

</details>

**Kiểm tra phương pháp và điểm mạnh trước khi lưu**

Bản tóm tắt hiển thị đầy đủ phương pháp và điểm mạnh vừa sửa. Sau khi lưu, các nội dung này chờ Admin duyệt; hồ sơ công khai vẫn giữ giá trị đã được duyệt trước đó.

![Tóm tắt phương pháp và điểm mạnh trước khi lưu trên desktop](../images/tutor-profile-and-schedule/uc10-review-methods-strengths-desktop.png)

<details>
<summary>Xem trên mobile</summary>

![Tóm tắt phương pháp và điểm mạnh trước khi lưu trên mobile](../images/tutor-profile-and-schedule/uc10-review-methods-strengths-mobile.png)

</details>

**Hồ sơ công khai sau khi được duyệt**

Sau khi Admin phê duyệt, hồ sơ công khai hiển thị cả phương pháp và điểm mạnh mới; học phí, hình thức và khu vực đã lưu vẫn được giữ nguyên.

![Phương pháp và điểm mạnh đã duyệt xuất hiện trên hồ sơ công khai desktop](../images/tutor-profile-and-schedule/uc10-reviewed-methods-strengths-desktop.png)

<details>
<summary>Xem trên mobile</summary>

![Phương pháp và điểm mạnh đã duyệt xuất hiện trên hồ sơ công khai mobile](../images/tutor-profile-and-schedule/uc10-reviewed-methods-strengths-mobile.png)

</details>

</details>

## UC-11 / TUT-05 · View Calendar

**Actors** Verified Tutor in Tutor Mode.

**Description** Opened from the **Lịch dạy** tab in the Tutor Mode header navigation, read recorded lessons and compare them with Learner availability during the center's first-month monitoring of each class, and provide the **Báo lịch học** handoff entry button to delegate eligible authorized classes (`engagement_id`) to Nguyễn Thúy Hiền's `UC-17a` schedule-reporting flow ([insurance-specifications.md](insurance-specifications.md)). Learners choose fixed schedules or arrange-later schedules. UC-11 displays current source data and delegates schedule reporting; it does not implement the reporting form, payment, or assignment logic.

**Preconditions** Signed in, verified, in Tutor Mode and authorized to read the records. Empty calendars are valid. No Tutor private availability calendar is collected.

**Basic flow**

1. Open **Lịch dạy** from the **Lịch dạy** tab in the Tutor Mode header navigation. Default to recorded lessons for all classes currently monitored, in Asia/Ho_Chi_Minh (UTC+7). The **Lịch dạy** page banner exposes the **Báo lịch học** handoff entry action for authorized classes requiring schedule reporting. Desktop supports week/list views; compact screens show a chronological list grouped by date.
2. Select a class in **Đối chiếu giờ rảnh** to overlay all its Learner-published windows in the displayed period. Keep other classes' recorded lessons visible. Availability uses a dashed outline and **Giờ rảnh của người học · Chưa thống nhất lịch**; recorded lessons use solid surfaces with class names and actual trial/official labels.
3. Compare intervals on the same date. For example, an availability window 18:00–21:00 overlapping a recorded lesson 19:00–20:00 remains visible in full; mark only 19:00–20:00 as overlapping and name the conflicting class. Split at every intersection boundary when multiple lessons overlap. Adjacent intervals touching at an endpoint are not conflicts. Canceled lessons do not block time. Availability from another unconfirmed class is not a booked conflict.
4. If two recorded lessons overlap, retain both and label the intersecting time and class. Warnings are informational: do not reject, assign, reschedule or cancel anything. Lack of overlap is not proof of private Tutor availability.
5. Read the time, class, actual lesson type, status and overlap warnings directly on calendar entries. Entries are not clickable and do not open a detail screen or dialog. The list view additionally shows Learner, teaching format, stored fee plan, scheduling mode and class-specific monitoring dates inline. Select **Đã kết thúc theo dõi** to review older records. Do not generate recurring sessions beyond the source monitoring period.
6. When the source records an agreed schedule, show its recorded sessions using the same presentation as fixed schedules and stop showing that class as unresolved availability. Preserve other classes. A failed or unknown report does not constitute a recorded schedule; UC-11 keeps the last confirmed data.

**Alternative flows**

- **1a · Empty period or filter.** Explain the empty state and allow week/filter navigation. Unresolved classes remain selectable even if there are no recorded lessons in the week.
- **1b · Retrieval fails.** Show an error and retry, not sample records as a substitute.
- **1c · Session expires/access denied.** Withhold private records and delegate to Auth.
- **1d · Tutor selects Báo lịch học.** Selecting **Báo lịch học** on **Lịch dạy** hands off an eligible, authorized class context (`engagement_id`) to Nguyễn Thúy Hiền's `UC-17a` schedule-reporting page (`/bookings/[engagementId]/schedule-report`). Applicable classes follow `UC-17a` rules: prepaid + flexible (report weekly weekdays), postpaid + fixed (report first-trial date/time), and postpaid + flexible (report weekly weekdays and first-trial date/time) that are assigned to the verified Tutor, with verified payment and released Learner contact. Prepaid + fixed, already-reported, and unpaid/unreleased classes are excluded from pending schedule-report candidates. When multiple eligible classes exist, let the Tutor choose which authorized class to hand off (prioritizing the class currently selected in **Đối chiếu giờ rảnh** when applicable); when no eligible class awaits reporting, explain clearly in Vietnamese without inventing a deadline or mutating data. All reporting validation, weekday/trial inputs, 24-hour deadlines, notifications, and persistence remain owned by `UC-17a`.
- **2a · No pending availability.** Show the recorded calendar without an availability overlay.
- **3a · Multiple conflicts or partial overlap.** Identify every affected interval and class in both week and list views; do not hide overlapping records.
- **5a · Metadata missing.** Show unavailable type/plan/monitoring dates explicitly rather than infer them. No reporting deadline is required for viewing a calendar.
- **5b · Monitoring finished.** Keep historical records read-only. Monitoring dates/status are class-specific source data, not a global calendar-month calculation.

**Postconditions** The Tutor reads and compares schedules. Viewing or filtering records no report, booking, payment, attendance, confirmation or cancellation.

**Special requirements and ownership**

- UC-14 supplies posted fixed schedules and Learner availability. UC-17/17a supplies recorded agreed schedules and trial information; the payment owner supplies the stored plan. These are semantic integration requirements, not new backend schema or enum definitions.
- The **Báo lịch học** handoff entry button is hosted on **Lịch dạy** (`UC-11`), opened from the Tutor Mode header tab, and passes only the authorized class context (`engagement_id`) to Nguyễn Thúy Hiền's `UC-17a` reporting page ([insurance-specifications.md](insurance-specifications.md)). UC-11 contains no reporting form, weekday picker, first-trial input, 24-hour deadline calculator, or report submission mutation; all `UC-17a` business logic, authorization/deadline enforcement, and persistence remain owned by Nguyễn Thúy Hiền.
- Display the stored fee option and rate independently of lesson type. Vision/Model govern eligibility: 01/12/2026–31/01/2027 prepaid 30% or eligible postpaid 35%; new commitments from 01/02/2027 prepaid 35%; valid pilot deposits retain postpaid terms. Do not reinterpret old commitments using today's date or hardcode prepaid as 30%.
- UC-11 does not start a 24-hour timer or decide payment/reporting deadlines. The source modules own those rules; a non-applicable reporting deadline is not missing calendar data.
- Preserve shared typography, colors, micro-animation/reduced-motion rules (`shared-ui-ux-guidelines.md` Section 12), readable 14 px state labels, keyboard focus and mobile hit areas. Use text and dashed/solid treatment as well as color. Current UC-11 screenshots are included below; they show local prototype fixtures, not production records.

**Prototype walkthrough**

Open [the Tutor prototype](prototype-tutor-profile-academic-verification-and-schedule.html), choose **Gia sư đã xác minh** in reviewer controls, then **Lịch dạy**. Select **Hóa lớp 11** to compare 18:00–21:00 with Toán 19:00–20:00 on the next day. Three days ahead, Toán and Vật lý overlap at 19:30–20:00 and both remain visible. Five days ahead, the canceled Toán record does not block the Hóa window. Switch between list/week, change the selected class or monitoring filter, and read the information inline without opening another screen. Select **Báo lịch học** from the **Lịch dạy** banner to inspect the eligible-class handoff dialog linking to `prototype-schedule-report.html`: only **Hóa lớp 11** (assigned to the Tutor, verified payment, released contact) appears, while **Ngữ văn lớp 7** (unverified payment / unreleased contact), **Toán lớp 9** (prepaid + fixed), **Vật lý lớp 10** / **Tiếng Anh lớp 8** (already reported), and **Toán lớp 6** (monitoring ended) are excluded. Fixtures include prepaid 30%, prepaid 35% and postpaid trial/official sessions. All data is local simulation; this is not a production integration test.


**Prototype screenshots — UC-11**

Ảnh chụp toàn trang từ prototype HTML hiện tại bằng Chrome: desktop 1.440 px, mobile 390 px. Ngày và lớp trong ảnh là dữ liệu mô phỏng; không chứng minh kết nối UC-14/UC-17 hoặc backend đã hoàn tất. Các ảnh này thay bộ ảnh lịch học thử cũ làm minh họa hiện hành cho UC-11.

**Lịch tổng theo tuần — basic flow 1**

Các buổi đã ghi nhận của nhiều lớp, gồm học thử, chính thức và lịch hủy; chưa bật lớp giờ rảnh.

![Lịch tổng theo tuần — basic flow 1](../images/tutor-profile-and-schedule/uc11-view-calendar-overview-desktop.png)

**Đối chiếu giờ rảnh — basic flows 2–4**

Giữ lịch tất cả lớp; chỉ đánh dấu các đoạn trùng trong khung giờ rảnh Hóa lớp 11. Hai buổi đã ghi nhận trùng nhau vẫn hiển thị đầy đủ.

![Đối chiếu giờ rảnh — basic flows 2–4](../images/tutor-profile-and-schedule/uc11-view-calendar-overlay-desktop.png)

**Điểm vào Báo lịch học — alternative flow 1d**

Chọn **Báo lịch học** trên banner **Lịch dạy** để mở hộp thoại chọn lớp đủ điều kiện (đã nhận lớp, đã xác nhận thanh toán, đã mở liên hệ như **Hóa lớp 11**) chuyển sang trang Thông báo lịch học (`UC-17a`), loại trừ lớp chưa thanh toán/chưa mở liên hệ (**Ngữ văn lớp 7**), lớp trả trước có lịch cố định (**Toán lớp 9**) và các lớp đã báo lịch hoặc hết thời gian theo dõi.

![Điểm vào Báo lịch học — alternative flow 1d](../images/tutor-profile-and-schedule/uc11-schedule-report-handoff-desktop.png)

**Danh sách theo ngày — basic flows 1–4**

Cùng dữ liệu đối chiếu trong chế độ danh sách trên desktop, kèm người học, hình thức, gói phí và thời gian theo dõi ngay trên từng mục; không có màn chi tiết.

![Danh sách theo ngày — basic flows 1–4](../images/tutor-profile-and-schedule/uc11-view-calendar-list-desktop.png)

**Danh sách trên mobile — basic flows 1–4**

Viewport 390 px: các buổi và đoạn giao nhau được nhóm theo ngày.

![Danh sách trên mobile — basic flows 1–4](../images/tutor-profile-and-schedule/uc11-view-calendar-overlay-mobile.png)






**Lớp đã kết thúc theo dõi — alternative 5b**

Lọc lớp đã kết thúc theo dõi và chuyển về khoảng lịch cũ để xem lại.

![Lớp đã kết thúc theo dõi — alternative 5b](../images/tutor-profile-and-schedule/uc11-view-calendar-ended.png)

**Không có lịch — alternative 1a**

Giữ bộ lọc và điều hướng khi khoảng đang xem không có bản ghi.

![Không có lịch — alternative 1a](../images/tutor-profile-and-schedule/uc11-view-calendar-empty.png)

**Đang tải lịch — basic flow 1**

Trạng thái chờ dữ liệu, chưa hiển thị các bản ghi lịch.

![Đang tải lịch — basic flow 1](../images/tutor-profile-and-schedule/uc11-view-calendar-loading.png)

**Lỗi tải lịch — alternative 1b**

Thông báo lỗi kèm Thử lại; không thay dữ liệu thất bại bằng lịch mẫu.

![Lỗi tải lịch — alternative 1b](../images/tutor-profile-and-schedule/uc11-view-calendar-load-error.png)


**Không đủ quyền — alternative 1c**

Màn Tutor từ chối hiển thị dữ liệu lịch riêng tư. Không minh họa hoặc triển khai màn đăng nhập của Auth.

![Không đủ quyền — alternative 1c](../images/tutor-profile-and-schedule/uc11-view-calendar-forbidden.png)

## Tutor-owned form and profile presentation

- Collect subjects, specific grades, teaching formats, teaching areas (when offline is included), introduction and teaching methods. Strengths are optional. Institution and academic/professional details remain required; do not introduce age/GPA thresholds.
- Do not collect or display desired hourly tuition (`Học phí mong muốn`) in Tutor registration, profile editing, verification receipts, Admin review or public Tutor profiles. Class brokerage fee plans shown read-only in UC-11 remain governed by UC-14 / UC-18.
- Do not collect a separate teaching-address field or profile headline. An online-only selection disables and dims the teaching-area control, makes it optional and excludes its retained draft value from effective public teaching areas. Selecting offline, including both formats, enables the control and requires an area. Switching back restores the draft selection.
- Apply the authoritative UC-10 field-publication table to immediate (`formats`, `areas`) and reviewed (`subjects`, `levels`, `experience`, `introduction`, `methods`, `strengths`) changes; production API/UI synchronization remains a separate implementation task.
- Provide a pre-wired **Tạo CV bằng AI** entry button on **Hồ sơ gia sư** (`UC-10`) as the integration boundary for `UC-25` / `AI-02`, consistent with how other unintegrated feature entry points are scaffolded in the platform.
- Use **Lịch dạy** in Tutor Mode header navigation as the sole Tutor entry to `UC-11` (without a duplicate **Xem lịch dạy** button inside **Hồ sơ gia sư**), host the **Báo lịch học** handoff entry button on **Lịch dạy** delegating eligible classes to `UC-17a`, and apply shared micro-animation tokens and `prefers-reduced-motion: reduce` rules (`shared-ui-ux-guidelines.md` Sections 3, 5, and 12).
- The final review groups each evidence category with its actual file controls directly underneath; do not duplicate a filename summary and a combined file list. Show names, sizes and image thumbnails where available, with preview and a return to the relevant upload category.
- Display the account name as read-only shared data, separate from **Họ và tên theo CCCD** in the private application. UC-10 contains no account-name or avatar update controls. All account editing belongs to Hiển.
- This revision changes only Tutor-owned specifications, PA4 change log (`change-tutor-profile-academic-verification-and-schedule-specifications.md`), HTML simulation and affected Tutor screenshots. PDF, shared files, teammate modules and production frontend/backend/database are outside this specification revision. The public home, Auth/account interfaces, AI CV generator (`UC-25`), applications, class board, messages, transactions and booking mutations remain with their owners; Tutor retains only its shared shell and required read-only context/entry handoffs. Existing registration illustrations that precede the clarified account/CCCD labels are superseded where updated screenshots and the current HTML apply.


**Updated Tutor form illustrations**

![Online-only teaching disables area selection](../images/tutor-profile-and-schedule/uc07-teaching-online.png)

![Offline teaching enables the required area field](../images/tutor-profile-and-schedule/uc07-teaching-offline.png)

![Introduction, teaching methods and optional strengths](../images/tutor-profile-and-schedule/uc07-teaching-methods.png)
