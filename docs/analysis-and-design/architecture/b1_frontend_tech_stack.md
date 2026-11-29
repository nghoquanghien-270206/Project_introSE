# B1 - Frontend Technology Stack Inventory

**Author:** Nguyễn Thúy Hiền | **Reviewers:** Ức Nguyễn Anh Võ and Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Thúy Hiền

**Task:** B1 - Frontend Tech Stack Inventory, PA4 Part B: System Context Architecture

**Inventory date:** 29/11/2026

**Source baseline:** `a0b6d2ddebb23ff9d809b77bd8a93dc926983085` (`main` baseline), plus the uncommitted frontend implementation on `feat/managament-insurance-implement`.
**Scope:** Frameworks, libraries, application structure, API communication, and frontend deployment evidence. This is an inventory of inspected source/configuration, not a certification that all features or integrations have passed acceptance tests.

## 1. Evidence and Readiness

B1 can be prepared now: the repository already contains the frontend dependency manifest, lockfile, framework configuration, routes, authentication integration, shared UI, and API clients. Completing every PA4 feature is not a prerequisite for recording these facts.

The inventory distinguishes the following evidence levels:

| Evidence level | Meaning in this document |
| --- | --- |
| Baseline implementation | Present in the committed baseline identified above. |
| Local implementation | Present in the current working tree, including uncommitted Managing & Insurance changes. It is not yet evidence of a merged or deployed feature. |
| Deployment not evidenced | No verified public frontend URL or deployment record was found in the inspected repository scope. A framework dependency or a successful build does not establish hosting. |

The version table below records dependency ranges from [package.json](../../../src/frontend/package.json) and exact resolutions from [package-lock.json](../../../src/frontend/package-lock.json). A lockfile version is not a claim about the version installed on every developer's machine. The local lockfile and source remain subject to change until committed.

This documentation branch publishes the inventory independently of the uncommitted implementation. Local-only source references are shown as code paths rather than links to files absent from this branch. In particular, Playwright and the local Insurance additions are observations of the audited working tree; they are not yet present in the committed manifest/source linked here. Recheck those references when the implementation is published.

## 2. Frameworks and Main Libraries

| Technology / package | Manifest range | Locked version | Verified purpose and code evidence |
| --- | --- | --- | --- |
| Next.js (`next`) | `^15.0.3` | `15.5.29` | Application framework, App Router, pages/layouts, navigation, middleware, and the server OAuth callback. See [next.config.mjs](../../../src/frontend/next.config.mjs), [root layout](../../../src/frontend/src/app/layout.tsx), and [middleware](../../../src/frontend/src/middleware.ts). |
| React / React DOM | `^19.0.0` / `^19.0.0` | `19.3.1` / `19.3.1` | Components, hooks, context, interactive client pages, and portals. See [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) and [home page](../../../src/frontend/src/app/page.tsx). |
| TypeScript | `^5.6.3` | `5.9.3` | Typed `.ts`/`.tsx` source; strict checking and the `@/*` source alias. See [tsconfig.json](../../../src/frontend/tsconfig.json). It is a development dependency. |
| Tailwind CSS | `^3.4.15` | `3.4.19` | Utility styling mapped to shared CSS colors/font; scans app and component source. See [tailwind.config.ts](../../../src/frontend/tailwind.config.ts). |
| PostCSS / Autoprefixer | `^8.4.49` / `^10.4.20` | `8.5.33` / `10.6.2` | CSS build processing, configured in [postcss.config.mjs](../../../src/frontend/postcss.config.mjs). |
| Supabase JS (`@supabase/supabase-js`) | `^2.46.1` | `2.119.0` | Browser Auth/session and Storage operations. See [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx). |
| Supabase SSR (`@supabase/ssr`) | `^0.5.2` | `0.5.2` | Browser/server clients and cookie session integration. See [supabase.ts](../../../src/frontend/src/lib/supabase.ts), [supabaseServer.ts](../../../src/frontend/src/lib/supabaseServer.ts), and [auth callback](../../../src/frontend/src/app/auth/callback/route.ts). |
| React Hook Form | `^7.53.2` | `7.92.0` | Authentication and account-settings form state/submission. See [account settings](../../../src/frontend/src/app/account/settings/page.tsx). This does not imply every feature form uses it. |
| Zod | `^3.23.8` | `3.25.76` | Client input schemas in [validations/auth.ts](../../../src/frontend/src/lib/validations/auth.ts). Backend validation remains necessary. |
| Hook Form resolvers | `^3.9.1` | `3.10.0` | Connects Zod schemas to React Hook Form via `zodResolver`; see [account settings](../../../src/frontend/src/app/account/settings/page.tsx). |
| Lucide React | `^0.460.0` | `0.460.0` | Application icons in navigation and feature components. See [Header.tsx](../../../src/frontend/src/components/navigation/Header.tsx). The TutorBridge logo is separate brand artwork. |
| `clsx` / `tailwind-merge` | `^2.1.1` / `^2.5.4` | `2.1.1` / `2.6.1` | Conditional class composition through `cn()` in [utils.ts](../../../src/frontend/src/lib/utils.ts). |
| Playwright | `^1.52.0` | `1.65.1` | Local PA4 browser QA dependency, not part of the baseline manifest. See `src/frontend/scripts/verify-insurance-ui.mjs` (local implementation). |

`@types/node`, `@types/react`, and `@types/react-dom` are development type packages; their ranges and resolutions are recorded in the same manifest/lockfile.

### Shared UI Implementation and Motion

The implemented shared UI consists of local React components such as [Dialog](../../../src/frontend/src/components/ui/Dialog.tsx), [Alert](../../../src/frontend/src/components/ui/Alert.tsx), `src/frontend/src/components/ui/Button.tsx` (local implementation), and `src/frontend/src/components/ui/ToastHost.tsx` (local implementation). Button and ToastHost are part of the local PA4 implementation.

Although the root README, source README, and constitution mention **shadcn/ui**, the inspected frontend has no `components.json`, Radix dependency, or other verified evidence of a generated shadcn component setup. Local components and Tailwind utilities are the implemented UI mechanism; shadcn/ui is therefore not counted as a verified installed component system in this inventory.

The [shared UI/UX standards](../shared-ui-ux-guidelines.md) and [shared prototype](../prototype-shared-ui-ux.html) define presentation and interaction requirements. [globals.css](../../../src/frontend/src/app/globals.css) implements the common color/spacing/radius tokens and `@font-face` declarations. Bridge Sans Regular/Bold are bundled under [public/fonts](../../../src/frontend/public/fonts), together with the DejaVu license, rather than loaded from an external font CDN.

The local PA4 CSS defines micro-interactions at `160ms`, panel transitions at `240ms`, keyframes for dialog/panel/listbox entry, and a `prefers-reduced-motion` override. These are CSS animations, not evidence of an installed animation framework. Their presence does not by itself establish that every screen passes motion/accessibility review.

## 3. Application Structure and Responsibilities

```text
src/frontend/
├── package.json / package-lock.json    Dependencies and npm scripts
├── next.config.mjs                    Next.js configuration
├── tsconfig.json                      Type checking and @/* alias
├── tailwind.config.ts                 Tailwind source scan and token aliases
├── postcss.config.mjs                 CSS processing
├── public/fonts/                      Local Bridge Sans assets and license
├── scripts/                           Node tests and browser QA scripts
└── src/
    ├── app/                           App Router pages, layout and callback handler
    ├── components/
    │   ├── navigation/                Shared Header and role navigation
    │   ├── auth/                      Auth shell and access interactions
    │   ├── ui/                        Shared presentation controls
    │   ├── bookings/                  Local schedule-reporting UI
    │   ├── transactions/              Local fee, QR and insurance UI
    │   ├── support/                   Local ticket/evidence UI
    │   └── admin/disputes/            Local Admin dispute/payout UI
    ├── context/AuthContext.tsx        Session, profile and active role
    ├── lib/                           API clients, validation and helpers
    └── middleware.ts                  Request/session checks and redirects
```

The root layout owns the document, Auth provider, shared Header, outer `<main>` and Footer; the local version also mounts the Toast provider. Feature routes supply inner content. [navigation.ts](../../../src/frontend/src/components/navigation/navigation.ts) owns the role-specific link labels and destinations. Client interactivity uses React hooks and `AuthContext`; the inspected dependency list does not include a separate global state-management package.

| Route group / example | Responsibility and observed status |
| --- | --- |
| `/` | Baseline landing/discovery interface. The current home page includes `INITIAL_TUTORS` and `INITIAL_CLASSES` fixtures; displaying those cards is not evidence of live marketplace data. |
| `/sign-in`, `/register`, `/verify`, `/forgot-password`, `/reset-password` | Baseline authentication pages grouped under `app/(auth)/`. The group name is not part of the public URL. |
| `/auth/callback` | Baseline Next.js server route for PKCE code exchange and safe redirect. It is not a FastAPI endpoint. |
| `/account/settings` | Baseline account settings, validation and avatar controls. |
| `/bookings`, `/bookings/[engagementId]/schedule-report` | Local Managing & Insurance routes. The schedule report records agreed information; the route name does not imply a trial-booking wizard. |
| `/transactions` and `/transactions/[engagementId]/*` | Local transaction list/detail, plans, payment, continuation, insurance and ticket entry. |
| `/support/new`, `/support/tickets/[ticketId]` | Local participant ticket creation/detail. |
| `/admin`, `/admin/disputes/[caseId]` | Baseline Admin entry with local transaction/dispute additions; requires authorized access. |

Some navigation destinations refer to peer modules absent from this checkout, including `/requests`, `/applications`, `/messages`, and `/tutor/profile`; `app/requests` and `app/tutors` currently include placeholders. Their presence in navigation is not proof of implemented routes. Tutor onboarding/profile/schedule work on a separate branch must be inventoried again after integration; it is not silently included in this snapshot.

## 4. API Communication and Session Boundaries

### Browser to FastAPI

The browser calls FastAPI directly through native `fetch`, using `NEXT_PUBLIC_API_BASE_URL` with a development fallback of `http://localhost:8000`. There is no configured Next.js API rewrite/proxy in [next.config.mjs](../../../src/frontend/next.config.mjs).

- **Account reads:** [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) requests `GET /api/auth/me` with a Supabase Bearer access token.
- **Account mutations:** [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) implements profile/role mutation and uncertain-outcome/session checks, called from AuthContext.
- **Local feature client:** `src/frontend/src/lib/apiClient.ts` (local implementation) implements `apiFetch()`, resolving the access token, serializing JSON, accepting an abort signal, and classifying unauthorized, forbidden, conflict, validation, session-change and unknown-outcome responses. It provides a session-generation guard mechanism; this inventory does not certify all callers wire that mechanism correctly.
- **Concrete local call sites:** `src/frontend/src/components/transactions/VietQrPaymentView.tsx` (local implementation) requests transaction/session creation/status APIs; `src/frontend/src/components/support/TicketDetailView.tsx` (local implementation) loads and supplements a ticket.

FastAPI is responsible for business validation, ownership/role enforcement, financial calculation and persisted state changes. Hiding a button or redirecting in Next.js does not authorize a backend operation. Browser-to-API origin permissions are configured through the backend's `FRONTEND_ORIGIN`; see [main.py](../../../src/backend/main.py).

### Supabase Connections Actually Present

There are direct Supabase connections in the inspected frontend, and they must be represented in B4/C1 rather than replaced with an idealized “all traffic goes through FastAPI” diagram:

1. **Auth:** The browser uses Supabase for sign-up, OTP verification, sign-in, Google OAuth, password recovery, session refresh and sign-out.
2. **Server session handling:** Middleware and the callback use Supabase SSR. Middleware also reads `profiles.is_admin` for the Admin route guard.
3. **Profile fallback:** AuthContext contains a read-only `profiles` query when the normal API account lookup cannot provide the profile.
4. **Storage:** Avatar upload/URL lookup/cleanup are performed through the browser Supabase client. The local `src/frontend/src/components/support/PrivateEvidenceUploader.tsx` (local implementation) uploads to `insurance-evidence`; ticket metadata then goes through FastAPI. Private evidence is not made public by uploading it.

These direct profile/Storage paths should be checked against the team's intended frontend/data-tier separation during architecture review. B1 records the implementation and does not amend that architectural policy.

```mermaid
flowchart LR
    Browser["Browser: React UI"] -->|"Bearer JWT / JSON"| API["FastAPI REST API"]
    Browser -->|"Auth SDK"| Auth["Supabase Auth"]
    Browser -->|"Avatar / evidence uploads"| Storage["Supabase Storage"]
    Browser -.->|"Account profile read fallback"| Data["Supabase PostgREST"]
    Browser -->|"Page requests / OAuth return"| Next["Next.js server"]
    Next -->|"SSR session / PKCE exchange"| Auth
    Next -->|"Admin profile guard"| Data
```

This is a frontend connection map, not a complete backend/database architecture diagram.

### Configuration and Demo Boundary

| Public frontend setting | Purpose | Evidence |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | FastAPI origin; local example uses port 8000. | [.env.example](../../../src/frontend/.env.example), API clients |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project origin. | Browser/server clients and middleware |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon/publishable credential used with user sessions. | Browser/server clients and middleware |

Actual development values belong in `.env.local` and deployment values in the hosting environment. No environment secret values are included here; privileged service keys belong outside the frontend.

When the Supabase URL/key are absent, AuthContext and middleware contain an explicit simulated-user path using browser storage/cookies. That path supports local UI demonstration; it does not prove real authentication, API authorization or persistence. Configured Supabase sessions use the Auth/SSR paths above. Financial completion is determined by backend records, not an animation or a demo profile.

## 5. Run, Build and Verification Tooling

The following npm scripts are present in the manifest:

| Command from `src/frontend` | Configured behavior |
| --- | --- |
| `npm run dev` | `next dev --turbo`, using Turbopack in development. |
| `npm run build` | `next build`, creating the production build. |
| `npm start` | `next start`, serving a previously created build. |
| `npm run lint` | `next lint`; recorded as a configured script, not a successful lint result from this inventory. |

With the environment configured, a reproducible setup uses `npm ci` from `src/frontend`, followed by the appropriate script. `npx tsc --noEmit --incremental false` provides a separate type check using the project's TypeScript configuration.

| Verification artifact | What the source establishes / limit |
| --- | --- |
| [test-account-mutation.test.mjs](../../../src/frontend/scripts/test-account-mutation.test.mjs) | Native Node test-runner checks for account mutation behavior. |
| [test-e2e-auth.mjs](../../../src/frontend/scripts/test-e2e-auth.mjs) | An Auth validation script; its filename is not proof of a real browser/Supabase end-to-end run. |
| `src/frontend/scripts/test-insurance-ui.test.mjs` (local implementation) | Local Node utility tests for Insurance UI behavior. |
| `src/frontend/scripts/verify-insurance-ui.mjs` (local implementation) | Local Playwright browser QA, including mocked HTTP responses, responsive/motion checks and screenshot output. Mocked responses do not verify live payment, email, database or authenticated Admin workflows. |

For this B1 task, package/configuration/imports, route files and documentation links were inspected. Application builds, browser tests and external deployment were not rerun; their execution/results belong to the relevant implementation/test evidence.

## 6. Frontend Deployment Inventory

| Target / service | Evidence-based status | Source / limitation |
| --- | --- | --- |
| Developer machine, Next.js server | Local run configuration exists; default frontend origin is `http://localhost:3000`. Other test ports are possible. | npm scripts; backend [.env.example](../../../src/backend/.env.example). The example URL is not a public deployment URL or proof that a process is currently running. |
| Public staging / production frontend | **Deployment not evidenced in the inspected scope.** No verified public frontend URL or deployment record was found. | No tracked Vercel/Cloudflare/Netlify/Railway deployment configuration or frontend CD workflow was found. This absence alone does not rule out deployment configured solely in a provider dashboard. |
| Hosting vendor | **Planned direction: Vercel for the Next.js frontend, with Railway being considered for the FastAPI backend. Actual deployment not verified.** | Team coordination update supplied on 29/11/2026; [B3](b3_cloud_and_third_party_services.md) records Vercel/Railway candidates. The final backend host and live URLs remain subject to deployment confirmation. |
| Supabase | Auth, data and Storage integration is present in code; **it is not evidence of frontend hosting**. | Supabase clients, middleware and API communication above. |

The current app includes a server callback and middleware, and `next.config.mjs` does not configure static export. Deployment must account for the Next.js server behavior rather than assuming the app is a static HTML prototype.

### PA4 Coordination Update - 29/11/2026

The following items record the team's current direction separately from the inspected runtime baseline:

| Topic | Current direction | Evidence and synchronization needed |
| --- | --- | --- |
| Hosting | Move from the earlier Cloudflare Pages frontend proposal toward **Vercel for Next.js** and **Railway as the proposed FastAPI host**. B3 also retains Vercel as a backend candidate until the deployment choice is finalized. | This is a team planning update, not a completed deployment. Confirm the actual frontend/backend hosts, URLs and deployed commits in D1/D2/X6, then update the relevant architecture-diagram labels and this inventory. |
| Incoming bank transfers | **SePay is the preferred candidate for transaction notifications/reconciliation.** | Provider selection and a successful live webhook flow have not been verified by B1. The local `src/backend/services/payment_provider.py` implementation contains a SePay mode; `src/backend/.env.example` defaults to `PAYMENT_PROVIDER_MODE=sandbox`. These local files are outside this documentation branch. |
| QR display and browser integration | Keep the existing VietQR terminology for transfer QR images where it matches the implementation. The browser uses the application's FastAPI APIs for payment state; SePay webhooks/credentials belong to the backend. | SePay reconciliation and VietQR QR generation describe different responsibilities. Do not rename every VietQR reference to SePay or add SePay credentials/SDK calls to frontend code. Refunds remain manual Admin-confirmed transfers. |
| B3 delivery and final synchronization | **29/11/2026 is the B3 task deadline for the progress inventory.** The service inventory is updated again as integrations/deployment become available before final submission. | B3 records a 28/11 source baseline and a planned final synchronization on 05/12. A task deadline, an audit baseline date, and deployment completion are separate milestones; none proves a service is live. The B3 owner updates its service statuses/evidence. |

This direction is also recorded in the [PA4 architecture updates in Changes.md](../../Changes.md#4-section-c-pa4-architecture-and-integration-updates). The Cloudflare hosting proposal and optional Cloudflare R2 storage entry are separate decisions; a hosting change does not automatically change the Storage provider.

When deployment is available, record its exact public URL, provider/project, deployed commit, date/environment, successful build/deployment evidence, API origin and Auth callback/redirect configuration. Record setting names rather than secrets. Update B1 together with B3, the deployment diagram and staging smoke-test evidence.

## 7. Review and Final Synchronization

This inventory is ready for B1 peer review against the dated source snapshot. Requested reviewers are Võ and Nhân; their approval has not been asserted. A missing public deployment is explicitly documented, not replaced with a planned technology.

Before final PA4 submission:

- Replace the uncommitted local snapshot reference with the final merged commit and synchronize the locked dependency versions.
- Recheck Tutor/Tuition/AI routes after branch integration and remove obsolete route/dependency notes.
- Resolve or document the shadcn/ui wording and direct Supabase data/Storage paths with the shared architecture owners.
- Add verified frontend deployment evidence if a staging/public instance is delivered, and reconcile it with B3/D1/D2/X6.
- Retain review metadata and distinguish source inspection, mocked browser QA and live integration results.
