# TutorBridge Vision Document Changes

## 1. Vercel staging deployment

**Current description:** The [Vision Document](vision_document.md) identifies Next.js, FastAPI and Supabase. The earlier PA4 hosting proposal listed Cloudflare Pages for the frontend and considered Railway for the backend.

| Vision section | Proposed revision |
| --- | --- |
| **4.1 Product Perspective** | The staging web application runs on Vercel project `tutorbridge-web` from `src/frontend`. The staging FastAPI runs on Vercel project `tutorbridge-api` from `src/backend`. The two deployments use separate domains and communicate over HTTPS. Supabase provides authentication, PostgreSQL and object storage. |
| **4.2.2 Dependencies** | Add Vercel availability for the web and API deployments to the existing cloud dependencies. |
| **6.4 Platform Requirements (NFR-12)** | Record Vercel as the PA4 staging platform for both Next.js and FastAPI, with Supabase providing the data services. |

**Impact:** The hosting update applies to the entire staging application. [D1](../analysis-and-design/architecture/d1_deployment_diagram.md) records the two staging URLs. Production deployment and end-to-end workflow verification have separate status.

## 2. Incoming transfers and reconciliation

**Current description:** Vision attributes QR generation, payment processing and class insurance refunds to VietQR.

**Proposed revision:** VietQR supplies the bank-transfer QR for the requested amount and payment reference. SePay is the proposed service for incoming-transfer notifications and reconciliation through FastAPI. Staging currently uses the sandbox payment provider. Live SePay webhook delivery and reconciliation remain to be verified.

| Vision section | Proposed revision |
| --- | --- |
| **3.1 Stakeholder Summary and 3.2 User Summary** | Describe SePay as the incoming-transfer reconciliation service. Administrators monitor payment and reconciliation status and handle transfer exceptions. |
| **3.3 User Environment and 4.2.1 Assumptions** | Describe the Tutor scanning a VietQR transfer code with a supported mobile banking app to pay a fee or deposit. |
| **3.4 Key User Needs and 3.5 Alternatives and Competitors** | Describe payment confirmation, the separate postpaid deposit and 30-day class insurance in terms of the transfer and refund workflows. |
| **4.1 Product Perspective and 4.2.2 Dependencies** | Describe VietQR transfer-code display and SePay notifications and transaction lookup as separate integration responsibilities. |
| **5.1.4 Class Confirmation, Schedule Reporting & Assignment** | Use verification of an eligible transfer to trigger contact release and the applicable reporting deadline. Assign the class and close reserve applications after verification of the full brokerage fee. |
| **5.1.5 Fee Settlement & Class Insurance** | The Tutor opens a QR session for the prepaid fee, postpaid deposit or continuation fee. The backend reconciles the amount, reference and bank-recorded completion time before applying the payment. |
| **5.2.2 Class Application, Schedule Reporting & Fee Settlement** | Label the transfer QR as VietQR and the inbound reconciliation actor as SePay. Show verification before contact release or assignment, as applicable. Route late transfers to Administrator review and keep uncertain transfers pending reconciliation. |

**Impact:** UC-18 covers collection and reconciliation of the fee or deposit. UC-17b uses the same payment flow for the continuation fee. UC-16 and UC-17a consume the resulting assignment or contact-release state. The 24-hour opening deadlines, full 15-minute QR sessions and bank-recorded basis for payment timeliness continue to apply.

## 3. Deposit returns and insurance refunds

**Current description:** Vision describes the ordinary deposit return as automatic and refers to VietQR refund transfers in the dispute workflow.

| Vision section | Proposed revision |
| --- | --- |
| **3.4 Key User Needs (N-04, N-07)** | A verified, timely continuation fee creates an ordinary deposit return due within 24 hours of verification. The Admin dashboard shows the amount, destination, due time and transfer status. |
| **5.1.5 Fee Settlement & Class Insurance** | The system creates the return obligation for the separate 100,000 VND deposit. An Administrator transfers it to the Tutor's verified payout account. The approved insurance refund follows the same manual transfer and completion process. |
| **5.1.7 Dispute Support Center** | Administrators review evidence and record the decision. For an approved payout, they execute the transfer and record its reference and private proof before marking it completed. |
| **5.2.2 Class Application, Schedule Reporting & Fee Settlement** | Replace the automatic refund step with creation of the deposit return obligation, followed by the Administrator's transfer and completion record. |

**Impact:** UC-18 creates the ordinary deposit return. UC-19 covers insurance eligibility, UC-21 covers ticket and evidence submission, and UC-22 covers arbitration, payment exceptions and approved payouts. The deposit remains separate from the 35% fee, and the 30-day coverage and pro-rata refund rules continue to apply.

## 4. Tutor onboarding and hourly rates

**Current description:** Vision section 5.1.2 lists `hourly rates` as a field in the tutor registration form.

**Proposed revision:** Remove `hourly rates` from the tutor registration form description in section 5.1.2. Tutor onboarding and profile editing do not collect a desired hourly rate.

**Impact:** The change applies to Tutor Onboarding & Academic Verification. In section 5.1.3, the Learner enters the tuition amount and unit (VND/session or VND/hour) when posting a class request. That amount remains the basis for the four-week tuition and brokerage fee calculations.

## 5. Related documentation updates

| Document | Follow-up |
| --- | --- |
| [B1 Frontend Technology Stack](../analysis-and-design/architecture/b1_frontend_tech_stack.md) and [B3 Cloud and Third-Party Services](../analysis-and-design/architecture/b3_cloud_and_third_party_services.md) | Record the two Vercel staging deployments. Update the B3 payment status to reflect sandbox operation and pending live SePay verification. |
| [C4 Insurance Component Map](../analysis-and-design/architecture/c4_insurance_component_map.md) and [D1 Deployment Diagram](../analysis-and-design/architecture/d1_deployment_diagram.md) | Label VietQR for transfer QR display and SePay for inbound notifications and reconciliation. |
| [Use Case Model](../analysis-and-design/use_case_model.md), [Insurance Specifications](../analysis-and-design/insurance-specifications.md) and [Spec Kit 004](../../src/specs/004-bookings-insurance/spec.md) | Align provider labels and diagrams with the incoming-transfer flow. Describe the Admin transfer and completion checks in the refund flow. Use VietQR where the text names the QR mechanism or an existing implementation identifier. |
| [Changes](../Changes.md) and [Vision Change Report](Changes_vision.md) | Record the earlier and revised hosting responsibilities, the two payment service roles and the manual outbound payout workflow. |
