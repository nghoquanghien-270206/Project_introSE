# SpecKit: Managing, Schedule Reporting, Payments, Insurance and Support

**Author:** Nguyễn Thúy Hiền | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền
**Scope:** UC-17a/b/c, UC-18, UC-19, UC-21 and UC-22, including the UC-11/UC-16 handoffs. AI search/CV, direct chat and ratings belong to separate feature work.

## Source documents

- [Vision](../../../vision_document/vision_document.md) and [Use-Case Model](../../../use_cases/use_case_model.md) define product scope and actors.
- [Insurance use-case specifications](../../../use_cases/insurance-specifications.md) define the detailed flows and exceptions.
- `pa4_insurance_schema_proposal.md` (consolidated in [`x1_shared_database_schema.md`](../../../architecture/x1_shared_database_schema.md)) and [C4 component map (Section 5)](../../../architecture/architecture_container_and_component.md#5-domain-component-map-input-managing--insurance-c4) define the data and component boundaries.
- Current code and migrations in `src/backend/`, `src/frontend/` and `src/supabase/` are implementation evidence, not a substitute for the approved requirements.

## Deliverables

| File | Purpose |
| :--- | :--- |
| [spec.md](spec.md) | User stories, acceptance scenarios, functional requirements, edge cases and measurable outcomes. |
| [checklists/requirements.md](checklists/requirements.md) | Specification quality and resolved clarification record. |
| [research.md](research.md) | Technical decisions and their reasons. |
| [plan.md](plan.md) | Architecture, integration boundaries and verification approach. |
| [data-model.md](data-model.md) | Entities, states, ownership and transaction rules. |
| [contracts/README.md](contracts/README.md), [openapi.json](contracts/openapi.json), [ui-routes-and-states.md](contracts/ui-routes-and-states.md) | API and UI contracts. |
| [tasks.md](tasks.md) | Dependency-ordered implementation and QA tasks. |
| [quickstart.md](quickstart.md) | Local setup, test commands, and limits of mocked verification. |

## Decisions to keep consistent

- The Tutor and Learner coordinate directly. UC-17a reports agreed weekly days **and time ranges** for flexible classes; Postpaid also reports the separate first-lesson date and time range. There is no in-app trial-booking wizard or Learner confirmation click.
- SePay is the selected incoming-transfer reconciliation provider. VietQR is the QR presentation format; the adapter's retained `vietqr` mode does not change the selected provider.
- The Administrator performs outgoing insurance refunds and deposit returns manually. Approval does not mean money has been sent; completion requires a bank transfer reference and private proof.
- The frontend and backend staging targets are separate Vercel projects (`tutorbridge-web`, `tutorbridge-api`). Sandbox payments and disabled email delivery do not prove live provider operation.

## Verification boundary

The checked tasks in `tasks.md` describe implementation and local test work. They do not certify that live SePay webhooks, outbound bank transfers, email delivery, or every migration have been exercised on hosted staging. Check the staging migration ledger and configured provider credentials before a live demo. Preserve the distinction between successful local/mock tests and production verification in reports.
