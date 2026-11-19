# Tutor Profile — Shared UI Alignment

This folder supports the existing [Tutor Profile & Schedule specification](../tutor-profile-and-schedule-specifications.md) and [local HTML prototype](../prototype-tutor-profile-and-schedule.html). It adopts the [shared UI/UX guidelines](../shared-ui-ux-guidelines.md), while retaining Tutor-specific content and UC boundaries.

## Scope

- `presentation.css` adapts the existing feature composition to `../shared-ui/shared.css`: local Bridge Sans 400/700, shared tokens, typography, responsive header, controls and feedback. It does not create another shared design system.
- Guest entry uses the sign-in-required modal before navigating to authentication. The existing minimal sign-in screen demonstrates return context only; account creation links to the Auth owner's prototype.
- Admin enters through **Tài khoản → Quản trị**. The logo returns home. Account information, teaching profile and verification status have distinct destinations.
- Application submission demonstrates stable loading size and lost-response reconciliation. Home/account navigation remains available while the reference is unresolved. The three reviewer scenarios simulate saved, missing and inconclusive results; they do not call an API or implement real idempotency/storage.
- Native `<dialog>` demonstrates the shared overlay/focus contract. Production screens must reuse the shared components identified by the guidelines.
- Applicant groups, required CCCD/evidence categories, approval/rejection, mixed-save publication rules and the existing trial-selection conditions are retained. UC-17 business logic and its images, shared source files, production frontend/backend and database are outside this change.

## Replay checks and screenshots

Open the HTML directly with this folder and `shared-ui/` alongside it. The separate **Công cụ xem prototype** controls select the simulated persona/scenario. Use sample documents only.

For browser checks, use an existing Chrome/Chromium and install tooling outside the application if needed:

```powershell
$tutorUiQa = Join-Path $env:TEMP 'tutor-profile-ui-qa'
npm.cmd install --prefix $tutorUiQa --no-save --no-package-lock playwright-core
$env:TUTOR_UI_QA_MODULES = Join-Path $tutorUiQa 'node_modules'
$env:TUTOR_UI_BROWSER = Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'
node docs/analysis-and-design/tutor-profile-ui/capture-and-check.cjs
```

The script regenerates only the Tutor-owned images named in `screenshots.json`, under `docs/images/tutor-profile-and-schedule/`. It rejects `uc17-*` capture names and writes no shared assets. Dependencies are not added to the frontend project.

Verified in Chrome headless:

- 58 feature-owned screenshots, with no browser runtime errors.
- Applicant/Tutor/Admin layouts at 390, 768, 1,024 and 1,440 px without page-wide horizontal overflow; compact navigation below 1,024 px.
- Shared local font rendering, 14 px status/step labels, keyboard disclosure behavior and one header/main landmark.
- Guest action and direct private URL protection; modal cancel/Escape, source-focus restoration, full-viewport backdrop and background scroll lock.
- Application/evidence validation, review, save failure/retry, approval/rejection and current-verification/update separation.
- Existing mixed-save behavior: publish the new rate immediately, review the new subject and its evidence separately, then preserve the rate on approval.
- Saved/missing/inconclusive outcome checks, safe navigation with the same reference, and stable submit dimensions on desktop/mobile.
- A bounded 200% text-enlargement check on the Admin home/header. This is not a full accessibility certification.

These checks exercise a local prototype. They do not verify real authentication, APIs, database persistence, server authorization or production end-to-end integration.
