# C4 – Managing & Insurance Component Map

**Author:** Nguyễn Thúy Hiền  
**Reviewer:** Nguyễn Hồ Quang Hiển  
**Editor:** Nguyễn Thúy Hiền  
**Date:** 30 November 2026  

> [!NOTE]
> **Superseded Historical Working Artifact:** Kept for historical PA4 component traceability only. For the authoritative architecture reference, see [architecture_system_context.md](architecture_system_context.md), [architecture_container_and_component.md](architecture_container_and_component.md), and [architecture_deployment.md](architecture_deployment.md).
**Source snapshot:** PR #69, commit `91540784832f453e0a17908e1ee469e2a0d2ad02`. This map describes the feature branch; it does not assert that the code has been merged into main or deployed to production.

## 1. Scope

This document maps the frontend components, backend APIs/services, and database connections for class engagement transactions, schedule reporting, insurance claims, and refund review. It identifies integration boundaries with the Tuition and Tutor modules and provides source links for the team's C4 Level 3 architecture documentation. It does not replace the deployment diagram or ERD.

Source links are pinned to the PR #69 commit so they remain usable before that implementation is merged into main. Development preview routes reuse production components, but fixture data does not establish live database or payment-provider integration.

## 2. Component Map

```mermaid
flowchart TB
  subgraph FE[Frontend – Next.js / React]
    Entry[Tuition: applicant selection / engagement entry]
    Tx[TransactionListView / TransactionDetailView]
    Plan[FeePlanSelector / VietQrPaymentView / ContinuationPanel]
    Calendar[ScheduleReportForm / ReopenRecruitmentCard]
    Claim[InsuranceEstimatorView]
    Ticket[TicketFormStepper / TicketDetailView / PrivateEvidenceUploader]
    Admin[AdminDisputeQueue / AdminDisputeDetail / ManualPayoutModal]
    Client[apiClient + AuthContext]
    Entry --> Tx
    Tx --> Plan & Calendar & Claim
    Claim --> Ticket
    Plan & Calendar & Claim & Ticket & Admin --> Client
  end
  subgraph BE[Backend – FastAPI]
    Guards[User JWT / verified Tutor / Learner / Admin guards]
    Routes[transactions / payments / bookings / support / admin_disputes]
    Money[money: fees / coverage / rounding]
    Provider[payment_provider: QR / webhook / reconciliation]
    Workers[internal_jobs / deadline_sweep / notifications]
    Guards --> Routes
    Routes --> Money & Provider
  end
  subgraph DB[Supabase]
    Tuition[tuition_requests / class_applications / availability_slots]
    Engagement[class_engagements / schedule_reports]
    Finance[payment_obligations / payment_sessions / payment_ledger / deposit_refunds]
    Cases[insurance_claims / support_tickets / arbitration_decisions / payouts]
    RPC[Atomic RPCs / RLS / triggers]
    Evidence[Private Storage: insurance-evidence / ticket_evidence]
    Outbox[email_notifications]
  end
  Client -->|Bearer JWT / JSON| Guards
  Routes -->|User JWT| RPC
  RPC --> Tuition & Engagement & Finance & Cases
  Ticket -->|Supabase user session| Evidence
  Workers -->|Privileged server client| Finance & Outbox
  Provider -->|Incoming QR & webhook reconciliation| Bank[SePay]
  Workers --> Mail[Resend / SMTP or disabled]
```

## 3. Frontend Components and Responsibilities

| Component / screen | Responsibility | Source |
| --- | --- | --- |
| TransactionListView, TransactionDetailView | List and inspect class engagements; entry points for fee plans, payment, schedules, and insurance. | [transactions](https://github.com/nghoquanghien-270206/Project_introSE/tree/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/transactions) |
| FeePlanSelector, VietQrPaymentView, ContinuationPanel | Select fee plans, display SePay incoming transfer QR and reconciliation status (`VietQrPaymentView` is the existing source filename), and confirm continuation after the first lesson. | [transactions](https://github.com/nghoquanghien-270206/Project_introSE/tree/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/transactions) |
| ScheduleReportForm | Report the first lesson and recurring schedule according to the payment plan and fixed/flexible schedule mode. The first lesson date is independent of recurring weekdays. | [ScheduleReportForm](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/bookings/ScheduleReportForm.tsx) |
| ReopenRecruitmentCard | Request recruitment reopening subject to eligibility and Learner consent. | [ReopenRecruitmentCard](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/bookings/ReopenRecruitmentCard.tsx) |
| InsuranceEstimatorView | Display engagement-derived fees and session rates; collect taught-session count and actual class stop date; submit a claim for review. | [InsuranceEstimatorView](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/transactions/InsuranceEstimatorView.tsx) |
| TicketFormStepper, TicketDetailView, PrivateEvidenceUploader | Create, track, and supplement support tickets and private evidence. | [support](https://github.com/nghoquanghien-270206/Project_introSE/tree/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/support) |
| AdminDisputeQueue, AdminDisputeDetail, ManualPayoutModal | Review queues and case details, record decisions, and confirm manual payouts with evidence. | [admin/disputes](https://github.com/nghoquanghien-270206/Project_introSE/tree/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/components/admin/disputes) |
| AuthContext, apiClient | Manage sessions, Bearer tokens, API error classification, and rejection of responses belonging to an earlier account session. | [AuthContext](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/context/AuthContext.tsx), [apiClient](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/frontend/src/lib/apiClient.ts) |

Production routes include `/transactions`, `/transactions/[engagementId]/*`, `/bookings/[engagementId]/schedule-report`, `/support/*`, `/admin?view=disputes`, `/admin?view=transactions`, and `/admin/disputes/[caseId]`. The `view=verification` query is reserved for the Tutor module and does not mount the Insurance interface.

## 4. Backend APIs and Services

| Component | Main APIs / responsibilities | Source |
| --- | --- | --- |
| transactions router | `/api/transactions/from-application/{application_id}`; engagement details, plans, continue, insurance, insurance/estimate, and insurance/claim. | [transactions.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/transactions.py) |
| bookings router | `/api/bookings/overview`; GET/POST `/api/bookings/engagements/{engagement_id}/schedule-report`; POST `.../reopen`. | [bookings.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/bookings.py) |
| payments router | Create payment sessions, retrieve status, process webhooks, and reconcile transfers. | [payments.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/payments.py) |
| support router | `/api/support/tickets`, operation-ID lookup, ticket details, and supplementary submissions. | [support.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/support.py) |
| admin_disputes router | `/api/admin/transactions`, disputes, decisions, deposit-refunds, payment-exceptions, and payout completion. | [admin_disputes.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/admin_disputes.py) |
| Auth guards | Enforce JWT/role requirements and fail-closed Tutor verification. | [auth.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/dependencies/auth.py) |
| money / payment_provider | Fee and insurance calculations; QR generation, webhook authentication, and transfer lookup. Sandbox provides a non-payment image placeholder. | [money.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/services/money.py), [payment_provider.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/services/payment_provider.py) |
| internal_jobs / deadline_sweep / notifications | Process deadlines and email delivery; require separately configured secrets in staging and production. | [internal_jobs.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/routers/internal_jobs.py), [deadline_sweep.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/services/deadline_sweep.py), [notifications.py](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/backend/services/notifications.py) |

## 5. Database and Cross-Module Boundaries

| Data group | Integration / responsibility |
| --- | --- |
| `tuition_requests`, `class_applications`, `availability_slots` | Võ's Tuition module provides requests, applicants, and available slots. An `application_id` creates/resolves an engagement; subsequent screens use `engagement_id`, not a request ID. |
| `class_engagements`, `schedule_reports` | Store engagement snapshots, fee plans, and first-lesson/recurring schedule reports. Tutor calendar integration uses `tutor_schedule_overview`. |
| `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds` | Store fee obligations, QR sessions, reconciled receipts, and postpaid deposits. The VND 100,000 deposit is handled separately and refunded after eligible full-fee settlement; it is not combined with brokerage-fee insurance. |
| `insurance_claims`, `support_tickets`, `ticket_evidence` | Store claim information, taught-session count, stop dates, and evidence. Admin review determines approval; a frontend estimate does not approve a refund. |
| `arbitration_decisions`, `payouts`, `payment_exception_dispositions` | Record Admin decisions, manual payouts, and payment exception handling. Approval and confirmation of an actual transfer are separate operations. |
| `tutor_profiles`, `tutor_payout_accounts` | Nhân's Tutor module supplies verification status and refund-account information. Insurance checks eligibility without owning the complete Tutor profile or verification interface. |
| `email_notifications` | Shared X5 outbox; delivery retries are independent of financial transactions. |

Critical state transitions use atomic RPCs, operation IDs for idempotency, row locks, and RLS/triggers. See the [Insurance migration](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/supabase/migrations/20261129110000_extend_insurance_for_prestart_and_rpcs.sql), [migration order](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/src/supabase/migrations/README.md), and [X1 schema](https://github.com/nghoquanghien-270206/Project_introSE/blob/91540784832f453e0a17908e1ee469e2a0d2ad02/docs/analysis-and-design/architecture/x1_shared_database_schema.md).

## 6. Integration Flows

1. The Learner selects an applicant in Tuition; the system creates/resolves an engagement and the Tutor selects a fee plan.
2. Verified payment reconciliation determines contact release and engagement status. The frontend cannot declare a bank transfer successful by itself.
3. The Tutor reports schedule information for the relevant plan/mode. The first lesson and recurring weekdays are independent inputs.
4. The integrated Insurance button targets `/transactions/{engagementId}/insurance`. The screen loads engagement data and submits the taught-session count and actual stop date to create an insurance/support case.
5. Admin reviews the case, records a decision, and separately confirms a manual payout with evidence. Approval alone does not mean money has been transferred.

## 7. Verification and Limitations

The PR #69 snapshot passed **34/34 backend tests**, **19/19 frontend account/Insurance tests**, **9/9 RLS tests**, and the production build/TypeScript checks. These results do not replace live integration acceptance with Tutor/Tuition or external payment/email services.

References to shared boundaries do not establish that PR #68 and PR #69 have been integrated. Tutor migration `20261129100000` must precede Insurance extension `20261129110000` when combining the branches. Public deployment, live webhook/email operation, and migration state on the shared hosted Supabase database have not been verified. AI CV generation is outside this Insurance component map.
