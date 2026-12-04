# Software Architecture & Design Documentation

This directory contains architecture specifications, system models, and UI designs:
- Software architecture documents and system flow diagrams.
- Database ERD, schemas, and design specifications.
- UI/UX design tokens and interface mockups.
- [B4 - C4 Level 1: System Context Diagram & Explanation](architecture/b4_c4_level1_system_context.md): TutorBridge's logical system boundary, including managed Supabase services; external identity, payment, AI, email, and cron integrations; payment webhook direction; and User-JWT/service-role access boundaries. Implementation evidence and unverified live/E2E behavior are identified separately.

## Use-case specifications & prototypes

- [Direct In-App Messaging (UC-20 / CHAT-01)](direct_messaging_specifications.md) · [Interactive prototype](prototype-direct-messaging.html)
- [Verified Rating, Review & Featured Tutor (UC-23 / RATE-01)](rating_and_review_specifications.md) · [Interactive prototype](prototype-rating-and-review.html)

## Architecture inventories

- [B1 - Frontend technology stack inventory](architecture/b1_frontend_tech_stack.md)
- [B3 - Cloud and third-party services inventory](architecture/b3_cloud_and_third_party_services.md)

## Shared UI/UX review

- [Shared UI/UX standards](shared-ui-ux-guidelines.md)
- [Interactive shared prototype](prototype-shared-ui-ux.html)
- [Reviewer guide, coverage map and verification](shared-ui/README.md)

Use the shared prototype for the current visual and interaction contract. Older feature prototypes retain their business-flow references until their shared presentation is migrated.

## Insurance and AI CV

- [Use-Case Model](use_case_model.md) — UC-17 to UC-25 actors and flows.
- [Insurance specifications](insurance-specifications.md) and [Insurance prototype](prototype-insurance.html).
- [Schedule-report prototype](prototype-schedule-report.html) and [screenshots](../images/schedule-report/).
- [AI Tutor CV specification](ai_tutor_cv_specifications.md), [prototype](prototype-ai-tutor-cv.html), and [screenshots](../images/ai-tutor-cv/).
