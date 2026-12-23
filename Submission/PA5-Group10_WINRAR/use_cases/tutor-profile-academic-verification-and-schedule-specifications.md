# Tutor Profile, Academic Verification & Schedule Use-Case Specifications
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

## Shared Requirements for These Use Cases
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

These requirements define presentation, interaction, fields, permissions and business transitions for the Tutor Profile and Schedule screens. The screens reuse the application header, layout, typography and components. Use-case IDs and technical contracts below are documentation for developers and reviewers.

**Access and authentication**

| Screen or action | Required access |
|---|---|
| Browse published Tutor listings and approved public profile fields | Public access; private credentials remain hidden |
| Open or submit a Tutor application; view verification status and submitted evidence | Signed-in owner; becoming an applicant does not require existing Verified Tutor status |
| Manage the teaching profile or access private teaching calendar data | Signed-in, verified Tutor in Tutor Mode, with ownership checks |
| Review applications and credentials; approve or reject; manage Tutor suspension (suspend or reinstate) | Authorized Administrator |

- Check the session before displaying restricted forms or records, including direct URL access. While the session is being resolved, show a loading state rather than a form that briefly appears before redirecting.
- The entry action **Trở thành gia sư** may be visible to guests; it does not grant access to the application form. Follow UC-07 alternative flow 1c for guests.
- Backend APIs independently validate the authenticated account, ownership and permissions. A client-side role, demo cookie or hidden button is not sufficient authorization. Private requests carry a valid session access token; expired sessions require sign-in or session renewal before retrying.
- A public Tutor listing or public profile must not expose CCCD, private evidence, pending revisions or other restricted application data.

**Recorded results and API feedback**

- Show submission, upload, update or review success only after the backend confirms that the intended data or file has been saved. Confirmed unsuccessful API/database responses show an actionable error. Losing a response after sending is an unknown outcome, not proof that saving failed; reconcile it before allowing another submission. Neither case may be presented as simulated success.
- Private application, verification and profile screens retrieve the signed-in owner's recorded data. Loading failures must not display sample data as the user's current record or decision.
- Saved application, evidence and profile data must remain available after a page reload or service restart. Demonstration fixtures may be used in explicitly identified development tests, but do not satisfy the recorded-success postconditions.

**Typography and user-facing language**

- Match the shared HTML layout and approved Tutor prototype: use the shared **Inter** typography via `next/font/google` (`400`/`500`/`600`/`700`/`800`, with Vietnamese glyph support; offline HTML prototypes retain their bundled `Bridge Sans` asset) across body text, headings, navigation, form controls, buttons, status cards and dialogs. Avoid unrelated serif headings or competing page-level font families.
- Load weights strictly from the shared typography configuration without introducing unapproved font families. Use 16 px body/field values, 14 px labels/actions/status badges/step names and required instructions, 20 px section headings, and 32 px desktop / 24 px compact page titles. Reserve 12 px for nonessential metadata. Use shared typography tokens for font family, size, weight and line height. Vietnamese accents and the characters `Đ`, `đ` and `₫` must render correctly at normal and bold weights on desktop and mobile.
- User-facing titles, labels, instructions, notifications and errors must use clear Vietnamese. Do not display use-case IDs such as `UC-07` or `UC-10`, module labels such as **Phân hệ 2**, API paths, mock-state notes or developer implementation instructions. Keep these identifiers in specifications, code comments and test documentation for traceability.
- For example, display **Đăng ký làm gia sư** instead of **Đăng ký gia sư (UC-07)**. For a mixed profile update, display **Các thông tin giảng dạy, giới thiệu và kinh nghiệm đã cập nhật ngay. Thay đổi liên quan đến ảnh thẻ, CCCD, học vấn và giấy tờ đã gửi Quản trị viên xét duyệt.** instead of an explanation beginning **Theo quy tắc UC-10...**
- The HTML prototype and its linked screenshots illustrate Tutor-owned screens and user-facing copy. Authentication is supplied by the shared/Auth layer; real session validation, API authorization and durable storage remain implementation requirements. Reviewer controls may select an authenticated fixture without implementing sign-in, sign-out or account-management screens.

**Shared header, layout and components**

- Reuse one shared Header, outer main container, Footer and overlay host. The container is at most **1,200 px including gutters**; use 24 px gutters at tablet/desktop and 16 px on mobile, with a standard form at most 720 px. Inner layouts may differ without duplicating the outer container.
- The logo returns home. Guests have **Đăng nhập** at the far right; signed-in Learners/Tutors have the same-account **Người học / Gia sư** switch followed by **Tài khoản**. Schedule navigation adapts to the active mode: Learner mode uses **Lịch học**, whereas Tutor mode opens **Lịch dạy** directly from the **Lịch dạy** tab in the Tutor Mode header navigation (no duplicate **Xem lịch dạy** link is placed inside **Hồ sơ gia sư**). Applicants can open their application/status without Tutor Mode. Admin has no home/Admin or Learner/Tutor toggle and opens **Tài khoản → Quản trị**. Keep the fixed account label fully visible; the full personal name is available inside the menu.
- Account information, teaching profile and verification status are distinct destinations. Match active navigation to its actual destination; opening verification must not highlight Learner requests. Sign-out clears private in-memory drafts, selected files, review/submission state and preview URLs. Late responses from the old session cannot restore them. Persisted records remain server-owned and account-scoped.
- Use the shared tokens and semantic Button/Input/Select/Textarea/Card/Badge/Alert/Dialog/Toast variants, rather than copying legacy colors, weights or border styles. Buttons retain their size during loading and prevent duplicate activation.
- For micro-animations, consume shared motion tokens (`--motion-fast: 150ms`, `--motion-base: 200ms`, `--motion-slow: 280ms`, `--ease-standard: cubic-bezier(0.22, 1, 0.36, 1)`), animate GPU-composited properties only (`transform`, `opacity`, color/border/shadow, skeleton `background-position`), avoid persistent `transform`/`filter` stacking-context traps on `<main>` or overlay ancestors, keep functional transitions `<= 300ms`, and honor `@media (prefers-reduced-motion: reduce)`.
- Below 1,024 px, move navigation and identity controls into the compact menu. Collapse earlier if desktop labels or enlarged text no longer fit. Enter/Space toggles disclosure controls, Tab/Shift+Tab traverses links, and Escape closes and restores trigger focus. Tabbing outside closes without pulling focus back.
- Dialogs cover the full viewport, lock background scrolling, keep 16 px clearance, and use the shared 560 px width (720 px only for the approved wide variant). Scroll content without losing access to the title/actions. Move focus inside, trap Tab, support Escape and restore focus on close. Error/rejection feedback remains inline; a short toast is supplementary.
- Validate edited fields on blur and on submit. A multi-step form preserves values going back and validates before advancing. Final review includes all decision-relevant details and lets the owner preview attachments. Canceling/replacing a file preserves the last valid attachment until a valid replacement is ready.
- For a lost submission response, keep the safe draft and operation reference in the authenticated session. Block repeating that submission, while allowing safe home/account navigation with a way back to **Kiểm tra trạng thái**. A confirmed saved result opens the existing record; confirmed absence allows explicit retry with the same reference; an inconclusive check keeps the result unknown. Backend ownership, lookup and duplicate-safe processing are required; disabling a button alone is insufficient. Sign-out clears private local recovery data; recovery across reload/restart needs the authenticated backend contract.
- Reopening a processed application shows its saved status, feedback and permitted actions, not an empty review form. Tutor verification retains approval/rejection only: `rejected` is **Bị từ chối** (error), not **Cần bổ sung**. When an Administrator suspends a Verified Tutor (`UC-09.2`), the recorded profile state maps `suspended` to **Tạm ngưng** (error) until reinstated or re-verified. No new review-decision state is introduced by the shared component examples.
- Verify presentation at 390, 768, 1,024 and 1,440 px and 200% text enlargement, including Vietnamese glyphs, normal-text contrast of at least 4.5:1, accessible focus and mobile hit areas of at least 44 × 44 px. Calendar state labels remain read-only mappings of the existing scheduling contract.

The prototype is a local simulation of UC-07 to UC-11 and reuses shared presentation assets. Tutor screens enforce access guards and hand off authentication, account editing and schedule reporting to their respective use cases. The simulation does not demonstrate production authentication, persistence or end-to-end handoff integration.

## UC-07 / TUT-01 · Submit Tutor Application & Credentials
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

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
- **1e · A verified Tutor already has a pending update.** Credential replacement and identity/academic edits continue the same pending update under UC-10, rather than discarding it or creating another pending record. Reopen its latest submitted moderated values and retained evidence, together with the latest effective immediate teaching fields. An initial unverified application remains subject to 1a.
- **1c · Guest opens the application.** Withhold the restricted form and delegate to the Auth sign-in-required interaction. Supply the protected application destination as a validated local return target. After Auth reports successful authentication and any required verification, recheck access and application state, then open the owned application for explicit review/submission; do not auto-submit. Cancellation leaves the protected form inaccessible and returns through the shared navigation contract. The public home, sign-in prompt, account creation and sign-in are Auth/navigation destinations; UC-07 resumes only after access is confirmed.
- **1d · Session is still loading.** TutorBridge shows a loading state and postpones the access decision until the session check finishes; it must not briefly expose the restricted form or incorrectly treat a signed-in applicant as a guest.
- **2a · Missing or invalid information or evidence.** TutorBridge preserves valid input, marks the affected fields, and lets the applicant correct the details, replace a file, or correct their applicant group.
- **2b · Applicant leaves with unsaved changes.** TutorBridge asks whether to continue editing or discard the changes. Confirming discard ends the flow.
- **3a · Save is confirmed to have failed.** TutorBridge preserves the in-page draft and offers **Thử lại**. An incomplete application stays out of the review queue. A lost response follows 3c instead.
- **3b · Session expires or permission changes.** Stop further protected actions and delegate reauthentication or deny access. A request confirmed rejected for invalid authorization records no application and must not show success. If the result of a request already sent is unknown, expiry does not prove that saving failed: retain its reference and follow 3c after valid access is restored. Reauthentication does not automatically resubmit; the owner reviews the reconciled state before any explicit retry.
- **3c · Result unknown after sending.** Display **Chưa xác định được kết quả gửi**, preserve the operation reference and safe draft, and offer **Kiểm tra trạng thái**. Safe navigation stays available. Reconciliation opens an existing saved application, allows explicit retry with the same reference only after confirmed absence, or retains the unresolved state and blocks another send.

**Postconditions**

- **Success** One complete application or update revision is recorded as **Pending** and available to authorized Administrators. An existing approved verification is tracked separately during update review.
- **Failure** A confirmed unsuccessful save adds no application to the review queue. The last recorded application remains available. An unknown outcome stays unresolved until checked; the UI must not assert that no record exists merely because the response was lost.

**Special requirements** Only the applicant and authorized Administrators may access submitted credentials (NFR-10). **Họ và tên theo CCCD** is private declared identity for review, not the account display name. The latter is read-only input from the Auth/account module and remains the source for the header and displayed Tutor name. Submission, correction or approval of an application never updates the account name or avatar. **Giới tính** is collected in step 1 as optional application information: **Nam**, **Nữ**, **Khác**, or **Không muốn chia sẻ**; an empty value displays **Chưa cung cấp**. It is preserved when navigating steps and reopening the application, and appears in the final review, submitted receipt and authorized Admin review. It does not modify the Auth account; once the initial application is approved by an Administrator, approved gender becomes part of the verified public tutor profile and can be filtered on public tutor discovery (and verified tutors can subsequently update or clear optional gender directly under UC-10), while unapproved initial-application or legacy pending/rejected gender proposals remain private. Gender is not an eligibility condition.

**Prototype screens**

**Five-step registration walkthrough**

The following screenshots show one sample application progressing through all five steps in order. Each image captures the complete page, not just the first viewport. Desktop and mobile use the same data. These are Tutor-owned screens; the public home is not part of this walkthrough.

**Step 1/5 · Personal and academic information**

Declared full name matching the CCCD, optional gender, application contact information, applicant group, institution and academic/professional details. The account display name is supplied by Auth and shown read-only; submitting an application does not change it.

![Step 1 of 5 — Personal and academic information, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-01-desktop.png)

**Step 1/5 — mobile 390 px**

![Step 1 of 5 — Personal and academic information, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-01-mobile.png)

**Step 2/5 · Teaching information**

Subjects, grades, teaching formats and teaching areas. This example selects both online and offline, so the area control is enabled. Desired hourly tuition is not collected.

![Step 2 of 5 — Teaching information, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-02-desktop.png)

**Step 2/5 — mobile 390 px**

![Step 2 of 5 — Teaching information, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-02-mobile.png)

**Step 3/5 · Introduction and teaching approach**

Personal introduction, teaching methods and optional strengths.

![Step 3 of 5 — Introduction and teaching approach, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-03-desktop.png)

**Step 3/5 — mobile 390 px**

![Step 3 of 5 — Introduction and teaching approach, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-03-mobile.png)

**Step 4/5 · Verification evidence**

Categorized evidence for the selected applicant group: both CCCD sides, enrollment and academic documents. Only sample PDFs are used.

![Step 4 of 5 — Verification evidence, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-04-desktop.png)

**Step 4/5 — mobile 390 px**

![Step 4 of 5 — Verification evidence, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-04-mobile.png)

**Step 5/5 · Review and submit**

All entered details and each evidence category with its files directly underneath. The sample is shown before selecting Submit.

![Step 5 of 5 — Review and submit, desktop 1440 px](../images/tutor-profile-and-schedule/uc07-step-05-desktop.png)

**Step 5/5 — mobile 390 px**

![Step 5 of 5 — Review and submit, mobile 390 px](../images/tutor-profile-and-schedule/uc07-step-05-mobile.png)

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

Applicants can open [tutor-application-policy.pdf](../policies/tutor-application-policy.pdf) (*"Quy định nộp hồ sơ gia sư"* — the system's tutor application policy). This system document explains required documents, file requirements, private access, review, correction and update rules; its A4 page count follows the content length.

**Prototype screens**

![Student-group requirements, both CCCD sides and categorized attachments, basic flow steps 1 to 3](../images/tutor-profile-and-schedule/uc07-1-student-evidence.png)

![Applicant previews a previously submitted credential, basic flow step 3](../images/tutor-profile-and-schedule/uc07-1-owner-credential-preview.png)

![Professional-group requirements and conditional teaching-experience evidence, alternative flow 2b](../images/tutor-profile-and-schedule/uc07-1-teaching-evidence.png)

![Missing supporting details and attachment are identified beside their fields, alternative flow 2a](../images/tutor-profile-and-schedule/uc07-1-evidence-validation.png)

**Professional applicant declaring teaching experience**

These branch screenshots supplement the student-group five-step walkthrough. Step 4 collects the required place, period and supporting document; step 5 keeps those values and their files visible together, with a return action to step 4 for corrections.

![Professional step 4: declared teaching experience and required supporting evidence, desktop](../images/tutor-profile-and-schedule/uc07-professional-step-04-desktop.png)

![Professional step 5: experience place, period, files and correction action, desktop](../images/tutor-profile-and-schedule/uc07-professional-step-05-desktop.png)

**Professional experience branch — mobile 390 px**

![Professional step 4: declared experience and evidence, mobile](../images/tutor-profile-and-schedule/uc07-professional-step-04-mobile.png)

![Professional step 5: complete experience review, mobile](../images/tutor-profile-and-schedule/uc07-professional-step-05-mobile.png)

## UC-08 / TUT-02 · Track Verification Status
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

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
- **2g · Verified Tutor suspended.** When an Administrator suspends the Tutor profile under `UC-09.2`, TutorBridge displays **Tạm ngưng** (error badge), the recorded suspension reason, the acting Administrator and decision time (`UTC+7`), and explains that the public profile is hidden and Tutor Mode / new class applications (`UC-15`) are disabled until reinstated or re-verified. The owner may still inspect **Xem hồ sơ đã gửi**.

**Postconditions** The owner sees the recorded status and an available next action, or receives a retry or access message. Opening the page records no decision.

**Special requirements** Convey status in text using 14 px shared semantic badges. Map `pending` to **Chờ xét duyệt** (warning), `approved` to **Đã xác minh** (success), `rejected` to **Bị từ chối** (error), and `suspended` to **Tạm ngưng** (error) for a suspended Tutor profile. Keep current verification and update decisions separate as above. Display **Chờ xét duyệt** only after confirming that an application is recorded as pending.

**Prototype screens**

![Loading verification information, basic flow step 1](../images/tutor-profile-and-schedule/uc08-verification-loading.png)

![Pending application identifies the Administrator as the next actor, basic flow step 2](../images/tutor-profile-and-schedule/uc08-verification-pending.png)

![No application submitted and an action to register, alternative flow 2a](../images/tutor-profile-and-schedule/uc08-verification-none.png)

![Approved application offers access to Tutor Mode, alternative flow 2b](../images/tutor-profile-and-schedule/uc08-verification-approved.png)

![Rejected application shows recorded feedback and the correction action, alternative flow 2c](../images/tutor-profile-and-schedule/uc08-verification-rejected.png)

![Current verified status alongside a pending update, alternative flow 2d](../images/tutor-profile-and-schedule/uc08-update-pending.png)

![Current verified status alongside a rejected update and its feedback, alternative flow 2e](../images/tutor-profile-and-schedule/uc08-update-rejected.png)

![Verification retrieval failure offers retry, alternative flow 1a](../images/tutor-profile-and-schedule/uc08-verification-load-error.png)

![Suspended tutor verification status showing recorded reason and audit details, alternative flow 2g](../images/tutor-profile-and-schedule/uc08-verification-suspended.png)

## UC-09 / TUT-03 · Review & Audit Tutor Credentials
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

**Actors** Authorized Administrator. The Tutor Applicant or Tutor receives the recorded result and email notification via the Email Service.

**Description** An Administrator verifies a Tutor Applicant by reviewing the submitted application and credentials in the Admin Portal. A recorded approval grants Verified Tutor status.

**Preconditions** The Administrator is signed in with a system-provisioned Administrator account and has permission to verify tutors. A pending application exists for the basic flow.

**Basic flow**

1. The Administrator opens **Tài khoản → Quản trị** to access `/admin`, then selects **Xác minh gia sư**. TutorBridge verifies the session and permissions before displaying pending applications.
2. The Administrator opens an application and reviews its details and evidence against the requirements for the selected applicant group. The Administrator checks CCCD front and back, consistency with declared identity, the group’s academic/professional documents and any declared teaching experience. The Administrator evaluates suitability from the submitted information and records approval or actionable rejection feedback.
3. For revisions, the Administrator compares the proposed moderated fields (including dedicated `3:4` portrait photo, private declared CCCD full name, applicant group, institution, academic/degree details and replacement/new credentials, plus any legacy teaching fields for transition-period non-`moderated_only` revisions) against the approved profile. The Administrator selects **Phê duyệt**. TutorBridge rechecks permission and application status, records the approval, reviewer, and decision time, grants the applicant **Verified Tutor** status, and enables Tutor Mode. A revision approval publishes all reviewed fields according to the authoritative UC-10 field-publication table before clearing the pending revision; it preserves later valid immediate-field updates. This applies equally to an update submitted through the Tutor Profile 3-step editor and to replacement credentials. The comparison and approval must use the same latest submitted version; never approve the documents while silently retaining old moderated proposals. Unsaved editor values are not part of the reviewed version.
4. TutorBridge shows the saved decision, makes it available to the applicant in UC-08, and sends a decision notification email via the Email Service.

**Alternative flows**

- **1a · Queue empty.** TutorBridge shows **Không có hồ sơ chờ duyệt**.
- **1b · No valid session.** When a user opens `/admin` or a verification page directly without a valid session, TutorBridge prompts the user to sign in. The same response applies if the session expires during review.
- **1c · Insufficient permissions.** When a signed-in user lacks access to the Admin Portal or the verification page, TutorBridge shows **Bạn không có quyền truy cập trang này** and offers a link to an accessible page. Restricted records and actions remain hidden. If verification permission is lost during review, TutorBridge denies the action.
- **2a · A credential cannot load.** TutorBridge shows the affected document and offers **Thử lại**. The application remains pending.
- **3a · Administrator chooses to reject.** Follow UC-09.1 after the credential review in step 2.
- **3b · Another Administrator already recorded a decision.** TutorBridge shows the current decision and prevents a duplicate write.
- **3c · Saving fails.** TutorBridge shows an error and allows retry while the application is eligible for review.
- **3d · Review result is unknown.** Retain the operation reference and safe decision input, withhold success and block repeating the decision. Check the saved decision first: a recorded result reopens that result; confirmed absence permits an explicit retry after checking the latest permission/version; an inconclusive check keeps the outcome unknown. Safe navigation and a route back to the same status check remain available.
- **3e · Administrator manages Tutor suspension.** For an already verified or currently suspended Tutor profile, follow `UC-09.2` to suspend the Tutor with a mandatory reason or reinstate a suspended Tutor.
- **4a · Email notification delayed or failed.** The recorded approval remains saved and available to the applicant in UC-08; email delivery failure does not roll back the recorded decision.

**Postconditions**

- **Success** The decision and audit details are recorded. Approval grants Verified Tutor status and enables Tutor Mode. Rejection makes feedback available in UC-08; rejecting an update preserves the existing approved verification and profile.
- **Failure** The failed review attempt records no new decision. TutorBridge retains the most recent valid application state.

**Special requirements**

- The Admin Portal is available at `/admin`. Administrator accounts are provisioned by the system. Public registration creates accounts without the Administrator role.
- Signed-in Administrators use the shared header without a home/Admin or Learner/Tutor mode switch. The logo opens home and **Tài khoản → Quản trị** opens `/admin`, preserving the same account and permissions.
- A route guard checks access to the Admin Portal and its subroutes. Server-side role-based access control (RBAC) checks access to Admin review records and credentials (NFR-10) and permission to approve or reject an application.
- Verified Tutor status and Tutor Mode eligibility must reflect the same recorded verification decision.
- Every verification and moderation decision (approval in `UC-09`, rejection with feedback in `UC-09.1`, and suspension or reinstatement in `UC-09.2`) dispatches synchronized **In-App Notification Bell** alerts and **transactional email notifications** to the affected user in addition to updating the recorded status in `UC-08`. Identity documents (CCCD) and private verification credentials must never be attached to or exposed in notification payloads or emails.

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
3. TutorBridge shows the saved rejection, makes the feedback and resubmission action available in UC-08, and sends a rejection alert (In-App Notification Bell + Email) containing the feedback.

**Alternative flows**

- **1a · Administrator cancels.** TutorBridge closes the form and returns to the pending application.
- **2a · Feedback is blank.** TutorBridge displays an inline error and keeps the form open for correction.
- **2b · Permission changes, the decision is stale, or saving fails.** The access, conflict, or retry response from UC-09 applies. TutorBridge records no additional decision.
- **3a · Email notification delayed or failed.** The recorded rejection and feedback remain saved and available to the applicant in UC-08; email delivery failure does not roll back the recorded decision.

**Postconditions**

- **Success** The application is rejected and the applicant can correct and resubmit it through UC-07.
- **Failure** TutorBridge preserves the latest recorded decision state.

**Special requirements** Store the feedback with the decision and display the applicant-facing reason in the owner's verification status.

**Prototype screens**

![Rejection form requires applicant-facing feedback, basic flow steps 1 and 2](../images/tutor-profile-and-schedule/uc09-1-rejection-form.png)

![Blank rejection feedback produces an inline error, alternative flow 2a](../images/tutor-profile-and-schedule/uc09-1-feedback-validation.png)

![Recorded rejection feedback is available to the applicant with a resubmission action, basic flow step 3](../images/tutor-profile-and-schedule/uc08-verification-rejected.png)

### UC-09.2 · Manage Tutor Suspension

**Actors** Authorized Administrator. The affected Tutor receives the recorded status in UC-08 and an email notification via the Email Service.

**Description** This extension of UC-09 lets an Administrator suspend an active Verified Tutor or reinstate a currently suspended Tutor from the Admin verification area (`/admin`). It also includes a dedicated **Hồ sơ đề xuất tạm ngưng** referral queue receiving serious-violation referrals escalated from `UC-22`; however, a dispute ticket or referral from `UC-22` does not automatically suspend the Tutor until an authorized Administrator reviews the referral and explicitly confirms the suspension decision in `UC-09.2` (or closes the referral with **Không tạm ngưng** while preserving Verified status). Suspending a Tutor immediately removes public profile visibility, revokes active Tutor Mode eligibility, blocks teaching profile edits (`UC-10`), AI Tutor CV generation (`UC-25`), and new class applications (`UC-15`), and blocks approving pending profile revisions until reinstated or re-verified.

**Preconditions** The Administrator meets UC-09 access requirements and opens either a Verified Tutor (`verified`) or currently Suspended Tutor (`suspended`) record, or an Admin-only **Hồ sơ đề xuất tạm ngưng** referral item from `UC-22`, inside **Xác minh gia sư**.

**Basic flow**

1. From a Verified Tutor's detail view in **Xác minh gia sư** (opened directly from the Tutor list or via **Xem đề xuất** in **Hồ sơ đề xuất tạm ngưng**), the Administrator selects **Tạm ngưng gia sư**. TutorBridge opens a suspension dialog with a mandatory **Lý do tạm ngưng** field and explains the immediate effects (hiding the public profile, revoking Tutor Mode / blocking new class applications, and notifying the Tutor via their confirmed account email address).
2. The Administrator enters the suspension reason and selects **Xác nhận tạm ngưng**. TutorBridge rechecks Administrator permissions and the current Tutor profile state/version, atomically records status `suspended` (**Tạm ngưng**), the suspension reason, acting Administrator, and decision timestamp (`UTC+7`), closes any matching pending **Hồ sơ đề xuất tạm ngưng** referral as **Đã tạm ngưng**, hides the Tutor from public discovery (`UC-12`, `UC-13`, `UC-24`), revokes Tutor Mode eligibility (`is_tutor = false` and switches active mode to Learner), blocks teaching-profile mutations (`UC-10`), AI Tutor CV generation (`UC-25`), and new class applications (`UC-15`), and blocks approving pending profile revisions.
3. TutorBridge displays the saved **Tạm ngưng** status and audit details, updates UC-08 to show the suspension status and reason, and sends a suspension alert (In-App Notification Bell + Email) to the Tutor without attaching CCCD or private documents.

**Alternative flows**

- **1a · Administrator cancels.** TutorBridge closes the suspension, dismissal, or reinstatement dialog without changing the Tutor's status or closing a pending referral.
- **1b · Administrator reinstates a suspended Tutor.** From a **Tạm ngưng** Tutor's detail view, the Administrator selects **Gỡ tạm ngưng**. TutorBridge opens a reinstatement confirmation dialog with an optional **Ghi chú khôi phục** field explaining that the Tutor's last approved teaching profile will become publicly visible again and Tutor Mode eligibility will be restored. Upon confirmation (**Xác nhận gỡ tạm ngưng**), TutorBridge rechecks permissions and current state/version, atomically records `verified` (**Đã xác minh**), reviewer, timestamp (`UTC+7`), and optional internal note, restores public visibility and Tutor Mode eligibility, updates UC-08, and sends a reinstatement notification email via the Email Service (without exposing internal notes or attaching private credentials). *(Re-application via UC-07 and re-approval via UC-09 also remains a valid path when updated credentials are required.)*
- **1c · Administrator reviews a serious-violation referral from UC-22 (`Hồ sơ đề xuất tạm ngưng`).** From **Hồ sơ đề xuất tạm ngưng** in **Xác minh gia sư**, the Administrator opens **Xem đề xuất** to inspect the dispute source reference (`UC-22`), violation summary, and current Tutor profile without triggering any automatic suspension. The Administrator chooses either **Tạm ngưng gia sư** (continuing Basic Flow Steps 1–3) or **Không tạm ngưng**, optionally entering an internal **Ghi chú xử lý (tùy chọn)** and confirming (**Xác nhận không tạm ngưng**). Dismissing the referral closes it as **Không tạm ngưng**, keeps the Tutor **Đã xác minh** with public visibility intact, and sends no penalty email.
- **2a · Suspension reason is blank.** TutorBridge displays an inline error beneath **Lý do tạm ngưng** and keeps the dialog open for correction.
- **2b · Permission changes, state conflict, saving fails, or result is unknown.** The RBAC denial, optimistic-concurrency conflict check, retry handling, and uncertain-outcome reconciliation rules from UC-09 (`1b`, `1c`, `3b`, `3c`, `3d`) apply without recording an inconsistent transition.
- **3a · Email notification delayed or failed.** The recorded **Tạm ngưng** or **Đã xác minh** status and reason remain saved and visible to the Tutor in UC-08; email delivery failure does not roll back the state change.

**Postconditions**

- **Success** Suspending hides the Tutor's public profile, revokes Tutor Mode access, blocks new class applications and pending-revision approvals, records the reason and audit details, updates any linked **Hồ sơ đề xuất tạm ngưng** record, and notifies the Tutor in UC-08 and by confirmed account email. Dismissing a referral closes it as **Không tạm ngưng** while keeping the Tutor **Đã xác minh**. Reinstating restores **Đã xác minh** status, public visibility of the last approved teaching profile, and Tutor Mode eligibility, with audit details and confirmed-email notification.
- **Failure** No status transition is recorded; TutorBridge retains the previous valid Tutor state.

**Special requirements**

- Enforce server-side Administrator RBAC before any suspension, referral-queue, or reinstatement lookup or mutation; non-admin users and Learners must never view or trigger referral/suspension actions, and pending **Hồ sơ đề xuất tạm ngưng** items remain hidden from `UC-08` and public Learners prior to a confirmed suspension decision.
- Require a non-empty **Lý do tạm ngưng** when suspending a Tutor; store suspension, referral-decision, and reinstatement audit metadata (`actor`, `timestamp`, `reason` / optional internal `note`) and synchronize profile visibility and active-role eligibility atomically.
- Exclude suspended Tutors from public Tutor directory/detail views (`UC-12`, `UC-13`), AI Tutor search results (`UC-24`), Tutor Mode operations (`UC-10`, `UC-25`), and new class applications (`UC-15`), while never exposing internal suspension/reinstatement notes or private documents to public Learners. A serious-violation referral from `UC-22` requires an explicit Administrator decision in `UC-09.2` and never suspends a Tutor automatically.

**Prototype screens**

![Admin verification queue displaying Hồ sơ đề xuất tạm ngưng alongside application queue, desktop 1440 px](../images/tutor-profile-and-schedule/uc09-2-referral-queue-desktop.png)

![Admin verification queue displaying Hồ sơ đề xuất tạm ngưng on mobile, 390 px](../images/tutor-profile-and-schedule/uc09-2-referral-queue-mobile.png)

![Serious-violation referral detail showing dispute reference and Tạm ngưng gia sư / Không tạm ngưng actions, desktop 1440 px](../images/tutor-profile-and-schedule/uc09-2-referral-detail-desktop.png)

![Serious-violation referral detail on mobile, 390 px](../images/tutor-profile-and-schedule/uc09-2-referral-detail-mobile.png)

![Confirmation dialog for closing a referral without suspending the Tutor (Không tạm ngưng), alternative flow 1c](../images/tutor-profile-and-schedule/uc09-2-referral-dismiss-dialog.png)

![Closed referral recorded as Không tạm ngưng while preserving Đã xác minh status, alternative flow 1c](../images/tutor-profile-and-schedule/uc09-2-referral-dismissed-state.png)

![Verified tutor detail in Admin Portal with Tạm ngưng gia sư action, basic flow step 1](../images/tutor-profile-and-schedule/uc09-2-suspend-action.png)

![Suspension confirmation dialog with mandatory Lý do tạm ngưng field, basic flow step 1](../images/tutor-profile-and-schedule/uc09-2-suspend-dialog.png)

![Blank suspension reason produces an inline error, alternative flow 2a](../images/tutor-profile-and-schedule/uc09-2-suspend-validation.png)

![Saved suspended state with reason, audit trail, email notice, and Gỡ tạm ngưng action, basic flow step 3](../images/tutor-profile-and-schedule/uc09-2-suspended-state.png)

![Reinstatement confirmation dialog with optional note, alternative flow 1b](../images/tutor-profile-and-schedule/uc09-2-reinstate-dialog.png)

![Reinstated verified tutor state after Gỡ tạm ngưng, alternative flow 1b](../images/tutor-profile-and-schedule/uc09-2-reinstated-state.png)

## UC-10 / TUT-04 · Manage Tutor Teaching Profile
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

**Actors** Verified Tutor.

**Description** The Tutor views and updates their comprehensive teaching and verification profile inside **Hồ sơ gia sư**. View Mode organizes the profile into a left identity rail (`3:4` portrait card photo, read-only Auth display name, immutable `tutor_code`, verified badge, public/private visibility badge, private declared CCCD full name, phone, email, verification timestamp) alongside five clear cards (`Giới thiệu & Môn học và cấp học`, `Kinh nghiệm giảng dạy`, `Phương pháp và điểm mạnh`, `Trình độ học vấn & chuyên môn`, and `Hình ảnh & giấy tờ xác minh`), displaying explicit `Công khai` vs `Riêng tư · Không công khai` markers and a single banner **Chỉnh sửa hồ sơ** button. Desired hourly tuition is neither collected nor displayed on the Tutor profile, and no `"liên hệ admin"` guidance appears on the screen. The Tutor profile also provides a pre-wired **Tạo CV bằng AI** entry button serving as the integration slot for the AI CV Generator feature (`UC-25` / `AI-02`) without implementing AI generation inside UC-10. The field-publication table below is authoritative for this use case and its two-tier review flow. Auth account display name and Auth account avatar editing belong to UC-06, while updates to the separate `3:4` tutor card portrait (`tutor_avatar_url`), private declared CCCD full name (`declared_full_name`), applicant group, institution, academic/degree details and verification credentials go through Administrator review under UC-09.

**Preconditions** The Tutor is signed in, in Tutor Mode, and authorized to edit their own teaching profile.

**Basic flow**

1. The Tutor opens **Hồ sơ gia sư**. TutorBridge displays the saved five-card teaching & verification profile (without desired hourly tuition), private identity rail, compact private credential rows with **Xem** modal previews for stored/pending documents (preventing direct CCCD image exposure on the main overview screen), and available actions, including a single **Chỉnh sửa hồ sơ** button and **Tạo CV bằng AI** (pre-wired handoff entry for `UC-25` / `AI-02`). Teaching schedule access is reached directly from the **Lịch dạy** tab in the Tutor Mode header navigation rather than duplicated inside **Hồ sơ gia sư**.
2. The Tutor selects **Chỉnh sửa hồ sơ**, opening a three-step wizard (`1. Giảng dạy & Giới thiệu`, `2. Định danh, Học vấn & Giấy tờ`, `3. Kiểm tra & Lưu`) with inline per-field publication markers (`Cập nhật ngay` vs `Cần Admin duyệt` / `Đã sửa · Chờ Admin duyệt`) next to each control. With no pending revision, moderated fields initialize from approved values. With a pending revision, moderated fields come from its latest submitted version (`Bạn đang chỉnh tiếp bản chờ duyệt`), while Step 1 immediate fields always reflect the latest effective profile.
3. In Step 1, the Tutor edits immediate fields (`is_public`, teaching formats, 17 Ho Chi Minh City districts, optional gender, subjects with removable custom subject chips, grade levels, `1–5` multi-entry teaching experience milestones `{workplace, period, summary}`, bio, teaching methods and strengths). In Step 2, the Tutor inspects existing stored CCCD/student card/degree/teaching-proof thumbnails rendered inline via owner-scoped short-lived signed URLs (and PDF tiles for PDF documents) and may update the `3:4` tutor portrait, private declared CCCD full name, applicant group, institution, academic details, upload new credentials (including `teaching_proof`), or confirm removing a pending server attachment (with an explicit confirmation dialog explaining the immediate server change). In Step 3, the Tutor reviews two clean change groups (**1. Thông tin cập nhật ngay khi lưu** and **2. Mục gửi Quản trị viên xét duyệt**) — with an online-only profile showing **Không áp dụng** for active teaching area while retaining its draft selection — and selects **Lưu hồ sơ**. TutorBridge checks ownership and validates the changes, then applies the field-publication table below.
4. TutorBridge applies valid Step 1 immediate changes directly on `tutor_profiles` (dual-writing multi-entry experience to legacy summary fields for search/CV compatibility), even when the same save submits Step 2 moderated updates. If any Step 2 field or file changed, TutorBridge creates or updates the single `moderated_only` pending revision reviewed via UC-09 while keeping previously approved portrait/CCCD name/academic values active until approval.

**Alternative flows**

- **1a · The profile cannot be loaded.** TutorBridge shows the error and offers **Thử lại**.
- **1b · Session expires, or the account loses edit permission.** TutorBridge requests sign-in or denies access and stops further protected actions. Only a confirmed authorization rejection means the save made no change. If a save was already sent and its result is unknown, reconcile the saved result after valid access is restored before any explicit retry, following the shared uncertain-outcome rules; reauthentication does not automatically retry.
- **1c · Tutor opens Tạo CV bằng AI.** Selecting the **Tạo CV bằng AI** button on **Hồ sơ gia sư** navigates to the dedicated AI CV Generator workspace (`/tutor/ai-cv`, `UC-25` / `AI-02`) without altering the saved teaching profile.
- **2a · Account identity vs tutor portrait and CCCD name.** Read the Auth account display name (`display_name`) and Auth account avatar cleanly from UC-06; no Tutor form changes Auth account credentials or Auth account avatar (`UC-06`). Within UC-10 Step 2/3, the Tutor may propose updates to the dedicated `3:4` tutor card portrait (`tutor_avatar_url`) and the private **Họ và tên theo CCCD** (`declared_full_name`), plus applicant group, institution, academic details and verification credentials, subject to Administrator approval under UC-09.
- **3a · A value is missing, invalid, or restricted.** TutorBridge shows a reason below the affected field and retains valid edits.
- **3b · Tutor leaves with unsaved edits.** TutorBridge offers **Tiếp tục chỉnh sửa** or **Bỏ thay đổi**. Confirming discard returns to the saved profile.
- **3c · Save fails or its result is unknown.** TutorBridge preserves the editor input and offers **Thử lại** only after confirming that no save occurred. If the outcome is uncertain, retain the operation reference and check the saved result under the shared uncertain-outcome rules before permitting another save; a lost response alone is not confirmation of failure.
- **3d · Continue editing a pending update.** A valid save of Step 2 moderated changes updates the same pending revision and advances its review version. Retain unchanged moderated proposals and evidence. A save containing only Step 1 immediate changes must not replace the pending revision, clear files, reset its status or restart its review. Discarding unsaved edits affects only the current editor draft, not the submitted revision. Admin must recheck the version before deciding; a changed version requires another review.
- **3e · Credentials change again during review.** Retain previously submitted active files alongside newly uploaded verification files (`cccd_front`, `cccd_back`, `student_card`, `enrollment_cert`, `transcript`, `academic_material`, `degree_cert`, `employment_proof`, `experience_proof`, `new_subject_proof`, `teaching_proof`). Additional uploads attach to the same pending revision without erasing earlier evidence unless explicitly deactivated by the owner.

**Postconditions**

- **Success** The Tutor can reopen the updated five-card profile immediately showing saved Step 1 teaching updates and any pending Step 2 moderated state. Public profile views (`UC-12`, `UC-13`), AI CV (`UC-25`), and AI search (`UC-24`) read effective approved values directly with zero downstream changes.
- **Failure** The previously saved profile remains available.

**Special requirements**

**Field-publication table — authoritative for UC-09 and UC-10**

| Field group | Publication rule |
|---|---|
| Public visibility, teaching formats, 17-district HCMC teaching areas, optional gender, subjects (including custom tags), grade levels, multi-entry teaching experience (`1–5` items dual-synced to summary fields), introduction, methods and strengths (`is_public`, `formats`, `areas`, `gender`, `subjects`, `levels`, `experience`, `introduction`, `methods`, `strengths`) | Publish directly on valid save, including when the same save contains Step 2 moderated fields. Online-only teaching disables/clears effective public area while preserving `draft_teaching_areas`. Optional gender remains filterable on public Tutor discovery (**Chưa cung cấp** when empty). |
| Dedicated `3:4` tutor card portrait (`tutor_avatar_url`), private declared CCCD full name (`declared_full_name`), applicant group, institution, academic/degree details and verification credentials (`cccd_*`, `student_card`, `enrollment_cert`, `transcript`, `academic_material`, `degree_cert`, `employment_proof`, `experience_proof`, `new_subject_proof`, `teaching_proof`) | Save as a single `moderated_only` pending revision reviewed via `UC-09`. Last approved values remain active until Admin approval. On approval, only moderated columns update on `tutor_profiles`, never overwriting later immediate Step 1 saves. |

- The Step 3 review and Admin comparison (`Hiện đang áp dụng` vs `Đề xuất cập nhật`, keeping private CCCD identity strictly non-public) highlight every changed moderated item (`proposed_tutor_avatar_url`, `proposed_declared_full_name`, `proposed_applicant_group`, `proposed_institution`, `proposed_academic_details`, uploaded credentials, plus legacy teaching fields only when reviewing non-`moderated_only` revisions). Approval of a `moderated_only` revision updates only the approved moderated fields before clearing the pending revision; it never overwrites newer Step 1 immediate edits (`formats`, `areas`, `subjects`, `levels`, `gender`, `experience`, `bio`, `methods`, `strengths`, `is_public`). Rejection preserves current verification and approved values, with recorded feedback.
- Uploaded credentials follow UC-07.1 validation rules (PDF, PNG, JPG/JPEG, maximum 10 MB/file), private storage access (`NFR-10`), and owner-scoped short-lived signed URLs (`createCredentialSignedUrl`) when rendering **Xem** modal previews from View Mode Card 5 or inline image thumbnails in Step 2; PDF credentials render clear document tiles without broken `<img>` elements. Removing an already-saved pending attachment prompts for explicit confirmation before server deactivation.
- New verification evidence supplements follow the same uncertain-outcome protocol as profile saving: preserve selected files and the operation reference, check the recorded result before retry, and apply a confirmed upload exactly once. Only confirmed storage advances the visible revision version.
- At most one revision is pending per Tutor (`moderated_only` updates from Step 2/3 or legacy revisions). Reopening the editor preserves that submitted snapshot alongside the latest Step 1 immediate values; canceling unsaved edits never discards the submitted pending revision.
- Existing valid Verified Tutor eligibility continues during update review. Rejecting an update preserves the approved decision and records feedback.
- A tutor seeking lessons switches the same account to Learner Mode through AUTH-05. Learning actions require Learner Mode. Teaching actions require Tutor Mode and verification.
- Desired hourly tuition is omitted from Tutor registration, profile editing, public Tutor cards and profile details; lesson pricing is negotiated/specified via Learner tuition requests (`UC-14`).
- The **Tạo CV bằng AI** entry button on **Hồ sơ gia sư** uses standard shared button styling and delegates AI CV generation to `UC-25` / `AI-02`. User-facing copy must not expose use-case IDs (`UC-25`, `AI-02`) or developer notes.

**Mixed-save example for UI and backend**

Tutor A currently teaches **Toán** with format **Trực tuyến và trực tiếp** in **Quận 5**. In one edit, A toggles **Quận 12**, adds **Báo bài** and a second experience milestone (Step 1), updates `Trường đang theo học` and uploads a new `teaching_proof` image visible inline (Step 2), and selects **Lưu hồ sơ** once in Step 3.

| Moment | Public & immediate teaching state | Private pending moderated revision |
|---|---|---|
| Before saving | **Toán · Trực tuyến và trực tiếp · Quận 5** | None |
| Save succeeds | **Toán, Báo bài · Trực tuyến và trực tiếp · Quận 5, Quận 12** + both experience milestones visible immediately | Proposed institution update + `teaching_proof` document awaiting Admin review (`moderated_only = true`) |
| A later edits introduction (Step 1) during review | Updated introduction published immediately | Same pending revision stays queued untouched |
| Admin approves revision | Approved institution updated while keeping **Toán**, **Báo bài**, **Quận 12**, experience and updated introduction | Approved decision and reviewed credentials recorded |
| Admin rejects instead | **Toán, Báo bài · Trực tuyến và trực tiếp · Quận 5, Quận 12** + updated introduction preserved | Rejection feedback recorded; existing verification and approved academic details stay valid |

The backend applies valid Step 1 immediate teaching fields directly and records/updates any Step 2 moderated revision cleanly. Approval or rejection never overwrites Step 1 immediate edits. Public views read effective values; pending moderated proposals and private credentials remain visible only to the owner and authorized Admin.

**Continue-editing example:** A has proposed a `3:4` portrait update and uploaded a new `teaching_proof` file while previous approved portrait/education details stay live. Later, A opens **Chỉnh sửa hồ sơ**, updates Step 1 teaching methods immediately without touching Step 2: teaching methods update on the public profile right away while the pending portrait & `teaching_proof` revision stays intact at the same queue position.

**Current prototype walkthrough**

Open [the Tutor Self-Profile prototype](prototype-tutor-self-profile-preview.html) to inspect the synchronized 5-card View Mode (with private left rail, compact private verification document rows with **Xem** modal preview, single **Chỉnh sửa hồ sơ** button, and **Tạo CV bằng AI** entry) and the 3-step Wizard separating Step 1 immediate teaching controls (`1. Giảng dạy & Giới thiệu` with 17 HCMC districts, removable custom subjects, and multi-entry experience milestones) from Step 2 moderated identity/portrait/education/inline credential thumbnails (`2. Định danh, Học vấn & Giấy tờ`) and Step 3 two-group review (`3. Kiểm tra & Lưu`). Open [the Tutor Verification & Schedule prototype](prototype-tutor-profile-academic-verification-and-schedule.html) for onboarding (`UC-07`), verification tracking (`UC-08`), Admin queue comparison (`UC-09`), and teaching calendar (`UC-11`).

> **Note:** Historical UC-10 captures archived under `../images/tutor-profile-and-schedule/` (`uc10-*`) below reflect the pre-update PA4 baseline where Step 1/Step 2 teaching edits required Admin approval and `Chỉnh sửa hồ sơ` exposed a narrower field set; [the Tutor Self-Profile prototype](prototype-tutor-self-profile-preview.html) is authoritative for the synchronized PA5 `UC-10` layout and two-tier workflow.

![Verified tutor profile without desired hourly tuition and with the pre-wired Tạo CV bằng AI entry button, desktop 1440 px](../images/tutor-profile-and-schedule/uc10-profile-gencv-desktop.png)

**Verified tutor profile with Tạo CV bằng AI — mobile 390 px**

![Verified tutor profile without desired hourly tuition and with the pre-wired Tạo CV bằng AI entry button, mobile 390 px](../images/tutor-profile-and-schedule/uc10-profile-gencv-mobile.png)

![Tutor profile editor step 2 — optional gender, introduction, experience, methods and strengths without desired hourly tuition, desktop 1440 px](../images/tutor-profile-and-schedule/uc10-edit-profile-no-rate-desktop.png)

### Synchronized UC-10 Walkthrough Captures

All figures below reflect the current PA4 Tutor profile and revision workflow (without desired hourly tuition, with optional `Giới tính` editing and comparison, **Tạo CV bằng AI** on **Hồ sơ gia sư**, and **Lịch dạy** reached via the Tutor Mode header):

![Edit subjects, levels, teaching formats and teaching areas in Step 1/3, basic flow step 2](../images/tutor-profile-and-schedule/uc10-edit-teaching-details.png)

![Updated teaching profile with saved confirmation after editing formats and areas, basic flow step 4](../images/tutor-profile-and-schedule/uc10-profile-saved.png)

![Validation error highlighting empty required teaching subjects while retaining other valid edits, alternative flow 3a](../images/tutor-profile-and-schedule/uc10-profile-validation.png)

![Confirm whether to continue editing or discard profile changes, alternative flow 3b](../images/tutor-profile-and-schedule/uc10-discard-profile-changes.png)

![Profile save failure preserves input and offers retry, alternative flow 3c](../images/tutor-profile-and-schedule/uc10-profile-save-error.png)

![Administrator compares proposed reviewed changes including optional gender against the published profile](../images/tutor-profile-and-schedule/uc10-update-admin-review.png)

![Mixed save publishes updated teaching formats and areas immediately while keeping approved subjects and gender pending](../images/tutor-profile-and-schedule/uc10-mixed-save-pending.png)

![Tutor supplements new-subject evidence on the same pending revision](../images/tutor-profile-and-schedule/uc10-subject-evidence.png)

![Newly approved subjects, optional gender and strengths appear after Admin approval while preserving updated formats and areas](../images/tutor-profile-and-schedule/uc10-mixed-save-approved.png)

**Continue the same pending update — alternative flow 3d**

![Editor reopens the submitted subject proposal instead of the older public subject](../images/tutor-profile-and-schedule/uc10-continue-pending-desktop.png)

**Mobile: continue editing the pending update**

![Pending-update notice and retained subjects on mobile](../images/tutor-profile-and-schedule/uc10-continue-pending-mobile.png)

![A later immediate-only teaching area save preserves the pending subject proposal, strengths and previously submitted evidence](../images/tutor-profile-and-schedule/uc10-pending-preserved.png)

**Teaching information submitted with replacement credentials — UC-07 / UC-09 / UC-10**

![Admin reviews submitted teaching changes together with replacement credentials](../images/tutor-profile-and-schedule/uc10-credential-teaching-review.png)

![Approval publishes the teaching information and experience submitted with credentials while keeping latest immediate fields](../images/tutor-profile-and-schedule/uc10-credential-teaching-approved.png)

**Mobile: approved credential and teaching update**

![Approved teaching information and declared experience on mobile](../images/tutor-profile-and-schedule/uc10-credential-teaching-approved-mobile.png)

**New profile without declared experience**

![Approved new profile displays only submitted fields and shows Chưa kê khai kinh nghiệm giảng dạy without hourly tuition](../images/tutor-profile-and-schedule/uc10-no-experience-desktop.png)

**Mobile: experience not declared**

![The mobile profile explicitly shows that teaching experience was not declared](../images/tutor-profile-and-schedule/uc10-no-experience-mobile.png)

**Review teaching methods and strengths before saving**

The confirmation summary displays the edited teaching methods and strengths. Once saved, these fields await Administrator review while the public profile continues displaying the previously approved values.

![Review teaching methods and strengths before saving on desktop](../images/tutor-profile-and-schedule/uc10-review-methods-strengths-desktop.png)

**Mobile view**

![Review teaching methods and strengths before saving on mobile](../images/tutor-profile-and-schedule/uc10-review-methods-strengths-mobile.png)

**Public profile after approval**

After Administrator approval, the public profile displays both the newly approved teaching methods and strengths, while previously saved immediate fields remain preserved.

![Approved teaching methods and strengths displayed on the desktop public profile](../images/tutor-profile-and-schedule/uc10-reviewed-methods-strengths-desktop.png)

**Mobile view**

![Approved teaching methods and strengths displayed on the mobile public profile](../images/tutor-profile-and-schedule/uc10-reviewed-methods-strengths-mobile.png)

## UC-11 / TUT-05 · View Calendar
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

**Actors** Verified Tutor in Tutor Mode.

**Description** Opened from the **Lịch dạy** tab in the Tutor Mode header navigation, read recorded lessons and compare them with Learner availability during the center's first-month monitoring of each class, and provide the **Báo lịch học** handoff entry button to delegate eligible authorized classes (`engagement_id`) to the `UC-17a` schedule-reporting flow ([insurance-specifications.md](insurance-specifications.md)). Learners choose fixed schedules or arrange-later schedules. UC-11 displays current source data and delegates schedule reporting; it does not implement the reporting form, payment, or assignment logic.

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
- **1d · Tutor selects Báo lịch học.** Selecting **Báo lịch học** on **Lịch dạy** hands off an eligible, authorized class context (`engagement_id`) to the `UC-17a` schedule-reporting page (`/bookings/[engagementId]/schedule-report`). Applicable classes follow `UC-17a` rules: prepaid + flexible (report weekly weekdays), postpaid + fixed (report first-trial date/time), and postpaid + flexible (report weekly weekdays and first-trial date/time) that belong to the verified Tutor in Tutor Mode. Populate the selector from `reportable_classes`: contact has been released (`contact_released_at` is present), no report exists (`schedule_report_id` is null), monitoring is active and the engagement is not cancelled; exclude prepaid + fixed classes. Postpaid classes become eligible after the deposit is verified and contact is released, even before final assignment or full brokerage-fee settlement. Neither `Assigned` status nor full fee payment is an additional entry condition. Show **Đã mở liên hệ · Cần báo lịch** for each candidate without claiming final assignment or full payment. When multiple eligible classes exist, let the Tutor choose which authorized class to hand off (prioritizing the class currently selected in **Đối chiếu giờ rảnh** when applicable); when no eligible class awaits reporting, explain clearly in Vietnamese without inventing a deadline or mutating data. All reporting validation, weekday/trial inputs, 24-hour deadlines, notifications, and persistence remain owned by `UC-17a`.
- **2a · No pending availability.** Show the recorded calendar without an availability overlay.
- **3a · Multiple conflicts or partial overlap.** Identify every affected interval and class in both week and list views; do not hide overlapping records.
- **5a · Metadata missing.** Show unavailable type/plan/monitoring dates explicitly rather than infer them. No reporting deadline is required for viewing a calendar.
- **5b · Monitoring finished.** Keep historical records read-only. Monitoring dates/status are class-specific source data, not a global calendar-month calculation.

**Postconditions** The Tutor reads and compares schedules. Viewing or filtering records no report, booking, payment, attendance, confirmation or cancellation.

**Special requirements and ownership**

- UC-14 supplies posted fixed schedules and Learner availability. UC-17/17a supplies recorded agreed schedules and trial information; the payment owner supplies the stored plan. These are semantic integration requirements, not new backend schema or enum definitions.
- The **Báo lịch học** handoff entry button is hosted on **Lịch dạy** (`UC-11`), opened from the Tutor Mode header tab, and passes only the authorized class context (`engagement_id`) to the `UC-17a` reporting page ([insurance-specifications.md](insurance-specifications.md)). UC-11 contains no reporting form, weekday picker, first-trial input, 24-hour deadline calculator, or report submission mutation; all reporting business logic, authorization/deadline enforcement and persistence belong to `UC-17a`.
- Display the stored fee option and rate independently of lesson type. Fee eligibility: 01/12/2026–31/01/2027 prepaid 30% or eligible postpaid 35%; new commitments from 01/02/2027 prepaid 35%; valid pilot deposits retain postpaid terms. Do not reinterpret old commitments using today's date or hardcode prepaid as 30%.
- UC-11 does not start a 24-hour timer or decide payment/reporting deadlines. The source modules own those rules; a non-applicable reporting deadline is not missing calendar data.
- Preserve shared typography, colors, micro-animation tokens and `prefers-reduced-motion: reduce` behavior, readable 14 px state labels, keyboard focus and mobile hit areas. Use text and dashed/solid treatment as well as color. Current UC-11 screenshots are included below; they show local prototype fixtures, not production records.

**Prototype walkthrough**

Open [the Tutor prototype](prototype-tutor-profile-academic-verification-and-schedule.html), choose **Gia sư đã xác minh** in reviewer controls, then **Lịch dạy**. Select **Hóa lớp 11** to compare 18:00–21:00 with **Toán** 19:00–20:00 on the next day. Three days ahead, **Toán** and **Vật lý** overlap at 19:30–20:00 and both remain visible. Five days ahead, the canceled **Toán** record does not block the **Hóa** window. Switch between list/week, change the selected class or monitoring filter, and read the information inline without opening another screen. Select **Báo lịch học** from the **Lịch dạy** banner to inspect the eligible-class handoff dialog linking to `prototype-schedule-report.html`: only **Hóa lớp 11** (the Tutor's postpaid class with a verified deposit and released contact, awaiting its first-trial report before final assignment/full fee settlement) appears with **Đã mở liên hệ · Cần báo lịch**, while **Ngữ văn lớp 7** (unreleased contact), **Toán lớp 9** (prepaid + fixed), **Vật lý lớp 10** / **Tiếng Anh lớp 8** (already reported), and **Toán lớp 6** (monitoring ended) are excluded. Fixtures include prepaid 30%, prepaid 35% and postpaid trial/official sessions. All data is local simulation; this is not a production integration test.


**Prototype screenshots — UC-11**

Full-page Chrome captures from the current HTML prototype at desktop 1,440 px and mobile 390 px. Dates and classes shown are simulated fixtures and do not certify live UC-14/UC-17 or backend integration. These captures supersede the earlier trial-calendar illustrations as the current UC-11 visual reference.

**Weekly overview — basic flow 1**

Recorded lessons across multiple classes (including trial, official, and cancelled sessions) without an active Learner-availability overlay.

![Weekly overview showing recorded trial, official, and cancelled sessions — basic flow 1](../images/tutor-profile-and-schedule/uc11-view-calendar-overview-desktop.png)

**Availability comparison — basic flows 2–4**

Retains all recorded lessons while highlighting intersecting sub-intervals inside the Learner-availability windows for **Hóa lớp 11**. Overlapping recorded lessons both remain fully visible.

![Availability comparison highlighting overlapping intervals while keeping all recorded lessons visible — basic flows 2–4](../images/tutor-profile-and-schedule/uc11-view-calendar-overlay-desktop.png)

**Schedule-report handoff entry ("Báo lịch học") — alternative flow 1d**

Selecting **Báo lịch học** on the **Lịch dạy** banner opens a dialog listing eligible, authorized classes of the Tutor (contact released, unreported, actively monitored, and not cancelled) to hand off to the schedule-reporting page (`UC-17a`). **Hóa lớp 11** is a postpaid class with a verified deposit and released contact awaiting its first-trial report before final assignment or full fee settlement, displaying **Đã mở liên hệ · Cần báo lịch**. Unreleased-contact classes (**Ngữ văn lớp 7**), prepaid fixed-schedule classes (**Toán lớp 9**), and already-reported, cancelled, or monitoring-ended classes are excluded.

![Schedule-report handoff dialog on desktop — alternative flow 1d](../images/tutor-profile-and-schedule/uc11-schedule-report-handoff-desktop.png)

![Schedule-report handoff dialog on mobile — alternative flow 1d](../images/tutor-profile-and-schedule/uc11-schedule-report-handoff-mobile.png)

**Chronological list by date — basic flows 1–4**

The same comparison data in desktop list view, displaying learner name, teaching format, stored fee plan, scheduling mode, and monitoring window inline without opening a detail screen.

![Chronological list by date on desktop — basic flows 1–4](../images/tutor-profile-and-schedule/uc11-view-calendar-list-desktop.png)

**Mobile list view — basic flows 1–4**

Viewport 390 px: recorded lessons and overlapping availability intervals are grouped chronologically by date.

![Chronological list view on mobile — basic flows 1–4](../images/tutor-profile-and-schedule/uc11-view-calendar-overlay-mobile.png)

**Completed monitoring period — alternative flow 5b**

Filters historical classes whose monitoring window has ended and navigates to past weeks to review recorded sessions read-only.

![Completed monitoring period list view — alternative flow 5b](../images/tutor-profile-and-schedule/uc11-view-calendar-ended.png)

**Empty calendar state — alternative flow 1a**

Preserves active filters and week navigation when the selected period contains no recorded lessons.

![Empty calendar state preserving filter and navigation — alternative flow 1a](../images/tutor-profile-and-schedule/uc11-view-calendar-empty.png)

**Loading state — basic flow 1**

Waiting state shown while retrieving calendar data before rendering any schedule records.

![Loading state before schedule records render — basic flow 1](../images/tutor-profile-and-schedule/uc11-view-calendar-loading.png)

**Load error state — alternative flow 1b**

Displays an actionable error message with **Thử lại** without substituting sample schedule records.

![Load error state with retry action — alternative flow 1b](../images/tutor-profile-and-schedule/uc11-view-calendar-load-error.png)

**Access denied state — alternative flow 1c**

Tutor screen withholds private schedule records when permissions are insufficient, without duplicating Auth sign-in screens.

![Access denied state withholding private schedule records — alternative flow 1c](../images/tutor-profile-and-schedule/uc11-view-calendar-forbidden.png)

## Tutor-owned form and profile presentation
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

- Collect subjects (including removable custom tags), specific grades, teaching formats, teaching areas across 17 Ho Chi Minh City districts (when offline is included), optional multi-entry teaching experience (1–5 milestones dual-synced to summary columns), introduction and teaching methods. Strengths are optional. Institution and academic/professional details remain required; do not introduce age/GPA thresholds.
- Do not collect or display desired hourly tuition (`Học phí mong muốn`) in Tutor registration, profile editing, verification receipts, Admin review or public Tutor profiles. Class brokerage fee plans shown read-only in UC-11 remain governed by UC-14 / UC-18.
- Do not collect a separate teaching-address field or profile headline. An online-only selection disables and dims the teaching-area control, makes it optional and excludes its retained draft value from effective public teaching areas. Selecting offline, including both formats, enables the control and requires an area. Switching back restores the draft selection.
- Apply the authoritative UC-10 field-publication table to Step 1 immediate fields (`is_public`, `formats`, `areas`, `gender`, `subjects`, `levels`, `experience`, `introduction`, `methods`, `strengths`) and Step 2 moderated fields (`tutor_avatar_url`, `declared_full_name`, `applicant_group`, `institution`, `academic_details` and verification credentials including `teaching_proof`).
- Provide a pre-wired **Tạo CV bằng AI** entry button on **Hồ sơ gia sư** (`UC-10`) as the integration boundary for `UC-25` / `AI-02`.
- Use **Lịch dạy** in Tutor Mode header navigation as the sole Tutor entry to `UC-11` (without a duplicate **Xem lịch dạy** button inside **Hồ sơ gia sư**), host the **Báo lịch học** handoff entry button on **Lịch dạy** delegating eligible classes to `UC-17a`, and apply shared micro-animation tokens and `prefers-reduced-motion: reduce` rules.
- In UC-07 Step 5 and UC-10 Step 2, render stored and new evidence files cleanly with filenames, formatted sizes, short-lived owner-scoped signed-URL image thumbnails (with modal preview on click) and explicit PDF tiles instead of opaque filename lists; in UC-10 View Mode Card 5, render compact private rows with **Xem** modal previews (keeping raw CCCD thumbnails hidden from the main overview). Step 3 of **Chỉnh sửa hồ sơ** separates **1. Thông tin cập nhật ngay khi lưu** and **2. Mục gửi Quản trị viên xét duyệt** without cluttering edits behind a static top summary box.
- Display the Auth account display name (`display_name`) as read-only shared data from UC-06, distinct from the private **Họ và tên theo CCCD** (`declared_full_name`) and the dedicated `3:4` tutor card portrait (`tutor_avatar_url`). UC-10 contains no Auth account name or Auth account avatar controls (handled by UC-06); instead, updating the dedicated `3:4` tutor card portrait or private CCCD name in UC-10 goes through Administrator approval under UC-09.
- Tutor screens provide read-only context and navigation handoffs for the public home, authentication/account management, AI CV generation (`UC-25`), applications, class board, messages, transactions and booking actions. Those actions are handled by their respective use cases. Registration illustrations that precede the clarified account/CCCD labels are superseded where updated screenshots and the current HTML apply.


**Updated Tutor form illustrations**

![Online-only teaching disables area selection](../images/tutor-profile-and-schedule/uc07-teaching-online.png)

![Offline teaching enables the required area field](../images/tutor-profile-and-schedule/uc07-teaching-offline.png)

![Introduction, teaching methods and optional strengths](../images/tutor-profile-and-schedule/uc07-teaching-methods.png)

## Current screen behavior
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

Registration exposes the current step to assistive technology and names the portrait picker. Step transitions respect reduced motion. Featured links display the complete 3:4 portrait with rounded corners.

Changing accounts clears verification details and ignores late responses. A profile refresh alone does not restart verification. **Thử lại** requests the status again.

The tutor identity card and profile editor now use the same 1 px neutral border as neighboring cards. Keep blue for links, actions and focus. Verification status stays visible in the badge.
