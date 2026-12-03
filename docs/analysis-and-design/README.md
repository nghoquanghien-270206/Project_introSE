# Software Architecture & Design Documentation

This directory contains architecture specifications, system models, and UI designs:
- Software architecture documents and system flow diagrams.
- Database ERD, schemas, and design specifications.
- UI/UX design tokens and interface mockups.
- [B4 - C4 Level 1: System Context Diagram & Explanation](architecture/b4_c4_level1_system_context.md): TutorBridge's logical system boundary, including managed Supabase services; external identity, payment, AI, email, and cron integrations; payment webhook direction; and User-JWT/service-role access boundaries. Implementation evidence and unverified live/E2E behavior are identified separately.

## Shared UI/UX review

- [Shared UI/UX standards](shared-ui-ux-guidelines.md)
- [Interactive shared prototype](prototype-shared-ui-ux.html)
- [Reviewer guide, coverage map and verification](shared-ui/README.md)

Use the shared prototype for the current visual and interaction contract. Older feature prototypes retain their business-flow references until their shared presentation is migrated.
