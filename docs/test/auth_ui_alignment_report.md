# Authentication UI/UX Alignment Verification

Date: 20/11/2026 · Feature: `001-authentication` · Owner: Nguyễn Hồ Quang Hiển

Reference: [Shared UI/UX Guidelines](../analysis-and-design/shared-ui-ux-guidelines.md), [updated use cases](../analysis-and-design/authentication_use_cases.md) and [interactive Auth prototype](../analysis-and-design/prototype_authentication.html).

## Changes

- One shared header, role-specific navigation and responsive compact menu; guest sign-in is a single action. Admin returns home through the logo and enters administration through the account menu.
- Shared native dialog handles focus containment, Escape, background scroll lock and focus restoration. Protected actions preserve their underlying page; direct private routes withhold their contents and show the same prompt. Insufficient permissions show an access message without an authentication loop.
- Validated relative `next` destinations survive sign-in, registration and OTP verification. Authentication pages, external destinations and protocol-relative destinations cannot become a return loop or external redirect. Returning never submits a protected action automatically.
- Vietnamese mode controls expose `aria-pressed`. Unapproved applicants remain Learners and receive a verification explanation with an application/status destination.
- Local Bridge Sans assets and their DejaVu license accompany the shared tokens. Auth typography uses 400/700; badges and form labels are at least 14 px.
- Account view/edit stays within 720 px. Crop supports dragging, keyboard arrows and zoom/position sliders. Cancelled crops and dirty-form cancellation do not save changes. PNG/JPEG validation retains the approved prototype's 2 MB limit.
- Sign-out clears private local state. Account changes remount page state; late profile/update responses cannot overwrite a newer account. Simulation cookies and demo privilege shortcuts are ignored when Supabase is configured; Admin decisions do not trust editable user metadata.

## Executed checks

| Check | Result and scope |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run build` | PASS, including Next.js page generation and type validation |
| Prototype capture | 46 states rendered without JavaScript errors; existing screenshot sheets regenerated and new sign-in-required/crop sheets added |
| Prototype responsive check | 7 representative states × 390/768/1024/1440 px: no document overflow |
| Next.js browser regression | 10 checks PASS in headless Chrome using the isolated local demo; four account states × four viewport widths, no document overflow or browser JavaScript errors |
| Document references | Referenced local images resolve |

Browser checks exercise guest identity/font loading; dialog focus/scroll/filter preservation; direct private-route withholding; register → OTP → safe return; crop and dirty cancellation; restricted role and sign-out cleanup; Admin account-menu/logo navigation; denied permission and invalid return paths; approved Tutor switching; and compact keyboard navigation at four widths.

The regression entry point is `src/frontend/scripts/test_shared_auth_ui.cjs`. From the repository root, run it against an isolated Next.js dev server with both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` empty. It defaults to `http://localhost:3102`. Supply `AUTH_UI_BASE_URL` for another local port, `PLAYWRIGHT_MODULE` for a bundled Playwright installation, `CHROME_EXECUTABLE` for an installed Chrome, and `AUTH_UI_OUTPUT` for screenshots. With Playwright resolvable normally, run `node src/frontend/scripts/test_shared_auth_ui.cjs`.

## Limits and integration handoff

These checks verify the changed UI and navigation in a real browser with local demo identities. They do not certify live email delivery, Google OAuth, Supabase refresh/revocation, database triggers/RLS, or cross-device persistence; no cloud configuration or migration was changed in this alignment. The prior [eight-case report](e2e_auth_session_report.md) is a simulation report and must not be read as live browser/cloud evidence.

The shared navigation configuration centralizes destinations. This change wires existing tutor application/status, discovery, schedule and Admin views; owning modules still need to supply their final request, application, message and transaction screens. Navigation labels alone do not establish those features as complete.

Cropped avatars retain the existing browser-local data URL approach. A durable Supabase Storage upload and backend persistence remain separate integration work; clearing local state/signing out removes that preview. The shared API and database authorization contracts remain independent of visible UI controls.

## Browser evidence

![Next.js guest desktop header and Auth page](../images/authentication/frontend_guest_desktop.png)

![Next.js mobile Auth page](../images/authentication/frontend_guest_mobile.png)

![Next.js contextual sign-in-required dialog](../images/authentication/frontend_sign_in_required.png)

![Next.js Admin account menu](../images/authentication/frontend_admin_account_menu.png)
