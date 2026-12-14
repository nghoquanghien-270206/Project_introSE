# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Guests explore verified tutors and open classes before choosing how to participate.
- Learners (parents and students in Vietnam) compare tutors, read reviews, post requests for one-to-one lessons and track the outcome.
- Tutor applicants submit evidence and follow their verification progress. Verified tutors find suitable classes, apply, track commitments and manage lessons.
- Administrators use a dedicated portal to verify applicants, select candidates, reconcile payments and resolve disputes.

## Product Purpose

TutorBridge helps families find tutors whose qualifications have been checked and helps tutors find teaching work under clear fee terms. A successful match leaves both parties able to tell whether they can contact each other, what has been agreed and what remains before the class is officially assigned.

## Positioning

Learners search and post requests for free. Administrators check identity and academic or professional evidence before publishing a tutor profile. They also select the candidate for each request. Families can coordinate lessons directly with the tutor once contact details are released.

## Operating Context

People move between public listings and private workflows on mobile and desktop. Preserve the intended destination through sign-in. For a protected guest action, show “Yêu cầu đăng nhập” over the current page and let the guest return. Keep private records hidden while the session or role is unresolved.

## Capabilities and Constraints

- Follow the [use-case model](docs/analysis-and-design/use_case_model.md) and the relevant feature specification for permissions, transitions and permitted next actions. Tutor application progress does not grant verified tutor access.
- Distinguish candidate selection, contact release, schedule reporting, verified full fee settlement and official assignment. Use the applicable [fee policy](docs/requirements/vision_document.md) and show the billing unit for that specific transaction.
- Apply the [shared UI/UX standards](docs/analysis-and-design/shared-ui-ux-guidelines.md) across all roles. Reuse the shared layout, tokens and controls. Resolve discrepancies against the approved standard before introducing local exceptions.

## Brand Commitments

Keep the TutorBridge identity. Write clear, action-specific Vietnamese with full diacritics. Use consistent terms across lists, details, notifications and administrative decisions. Distinguish “Bị từ chối” from “Cần bổ sung” and use only outcomes supported by the workflow.

Use DD/MM/YYYY, 24-hour HH:mm and Asia/Ho_Chi_Minh time. Show UTC+7 when it affects a decision. Format amounts with Vietnamese separators and the correct unit, for example “250.000 ₫/buổi”.

## Product Principles

1. Make the current state, next responsible person and available action clear at a glance.
2. Keep choices recognizable. Reveal details as they become relevant and preserve safe input when validation fails.
3. Prevent duplicate submissions. Confirm success only after the system records the result.
4. Distinguish loading, empty results and failures. Offer a safe retry when possible. Keep sample data confined to prototypes and tests.

## Accessibility & Inclusion

- Support keyboard navigation, visible focus, Escape dismissal and focus restoration. Keep focused content clear of sticky elements. Associate visible labels and errors with their fields.
- Maintain contrast of at least 4.5:1 for normal text and 3:1 for large text. Convey status in words even when color or motion also provides feedback.
- Check layouts at 390, 768, 1024 and 1440 px, with long Vietnamese content and 200% text zoom.
- Keep functional transitions within 300 ms. Never delay input or focus. Respect `prefers-reduced-motion: reduce` by disabling animations, transitions, transforms on hover or press and smooth scrolling.
