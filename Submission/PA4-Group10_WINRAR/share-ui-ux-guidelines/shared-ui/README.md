# Shared UI/UX Prototype — Reviewer Guide

**Scope:** local HTML reference for shared presentation and interaction. Shared standards govern the header, tokens, typography, reusable controls and feedback behavior. Feature owners retain control of their inner page composition. Auth/Form/Admin specimens illustrate interactions; they do not mandate feature layouts, fields, OTP steps or business workflows. No frontend/backend source files, database migrations or feature business rules are changed by this artifact.

## Open and review

Open [`../prototype-shared-ui-ux.html`](../prototype-shared-ui-ux.html) directly in a browser. No server, login account, npm installation or network is needed for normal review. Keep the `shared-ui/` directory beside the HTML file so its stylesheet, script and bundled fonts load.

The dark reviewer bar selects **Màn hình**, **Tài khoản** and **Tình huống**. It is not a customer-facing component. Use **Ẩn điều khiển** to review the page alone and the bottom-left control to reopen it. Screenshots hide both reviewer controls.

- Guest → **Trở thành gia sư** → **Yêu cầu đăng nhập** → **Quay lại** preserves the page; **Đăng nhập** opens sign-in and returns to the intended form after simulated authentication.
- **Tạo tài khoản** demonstrates account creation followed by an email-verification screen. The in-memory demonstration code is **123456**, displayed only in the reviewer bar. No email is sent and no real account is created.
- Applicant → select Tutor Mode → verification explanation; a verified Tutor can switch between Learner and Tutor modes on the same simulated account.
- Form → submit missing values, correct them, go forward/back, select harmless sample files, preview/remove files, cancel/continue editing, and test failed saving via **Tình huống: Lỗi tải / lưu**. Use sample documents only; never enter an actual CCCD.
- Components → open the long modal, use Tab/Shift+Tab/Escape, and trigger a nonblocking toast.
- Admin → use **Tài khoản → Quản trị** to open the queue; the logo returns home without changing the account. Approve or reject the sample application; rejection requires feedback. Reopen it to see the saved decision/feedback without decision controls. These are shared interaction examples, not the full verification feature. **Cần bổ sung** is shown only on the component board, without adding a Tutor workflow.
- Account → **Thông tin tài khoản** opens a private account specimen; **Trạng thái xác minh** opens a separate destination with no unrelated main navigation item selected.
- Sign out → private in-memory drafts, files, submission state and identity are cleared, preview URLs are revoked and late simulated responses are ignored. Signing in with another sample email starts a fresh private context.
- List → filter, open details and return: the filters and list position are preserved.

State is in memory and is reset on reload. The review bar explicitly identifies the simulated data. Typography, token and component pages are developer reference boards; the other screens illustrate customer contexts. The form, Auth and Admin screens are interaction examples, not replacements for approved feature specifications. In particular, the example does not implement all credential/revision rules, real authentication, API permissions, durable storage, scheduling or UC-17.

## Deep links

Query parameters select a review scenario. The same settings are written into the address bar when the reviewer changes a selection.

| Example | Local link |
|---|---|
| Guest home | [Open](../prototype-shared-ui-ux.html?view=home&role=guest&state=ready) |
| Session loading | [Open](../prototype-shared-ui-ux.html?view=home&role=loading&state=ready) |
| Verified Tutor | [Open](../prototype-shared-ui-ux.html?view=home&role=tutor&state=ready) |
| Account information | [Open](../prototype-shared-ui-ux.html?view=account&role=learner&state=ready) |
| Admin queue | [Open](../prototype-shared-ui-ux.html?view=admin&role=admin&state=ready) |
| Font specimen | [Open](../prototype-shared-ui-ux.html?view=typography&role=guest&state=ready) |
| Component board | [Open](../prototype-shared-ui-ux.html?view=components&role=guest&state=ready) |
| Private form as guest | [Open](../prototype-shared-ui-ux.html?view=form&role=guest&state=ready) |
| Editable form | [Open](../prototype-shared-ui-ux.html?view=form&role=applicant&state=ready) |
| Expired session on private form | [Open](../prototype-shared-ui-ux.html?view=form&role=expired&state=ready) |
| Empty application | [Open](../prototype-shared-ui-ux.html?view=states&role=applicant&state=empty) |
| Failed load | [Open](../prototype-shared-ui-ux.html?view=states&role=applicant&state=error) |
| Pending review | [Open](../prototype-shared-ui-ux.html?view=states&role=applicant&state=pending) |

## Shared layout ownership

This is the target ownership structure, not additional production code. A feature supplies inner content and does not create another global header or outer main container.

```mermaid
flowchart TD
    Root[Shared root layout and local font] --> Header[One shared Header]
    Root --> Main[One 1200 px Main container and outer gutters]
    Root --> Footer[One shared Footer]
    Root --> Portal[Overlay portal and toast host]
    Main --> List[List and filter content]
    Main --> Detail[Detail content]
    Main --> Form[Form up to 720 px]
    Main --> Admin[Admin inner content]
```

Navigation destinations outside the specimen pages demonstrate appropriately named empty states only. They do not implement messages, payments, class matching or scheduling.
## Coverage of the 13 guideline sections

Images are linked inline in [`../shared-ui-ux-guidelines.md`](../shared-ui-ux-guidelines.md). Filenames below are in `docs/images/shared-ui-ux/`.

| Guideline | Prototype evidence | Screenshot numbers |
|---|---|---|
| 1. Typography | Regular/Bold, responsive type, Vietnamese glyphs and prices | 10 |
| 2. Header position | Guest far-right sign-in; signed-in mode and account replacement | 01, 03 |
| 3. Header states | Session loading, applicant/Tutor (`Lịch dạy`)/Admin; separate account destinations and correct active links | 02, 04–06, 31–32 |
| 4. Layout ownership | One outer header/main/footer; breadcrumb, detail columns, consistent container | 13; also 06 and 09 |
| 5. Design tokens | Color swatches, named token values, spacing, motion tokens and surfaces | 11 |
| 6. Components | Action variants, focus, disabled/loading, field errors, badges and alerts | 12 |
| 7. Responsive | Guest/member compact menus, tablet filters and cards | 07–09 |
| 8. Overlay layers | Full-screen backdrop, separate dialog content scroll and reachable actions | 17; also 14–15 |
| 9. Sign-in-required modal | Dialog first, sign-in/create/return choices, preserved return context | 14–16 |
| 10. Forms and feedback | Validation, full review/preview, mobile step labels and failure without false success | 18–20, 30 |
| 11. Vietnamese copy/states | Loading/empty/retry/pending; recorded rejection and generic status variants | 21–24, 28–29 |
| 12. Micro-animations and reduced motion | Shared motion CSS tokens (`--motion-fast/base/slow`, `--ease-standard`), GPU-only transitions and `prefers-reduced-motion: reduce` override in `shared.css` | Verified in browser checks; static PNGs capture reduced-motion state |
| 13. Shared ownership/review | This coverage map, replayable checks and migration register below | Documentation and check report; no artificial customer screen |

The full PNG screenshots and `manifest.json` are in [`../../images/shared-ui-ux/`](../../images/shared-ui-ux/). Modal screenshots use the viewport; screenshot 29 crops the generic status component; other screenshots capture the page. Desktop is 1,440 × 1,000 CSS px, mobile width is 390 px, tablet width is 768 px. File heights vary with content.

## Shared source and font provenance

| File | Responsibility |
|---|---|
| `shared.css` | All prototype tokens, type, layout and component states; responsive and overlay rules |
| `shared.js` | Reused renderers, reviewer fixtures, navigation, Auth prompt, form and modal behavior |
| `fonts/BridgeSans-Regular.ttf` | Extracted unchanged from the existing shared HTML reference's embedded DejaVu Sans font |
| `fonts/BridgeSans-Bold.ttf` | Real DejaVu Sans Bold redistributed by the official Matplotlib repository |
| `fonts/LICENSE-DejaVu.txt` | Bundled font license and redistribution terms |
| `capture-and-check.cjs` | Browser checks and screenshot regeneration; tooling only |

The Bold file and license were obtained from `https://github.com/matplotlib/matplotlib/tree/main/lib/matplotlib/mpl-data/fonts/ttf`. The font is locally registered under **Bridge Sans**. Only real **400** and **700** faces are used; no synthesized Semibold or arbitrary weight is introduced. Font loading uses `font-display: swap` and system fallbacks, with no runtime CDN dependency. Chromium's font inspection confirmed the custom DejaVu Sans face is actually rendered.

## Verification and repeatable screenshots

Chrome headless checks passed for:

- One Header and main landmark, all seven reviewer account states, identity placement and mobile menus.
- Forty-four viewport/view combinations: eleven specimen views at 390, 768, 1,024 and 1,440 px with representative signed-in/Admin roles; no page-wide horizontal overflow.
- 200% text-only enlargement on the 1,024 px Tutor home/header, including adaptive compact navigation. This is a bounded layout check, not a claim of full accessibility certification.
- Actual local font loading through Chromium's font inspection; 400/700 Vietnamese sample rendering.
- Ten normal text/feedback foreground-background pairs at contrast ratio at least 4.5:1; this does not certify all images or every disabled state.
- Guest prompt/cancel, focus restoration and trapping, Escape, full-viewport backdrop, scroll locking and long-dialog content scroll.
- Auth return without auto-submission; mocked sign-up verification; private direct URL protection and unverified mode restriction.
- Form validation, step preservation, valid/invalid file replacement, preview, discard/continue editing, error then retry/success, and duplicate-submit protection.
- Admin approval/rejection, required rejection feedback, and reopening recorded decisions without review controls.
- Full account labels at 1,440 px; logo/home and Admin account-menu entry; correct account/verification destinations and active navigation on desktop/mobile.
- Sign-out cleanup of private drafts/files/identity, preview URL revocation, a fresh second-email session, and ignoring simulated responses that finish after sign-out.
- Stable submit-button width/height before and during loading at desktop/mobile; safe home/account navigation and return with the same unresolved-operation reference.
- Full form summary, attachment preview from the review step, and computed 14 px badge/step labels on desktop/mobile.
- Account dropdown, same-account mode switching and filter/detail return.
- 32 generated shared screenshots, with no browser runtime errors.

The checks exercise prototype behavior only. They do not test FastAPI, Supabase, real email delivery, production authorization or any teammate's business flow.

For repeatable checks, install browser tooling into a temporary directory, not the frontend project. Example PowerShell from the repository root:

```powershell
$qaDirectory = Join-Path $env:TEMP 'tutorbridge-shared-ui-qa'
npm.cmd install --prefix $qaDirectory --no-save --no-package-lock playwright-core
$env:SHARED_UI_QA_MODULES = Join-Path $qaDirectory 'node_modules'
$env:SHARED_UI_BROWSER = Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'
node docs/analysis-and-design/shared-ui/capture-and-check.cjs
```

Set `SHARED_UI_BROWSER` to your installed Chrome/Chromium executable if it is elsewhere. The script intentionally regenerates only the 32 shared screenshots and manifest. It writes contact sheets only to a temporary QA folder and adds no npm dependency to the application.

## Existing prototype migration register

| Existing artifact | Current role | Follow-up shared work |
|---|---|---|
| `prototype-san-hoc-tap-chi-hoc-duong.html` | Historical visual foundation and Class Board/discovery flow reference | Adopt the new shared tokens, font, header states and responsive rules when migrated |
| `prototype_authentication.html` | Authentication business-flow reference owned by its feature author | Adopt the shared font/header and sign-in-required interaction without rewriting Auth business rules |
| `prototype-tutor-profile-academic-verification-and-schedule.html` | Tutor profile/schedule business-flow reference | Adopt the shared presentation when that feature's paused work resumes; retain approved UC boundaries |
| Production frontend | Existing implementation, not evidence that the new standards are already applied | Shared-component implementation and screen migration after this prototype review |

The new shared prototype is the canonical presentation/interaction sample. Existing feature specifications, prototypes and images are outside this shared-only task and remain unchanged. Their presentation migration stays in the register; UC-17 remains with its owner. A visual migration must not silently alter another feature's access rules, statuses or API contract.
## Review additions: uncertain outcomes and decisions

- Select an outcome scenario in **Tình huống** before submitting the final form step: **Mất phản hồi · đã ghi nhận**, **chưa ghi nhận**, or **chưa xác định**. The form keeps an in-memory operation reference and requires **Kiểm tra trạng thái**. A saved result opens the existing confirmation, a confirmed missing result permits explicit retry with the same reference, and an inconclusive lookup keeps resubmission unavailable. While the result is unknown, the logo and account navigation remain available. A visible notice preserves the reference and returns to status checking without another send. This recovery is in memory within the same session, not across reload/sign-out. No server, refund or payment is involved.
- Account and compact navigation use Enter/Space to toggle, Tab/Shift+Tab through ordinary links/buttons, and Escape to close and restore trigger focus. Moving focus outside closes the menu without pulling focus back. These checks cover both desktop and mobile.
- Status badges and mobile step labels are 14 px. Admin Tutor verification uses **Phê duyệt** / **Từ chối** in line with UC-08/UC-09; rejection records a reason. Reopening a processed record shows saved feedback and no decision controls. The component board separately shows **Bị từ chối** (error) and **Cần bổ sung** (warning); no supplementation state or workflow is added to Tutor verification.
- Screenshots 25–27 cover uncertain-result reconciliation; 28 shows a reopened rejection and 29 shows generic status labels. Screenshots 30–32 show mobile review, the account menu and the private account destination. Replayable checks also cover session cleanup, late-response isolation, correct navigation, full account labels and computed badge/step sizes.
