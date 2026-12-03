# TutorBridge Vision Document Changes
> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Thúy Hiền | **Editor:** Nguyễn Trần Trọng Nhân

## 1. Vercel staging deployment

**Before:** The earlier hosting proposal listed Cloudflare Pages for the frontend and considered Railway for the backend.

**After (Vision §§4.1, 4.2.2, 6.4):** Separate Vercel projects host the Next.js frontend and the FastAPI backend in staging. Supabase provides authentication, PostgreSQL, and object storage.

## 2. SePay incoming payments

**Before:** The earlier Vision attributed payment QR generation, payment processing, and refunds to the same QR provider.

**After (Vision §§3.1–3.5, 4.1–4.2, 5.1.5, 5.2.2):** SePay supplies payment QR codes using TutorBridge's configured receiving bank account, the amount due, and the payment reference. The same integration provides incoming-transfer notifications and transaction lookup. The backend verifies the amount, reference, and bank-recorded completion time before applying the payment. Staging uses sandbox payments. Live SePay webhook delivery and reconciliation remain to be verified.

**Impact:** UC-18 and UC-17b use SePay for inbound fees and deposits. The verified payment outcome determines contact release, reporting eligibility, or assignment as applicable. The 24-hour opening deadlines and 15-minute QR validity remain the same.

## 3. Manual deposit returns and insurance refunds

**Before:** Vision described the ordinary deposit return as automatic and attributed refund transfers to the QR provider.

**After (Vision §§1.2, 3.4–3.5, 5.1.5, 5.1.7, 5.2.2):** Verified timely full payment creates a return obligation for the separate 100,000 VND deposit, due within 24 hours of verification. An Administrator manually transfers the deposit to the Tutor's verified payout account. Administrators also transfer approved insurance refunds manually. A transfer reference and private proof are recorded before completion.

**Impact:** UC-18 records the ordinary deposit return. UC-19 and UC-22 govern eligible insurance refunds and payout decisions. The deposit remains separate from the 35% brokerage fee, and the insurance coverage and refund calculation remain the same.

## 4. Tutor onboarding and AI CV

**Before:** Vision listed a tuition field on the tutor registration form and described AI CV as a biography generated during onboarding.

**After (Vision §§3.2, 5.1.2, 5.1.9, 5.2.1, 6.3):** Applicants provide both sides of their CCCD and the required evidence for their applicant group. Tutor onboarding and profiles omit tutor pricing. Verified tutors can generate a downloadable PNG CV from their approved profile in Tutor Mode, with three generation attempts per account.

## 5. Learner tuition per session

**Before:** Vision offered multiple tuition units and allowed different lesson durations in the same fixed request.

**After (Vision §§5.1.3, 5.1.5, 5.2.2):** The Learner enters only tuition per session (VND/session). Each request uses a uniform session duration. Fixed lessons may start at different times and use their scheduled lesson count. Flexible requests use the intended weekly lesson count. Tutor profiles and search omit pricing, including price filters and sorting.

**Impact:** The four-week tuition estimate is tuition per session × sessions per week × 4. The brokerage fee uses this estimate, and insurance refunds use tuition per session directly.
