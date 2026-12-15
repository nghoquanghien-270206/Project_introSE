# TutorBridge Vision Document Changes
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

This document summarizes all changes in the PA4 [Vision Document](vision_document.md) compared with the [PA3 Vision Document baseline](../../Submission/PA3-Group10_WINRAR/vision_document/vision_document.md).

## 1. Staging deployment and frontend UI stack

**Before:** The PA3 Vision Document specified Next.js 15, Tailwind CSS, and `shadcn/ui` for the frontend, Python FastAPI for the backend, and Supabase (PostgreSQL and Object Storage) without identifying staging deployment targets or Supabase authentication.

**After (Vision §§4.1, 4.2.2, 6.4):** `shadcn/ui` is removed, leaving Next.js 15 and Tailwind CSS as the frontend stack. Separate Vercel projects (`tutorbridge-web` and `tutorbridge-api`) host the staging frontend and API over HTTPS, and Supabase provides authentication, PostgreSQL, and object storage.

**Impact:** Aligns the Vision architecture and platform requirements (`NFR-12`) with the implemented staging deployment and frontend UI dependencies.

## 2. SePay incoming payments

**Before:** The PA3 Vision Document used VietQR for generating QR codes, processing fee payments, and handling class insurance refunds.

**After (Vision §§3.1–3.5, 4.1–4.2, 5.1.5, 5.2.2):** SePay supplies payment QR codes using TutorBridge's configured receiving bank account, the amount due, and the payment reference. The same integration provides incoming-transfer notifications and transaction lookup. The backend verifies the amount, reference, and bank-recorded completion time before applying the payment. Staging uses sandbox payments; live SePay webhook delivery and reconciliation remain to be verified.

**Impact:** Inbound brokerage fees and deposits rely on SePay verification. The verified payment outcome determines contact release, schedule reporting eligibility, or class assignment as applicable, while the 24-hour opening deadlines and full 15-minute QR validity remain the same.

## 3. Manual deposit returns, insurance refunds, and dispute evidence

**Before:** The PA3 Vision Document described the ordinary postpaid deposit return as automatic within 24 hours, attributed insurance refund transfers to VietQR, described Admin refund handling as one-click calculation (`N-07`), restricted dispute attachments to `"evidence photos"`, and did not address pre-start cancellations before any lesson is taught.

**After (Vision §§1.2, 3.4–3.5, 5.1.5, 5.1.7, 5.2.2):** Verified timely full fee payment creates a return obligation for the separate 100,000 VND deposit due within 24 hours of verification. An Administrator transfers the deposit manually to the Tutor's verified payout account, and approved insurance refunds follow the same manual transfer workflow with a recorded transfer reference and private proof before completion. `N-07` reflects structured payment monitoring, dispute review, refund calculation, and payout-proof recording. Under 30-Day Class Insurance (§5.1.5), the 30-day clock begins at the **first paid lesson actually taught** (not assignment alone), and if an assigned class is cancelled before any lesson is taught, the tutor may request a full (100%) brokerage fee refund through administrator arbitration. Dispute tickets in §5.1.7 accept supporting evidence (documents or images), and severe verified violations can be referred by an Administrator to Tutor suspension review (`UC-22 -> UC-09.2`).

**Impact:** Clarifies administrator arbitration for pre-start cancellations, manual payout accountability, and non-image evidence support across deposit returns and insurance refunds. The deposit remains separate from the 35% brokerage fee, and per-session insurance proration remains the same.

## 4. Tutor applicant scope, onboarding verification, optional gender, and AI CV

**Before:** The PA3 Vision Document framed tutors primarily as university students verified via student ID cards and qualifications, included hourly/tuition fields in onboarding, described AI CV as a profile biography generator during onboarding, and stated in `NFR-16` that users could still edit profiles without AI assistance if external AI services failed.

**After (Vision §§1.1–1.2, 2.1–2.2, 3.2, 3.4–3.5, 4.2.1, 5.1.1–5.1.2, 5.1.9, 5.2.1, 6.3, 6.5):** Tutor eligibility covers school and university students, teachers, working professionals, and other qualified applicants. Every applicant submits both sides of their citizen identity card (CCCD) along with applicant-group evidence. Onboarding collects optional gender, which remains private until approved by an Administrator and then becomes public and filterable. Onboarding and public tutor profiles omit pricing fields. Post-verification edits to reviewed fields (including applicant group and optional gender) await Administrator approval while preserving existing approved values. AI CV (`UC-25`) lets verified tutors open **Tạo CV bằng AI** (prototype label: **Tạo ảnh CV bằng AI**) from **Hồ sơ gia sư** in Tutor Mode to generate downloadable PNG CVs from their approved profile, with up to three **successful** generations across distinct layouts (failed attempts consume zero quota), previous/next saved-version browsing, and unlimited PNG downloads. `NFR-16` specifies that manual tutor search and core tutor profile and teaching workflows remain usable without AI assistance.

**Impact:** Synchronizes public positioning, multi-group verification, profile revision governance, and AI CV behavior around non-pricing verified profiles.

## 5. Learner tuition per session and unified four-week estimate terminology

**Before:** The PA3 Vision Document supported both `VND/session` and `VND/hour` pricing, allowed unequal fixed lesson durations, referred to the commission base inconsistently as `"monthly tuition"` or `"monthly tuition basis"`, and duplicated the full payment-session timing paragraph identically across §§5.1.3, 5.1.5, and 5.2.2.

**After (Vision §§1.2, 5.1.3, 5.1.5, 5.2.2):** Learners enter only tuition per session (`VND/session`) with one uniform session duration per request. Fixed lessons may start at different times and use their scheduled lesson count, while flexible requests use the intended weekly lesson count. Tutor profiles and search omit pricing, price filters, and price sorting. All commission-base references are unified as the `"four-week tuition estimate"` (`tuition per session × sessions per week × 4`), and insurance refunds use tuition per session directly. Detailed payment-session opening deadlines and 15-minute QR timing rules are defined canonically in §5.1.5 and cross-referenced from §5.1.3 and §5.2.2.

**Impact:** Eliminates hourly/session unit ambiguity across class requests, brokerage fee previews, and insurance refund calculations while maintaining a single authoritative definition of payment-session timing in §5.1.5.

## 6. Removal of legacy booking references and schedule reporting navigation

**Before:** The PA3 Vision Document still contained legacy `"book lessons"` wording (§3.3, `NFR-05`), `"tutor-card Đặt học thử actions"` (§5.1.1), a fixed `1,200 px` layout width detail (§5.1.1), and a general tutor action to `"coordinate the first trial session"` (§3.2) without limiting trials to postpaid classes; Calendar viewing (§5.1.4) did not mention direct navigation to schedule reporting.

**After (Vision §§3.2–3.3, 5.1.1, 5.1.4, 6.2):** Legacy `"book lessons"` and `"Đặt học thử"` references are removed and replaced with posting/managing tuition requests and applying to classes. §3.2 clarifies that coordinating a first trial session applies only to postpaid classes. §5.1.1 expresses authentication-gated guest actions and responsive layout behavior generically without tying Vision to specific UI control labels or pixel dimensions, and §5.1.4 notes that verified tutors can navigate directly from the calendar to schedule reporting for eligible engagements.

**Impact:** Makes the Vision Document consistent with the no-in-app-trial-booking flow across user summaries, onboarding entry points, calendar navigation, and concurrency requirements (`NFR-05`).

## 7. AI Smart Consultant scope and privacy boundaries

**Before:** The PA3 Vision Document described the AI Smart Consultant generically as extracting search filters from everyday language (with an example query in `N-02` omitting applicant group) and answering common policy questions.

**After (Vision §§3.4, 5.1.9):** The AI Smart Consultant understands natural-language requests specifying applicant group, subject, grade level, and optional teaching area (`N-02` updated accordingly) to return unbiased, randomly selected verified tutor recommendations without ranking, and answers platform policy questions grounded in approved guidance while rejecting sensitive personal data.

**Impact:** Aligns AI discovery expectations and PII boundaries at the Vision level with the AI Smart Consultant design.

## 8. Role-based access control, suspension isolation, and private-data protection

**Before:** The PA3 Vision Document listed only three user roles (`Learner`, `Tutor`, `Administrator`) in §3.2 and `NFR-09`, limited `NFR-10` to student IDs, transcripts, and certificates, and did not require revoking contact access upon cancellation or isolating tutor brokerage/payout records in `NFR-11`.

**After (Vision §§3.2, 6.3):** §3.2 and `NFR-09` define all five roles (`Guest`, `Learner`, `Tutor Applicant`, `Tutor`, `Administrator`), restrict suspended tutors from public discovery and new class applications, and cover Admin-managed suspension (including severe-violation referrals from `UC-22 -> UC-09.2`) and reinstatement (`Gỡ tạm ngưng`). `NFR-10` protects CCCD images, academic/professional evidence, and private dispute or payout evidence. `NFR-11` requires revoking learner contact details if an engagement is cancelled and keeping tutor brokerage fee and payout records isolated from learners.

**Impact:** Brings Vision role definitions and security NFRs into alignment with the platform access-control, moderation, and data-isolation rules.

## 9. Administrator candidate selection transfer (`UC-16`)

**Before:** The PA3 Vision Document assigned candidate selection from the tuition-request applicant queue to the Learner (§§3.2, 5.1.3, 5.1.4, 5.2.2).

**After (Vision §§3.2, 5.1.3, 5.1.4, 5.2.2):** Candidate selection (`UC-16`) is transferred to the Administrator (`/admin?view=selections`), distinct from tutor credential verification (`UC-09`). Learners post tuition requests (`UC-14`) and track request/applicant outcomes read-only; Administrators review the candidate queue and public tutor profiles and select one verified, non-suspended Tutor. Selection remains distinct from official `Assigned` status, unselected applicants remain `Pending` until verified full fee settlement, and reopening allows Administrators to select another pending candidate.

**Impact:** Centralizes candidate selection under Administrator oversight in alignment with Migration #15, the 4-tab Admin Portal, and the revised PA4 Use-Case Model (`UC-16`).

## 10. Narrowed messaging/rating eligibility and PA4 deferred runtime scope (`UC-20`, `UC-23`)

**Before:** The PA3 Vision Document allowed in-app messaging for any `"matched"` pair (§5.1.6) and allowed ratings/reviews `"after completing trial or regular lessons"` (§5.1.8) without distinguishing PA4 runtime delivery from specification-only features.

**After (Vision §§5.1.6, 5.1.8):** Direct in-app messaging (`UC-20`) unlocks strictly after verified full brokerage fee settlement records `Assigned`, supports text-only messages (`1–2,000` characters), excludes Administrators from private chat threads, and deletes conversation records if the class is cancelled. Verified ratings and reviews (`UC-23`) open strictly upon official `Assigned` status (not after trial lessons) for a 30-day submission window, allow editing within 7 days, partially mask public Learner display names, revoke and exclude reviews upon class cancellation, and award `Featured Tutor` at `>= 1` valid review with average `>= 4.00`. Both `UC-20` and `UC-23` are delivered in PA4 strictly as detailed specifications and interactive prototypes; live runtime pages, APIs, and tables are deferred beyond PA4.

**Impact:** Eliminates the trial-review and pre-assignment chat contradictions against PA4 `use_case_model.md` and accurately bounds PA4 runtime scope on `main`.

## 11. PA4 staging email delivery boundary

**Before:** The PA3 Vision Document described automated transactional emails alongside Auth OTP and password recovery without distinguishing active PA4 runtime delivery from pending provider activation.

**After (Vision §4.1):** Live outbound email in the PA4 staging runtime is active solely through Supabase Auth for 6-digit Email OTP verification and password recovery. Business-event notifications (`UC-09`/`UC-09.2` and `UC-17a`/`18`/`21`/`22`) record deduplicated outbox rows in `public.email_notifications` with `EMAIL_PROVIDER=disabled` (no live outbound SMTP/Resend send yet), while `UC-16` candidate selection logs internal `tuition_request_events`; live outbound business-email delivery remains a post-PA4 operational activation item.

**Impact:** Aligns Vision §4.1 with frozen `main` (`services/notifications.py`) and avoids overclaiming live outbound transactional emails in PA4 staging.
