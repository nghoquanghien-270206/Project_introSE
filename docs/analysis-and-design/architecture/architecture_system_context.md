# Software Architecture: Technology Stack & System Context (PA4 Section B)

---

## 1. Frontend Technology Stack (`B1`)
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

> **PA5 Source Scope (18/12/2026):** Frameworks, libraries, application structure, API communication, verification tooling, and frontend deployment inventory (`src/frontend/`) synchronized with the finalized PA5 codebase (`29` SQL migrations, `33` RLS-protected public tables, `5` public views, `3` Storage buckets, `17` FastAPI routers / `95` HTTP endpoints, `9` Spec Kits `001`–`009`, `28` Vitest suites [`275` tests] + `5` `node:test` `.mts` suites + `21` scripts incl. `3` `.test.mjs`). Change log: [changes-architecture-b1-c4-pa5.md](changes-architecture-b1-c4-pa5.md).

### 1.1. Evidence and Scope Levels
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

The frontend inventory distinguishes the following evidence levels:

| Evidence Level | Meaning in This Document |
| :--- | :--- |
| **Implemented in Source** | Present in the integrated repository codebase under `src/frontend/` (`package.json`, `package-lock.json`, App Router pages, feature components, API clients, and automated tests). |
| **Staging Deployment** | Vercel serves the Next.js frontend (`tutorbridge-web`) and FastAPI backend (`tutorbridge-api`) as two separate projects. Public endpoint reachability and CORS behavior are recorded separately in Section D (`D1`/`D2`/`X6`); full live authenticated workflow verification remains outside source-only inspection. |
| **Implemented in Source (PA5)** | Delivered across all `9` Spec Kits (`001`–`009`, including `authErrors.ts` Vietnamese Auth error localization), `UC-01`–`UC-26` (including `UC-20` Direct Messaging via `FloatingChatDock` & `/messages`, `UC-23` Verified Ratings & Featured Tutor, `UC-24`/`UC-25` AI flows), `X5` dual-channel In-App + Email notification polish, Private Direct Tutor Registration (`Migration #24`), server-side public class pagination (`Migration #26`), Chat Inbox Preferences (`Migration #27`: pin, mute, mark-unread, hide-thread, and self-message delete), Flexible Tutor Profile & Multi-Experience (`Migration #28`), Role-Prefix-Preserving Reviewer Name Masking (`Migration #29`), unambiguous shared deposit/fee obligation status badges (`insuranceStatus.ts`), and readable Admin dispute/selection metadata (hiding raw UUIDs) with full PGlite, FastAPI, Vitest, Node, and Playwright verification. |

The version table below records dependency ranges from [package.json](../../../src/frontend/package.json) and exact resolutions from [package-lock.json](../../../src/frontend/package-lock.json).

### 1.2. Frameworks, Runtime Libraries, and Verification Packages
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

| Technology / Package | Category | Manifest Range | Locked Version | Verified Purpose and Code Evidence |
| :--- | :---: | :---: | :---: | :--- |
| Next.js (`next`) | Runtime | `^15.0.3` | `15.5.29` | Application framework, App Router, layouts, SSR route guard middleware, and server OAuth PKCE callback. See [next.config.mjs](../../../src/frontend/next.config.mjs), [layout.tsx](../../../src/frontend/src/app/layout.tsx), and [middleware.ts](../../../src/frontend/src/middleware.ts). |
| React / React DOM | Runtime | `^19.0.0` | `19.3.1` | Component rendering, hooks, context state, interactive wizards, and role-specific portals. See [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) and [page.tsx](../../../src/frontend/src/app/page.tsx). |
| TypeScript | Dev | `^5.6.3` | `5.9.3` | Strict `.ts`/`.tsx` type checking and `@/*` path alias. See [tsconfig.json](../../../src/frontend/tsconfig.json). |
| Tailwind CSS | Dev | `^3.4.15` | `3.4.19` | Utility styling mapped to shared CSS color/font tokens across `src/app/` and `src/components/`. See [tailwind.config.ts](../../../src/frontend/tailwind.config.ts). |
| PostCSS / Autoprefixer | Dev | `^8.4.49` / `^10.4.20` | `8.5.33` / `10.6.2` | CSS build pipeline configured in [postcss.config.mjs](../../../src/frontend/postcss.config.mjs). |
| Supabase JS (`@supabase/supabase-js`) | Runtime | `^2.46.1` | `2.119.0` | Browser Auth/session SDK, Storage uploads (`avatars`, `insurance-evidence`), and PostgREST fallback reads. See [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx). |
| Supabase SSR (`@supabase/ssr`) | Runtime | `^0.5.2` | `0.5.2` | Cookie-backed browser/server Supabase clients for SSR middleware and OAuth PKCE exchange. See [supabase.ts](../../../src/frontend/src/lib/supabase.ts), [supabaseServer.ts](../../../src/frontend/src/lib/supabaseServer.ts), and [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts). |
| React Hook Form | Runtime | `^7.53.2` | `7.92.0` | Form state and validation handling in authentication and account-settings flows. See [account/settings/page.tsx](../../../src/frontend/src/app/account/settings/page.tsx). |
| Zod | Runtime | `^3.23.8` | `3.25.76` | Client-side validation schemas in [validations/auth.ts](../../../src/frontend/src/lib/validations/auth.ts) and tutor onboarding/profile modules. Backend Pydantic validation remains authoritative. |
| Hook Form Resolvers | Runtime | `^3.9.1` | `3.10.0` | Connects Zod schemas to React Hook Form via `zodResolver`. |
| `react-markdown` / `remark-breaks` | Runtime | `10.1.0` / `4.0.0` | `10.1.0` / `4.0.0` | Safe sanitized Markdown and line-break rendering for `UC-20` direct chat and `UC-24` AI responses. See [ChatMarkdown.tsx](../../../src/frontend/src/components/messages/ChatMarkdown.tsx). |
| Lucide React | Runtime | `^0.460.0` | `0.460.0` | Application icon set used in navigation, password toggles, and feature views. See [Header.tsx](../../../src/frontend/src/components/navigation/Header.tsx) and [PasswordInput.tsx](../../../src/frontend/src/components/ui/PasswordInput.tsx). |
| `clsx` / `tailwind-merge` | Runtime | `^2.1.1` / `^2.5.4` | `2.1.1` / `2.6.1` | Conditional Tailwind class merging through `cn()` in [utils.ts](../../../src/frontend/src/lib/utils.ts). |
| Vitest & `@vitejs/plugin-react` | Test (Dev) | `^5.1.2` / `^6.3.0` | `5.1.2` / `6.3.0` | Component and frontend unit test runner with React/JSDOM support. |
| Testing Library (`react`, `user-event`, `jest-dom`) & `jsdom` | Test (Dev) | `^16.3.3` / `^14.6.13` / `^8.0.0` / `^31.0.1` | `16.3.3` / `14.6.13` / `8.0.0` / `31.0.1` | Accessible DOM queries, user-event simulation, and assertion matchers across frontend component test suites. |
| Playwright (`playwright`) | Test (Dev) | `^1.52.0` | `1.65.1` | Automated headless Chromium browser QA and layout verification scripts under `src/frontend/scripts/`. |

Development type packages (`@types/node` `22.20.5`, `@types/react` `19.3.0`, `@types/react-dom` `19.3.0`) are locked in the same manifest and lockfile.

#### 1.2.1. Shared UI Implementation and Typography

The shared UI layer consists of local React primitives under `src/frontend/src/components/ui/`, including [Dialog.tsx](../../../src/frontend/src/components/ui/Dialog.tsx), [Alert.tsx](../../../src/frontend/src/components/ui/Alert.tsx), [GoogleButton.tsx](../../../src/frontend/src/components/ui/GoogleButton.tsx), [PasswordInput.tsx](../../../src/frontend/src/components/ui/PasswordInput.tsx), [AvatarImage.tsx](../../../src/frontend/src/components/ui/AvatarImage.tsx), and [AvatarCropModal.tsx](../../../src/frontend/src/components/ui/AvatarCropModal.tsx).

Although the root [README.md](../../../README.md) still mentions `shadcn/ui`, the implemented frontend has no `components.json` or Radix UI dependency and relies on local React components with Tailwind utilities (`src/README.md`, `constitution.md`, and `vision_document.md` have already removed `shadcn/ui`).

The [shared UI/UX standards](../shared-ui-ux-guidelines.md) and [shared prototype](../prototype-shared-ui-ux.html) define presentation and interaction rules. [globals.css](../../../src/frontend/src/app/globals.css) (`663` lines) defines shared color, spacing, and radius tokens, suppresses browser-native duplicate password reveal buttons (`::-ms-reveal`), provides `15` `@keyframes` Motion UI transitions (`tb-dialog-in`, `tb-panel-in`, `tb-dropdown-in`, `tb-drawer-in`, `tb-toast-in`, `tb-msg-in`, `tb-pop-in`, `tb-launcher-in`, etc.) paired with [assistant-motion.css](../../../src/frontend/src/components/ai/assistant-motion.css) and `prefers-reduced-motion` overrides for dialogs, popovers, and the chat dock, and applies self-hosted **Inter** typography loaded via `next/font/google` in production (while offline HTML prototypes retain local [public/fonts](../../../src/frontend/public/fonts) `Bridge Sans` assets).

### 1.3. Application Structure and Responsibilities
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

```text
src/frontend/
├── package.json / package-lock.json        Dependencies and 12 npm scripts
├── next.config.mjs                         Next.js configuration
├── tsconfig.json                           TypeScript config and @/* alias
├── tailwind.config.ts                      Tailwind source scan and token aliases
├── postcss.config.mjs                      PostCSS / Autoprefixer configuration
├── public/fonts/                           Prototype Bridge Sans font assets and license (production uses next/font/google Inter)
├── scripts/                                21 Node & Playwright QA/verification scripts (including 3 .test.mjs suites)
└── src/
    ├── app/                                37 App Router page.tsx routes, layout.tsx & auth/callback/route.ts
    ├── components/                         17 top-level component directories (18 listed branches: admin/ split into disputes/ & selections/; plus __tests__/):
    │   ├── admin/disputes/                 Admin dispute, transaction, exception & payout views
    │   ├── admin/selections/               Admin UC-16 candidate selection portal
    │   ├── ai/                             UC-24 AI Search Assistant conversation pane & motion CSS
    │   ├── applications/                   Tutor My Applications list & withdraw dialog
    │   ├── auth/                           AuthShell, AuthToggle, PrivateArea, SignInRequired
    │   ├── bookings/                       Class overview, schedule reporting & reopen UI
    │   ├── chat/                           Shopee-style bottom-right FloatingChatDock launcher (`UC-20` + `UC-24`)
    │   ├── classes/                        Public Class Board & class detail / direct-response / apply views
    │   ├── home/                           Role-tailored full-width HomeMarketplace (Featured Tutors + Tutor/Class tabs, Tutor Class Board, Admin banner)
    │   ├── layout/                         MainShell layout container
    │   ├── messages/                       UC-20 DirectMessagingWorkspace, ChatPopup, ChatComposer, ChatMarkdown, ConversationTools & useChatInbox (#27)
    │   ├── navigation/                     Shared sticky Header, NotificationBell, Footer & role navigation
    │   ├── requests/                       3-step UC-14 TuitionRequestWizard, MyRequests & read-only queue
    │   ├── reviews/                        UC-23 TutorReviewWorkspace (`/bookings/[engagementId]/review`)
    │   ├── support/                        Support ticket stepper, detail & PrivateEvidenceUploader
    │   ├── transactions/                   Fee plans, VietQR/SePay payment, continuation & insurance estimator
    │   ├── tutors/                         Public directory/detail (Google Maps ratings), onboarding, profile, schedule, AI CV & Admin verification/suspension
    │   └── ui/                             Shared UI primitives (Dialog, Alert, PasswordInput, GoogleButton, Avatar*)
    ├── context/AuthContext.tsx             Auth session, profile resolution, role switching & Admin detection
    ├── lib/                                Typed API clients & helpers (apiClient, accountMutation, authErrors, supabase*, ai/, chat/, messages/, notifications/, reviews/, tuition/, tutors/, validations/)
    └── middleware.ts                       SSR session checks, email confirmation enforcement & /account/*, /admin/* guards
```

The [root layout](../../../src/frontend/src/app/layout.tsx) owns the document shell, `AuthProvider`, shared `Header`, outer `<main>`, `Footer`, and the global bottom-right `<FloatingChatDock />` (pinning `UC-24` AI Tutor Search Assistant first in Guest and Learner modes, listing `UC-20` class threads below alongside a `/support/new` link to Administrator support, omitting the Learner AI assistant in Tutor Mode, and hiding completely for Administrators under `NFR-11`). [navigation.ts](../../../src/frontend/src/components/navigation/navigation.ts) defines role-specific top links for Guest (`3`), Learner (`5` without `Tin nhắn`), Tutor (`5` including `Bảng tin lớp` after `Trang chủ` without `Tin nhắn`), and Administrator (`4` Admin tabs). Client state relies on React hooks and `AuthContext` without an external global state library.

| Route Group / Path (`37` Pages + `1` Route Handler) | Responsibility and Implemented Behavior |
| :--- | :--- |
| `/` | Role-tailored full-width homepage (`HomeMarketplace.tsx`) gated behind session resolution (`isLoading`): Guest/Learner sees the search, featured tutors and directory; Tutor sees class cards and a search panel that filters them in place; Administrator stays on `/` with a welcome banner only (`0` public fetches). |
| `/sign-in`, `/register`, `/verify`, `/forgot-password`, `/reset-password` | Authentication flows under `app/(auth)/` with shared `PasswordInput` visibility toggles, stacked 2-tier Google OAuth layout, [authErrors.ts](../../../src/frontend/src/lib/authErrors.ts) Vietnamese Auth error localization (Spec Kit `009`), validated relative `next` return paths, and direct Administrator redirect to `/admin`. |
| `/auth/callback` | Next.js server Route Handler (`route.ts`) performing server-side PKCE `exchangeCodeForSession(code)` for Google OAuth and password recovery. |
| `/account/settings` | Account profile editing (`display_name`, `contact_phone`) and client-side avatar cropping/upload (`avatars` bucket, PNG/JPEG up to 10 MB). |
| `/tutors`, `/tutors/[id]`, `/tutors/register`, `/verification-status`, `/tutor/profile`, `/tutors/schedule`, `/tutor/ai-cv` | Public verified-tutor discovery (non-rate filters, `approved_gender`), 5-step tutor onboarding (`UC-07`), verification status (`UC-08`), two-tier profile management (`UC-10`), read-only UTC+7 teaching calendar (`UC-11`), and AI Tutor CV generation workspace (`UC-25`). |
| `/classes`, `/classes/[id]`, `/requests`, `/requests/new`, `/requests/[id]/applications`, `/applications` | Public Class Board & Tutor application flow (`UC-15`), 3-step Learner tuition request wizard (`UC-14`, 24-hour time picker, `VND/session`, uniform `session_minutes`), Learner request management & read-only application queue status, and Tutor My Applications workspace. |
| `/bookings`, `/bookings/[engagementId]/schedule-report`, `/bookings/[engagementId]/review`, `/messages`, `/transactions`, `/transactions/[engagementId]/*`, `/support/new`, `/support/tickets/[ticketId]` | Class overview, post-contact-release schedule reporting (`UC-17a`), verified tutor review form (`UC-23`, 30-day submit & 7-day edit window), full-screen `UC-20` direct messaging fallback (`/messages`, complementing bottom-right `FloatingChatDock` with strict Admin `NFR-11` denial), recruitment reopening, brokerage fee plan selection (`30%` prepaid / `35%` postpaid + `100,000 VND` deposit), SePay/VietQR payment views (`UC-18`), post-trial continuation (`UC-17b`), 30-day insurance claim estimator (`UC-19`), and support tickets with private evidence upload (`UC-21`). *(Two local preview helper routes, `/preview/insurance` and `/preview/schedule-report`, also exist under `app/preview/`.)* |
| `/admin`, `/admin/disputes/[caseId]` | Protected Administrator Portal (`is_admin = true`) hosting four views: `?view=verification` (credential verification, `UC-09.2` tutor suspension/reinstatement, and `UC-22` suspension referral queue), `?view=selections` (`UC-16` Admin candidate selection excluding direct bookings), `?view=transactions`, and `?view=disputes` (`UC-22` arbitration & manual payout completion). |

`UC-20` (`FloatingChatDock`, `ChatPopup`, `/messages`, [ChatComposer.tsx](../../../src/frontend/src/components/messages/ChatComposer.tsx) Enter-to-send / Shift+Enter newline parity, [ChatMarkdown.tsx](../../../src/frontend/src/components/messages/ChatMarkdown.tsx), compact 3-dot [ConversationTools.tsx](../../../src/frontend/src/components/messages/ConversationTools.tsx) popovers, and optimistic [useChatInbox.ts](../../../src/frontend/src/components/messages/useChatInbox.ts)), `UC-23` (Verified Ratings, Google Maps `/tutors/[id]` ratings breakdown below **Đăng ký học với gia sư này**, and **★ Gia sư nổi bật** ordering), Private Direct Tutor Registration (`Migration #24`), Tuition QA hardening including `withdrawn -> pending` application reapply (`Migration #25`), server-side paginated Public Class Board (`Migration #26`), Chat Inbox Preferences (`Migration #27` pin/mute/mark-unread/hide/self-delete), Flexible Tutor Profile & Multi-Experience (`Migration #28`), Role-Prefix-Preserving Reviewer Name Masking (`Migration #29`), unambiguous obligation status formatting (`insuranceStatus.ts`), readable Admin metadata (hiding raw UUIDs), and Spec Kit `009` Vietnamese Supabase Auth error localization ([authErrors.ts](../../../src/frontend/src/lib/authErrors.ts)) are integrated across Migrations `#22`–`#29`.

### 1.4. API Communication and Session Boundaries
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

#### 1.4.1. Browser to FastAPI

The browser communicates with FastAPI directly through native `fetch`, targeting `NEXT_PUBLIC_API_BASE_URL` (defaulting locally to `http://localhost:8000`) with no Next.js API rewrite proxy in [next.config.mjs](../../../src/frontend/next.config.mjs).

- **Account & Role APIs:** [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx) reads `GET /api/auth/me` with a Supabase Bearer JWT; [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) handles `PATCH /api/account/profile` and `PATCH /api/account/role` with session-generation abort guards and safe avatar cleanup.
- **Domain API Clients:** [lib/tuition/api.ts](../../../src/frontend/src/lib/tuition/api.ts), [lib/tutors/api.ts](../../../src/frontend/src/lib/tutors/api.ts), [lib/ai/api.ts](../../../src/frontend/src/lib/ai/api.ts), [lib/messages/api.ts](../../../src/frontend/src/lib/messages/api.ts), [lib/reviews/api.ts](../../../src/frontend/src/lib/reviews/api.ts), [lib/notifications/api.ts](../../../src/frontend/src/lib/notifications/api.ts), and [lib/apiClient.ts](../../../src/frontend/src/lib/apiClient.ts) call FastAPI endpoints across `/api/requests/*`, `/api/classes/*`, `/api/applications/*`, `/api/tutors/*`, `/api/ai/*`, `/api/bookings/*`, `/api/messages/*`, `/api/reviews/*`, `/api/notifications/*`, `/api/transactions/*`, `/api/payments/*`, `/api/support/*`, and `/api/admin/*` (`cache: "no-store"` on private calls; omitting Bearer JWT on public discovery and Guest AI queries).

FastAPI remains the authoritative boundary for business validation, RBAC enforcement, financial calculations, and persisted state transitions. Browser-to-API origins are governed by backend `FRONTEND_ORIGIN` CORS allowlists in [main.py](../../../src/backend/main.py).

#### 1.4.2. Direct Supabase Connections Present in Frontend Code

Four direct Supabase paths exist in frontend/SSR code and are explicitly reflected across all architecture levels:

1. **Browser Auth SDK:** Sign-up, 6-digit email OTP verification, sign-in, Google OAuth initiation, password recovery, session refresh, and sign-out via `@supabase/supabase-js` and `@supabase/ssr`.
2. **Next.js Server Session & Route Guard:** [middleware.ts](../../../src/frontend/src/middleware.ts) calls `supabase.auth.getUser()` (requiring confirmed `email_confirmed_at`) and reads `profiles.is_admin` via PostgREST to protect `/admin/*`; [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts) exchanges PKCE codes server-side.
3. **Browser Storage Uploads (`avatars` and `insurance-evidence`):** Account Settings uploads cropped avatars to the public `avatars` bucket (`accountMutation.ts`), and [PrivateEvidenceUploader.tsx](../../../src/frontend/src/components/support/PrivateEvidenceUploader.tsx) uploads dispute/payout evidence directly to the private `insurance-evidence` bucket under user-scoped Storage RLS before submitting the object path to FastAPI. *(By contrast, `tutor-credentials` uploads proxy through FastAPI `POST /api/tutors/credentials/upload`.)*
4. **Resilient PostgREST Fallback:** `AuthContext.fetchProfile()` falls back to a read-only `profiles` query if `GET /api/auth/me` returns non-2xx or fails over the network, and `accountMutation.executeRoleSwitch()` falls back to an RLS/CHECK-guarded `profiles.active_role` update strictly inside its `catch` block when the FastAPI backend is unreachable.

```mermaid
flowchart LR
    Browser["Browser: React 19 UI"] -->|"HTTPS JSON / Multipart (Bearer JWT; public where allowed)"| API["FastAPI REST API"]
    Browser -->|"Auth SDK (Sign-up, OTP, OAuth, Recovery)"| Auth["Supabase Auth"]
    Browser -->|"Direct Uploads (avatars & insurance-evidence)"| Storage["Supabase Storage"]
    Browser -.->|"Fallback: profiles read & offline active_role switch (RLS)"| Data["Supabase PostgREST"]
    Browser -->|"Page Requests & OAuth Return"| Next["Next.js 15 Server"]
    Next -->|"SSR getUser() & PKCE Exchange"| Auth
    Next -->|"SSR profiles.is_admin Guard"| Data
```

#### 1.4.3. Configuration and Local Demo Boundary

| Public Frontend Variable | Purpose | Code Evidence |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_BASE_URL` | FastAPI backend origin (defaults locally to `http://localhost:8000`). | [.env.example](../../../src/frontend/.env.example), `lib/apiClient.ts`, `lib/tuition/api.ts`, `lib/tutors/api.ts`, `lib/ai/api.ts` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project base URL. | `lib/supabase.ts`, `lib/supabaseServer.ts`, `middleware.ts`, `auth/callback/route.ts` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon/publishable key governed strictly by PostgreSQL RLS. | `lib/supabase.ts`, `lib/supabaseServer.ts`, `middleware.ts`, `auth/callback/route.ts` |

No privileged secret keys exist in frontend configuration. When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured, `middleware.ts` completely ignores simulated local demo cookies (`tb_simulated_user`) and enforces fail-closed SSR verification.

### 1.5. Run, Build, and Verification Tooling
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

[package.json](../../../src/frontend/package.json) defines **12 npm scripts**:

| Command (`src/frontend`) | Configured Behavior |
| :--- | :--- |
| `npm run dev` / `npm run build` / `npm start` / `npm run lint` | Turbopack development server (`next dev --turbo`), production build (`next build`), production server (`next start`), and Next.js linter (`next lint`). |
| `npm run test:unit` | Runs the Tuition validation Node unit suite configured in `package.json` (`node --import ./src/lib/tuition/__tests__/ts-resolve-register.mjs --test ./src/lib/tuition/__tests__/tuitionValidation.test.mts`). The other `4` `node:test` `.mts` suites under `src/frontend/src/lib/` and `3` `.test.mjs` script suites under `src/frontend/scripts/` run directly via Node's test runner (`node --test` / `node --experimental-strip-types --test`). |
| `npm run test:components` | Runs **28 Vitest suites (275 tests)** across Auth (`AuthFlows`, `AuthContext.dedupe`, `authErrors`, `PrivateArea`, `middleware`), Navigation/UI (`Header`, `NotificationBell`, `AvatarCropModal`, `PasswordInput`), Marketplace/Tuition (`HomePage`, `ClassBoard`, `PublicClassBoard.cache`, `PublicTutorSearch`, `RequestWizard`, `MyRequestsList`, `MyApplications`, `MyApplicationsList`, `CandidateQueue`, `VerificationStatusView`, `TutorProfileWorkspace`), Messaging/Reviews (`FloatingChatDock`, `DirectMessaging`, `ChatInboxTools`, `VisibleThreadReceipt`, `TutorReview`, `TutorAssistantConversationPane`), and Insurance/Admin (`TransactionsAndApplications`, `InsuranceSupportAndAdmin`). |
| `npm run test:prototype` / `npm run test:home-integration` / `npm run test:history-proof` / `npm run test:wizard-navigation` | Executes specialized verification scripts under `src/frontend/scripts/` for shared prototype checks, live home API integration, browser history recovery, and wizard leave guards. |
| `npm run test:e2e` / `npm run test:e2e:m4` | Runs Playwright / Node browser verification scripts for Auth and M4 Insurance/Booking UI flows. |

In total, the frontend repository contains **28 Vitest suites (275 tests)** under `src/frontend/src/` (`.test.ts`/`.test.tsx`) and **5 `node:test` `.mts` unit suites** (`tuitionValidation` via `npm run test:unit`, plus `assistantGuard`, `requestRace`, `scheduleOverlap`, and `validation` run directly via `node --experimental-strip-types --test`), alongside **21 QA, E2E, and browser verification scripts** under `src/frontend/scripts/` (including **`3` `.test.mjs` script test suites** run directly via `node --test`: `test-account-mutation.test.mjs`, `test-home-integration-lifecycle.test.mjs`, and `test-insurance-ui.test.mjs`). Type safety is additionally checked via `npx tsc --noEmit`.

### 1.6. Frontend Deployment Inventory
> **Author:** Nguyễn Thúy Hiền | **Reviewer:** Ức Nguyễn Anh Võ, Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Thúy Hiền

Local development serves Next.js at `http://localhost:3000` paired with FastAPI at `http://localhost:8000`. In staging, the frontend is hosted on **Vercel** at `https://tutorbridge-web-chi.vercel.app` (Vercel project `tutorbridge-web`, root `src/frontend`), communicating with the separately deployed FastAPI staging backend at `https://tutorbridge-api-lake.vercel.app` (Vercel project `tutorbridge-api`, root `src/backend`). This dual-project Vercel staging architecture supersedes the earlier Cloudflare Pages / Railway draft. For payments, the frontend renders transfer QR codes and polls server-verified payment state through FastAPI; displayed QR images never assert payment completion independently of backend SePay reconciliation.

---

## 2. Backend, Database, Authentication and Storage Inventory (`B2`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

**Scope:** Finalized PA5 FastAPI backend runtime and components (`17` routers, `95` HTTP endpoints, `24` service modules, `12` schema modules), PostgreSQL/Supabase schema and **29-migration chain** (`33` RLS-protected public base tables, `5` public views: `4` `security_barrier = true` + `1` `security_invoker = true` `class_message_inbox`), four-layer authentication and authorization boundaries, `3` Supabase Storage buckets (`avatars`, `tutor-credentials`, `insurance-evidence`), `28` notification templates (`24` dual-channel `In-App Bell` + multipart HTML/plain-text `X5` Email via `smtp`/`resend`, plus `4` `in_app_only` `UC-20`/`UC-23` Bell alerts), `24` backend `unittest` files, `18` PGlite DB/RLS suites (`56` `test()` calls), and `9` numbered Spec Kits (`001`–`009`) across all PA5 domains (including `UC-24` AI Tutor Search Assistant, `UC-25` AI Tutor CV, Admin `UC-16` candidate selection, Preferred Tutor Nomination (`Migration #21`), `3:4` Tutor Card portrait & sequential `tutor_code` (`Migration #22`), `UC-20` Direct Messaging (`NFR-11`) & `UC-23` Verified Ratings (`Migration #23`), Private Direct Tutor Registration (`Migration #24`), withdrawn-application reapply (`Migration #25`), server-side paginated `list_public_classes` (`Migration #26`), `UC-20` Chat Inbox preferences (`Migration #27`), flexible `UC-10` self-profile & multi-entry teaching experience (`Migration #28`), Vietnamese reviewer role-prefix masking (`Migration #29`), `UC-09.2` tutor suspension management, and `UC-22` suspension referral integration).

### 2.1. Evidence Levels and Scope

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

This inventory records backend, database, authentication, authorization, and storage components implemented in the finalized PA5 codebase.

| Evidence Level | Meaning in This Inventory |
| :--- | :--- |
| **Active in Code** | Implemented and wired in source under `src/backend/`, `src/frontend/`, and `src/supabase/` across `9` numbered Spec Kits (`001`–`009`). |
| **Provisioned in Migrations & Local PGlite** | Defined in the **29** ordered SQL migrations (`src/supabase/migrations/`, `#1` `20261116090000` through `#29` `20261217120000`) and exercised by **18** local PGlite test suites (`56` `test()` calls under `src/supabase/tests/`) plus **24** backend `unittest` suites (`src/backend/tests/test_*.py`). |
| **Configurable External Integration (Default Sandbox / Disabled in Example Env)** | Implemented behind backend provider and worker flags (`PAYMENT_PROVIDER_MODE=sandbox` and `EMAIL_PROVIDER=disabled` by default in `src/backend/.env.example`, configurable for live `smtp`/`resend` delivery of the `24` dual-channel `X5` email templates out of `28` total notification templates on staging; `DISABLE_BACKGROUND_SWEEP` controlling the 60 s background loop vs serverless inline + cron dispatch; and `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_CHAT_MODEL`, `GEMINI_CV_FALLBACK_MODEL`), requiring live credentials and operational activation in hosted environments. |
| **Staging Parity & Live Cloud Execution** | All `29` SQL migrations and `95` HTTP endpoints are verified locally in PGlite and backend `unittest`; remote hosted Supabase schema parity across the 29-migration chain and live provider execution (SePay bank webhooks, live Gemini API quotas/fallback, live SMTP/Resend delivery, and scheduled external cron execution) are verified via operational staging checks rather than static repository inspection. |

### 2.2. Backend Runtime & Component Inventory (`src/backend/`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

#### 2.2.1. Runtime Dependencies

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

The backend is a Python **FastAPI** application. Dependencies declared in [requirements.txt](../../../src/backend/requirements.txt) are listed below:

| Package / Constraint | Purpose in `src/backend/` |
| :--- | :--- |
| `fastapi>=0.115,<1` | HTTP API framework, routing (`APIRouter`), Pydantic v2 validation, dependency injection (`Depends`), and `CORSMiddleware`. |
| `httpx>=0.28,<1` | Shared async HTTP client (`app.state.supabase`) for Supabase Auth, PostgREST, RPC, and Storage REST calls, plus outbound REST calls to Google Gemini API (`UC-24` & `UC-25`), SePay API, and Resend API. |
| `python-dotenv>=1,<2` | Loads local `.env` configuration during startup in [main.py](../../../src/backend/main.py). |
| `python-multipart>=0.0.12,<1` | Multipart form-data parsing for private credential file uploads in [tutor_profiles.py](../../../src/backend/routers/tutor_profiles.py). |
| `uvicorn>=0.34,<1` | ASGI application server for local execution. |
| `tzdata>=2024.1; sys_platform == "win32"` | IANA timezone database on Windows supporting `ZoneInfo("Asia/Ho_Chi_Minh")` in schedule, billing, and deadline calculations. |

> **Implementation note:** The backend does **not** install official vendor Python SDKs (`supabase-py`, `google-genai`, or `resend`). Instead, it communicates with Supabase and external REST APIs directly over `httpx.AsyncClient` and Python standard-library `smtplib`, `ssl`, `email.message.EmailMessage`, and `html` (generating multipart HTML/plain-text `X5` emails).

#### 2.2.2. Entrypoint, Lifecycle, and CORS (`src/backend/main.py`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

- **Application instance:** `app = FastAPI(title="Tutor Bridge API", lifespan=lifespan)` in [main.py](../../../src/backend/main.py).
- **Startup lifecycle & `DISABLE_BACKGROUND_SWEEP` (`lifespan`):** Reads `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (falling back to `SUPABASE_ANON_KEY`), raises `RuntimeError` if missing, and initializes a shared `httpx.AsyncClient(base_url=url, headers={"apikey": key}, timeout=10)` stored at `app.state.supabase`. When `SUPABASE_SERVICE_ROLE_KEY` is configured and `DISABLE_BACKGROUND_SWEEP` is not `"1"` or `"true"` (case-insensitive), `lifespan` spawns `_background_maintenance_loop()` (`app.state.background_sweep_task`, `app.state.background_sweep_active = True`) to run `run_deadline_sweep(..., reconcile_callback=reconcile_transfer_event)` and `dispatch_pending_notifications(None)` every 60 s after an initial 5 s delay. On stateless serverless hosts (`DISABLE_BACKGROUND_SWEEP=true`), the background loop is skipped, time-sensitive `X5` emails deliver inline (class-match broadcasts capped at `10` immediate sends), and remaining pending outbox rows drain via `POST /api/internal/jobs/notifications-dispatch`.
- **CORS hardening (`parse_allowed_origins`):** Reads comma-separated `FRONTEND_ORIGIN` (defaulting to `["http://localhost:3000", "http://127.0.0.1:3000"]`), deduplicates entries, and fails fast with `ValueError` on wildcard `*`, embedded userinfo, paths, queries, fragments, or non-`http`/`https` schemes. Configured middleware allows `allow_credentials=True`, `allow_methods=["GET", "PATCH", "POST", "DELETE", "OPTIONS"]`, and `allow_headers=["Authorization", "Content-Type"]`.
- **Registered routers & module totals (`17` routers, `95` HTTP endpoints, `24` service modules, `12` schema modules, `24` backend `unittest` files across `9` Spec Kits `001`–`009`):** `auth_router`, `tuition_requests_router`, `classes_router`, `applications_router`, `tutor_profiles_router`, `payout_accounts_router`, `tutor_cv_router`, `ai_assistant_router`, `bookings_router`, `transactions_router`, `payments_router`, `support_router`, `admin_disputes_router`, `internal_jobs_router`, `notifications_router`, `messages_router`, and `reviews_router`.

#### 2.2.3. Backend Modules & Endpoint Map

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| Domain | Router & Prefix | Endpoints (`95` Total) | Services (`24`) & Schemas (`12`) |
| :--- | :--- | :--- | :--- |
| **Auth & Account** | [routers/auth.py](../../../src/backend/routers/auth.py) *(no router prefix)* | **3:** `GET /api/auth/me`, `PATCH /api/account/role`, `PATCH /api/account/profile` | [dependencies/auth.py](../../../src/backend/dependencies/auth.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [schemas/auth.py](../../../src/backend/schemas/auth.py), [auth.py](../../../src/backend/auth.py) *(compatibility shim)* |
| **Tuition Requests (Learner & Admin Selection)** | [routers/tuition_requests.py](../../../src/backend/routers/tuition_requests.py) (`/api/requests`) | **7:** `POST ""`, `GET /mine`, `GET /by-publication/{publication_key}`, `PATCH /{request_id}/close`, `GET /admin/queue` *(Admin)*, `GET /{request_id}/applications`, `POST /{request_id}/select` *(Admin)* | [services/tuition_requests.py](../../../src/backend/services/tuition_requests.py), [services/candidate_queue.py](../../../src/backend/services/candidate_queue.py), [services/tuition_validation.py](../../../src/backend/services/tuition_validation.py), [services/class_match_notifications.py](../../../src/backend/services/class_match_notifications.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/supabase_proxy.py](../../../src/backend/services/supabase_proxy.py), [schemas/tuition_requests.py](../../../src/backend/schemas/tuition_requests.py), [schemas/candidate_queue.py](../../../src/backend/schemas/candidate_queue.py), [schemas/tuition_common.py](../../../src/backend/schemas/tuition_common.py) |
| **Public Classes, Apply & Direct Accept/Decline** | [routers/classes.py](../../../src/backend/routers/classes.py) (`/api/classes`) | **6:** `GET ""`, `GET /{request_id}`, `GET /{request_id}/viewer-state`, `POST /{request_id}/apply`, `POST /{request_id}/direct-accept`, `POST /{request_id}/direct-decline` | [services/classes.py](../../../src/backend/services/classes.py), [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/supabase_proxy.py](../../../src/backend/services/supabase_proxy.py), [services/tuition_validation.py](../../../src/backend/services/tuition_validation.py), [schemas/classes.py](../../../src/backend/schemas/classes.py), [schemas/tuition_common.py](../../../src/backend/schemas/tuition_common.py), [schemas/tuition_requests.py](../../../src/backend/schemas/tuition_requests.py) |
| **Tutor Class Applications** | [routers/applications.py](../../../src/backend/routers/applications.py) (`/api/applications`) | **2:** `GET /mine`, `DELETE /{application_id}` | [services/applications.py](../../../src/backend/services/applications.py), [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/supabase_proxy.py](../../../src/backend/services/supabase_proxy.py), [schemas/applications.py](../../../src/backend/schemas/applications.py) |
| **Tutor Onboarding, Verification, Profile, Public Directory, Schedule & Suspension (`UC-07`–`UC-11`, `UC-09.2`)** | [routers/tutor_profiles.py](../../../src/backend/routers/tutor_profiles.py) (`/api/tutors`) | **26:**<br>**Onboarding & credentials (6):** `POST /credentials/upload`, `POST /credentials/{credential_id}/signed-url`, `PATCH /credentials/{credential_id}/deactivate`, `POST /applications`, `GET /verification-status`, `GET /operations/{operation_id}`<br>**Tutor profile & schedule (4):** `GET /me/profile`, `POST /me/profile/save`, `POST /me/revisions/current/credentials`, `GET /me/schedule`<br>**Admin verification queue (7):** `GET /admin/queue`, `GET /admin/applications/{application_id}`, `POST /admin/applications/{application_id}/approve`, `POST /admin/applications/{application_id}/reject`, `GET /admin/revisions/{revision_id}`, `POST /admin/revisions/{revision_id}/approve`, `POST /admin/revisions/{revision_id}/reject`<br>**Admin suspension & referrals (`UC-09.2`, 7):** `GET /admin/suspension-referrals`, `POST /admin/suspension-referrals`, `GET /admin/suspension-referrals/{referral_id}`, `POST /admin/suspension-referrals/{referral_id}/dismiss`, `GET /admin/profiles/{profile_id}`, `POST /admin/profiles/{profile_id}/suspend`, `POST /admin/profiles/{profile_id}/reinstate`<br>**Public tutor directory (2):** `GET ""`, `GET /{profile_id}` | [services/tutor_profiles.py](../../../src/backend/services/tutor_profiles.py), [services/tutor_credentials.py](../../../src/backend/services/tutor_credentials.py), [services/tutor_schedule.py](../../../src/backend/services/tutor_schedule.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/tutor_profiles.py](../../../src/backend/schemas/tutor_profiles.py), [schemas/tuition_common.py](../../../src/backend/schemas/tuition_common.py) |
| **Tutor Payout Bank Accounts** | [routers/payout_accounts.py](../../../src/backend/routers/payout_accounts.py) (`/api/tutors/me/payout-accounts`) | **3:** `GET ""`, `POST ""`, `DELETE /{payout_account_id}` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) |
| **AI Tutor CV (`UC-25`)** | [routers/tutor_cv.py](../../../src/backend/routers/tutor_cv.py) (`/api/ai`) | **2:** `POST /tutor-cv/generate`, `GET /tutor-cv/quota` | [services/tutor_cv.py](../../../src/backend/services/tutor_cv.py), [services/gemini_cv.py](../../../src/backend/services/gemini_cv.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [schemas/tutor_cv.py](../../../src/backend/schemas/tutor_cv.py) |
| **AI Tutor Search Assistant (`UC-24`)** | [routers/ai_assistant.py](../../../src/backend/routers/ai_assistant.py) (`/api/ai`) | **1:** `POST /assistant` *(Guest & Learner public discovery/policy; blocks Tutor/Admin modes and sensitive PII pre-Gemini)* | [services/ai_assistant.py](../../../src/backend/services/ai_assistant.py), [services/ai_guardrails.py](../../../src/backend/services/ai_guardrails.py), [services/mcp_assistant_tools.py](../../../src/backend/services/mcp_assistant_tools.py), [services/policy_catalogue.py](../../../src/backend/services/policy_catalogue.py), [schemas/ai_assistant.py](../../../src/backend/schemas/ai_assistant.py) |
| **Class Overview, Schedule Reports & Reopen** *(retained `/api/bookings` route)* | [routers/bookings.py](../../../src/backend/routers/bookings.py) (`/api/bookings`) | **4:** `GET /overview`, `GET /engagements/{engagement_id}/schedule-report`, `POST /engagements/{engagement_id}/schedule-report`, `POST /engagements/{engagement_id}/reopen`. *(Retained route prefix; does not implement the removed in-app trial booking flow.)* | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/reviews.py](../../../src/backend/services/reviews.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) |
| **Transactions & 30-Day Insurance** | [routers/transactions.py](../../../src/backend/routers/transactions.py) (`/api/transactions`) | **9:** `GET ""`, `POST /from-application/{application_id}`, `GET /{engagement_id}`, `GET /{engagement_id}/plans`, `POST /{engagement_id}/plans`, `POST /{engagement_id}/continue`, `GET /{engagement_id}/insurance`, `POST /{engagement_id}/insurance/estimate`, `POST /{engagement_id}/insurance/claim` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/money.py](../../../src/backend/services/money.py), [services/tuition_validation.py](../../../src/backend/services/tuition_validation.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) |
| **Payments & Webhooks** | [routers/payments.py](../../../src/backend/routers/payments.py) *(no router prefix)* | **4:** `POST /api/payments/{engagement_id}/sessions`, `GET /api/payments/sessions/{session_id}/status`, `POST /api/payments/sessions/{session_id}/sandbox-simulate`, `POST /api/webhooks/payments/{provider}` | [services/payment_provider.py](../../../src/backend/services/payment_provider.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/money.py](../../../src/backend/services/money.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) |
| **Support Tickets & Evidence** | [routers/support.py](../../../src/backend/routers/support.py) (`/api/support`) | **4:** `POST /tickets`, `GET /tickets/lookup`, `GET /tickets/{ticket_id}`, `POST /tickets/{ticket_id}/supplement` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) |
| **Admin Arbitration, Payout Accounts & Settlements** | [routers/admin_disputes.py](../../../src/backend/routers/admin_disputes.py) (`/api/admin`) | **11:** `GET /transactions`, `GET /payout-accounts`, `POST /payout-accounts/{payout_account_id}/review`, `GET /disputes`, `GET /disputes/{ticket_id}` *(includes linked `suspension_referral` from `public.tutor_suspension_referrals`)*, `POST /disputes/{ticket_id}/decisions`, `GET /deposit-refunds/{deposit_refund_id}`, `POST /deposit-refunds/{deposit_refund_id}/review`, `GET /payment-exceptions/{ledger_id}`, `POST /payment-exceptions/{ledger_id}/resolve`, `POST /payouts/{kind}/{record_id}/complete` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/notifications.py](../../../src/backend/services/notifications.py), [schemas/insurance.py](../../../src/backend/schemas/insurance.py) |
| **In-App Notification Bell** | [routers/notifications.py](../../../src/backend/routers/notifications.py) (`/api/notifications`) | **3:** `GET ""`, `POST /read-all`, `POST /{notification_id}/read` | [services/supabase_client.py](../../../src/backend/services/supabase_client.py) |
| **Direct In-App Messaging & Inbox Preferences (`UC-20`)** | [routers/messages.py](../../../src/backend/routers/messages.py) (`/api/messages`) | **5:** `GET /threads`, `GET /threads/{engagement_id}`, `POST /threads/{engagement_id}`, `PATCH /threads/{engagement_id}/preferences`, `DELETE /threads/{engagement_id}/messages/{message_id}` *(denies Admin & non-participants with `403`, `NFR-11`)* | [services/messages.py](../../../src/backend/services/messages.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py), [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [schemas/messages.py](../../../src/backend/schemas/messages.py) |
| **Verified Ratings & Reviews (`UC-23`)** | [routers/reviews.py](../../../src/backend/routers/reviews.py) (`/api/reviews`) | **3:** `GET /engagements/{engagement_id}`, `POST /engagements/{engagement_id}`, `PATCH /{review_id}` | [services/reviews.py](../../../src/backend/services/reviews.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/supabase_client.py](../../../src/backend/services/supabase_client.py), [schemas/reviews.py](../../../src/backend/schemas/reviews.py) |
| **Internal Scheduled Workers** | [routers/internal_jobs.py](../../../src/backend/routers/internal_jobs.py) (`/api/internal/jobs`) | **2:** `POST /deadline-sweep`, `POST /notifications-dispatch` | [services/deadline_sweep.py](../../../src/backend/services/deadline_sweep.py), [services/notifications.py](../../../src/backend/services/notifications.py), [services/payment_provider.py](../../../src/backend/services/payment_provider.py), [services/privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) |

#### 2.2.4. Backend Environment Variables (`src/backend/.env.example`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Only variable names and roles are recorded here (no secret values):

| Group | Environment Variable Names | Purpose |
| :--- | :--- | :--- |
| **Supabase** | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Supabase project base URL, public/anon API key for `app.state.supabase`, and strictly isolated `service_role` key (`privileged_supabase.py`). |
| **App, Workers & Platform Guards** | `FRONTEND_ORIGIN`, `APP_ENV`, `CRON_SECRET`, `DISABLE_BACKGROUND_SWEEP`, *(runtime platform vars: `VERCEL_ENV`, `TRUST_PROXY_HEADERS`)* | Allowed CORS origins, runtime environment (`development` / `test` / `staging` / `production`), `X-Cron-Secret` authentication for `/api/internal/jobs/*` (non-default `CRON_SECRET` enforced when `APP_ENV` is `staging`/`production` or `VERCEL_ENV` is `production`/`preview`), `DISABLE_BACKGROUND_SWEEP` toggle (`true` disables the 60 s in-process loop on serverless Vercel hosts), and `TRUST_PROXY_HEADERS` governing `X-Forwarded-For` IP parsing in [ai_assistant.py](../../../src/backend/routers/ai_assistant.py). |
| **Payment & VietQR** | `PAYMENT_PROVIDER_MODE`, `PAYMENT_WEBHOOK_SECRET`, `SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`, `VIETQR_API_BASE_URL`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME` | Switches between `sandbox`, `sepay`, and `vietqr` (`sandbox` blocked when `APP_ENV=production` or `VERCEL_ENV=production`; non-default `PAYMENT_WEBHOOK_SECRET` enforced in `staging`/`production` or `VERCEL_ENV=production`), verifies inbound webhooks, builds VietQR image URLs for browser display, and reconciles incoming bank transfers via SePay API. |
| **Transactional Email (`X5`) & Dual-Channel Alerts** | `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Controls `X5` outbox delivery (`disabled` / `resend` / `smtp`) in [notifications.py](../../../src/backend/services/notifications.py) across **28 unique notification templates** (`24` dual-channel `In-App Bell` + multipart HTML/plain-text `X5` Email via `smtp` or `resend`, plus `4` `in_app_only` `UC-20`/`UC-23` Bell alerts). `EMAIL_PROVIDER` defaults to `disabled` in [src/backend/.env.example](../../../src/backend/.env.example) for local runs and is configurable for live `smtp` (or `resend`) delivery on staging. |
| **Gemini AI (`UC-24` & `UC-25`)** | `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_CHAT_MODEL`, `GEMINI_CV_FALLBACK_MODEL` | Server-only API key and model identifiers (`gemini-3.6-flash` primary with `GEMINI_CV_FALLBACK_MODEL` defaulting to `GEMINI_CHAT_MODEL` / `gemini-3.5-flash-lite` unless set to `none`/`off`/`false` for `UC-25` Tutor CV excerpt curation in [gemini_cv.py](../../../src/backend/services/gemini_cv.py); `gemini-3.5-flash-lite` for `UC-24` AI Tutor Search Assistant in [ai_assistant.py](../../../src/backend/services/ai_assistant.py)). |

### 2.3. Database Inventory (`src/supabase/`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Database configuration is defined in [config.toml](../../../src/supabase/config.toml) (local `project_id = "src"`, PostgreSQL major version 17, API schemas `["public", "graphql_public"]`, `max_rows = 1000`).

#### 2.3.1. Complete 29-File SQL Migration Chain

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

All migrations in `src/supabase/migrations/` execute in strictly ascending UTC timestamp order:

| Order | Migration File | Domain / Milestone | Key Schema & Security Changes |
| :-: | :--- | :---: | :--- |
| **1** | [20261116090000_create_account_profiles.sql](../../../src/supabase/migrations/20261116090000_create_account_profiles.sql) | Auth (`X1`) | Creates `public.profiles`, `provision_account_profile()` trigger on `auth.users`, and `public.public_tutor_identities` view. |
| **2** | [20261123180000_fix_account_profiles_and_storage.sql](../../../src/supabase/migrations/20261123180000_fix_account_profiles_and_storage.sql) | Auth (`X1`) | Drops `is_parent` constraint, adds `avatar_url` to `public_tutor_identities`, adds OAuth metadata sync, and creates public `avatars` bucket. |
| **3** | [20261126050000_allow_avatar_delete_policy.sql](../../../src/supabase/migrations/20261126050000_allow_avatar_delete_policy.sql) | Auth | Adds owner-only `DELETE` RLS policy on `storage.objects` for `avatars` (`{auth.uid()}/%`). |
| **4** | [20261126090000_create_tutor_foundation.sql](../../../src/supabase/migrations/20261126090000_create_tutor_foundation.sql) | Tutor (`X1`) | Creates 6 Tutor tables, `public.public_tutors` view, `review_version` trigger, private `tutor-credentials` bucket, and Admin review RPCs. |
| **5** | [20261126091000_create_tuition_foundation.sql](../../../src/supabase/migrations/20261126091000_create_tuition_foundation.sql) | Tuition (`X1`) | Creates 5 Tuition tables, deferred schedule triggers, and 5 Tuition lifecycle RPCs. |
| **6** | [20261126092000_create_insurance_and_notifications_foundation.sql](../../../src/supabase/migrations/20261126092000_create_insurance_and_notifications_foundation.sql) | Insurance & `X5` (`X1`) | Creates 11 Managing/Insurance tables + `email_notifications`, `tutor_schedule_overview` view, `get_released_engagement_contact()` RPC, and private `insurance-evidence` bucket. |
| **7** | [20261128090000_harden_x2_rls_policies.sql](../../../src/supabase/migrations/20261128090000_harden_x2_rls_policies.sql) | Security (`X2`) | Hardens RLS, column `GRANT`s, pending-parent credential guards, Dual-Role `active_role` isolation, suspension sync, and `avatars` server-side MIME/size limits. |
| **8** | [20261129090000_increase_avatar_bucket_limit_10mb.sql](../../../src/supabase/migrations/20261129090000_increase_avatar_bucket_limit_10mb.sql) | Auth Storage | Raises `avatars` server-side `file_size_limit` from 2 MB to **10 MB** (`10485760` bytes), keeping `image/png` and `image/jpeg` MIME filtering. |
| **9** | [20261129100000_tutor_workflow_helpers_gender_and_guard.sql](../../../src/supabase/migrations/20261129100000_tutor_workflow_helpers_gender_and_guard.sql) | Tutor Onboarding & Profile | Adds `approved_gender`, `verify_tutor_credential_storage_object()` `BEFORE INSERT` trigger, `is_tutor_credential_path_referenced()`, unreferenced-only Storage `DELETE`, and 3 `SECURITY INVOKER` ACID RPCs (`submit_tutor_application`, `save_tutor_profile_changes`, `supplement_tutor_revision_credentials`). |
| **10** | [20261129110000_extend_insurance_for_prestart_and_rpcs.sql](../../../src/supabase/migrations/20261129110000_extend_insurance_for_prestart_and_rpcs.sql) | Managing & Insurance | Adds `payment_exception_dispositions`, `guard_insurance_claim_pre_decision()` & `guard_payment_exception_disposition_integrity()` triggers, `is_insurance_storage_path_referenced()`, pause/reopen columns (`recruitment_paused_at`, `closed_by_assignment_id`), and 10 atomic `SECURITY DEFINER` RPCs (`ensure_engagement_for_application`, `commit_engagement_plan`, `confirm_postpaid_continuation`, `submit_support_ticket`, `submit_insurance_claim`, `record_arbitration_decision`, `review_deposit_refund`, `resolve_payment_exception`, `complete_manual_disbursement`, `reopen_engagement_recruitment`). |
| **11** | [20261130100000_deprecate_tutor_desired_hourly_rate.sql](../../../src/supabase/migrations/20261130100000_deprecate_tutor_desired_hourly_rate.sql) | Tutor (`expand -> migrate -> contract`) | Drops `NOT NULL` on `tutor_applications.proposed_hourly_rate_vnd` and `tutor_profiles.hourly_rate_vnd`, removes `hourly_rate_vnd` from `public.public_tutors`, and updates `submit_tutor_application` and `save_tutor_profile_changes`. |
| **12** | [20261201090000_limit_tutor_cv_generations.sql](../../../src/supabase/migrations/20261201090000_limit_tutor_cv_generations.sql) | Tutor AI CV (`UC-25`) | Adds `reserve_tutor_cv_generation()` (`SECURITY DEFINER`, `pg_advisory_xact_lock`) enforcing at most 3 `three-templates-v1` attempts per verified tutor account across unused layouts (`charcoal-sidebar`, `blue-columns`, `burgundy-header`). |
| **13** | [20261202150000_harden_tuition_schedule_and_unit_rules.sql](../../../src/supabase/migrations/20261202150000_harden_tuition_schedule_and_unit_rules.sql) | Tuition Hardening | Switches `tuition_requests.price_unit`, `class_applications.proposed_rate_unit`, and `publish_tuition_request()` fallback defaults from `'hour'` to `'session'` (preserving legacy `'hour'` rows), enforces uniform lesson duration across fixed-schedule `availability_slots` in `validate_tuition_schedule()`, and enforces `proposed_rate_unit = request.price_unit` in `guard_tuition_application()`. |
| **14** | [20261204120000_count_only_succeeded_cv_generations.sql](../../../src/supabase/migrations/20261204120000_count_only_succeeded_cv_generations.sql) | Tutor AI CV Quota | Revokes direct `authenticated` `INSERT`/`UPDATE` on `tutor_ai_cv_generations` (retaining `SELECT`), adds `guard_tutor_cv_generation_transition()` trigger and `tutor_ai_cv_success_has_output` check, and updates `reserve_tutor_cv_generation()` so only `'succeeded'`/`'applied'` rows consume the 3-attempt quota and layouts (releasing stale `pending > 150s` rows and blocking concurrent in-flight `pending` requests). |
| **15** | [20261205120000_transfer_candidate_selection_to_admin.sql](../../../src/supabase/migrations/20261205120000_transfer_candidate_selection_to_admin.sql) | Admin Candidate Selection (`UC-16`) | Transfers `select_tuition_candidate()` authorization from Learner request owners to verified Administrators (`is_current_user_admin()`), keeping Learner queue inspection read-only. |
| **16** | [20261205180000_tutor_suspension_management.sql](../../../src/supabase/migrations/20261205180000_tutor_suspension_management.sql) | Tutor Suspension & Referrals (`UC-09.2` / `UC-22`) | Creates `public.tutor_suspension_referrals`, adds `trg_tutor_profiles_sync_suspension` (`sync_tutor_suspension_to_profile()`), updates `approve_tutor_profile_revision()`, and adds 4 atomic Admin `SECURITY DEFINER` RPCs (`create_tutor_suspension_referral`, `suspend_tutor_profile`, `dismiss_tutor_suspension_referral`, `reinstate_tutor_profile`). |
| **17** | [20261206120000_pa5_integration_stabilization.sql](../../../src/supabase/migrations/20261206120000_pa5_integration_stabilization.sql) | PA5 Integration Stabilization (`006`) | Adds `public.ticket_supplements` & `supplement_support_ticket()`, enforces column-level `SELECT` isolation on `arbitration_decisions` & `deposit_refunds` with Admin reader RPCs, enables suspended-tutor payout account continuity (`X2`), updates `record_arbitration_decision` & `reopen_engagement_recruitment`, and adds `get_payment_pilot_clock()`. |
| **18** | [20261207120000_create_user_notifications.sql](../../../src/supabase/migrations/20261207120000_create_user_notifications.sql) | In-App Notification Bell (`006`) | Creates `public.user_notifications` with owner-only `X2` RLS and atomic `mark_user_notifications_read(uuid)` RPC paired with the `email_notifications` deduplication key. |
| **19** | [20261207180000_sync_exception_and_pause_states.sql](../../../src/supabase/migrations/20261207180000_sync_exception_and_pause_states.sql) | Payment Exception & Pause Sync (`006`) | Enforces single-overload `resolve_payment_exception` & `record_arbitration_decision` (including `p_ledger_id` & `accept_late_reinstatement` pause cleanup), clears stuck `'exception'` obligations on `complete_manual_disbursement`, clears pause state on `close_tuition_request`, guarantees `'recruitment_reopened'` events in `reopen_engagement_recruitment`, and runs idempotent backfill. |
| **20** | [20261208180000_sync_payment_ticket_and_intrial_close.sql](../../../src/supabase/migrations/20261208180000_sync_payment_ticket_and_intrial_close.sql) | Payment Ticket & `in_trial` Close Sync | Auto-resolves open `'payment'` `support_tickets` (`no_payout`) in `complete_manual_disbursement` & `resolve_payment_exception` when zero open exception ledgers remain, lowers paused Postpaid `'in_trial'` requests to `'available'` on non-consent cancellation, permits `close_tuition_request` on paused `'in_trial'` requests without active applications, and runs idempotent backfill. |
| **21** | [20261210120000_add_preferred_tutor_nomination.sql](../../../src/supabase/migrations/20261210120000_add_preferred_tutor_nomination.sql) | Preferred Tutor Nomination (`UC-14` / `UC-16`) | Adds nullable `preferred_tutor_profile_id` (`REFERENCES public.tutor_profiles(id) ON DELETE SET NULL`) and partial index `tuition_requests_preferred_tutor_idx` on `public.tuition_requests`, adds `SECURITY DEFINER` trigger `guard_tuition_request_preferred_tutor()` enforcing verified, public, non-self, and post-publication immutability rules, and updates `publish_tuition_request()` to accept optional `preferred_tutor_profile_id`. |
| **22** | [20261211120000_add_tutor_card_avatar_and_code.sql](../../../src/supabase/migrations/20261211120000_add_tutor_card_avatar_and_code.sql) | Tutor (`UC-07` / `UC-10` / `UC-13`) | Adds dedicated `tutor_avatar_url`, sequential immutable `tutor_code` (`100001+` via `tutor_profile_code_seq`), approval sync trigger `trg_tutor_profiles_sync_avatar_from_app`, updated tutor RPCs, and 23-column `public.public_tutors`. |
| **23** | [20261212120000_add_direct_messaging_and_ratings.sql](../../../src/supabase/migrations/20261212120000_add_direct_messaging_and_ratings.sql) | Messaging & Ratings (`UC-20` / `UC-23`) | Adds `class_conversations`, `class_messages`, `tutor_reviews`, `tutor_profiles` rating aggregates (`rating_avg`, `rating_count`, `is_featured_tutor`), participant-only/Admin-deny RLS (`NFR-11`), lifecycle triggers (`assigned` unlock, `cancelled` hard-delete chat & revoke review), `public.public_tutor_reviews`, 26-column `public.public_tutors`, and `send_class_message`, `submit_tutor_review`, `update_tutor_review` RPCs. |
| **24** | [20261213120000_add_direct_tutor_registration_flow.sql](../../../src/supabase/migrations/20261213120000_add_direct_tutor_registration_flow.sql) | Direct Tutor Registration (`UC-14` / `UC-15`) | Adds `is_direct_booking` & `direct_booking_expires_at` (`created_at + 7 days`), `is_targeted_direct_tutor()` privacy RLS helper, `select_tuition_candidate()` direct-booking block, and `accept_direct_tuition_request()`, `decline_direct_tuition_request()`, `expire_direct_tuition_requests()` RPCs. |
| **25** | [20261213180000_allow_reapply_withdrawn_application.sql](../../../src/supabase/migrations/20261213180000_allow_reapply_withdrawn_application.sql) | Tuition Reapply (`UC-15`) | Adds `reapply_tuition_application()` (`SECURITY DEFINER`) restoring `'withdrawn'` applications to `'pending'` on open non-paused public requests while keeping `UNIQUE (request_id, tutor_id)` and existing RLS intact, and logs `'application_reapplied'` audit events. |
| **26** | [20261214120000_paginate_public_classes_rpc.sql](../../../src/supabase/migrations/20261214120000_paginate_public_classes_rpc.sql) | Public Class Board (`UC-15`) | Adds partial composite index `tuition_requests_public_board_idx`, immutable literal helpers `normalize_class_subject()` & `normalize_class_area()`, and `SECURITY INVOKER` `list_public_classes()` RPC enforcing RLS, direct-booking visibility/expiration/accepted-exclusion/pinning, deterministic pagination with preserved `total`, and batched page-only `availability_slots`. |
| **27** | [20261215120000_chat_inbox_preferences.sql](../../../src/supabase/migrations/20261215120000_chat_inbox_preferences.sql) | Chat Inbox Preferences (`UC-20` / `NFR-11`) | Adds monotonic `class_messages.message_seq` + `assign_chat_message_seq()` `BEFORE INSERT` trigger, `class_chat_preferences` & `class_chat_hidden_messages` tables with participant-only/Admin-deny RLS (`NFR-11`), restrictive `class_chat_visible_history` policy on `class_messages`, `class_message_inbox` (`security_invoker = true`) view, `suppress_muted_chat_alert()` `BEFORE INSERT` trigger on `user_notifications`, and `set_class_chat_preference()` (`SECURITY DEFINER`) RPC (`hide_message`, `mark_read`, `mark_unread`, `hide`, `pin`/`unpin`, `mute`/`unmute`). |
| **28** | [20261216120000_flexible_tutor_profile_and_multi_experience.sql](../../../src/supabase/migrations/20261216120000_flexible_tutor_profile_and_multi_experience.sql) | Flexible Tutor Profile (`UC-10`) | Adds `tutor_profiles.declared_full_name` & `approved_experience_items` (0..5 entries validated by `is_valid_tutor_experience_items()` + `CHECK` constraint with legacy 4-column dual-write), revokes direct `authenticated` `UPDATE` grants on `approved_*` columns, adds `'teaching_proof'` credential category and server-only `tutor_profile_revisions.moderated_only` column (`INSERT`/`UPDATE` revoked from `authenticated`), updates `sync_tutor_profile_avatar_from_application()` & `sync_tutor_profile_gender_from_revision()`, promotes `save_tutor_profile_changes()` to `SECURITY DEFINER`, and aligns `approve_tutor_profile_revision()` `FOR UPDATE` lock order (`tutor_profiles -> tutor_profile_revisions`). |
| **29** | [20261217120000_preserve_reviewer_role_prefix_masking.sql](../../../src/supabase/migrations/20261217120000_preserve_reviewer_role_prefix_masking.sql) | Verified Ratings Masking (`UC-23`) | Updates `public.mask_reviewer_display_name()` in place to preserve normalized two-word Vietnamese role prefixes (`Phụ huynh`, `Học viên`, `Học sinh`, `Người học`) before masking personal name tokens without altering real names such as `Học Văn An` (reflected dynamically by `public.public_tutor_reviews`). |

#### 2.3.2. Schema Summary (`33` Base Tables, `5` Public Views: `4` Security-Barrier & `1` Security-Invoker, RPCs & Triggers)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

| Domain | Base Tables (`33`) | Views (`5`) | Key RPCs & Triggers |
| :--- | :--- | :--- | :--- |
| **Auth (`1`)** | `profiles` | `public_tutor_identities` | `provision_account_profile()` trigger on `auth.users`; `is_current_user_admin()` helper. |
| **Tutor (`7`)** | `tutor_applications`, `tutor_profiles` *(incl. `tutor_code`, `tutor_avatar_url`, `declared_full_name`, `approved_experience_items`, `rating_avg`, `rating_count`, `is_featured_tutor`)*, `tutor_profile_revisions` *(incl. server-only `moderated_only`)*, `tutor_credentials` *(incl. `'teaching_proof'`)*, `tutor_ai_cv_generations`, `tutor_payout_accounts`, `tutor_suspension_referrals` | `public_tutors` *(26 columns: verified, `is_public = true`, includes `tutor_code`, `tutor_avatar_url`, `COALESCE(...) AS avatar_url`, `approved_gender`, rating rollups, dual-synced legacy experience columns; excludes `hourly_rate_vnd` & PII)* | `SECURITY INVOKER`: `submit_tutor_application`, `supplement_tutor_revision_credentials`<br>`SECURITY DEFINER`: `save_tutor_profile_changes` *(`#28`; direct `authenticated` `UPDATE` revoked on `approved_*` & `INSERT`/`UPDATE` revoked on `moderated_only`)*, `approve_tutor_application`, `reject_tutor_application`, `approve_tutor_profile_revision`, `reject_tutor_profile_revision`, `create_tutor_suspension_referral`, `suspend_tutor_profile`, `dismiss_tutor_suspension_referral`, `reinstate_tutor_profile`, `upsert_tutor_payout_account`, `deactivate_tutor_payout_account`, `review_tutor_payout_account`, `reserve_tutor_cv_generation`, `is_tutor_credential_path_referenced`, `is_valid_tutor_experience_items`<br>Triggers: `trg_tutor_credentials_verify_storage_object`, `guard_tutor_cv_generation_transition`, `trg_tutor_profiles_sync_suspension`, `trg_tutor_profiles_sync_avatar_from_app` (`sync_tutor_profile_avatar_from_application()`), `sync_tutor_profile_gender_from_revision()` |
| **Tuition (`5`)** | `tuition_requests` *(incl. nullable `preferred_tutor_profile_id`, `is_direct_booking`, partial index `tuition_requests_public_board_idx`)*, `tuition_request_private_details`, `availability_slots`, `class_applications`, `tuition_request_events` | — | `SECURITY INVOKER`: `list_public_classes` *(`#26`)*; helpers `normalize_class_subject()`, `normalize_class_area()`, `validate_tuition_schedule()`, `is_targeted_direct_tutor()`; lifecycle RPCs `publish_tuition_request`, `select_tuition_candidate` *(Admin-only, blocks direct bookings)*, `accept_direct_tuition_request`, `decline_direct_tuition_request`, `expire_direct_tuition_requests`, `reapply_tuition_application`, `withdraw_tuition_application`, `close_tuition_request`, `reopen_tuition_recruitment`; `guard_tuition_request_preferred_tutor()`, `guard_tuition_application()`, `record_tuition_application_result()` triggers. |
| **Managing & Insurance (`13`)** | `class_engagements`, `schedule_reports`, `payment_obligations`, `payment_sessions`, `payment_ledger`, `deposit_refunds`, `support_tickets`, `ticket_evidence`, `ticket_supplements`, `insurance_claims`, `arbitration_decisions`, `payouts`, `payment_exception_dispositions` | `tutor_schedule_overview` *(`UC-11` read-only view for verified tutors)* | `get_released_engagement_contact`, `ensure_engagement_for_application`, `commit_engagement_plan`, `confirm_postpaid_continuation`, `submit_support_ticket`, `supplement_support_ticket`, `submit_insurance_claim`, `record_arbitration_decision`, `review_deposit_refund`, `resolve_payment_exception`, `complete_manual_disbursement`, `reopen_engagement_recruitment`, `get_admin_arbitration_notes`, `get_admin_deposit_refund_notes`, `get_payment_pilot_clock`, `round_vnd_to_thousand`, `is_insurance_storage_path_referenced`; `trg_insurance_claims_pre_decision_guard`, `trg_payment_exception_disposition_integrity`. |
| **Shared Notifications (`2`)** | `email_notifications`, `user_notifications` | — | Deduplication key `UNIQUE (source_event_type, source_event_id, recipient_id, template_key)`; `email_notifications` via `service_role`; `user_notifications` owner-only RLS + `mark_user_notifications_read(uuid)` + `suppress_muted_chat_alert()` `BEFORE INSERT` trigger (`#27`). |
| **Messaging & Ratings (`5`)** | `class_conversations`, `class_messages` *(incl. monotonic `message_seq`)*, `class_chat_preferences`, `class_chat_hidden_messages`, `tutor_reviews` | `public_tutor_reviews` *(masked reviews using `#29` `mask_reviewer_display_name()`)*, `class_message_inbox` *(`security_invoker = true`, `#27`)* | `send_class_message`, `set_class_chat_preference` *(`#27`)*, `submit_tutor_review`, `update_tutor_review`, `assign_chat_message_seq()` *(`#27`)*, `suppress_muted_chat_alert()` *(`#27`)*, `mask_reviewer_display_name()` *(`#23` / `#29`)*, `recalculate_tutor_rating_stats()`, `trg_sync_messaging_and_rating_on_engagement_change` (`assigned` unlock, `cancelled` hard-delete & revoke). |

#### 2.3.3. Local Verification Suites & Remote Sync Status

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Eighteen automated PGlite SQL/RLS verification suites (**`56` `test()` calls total**) exist under `src/supabase/tests/`:

| Suite File | Scope Covered (`56` `test()` Calls Total) | Environment Note |
| :--- | :--- | :--- |
| [rls_x2_audit.test.mjs](../../../src/supabase/tests/rls_x2_audit.test.mjs) | **`17` `test()` calls** (`1` outer suite + `16` subtests): Replays all **29 migrations (`#1`–`#29`)** in `@electric-sql/pglite` across `anon`, `authenticated` (6 actor profiles across both Dual-Role modes, suspended tutor, admin), and `service_role`, covering all `33` tables, `5` views, `3` buckets, and `SECURITY DEFINER` RPCs including `UC-09.2` suspension/referrals, `ticket_supplements`, column-level `SELECT` isolation, suspended-tutor payout continuity, `#21` `preferred_tutor_profile_id`, `#22` `tutor_code` & `tutor_avatar_url`, `#23` `NFR-11` Admin messaging denial & review privacy, `#24` direct-booking single-tutor privacy, and `#25` withdrawn-application reapply RPC & anti-bypass RLS checks. | Local PGlite verification. |
| [tutor_credential_storage_guard.test.mjs](../../../src/supabase/tests/tutor_credential_storage_guard.test.mjs) | **`3` tests:** Replays migrations `#1`–`#11` in PGlite to verify `verify_tutor_credential_storage_object` and unreferenced-only Storage `DELETE`. | Local PGlite verification. |
| [tuition_rls_and_invariants.test.mjs](../../../src/supabase/tests/tuition_rls_and_invariants.test.mjs) | **`4` tests:** Replays migrations `#1`–`#12` in PGlite to verify Tuition RLS, `get_released_engagement_contact` cancellation cutoff, and `recruitment_paused_at` isolation. | Local PGlite verification. |
| [tuition_db_rules_hardening.test.mjs](../../../src/supabase/tests/tuition_db_rules_hardening.test.mjs) | **`7` tests:** Dynamically replays the ordered migration chain in PGlite to verify Migration `#13` (`'session'` defaults, uniform fixed-schedule slot durations, and `proposed_rate_unit` matching). | Local PGlite verification. |
| [cv_generation_quota.test.mjs](../../../src/supabase/tests/cv_generation_quota.test.mjs) | **`2` tests:** Dynamically replays the ordered migration chain in PGlite to verify Migrations `#12` and `#14` (`reserve_tutor_cv_generation` success-only 3-attempt quota, stale `pending > 150s` recovery, concurrent `pending` guard, and `guard_tutor_cv_generation_transition`). | Local PGlite verification. |
| [tuition_admin_selection.test.mjs](../../../src/supabase/tests/tuition_admin_selection.test.mjs) | **`1` test:** Replays migrations `#1`–`#15` in PGlite to verify Admin-only `select_tuition_candidate` enforcement and Learner read-only candidate queue boundaries (`UC-16`). | Local PGlite verification. |
| [pa5_migration_17.test.mjs](../../../src/supabase/tests/pa5_migration_17.test.mjs) | **`1` test:** Replays migrations `#1`–`#17` in PGlite to verify `ticket_supplements`, column-level `SELECT` isolation + Admin reader RPCs, `accept_late_reinstatement`, `reopen_engagement_recruitment`, and suspended-tutor payout account continuity. | Local PGlite verification. |
| [pa5_migration_19.test.mjs](../../../src/supabase/tests/pa5_migration_19.test.mjs) | **`1` test:** Replays migrations `#1`–`#19` in PGlite to verify single-overload RPCs, `resolve_payment_exception`, `record_arbitration_decision` (`p_ledger_id` + `accept_late_reinstatement`), `reopen_engagement_recruitment` events, `close_tuition_request`, and idempotent backfill. | Local PGlite verification. |
| [pa5_migration_20.test.mjs](../../../src/supabase/tests/pa5_migration_20.test.mjs) | **`1` test:** Replays migrations `#1`–`#20` in PGlite to verify automatic `'payment'` ticket resolution across finalized exceptions, non-consent cancellation lowering paused Postpaid `'in_trial'` requests to `'available'`, closing paused `'in_trial'` requests without active applications, and idempotent backfill. | Local PGlite verification. |
| [pa5_migration_21.test.mjs](../../../src/supabase/tests/pa5_migration_21.test.mjs) | **`1` test:** Replays migrations `#1`–`#21` in PGlite to verify `preferred_tutor_profile_id` nomination of verified public tutors, rejection of self/unverified/suspended/non-public nominations, post-publication immutability on authenticated `UPDATE`, `ON DELETE SET NULL` safety, and idempotent `publish_tuition_request` replay. | Local PGlite verification. |
| [pa5_migration_22.test.mjs](../../../src/supabase/tests/pa5_migration_22.test.mjs) | **`1` test:** Replays migrations `#1`–`#22` in PGlite to verify sequential immutable `tutor_code` (`100001+`), dedicated `3:4` `tutor_avatar_url`, approval sync trigger, and refreshed `public_tutors`. | Local PGlite verification. |
| [pa5_migration_23.test.mjs](../../../src/supabase/tests/pa5_migration_23.test.mjs) | **`1` test:** Replays migrations `#1`–`#23` in PGlite to verify `UC-20` lifecycle unlock/hard-delete, `NFR-11` Admin exclusion, text-only & `client_message_id` idempotency, `UC-23` 30-day submit, 7-day edit lock, cancellation revocation, name masking, and `is_featured_tutor` (`>= 4.00`) rollup. | Local PGlite verification. |
| [pa5_migration_24.test.mjs](../../../src/supabase/tests/pa5_migration_24.test.mjs) | **`1` test:** Replays migrations `#1`–`#24` in PGlite to verify Private Direct Tutor Registration single-tutor RLS visibility (`is_targeted_direct_tutor()`), direct accept -> `selected` engagement, direct decline -> `cancelled`, 7-day `expire_direct_tuition_requests()` auto-cancel, and Admin `select_tuition_candidate()` exclusion. | Local PGlite verification. |
| [pa5_migration_25.test.mjs](../../../src/supabase/tests/pa5_migration_25.test.mjs) | **`1` test:** Replays migrations `#1`–`#25` in PGlite to verify `reapply_tuition_application()` (`withdrawn -> pending`), `'application_reapplied'` event logging, non-destructive row restoration (`applied_at` preserved), and rejection of self/paused/direct/duplicate/non-withdrawn reapplications. | Local PGlite verification. |
| [public_classes_rpc.test.mjs](../../../src/supabase/tests/public_classes_rpc.test.mjs) | **`5` tests:** Dynamically replays all **29 migrations (`#1`–`#29`)** in PGlite to verify `list_public_classes()` RLS parity, direct-booking privacy/expiration/accepted-exclusion/pinning, literal `normalize_class_subject()` & `normalize_class_area()` filtering, deterministic pagination preserving `total` on out-of-range pages, and page-only `availability_slots` batching. | Local PGlite verification. |
| [pa5_migration_27.test.mjs](../../../src/supabase/tests/pa5_migration_27.test.mjs) | **`7` tests:** Upgrades pre-existing `#23` chat data through `#27` in PGlite to verify `class_message_inbox`, monotonic `message_seq`, `read_through` cursor monotonicity, `NFR-11` Admin/outsider exclusion, `suppress_muted_chat_alert()`, personal `hide_message`/`hide` isolation, and cancellation cascade cleanup. | Local PGlite verification. |
| [pa5_migration_28.test.mjs](../../../src/supabase/tests/pa5_migration_28.test.mjs) | **`1` test:** Replays migrations `#1`–`#28` in PGlite to verify single-overload RPCs, `declared_full_name` & `approved_experience_items` backfill, immediate Step 1 self-service edits (incl. 3-milestone dual-write), moderated-only Step 2 revisions preserving newer Step 1 edits on approval, `'teaching_proof'` credential category, and revoked direct `authenticated` column updates. | Local PGlite verification. |
| [pa5_migration_29.test.mjs](../../../src/supabase/tests/pa5_migration_29.test.mjs) | **`1` test:** Replays all **29 migrations (`#1`–`#29`)** in PGlite to verify `mask_reviewer_display_name()` preserving two-word Vietnamese role prefixes (`Phụ huynh`, `Học viên`, `Học sinh`, `Người học`) without altering genuine names (`Học Văn An`), reflected dynamically in `public.public_tutor_reviews`. | Local PGlite verification. |

> **Verification & Staging Parity:** All **29 SQL migrations** (`#1`–`#29`) are verified locally in PGlite across `18` suites (`56` `test()` calls). Remote hosted Supabase schema parity across the 29-migration chain and live cloud provider execution (SePay webhooks, Gemini API keys/quotas, transactional SMTP/Resend delivery, and scheduled external cron execution) are verified via operational staging checks rather than static source inspection.

### 2.4. Authentication, Authorization, and Access Control

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

TutorBridge enforces fail-closed security across **four distinct boundaries**:

| Layer | Enforcement Mechanism | Exact Rules / Checks |
| :--- | :--- | :--- |
| **1. Frontend & Next.js SSR** | Cookie-backed `@supabase/ssr` session + React context + Middleware | - [middleware.ts](../../../src/frontend/src/middleware.ts) calls `supabase.auth.getUser()` (requiring `email_confirmed_at`), redirects unauthenticated Guests on `/admin/*` (`307` to `/`, leaving signed-in non-Admins to `<PrivateArea admin>` in `PrivateArea.tsx` to withhold admin data and display the unauthorized notice), redirects unauthenticated `/account/*` to `/sign-in?next=...`, queries `profiles.is_admin` only on `/sign-in` and `/register` to redirect already-authenticated users (to `?next=`, or `/admin` for Admins and `/` for non-Admins), and ignores `tb_simulated_user` cookies whenever Supabase env vars are configured.<br>- [auth/callback/route.ts](../../../src/frontend/src/app/auth/callback/route.ts) performs server-side PKCE `exchangeCodeForSession(code)` for Google OAuth & password recovery.<br>- [AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [PrivateArea.tsx](../../../src/frontend/src/components/auth/PrivateArea.tsx), [SignInRequired.tsx](../../../src/frontend/src/components/auth/SignInRequired.tsx), and [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts) enforce UI role gating, sign-in prompts, and session-generation abort guards. |
| **2. Backend User-JWT & RBAC** | FastAPI `HTTPBearer` dependencies | - `get_auth_context` validates Bearer tokens against `GET /auth/v1/user` (`ProviderUser`), requires `email` & `email_confirmed_at`, fetches `profiles` (`CurrentUser`), and sets `Cache-Control: private, no-store`.<br>- `require_learner_context` enforces `active_role == "learner"`.<br>- `require_verified_tutor_context` enforces `is_tutor == True`, `active_role == "tutor"`, and `tutor_profiles.verification_status == "verified"`.<br>- `require_verified_tutor_profile_context` (`VerifiedTutorProfileAccount`) allows `verified` or `suspended` tutor profiles to manage payout accounts regardless of `active_role` (`X2` payout continuity).<br>- `require_admin_context` enforces `is_admin == True` (using User-JWT, not `service_role`, across verification, `UC-09.2` suspension, `UC-16` candidate selection, and `UC-22` dispute arbitration).<br>- Public read-only endpoints (`GET /api/tutors*`, `GET /api/classes*` using `OptionalAuthenticated` to resolve targeted direct-booking invitations without blocking anonymous browsing, and Guest `POST /api/ai/assistant`) expose strictly approved public projections; `POST /api/ai/assistant` explicitly rejects Tutor Mode and Admin sessions. |
| **3. Non-User Backend Endpoints** | Shared secrets & HMAC verification | - **Payment Webhooks (`POST /api/webhooks/payments/{provider}`):** `verify_webhook_signature` validates `Apikey <secret>` / `Bearer <secret>` or `sha256=<hex>` HMAC-SHA256 against `PAYMENT_WEBHOOK_SECRET` (rejects default secrets when `APP_ENV` is `staging`/`production` or `VERCEL_ENV == "production"`, and blocks `sandbox` mode when `APP_ENV == "production"` or `VERCEL_ENV == "production"`).<br>- **Internal Cron Jobs (`/api/internal/jobs/*`):** `verify_cron_secret` compares `X-Cron-Secret` with `CRON_SECRET` using `hmac.compare_digest` (rejects empty/default/placeholder secrets when `APP_ENV` is `staging`/`production` or `VERCEL_ENV` is `production`/`preview`). |
| **4. Database RLS, `SECURITY DEFINER` RPCs & `service_role` Isolation** | PostgreSQL RLS (`X2` Fail-Closed) + Function-Level Guards + Dual-Role Isolation | - Ordinary FastAPI user/Admin CRUD and `SECURITY INVOKER` RPCs (`list_public_classes`, `submit_tutor_application`, `supplement_tutor_revision_credentials`) pass the caller's Bearer JWT via `app.state.supabase`, [supabase_client.py](../../../src/backend/services/supabase_client.py), and [supabase_proxy.py](../../../src/backend/services/supabase_proxy.py) (zero `service_role`), governed directly by PostgreSQL RLS.<br>- `SECURITY DEFINER` RPCs (`save_tutor_profile_changes` [`#28`], `set_class_chat_preference` [`#27`], `reapply_tuition_application` [`#25`], `accept_direct_tuition_request` / `decline_direct_tuition_request` / `expire_direct_tuition_requests` [`#24`], `send_class_message` / `submit_tutor_review` / `update_tutor_review` [`#23`], `mark_user_notifications_read` [`#18`], `select_tuition_candidate`, `suspend_tutor_profile`, `commit_engagement_plan`, `submit_support_ticket`, `reserve_tutor_cv_generation`, Admin review RPCs, etc.) enforce caller identity (`auth.uid()`), role/ownership, `NFR-11` Admin chat exclusion, and state invariants inside the function body.<br>- `SUPABASE_SERVICE_ROLE_KEY` is isolated strictly inside [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) and invoked **only** by: (1) [payments.py](../../../src/backend/routers/payments.py) for `payment_sessions` provisioning, inbound webhook reconciliation & `payment_ledger` writes, (2) [deadline_sweep.py](../../../src/backend/services/deadline_sweep.py) for reactive/background deadline and 7-day direct-booking expiry sweeps, (3) [notifications.py](../../../src/backend/services/notifications.py) for `user_notifications` / `email_notifications` outbox management and `resolve_confirmed_account_email` (Auth Admin email lookup for confirmed recipients), (4) `create_signed_evidence_url()` in [support.py](../../../src/backend/routers/support.py), [transactions.py](../../../src/backend/routers/transactions.py), and [admin_disputes.py](../../../src/backend/routers/admin_disputes.py) **after** User-JWT ownership/admin authorization succeeds, (5) [tutor_cv.py](../../../src/backend/routers/tutor_cv.py) to finalize `tutor_ai_cv_generations` (`succeeded`/`failed`) **after** verified Tutor-JWT authorization and `reserve_tutor_cv_generation` reservation, (6) [auth.py](../../../src/backend/routers/auth.py) (`_sync_verified_tutor_flag`) to self-heal `profiles.is_tutor = true` when an approved `tutor_profiles` row exists, (7) [tuition_requests.py](../../../src/backend/routers/tuition_requests.py), [classes.py](../../../src/backend/services/classes.py), and [class_match_notifications.py](../../../src/backend/services/class_match_notifications.py) for post-action participant resolution & notification dispatch (pending applicant lookup on close, learner lookup on direct-accept/decline, and matching/nominated verified tutor lookup on request publication), and (8) [messages.py](../../../src/backend/services/messages.py) strictly to resolve counterpart `display_name` and `tuition_requests` (`id,title,subject`) metadata for verified engagement participants when User-JWT RLS hides non-public profile/request rows (strictly blocked for Administrators via `NFR-11`). |

### 2.5. Storage Architecture (`Supabase Storage`)

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

Three buckets are provisioned in Supabase Storage migrations and wired in runtime code. `cloudflare_r2` appears solely as a reserved `storage_provider` check-constraint value on `tutor_credentials` (no R2 SDK or runtime integration exists).

| Bucket ID | Visibility & Server Limits | Upload Path & Validation | Download / Signed URL Path | Delete & Integrity Guards |
| :--- | :--- | :--- | :--- | :--- |
| **`avatars`** | **Public**<br>Max **10 MB** (`10485760` bytes, Migration `#8`)<br>MIME: `image/png`, `image/jpeg` | **Direct Browser -> Supabase Storage** under two owner-scoped paths:<br>1. Account Settings profile avatars at `{auth.uid()}/avatar_{ts}.jpg` ([AuthContext.tsx](../../../src/frontend/src/context/AuthContext.tsx), [accountMutation.ts](../../../src/frontend/src/lib/accountMutation.ts)).<br>2. Cropped `3:4` Tutor Card portraits at `{auth.uid()}/tutor-card-{uuid}.jpg` via [avatarUpload.ts](../../../src/frontend/src/lib/tutors/avatarUpload.ts) (used by onboarding and moderated tutor profile portrait updates). | Public object URLs stored on `profiles.avatar_url` and `tutor_applications.tutor_avatar_url` / `tutor_profile_revisions.proposed_tutor_avatar_url` / `tutor_profiles.tutor_avatar_url` (`#22`, `#28`). | Owner-only `INSERT`/`UPDATE`/`DELETE` under `{auth.uid()}/%`. `accountMutation.ts` deletes orphaned account-avatar uploads only on definitive backend `400`/`403`/`422` rejections (retaining on uncertain `5xx`/network failures). |
| **`tutor-credentials`** | **Private (`public = false`)**<br>Max **10 MB**<br>MIME: `application/pdf`, `image/png`, `image/jpeg` | **Browser -> FastAPI (`POST /api/tutors/credentials/upload`) -> Supabase Storage** using User-JWT ([tutor_credentials.py](../../../src/backend/services/tutor_credentials.py)). Enforces magic-byte sniffing, SHA-256 checksum, sanitized filename, in-memory 20 req / 300 s per-user rate limit, and `11` valid credential categories (adding `'teaching_proof'` in `#28` alongside `cccd_front`, `cccd_back`, `student_card`, `enrollment_cert`, `transcript`, `academic_material`, `degree_cert`, `employment_proof`, `experience_proof`, `new_subject_proof`); stores at `{uid}/staging/{op_id}/{category}/{uuid}{ext}` (and `{uid}/resubmit/...` on copy). | **FastAPI (`POST /api/tutors/credentials/{id}/signed-url`)** verifies ownership or `is_admin` via User-JWT RLS on `tutor_credentials`, then requests a **120 s** signed URL from `/storage/v1/object/sign/tutor-credentials/...` using User-JWT. | `BEFORE INSERT` DB trigger (`verify_tutor_credential_storage_object`) verifies object existence and metadata (`size`, `mimetype`). Storage `DELETE` is permitted **only** for unreferenced orphan objects (`not is_tutor_credential_path_referenced(...)`); submitted credentials use soft-deactivation (`is_active = false` while parent is `pending`). |
| **`insurance-evidence`** | **Private (`public = false`)**<br>Max **10 MB**<br>MIME: `application/pdf`, `image/png`, `image/jpeg` | **Direct Browser -> Supabase Storage** under `{auth.uid()}/{timestamp}-{rand}-{filename}` in [PrivateEvidenceUploader.tsx](../../../src/frontend/src/components/support/PrivateEvidenceUploader.tsx) (client checks MIME, 10 MB max, and PDF/PNG/JPEG magic headers); path is submitted to FastAPI (`support.py` / `admin_disputes.py`). | **FastAPI (`create_signed_evidence_url`)** in [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) issues **120 s** signed URLs using `service_role` **only after** User-JWT RLS/ownership/admin verification in [support.py](../../../src/backend/routers/support.py), [transactions.py](../../../src/backend/routers/transactions.py), and [admin_disputes.py](../../../src/backend/routers/admin_disputes.py). | Storage `DELETE` allowed only when unreferenced (`not is_insurance_storage_path_referenced(name)` across `ticket_evidence`, `deposit_refunds`, `payouts`, and `payment_exception_dispositions`). |

### 2.6. Cross-Component Connection Map & Protocols

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

#### 2.6.1. Code-Wired Connections & Protocols

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

The table and diagram below record integration paths implemented in source code; operational execution of live payment webhooks, external SMTP/Resend delivery, and scheduled cron jobs depends on hosted environment credentials and schedules.

| Source -> Target | Protocol & Format | Authentication Mechanism | Primary Payload / Operations |
| :--- | :--- | :--- | :--- |
| **Browser -> FastAPI** | HTTPS / REST JSON (`GET`, `POST`, `PATCH`, `DELETE`; plus `multipart/form-data` for credential upload) | `Authorization: Bearer <Supabase JWT>` *(omitted on public discovery & Guest `POST /api/ai/assistant`)* | Account reads/mutations, Tuition requests & Admin `UC-16` selection, Public classes (`list_public_classes` `#26`), applications & direct-accept/decline (`#24`), Tutor onboarding/profile (`#28`)/directory/schedule/payout-accounts/`UC-09.2` suspension/AI CV, `UC-24` AI Search Assistant, Class overview & schedule reports, Transactions, Support, In-App Notifications (`/api/notifications`), Direct Messaging & Inbox Preferences (`/api/messages` `#27`), Verified Reviews (`/api/reviews` `#29`), Admin verification & disputes |
| **Browser -> Supabase Auth & Storage** | HTTPS (Supabase JS SDK) | Publishable/Anon Key + User Session | Sign-up/OTP/sign-in/OAuth/password reset; `avatars` (account avatars + `3:4` tutor card portraits via `avatarUpload.ts`) & `insurance-evidence` direct uploads |
| **Browser -> Supabase PostgREST (Fallback)** | HTTPS (Supabase JS SDK) | Publishable/Anon Key + User Session (RLS-enforced) | Fallback `profiles` read in `fetchProfile()` on non-2xx or network error, and RLS-guarded `active_role` update in `executeRoleSwitch()` strictly inside `catch` when FastAPI is unreachable |
| **Browser -> VietQR Image Service (`img.vietqr.io`)** | HTTPS `GET` (image via `<img>`) | Public query URL built by backend | Renders transfer QR PNG in live modes (`sepay` / `vietqr`) from `qr_image_url` returned by FastAPI; inline SVG in `sandbox` |
| **Next.js Server -> Supabase** | HTTPS (`@supabase/ssr`) | Publishable/Anon Key + HTTP Cookies | Server-side PKCE `exchangeCodeForSession`, middleware `getUser()` (unauthenticated `/account/*` & `/admin/*` redirects), and `profiles.is_admin` lookup on `/sign-in` and `/register` |
| **FastAPI -> Supabase (User Path)** | HTTPS (`httpx` -> `/auth/v1/user`, `/rest/v1/*`, `/rest/v1/rpc/*`, `/storage/v1/object/*`) | `apikey` (`SUPABASE_PUBLISHABLE_KEY`) + Caller `Bearer <JWT>` *(public key only for public directory, `list_public_classes`, & Guest `UC-24`)* | Token verification, RLS-protected table queries/mutations, `SECURITY INVOKER`/`DEFINER` RPCs, and `tutor-credentials` upload/copy/sign |
| **FastAPI -> Supabase (`service_role` Path)** | HTTPS (`httpx` -> `/auth/v1/admin/*`, `/rest/v1/*`, `/rest/v1/rpc/*`, `/storage/v1/object/sign/insurance-evidence/*`) | `SUPABASE_SERVICE_ROLE_KEY` | Payment sessions & inbound webhook reconciliation, deadline/direct-booking expiry sweeps, `user_notifications` / `email_notifications` outbox & `resolve_confirmed_account_email` lookup, post-auth 120 s `insurance-evidence` signed URLs, post-reservation `tutor_ai_cv_generations` finalization, `auth.py` `is_tutor` flag self-heal, post-action notification participant lookup, and `messages.py` non-public counterpart/request metadata fallback |
| **Payment Gateway / Cron -> FastAPI** | HTTPS `POST` JSON | `PAYMENT_WEBHOOK_SECRET` (`Apikey`/`Bearer`/`sha256=`) or `X-Cron-Secret` | SePay inbound transfer webhook callbacks; scheduled deadline sweeps & `X5` outbox dispatch |
| **FastAPI -> External APIs** | HTTPS REST / SMTP | `GEMINI_API_KEY`, `SEPAY_API_TOKEN`, `RESEND_API_KEY`, `SMTP_USER`/`PASSWORD` | Google Gemini `generateContent` (`UC-24` AI Search Assistant + `UC-25` AI Tutor CV with `GEMINI_CV_FALLBACK_MODEL`), SePay transfer lookup API (outside `sandbox`), and Resend/SMTP multipart HTML+plain-text `X5` emails (`24` dual-channel email templates out of `28` total notification templates; `4` `in_app_only` Bell alerts; `EMAIL_PROVIDER=disabled` by default in `.env.example`, configurable for live `smtp`/`resend` on staging) |

#### 2.6.2. Architecture Connection Diagram

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

```mermaid
flowchart LR
    Browser["User Browser (Next.js 15 Client)"]
    NextServer["Next.js Server (Middleware & /auth/callback)"]
    FastAPI["FastAPI Backend (17 Routers, 95 Endpoints, src/backend/main.py)"]

    SupaAuth["Supabase Auth (GoTrue / PKCE / OTP)"]
    SupaDB["Supabase PostgreSQL (33 Tables, 5 Views, 29 Migrations, X2 RLS)"]
    SupaStorage["Supabase Storage (avatars, tutor-credentials, insurance-evidence — 10 MB)"]

    Gemini["Google Gemini API (UC-24 & UC-25 + GEMINI_CV_FALLBACK_MODEL)"]
    VietQR["VietQR Image Service (img.vietqr.io)"]
    SePay["SePay Payment Gateway (Transfer Lookup & Webhooks)"]
    EmailExt["Transactional Email / SMTP & Resend (X5 — 24 Email + 4 Bell-Only Templates)"]
    Scheduler["External Cron Scheduler"]

    Browser -->|"HTTPS REST (Bearer JWT; public for discovery & Guest UC-24)"| FastAPI
    Browser -->|"Auth SDK (Sign-up, OTP, OAuth)"| SupaAuth
    Browser -->|"Direct Upload (avatars & insurance-evidence)"| SupaStorage
    Browser -.->|"Fallback: profiles read & offline active_role switch"| SupaDB
    Browser -->|"HTTPS GET QR image (live modes)"| VietQR
    Browser -->|"Page & OAuth Callback Requests"| NextServer

    NextServer -->|"PKCE Exchange & getUser()"| SupaAuth
    NextServer -->|"Read profiles.is_admin (/sign-in, /register)"| SupaDB

    FastAPI -->|"User-JWT / Auth Admin lookup"| SupaAuth
    FastAPI -->|"User-JWT & Isolated service_role: PostgREST / RPC"| SupaDB
    FastAPI -->|"User-JWT (tutor-credentials) & service_role (sign insurance-evidence)"| SupaStorage

    FastAPI -->|"HTTPS REST (x-goog-api-key; GEMINI_CV_FALLBACK_MODEL)"| Gemini
    FastAPI -.->|"HTTPS REST (SePay transfer lookup; default sandbox)"| SePay
    FastAPI -.->|"HTTPS REST / SMTP (X5 24 Email Templates / DISABLE_BACKGROUND_SWEEP)"| EmailExt
    SePay -.->|"HTTPS POST Webhook (HMAC / Apikey)"| FastAPI
    Scheduler -.->|"HTTPS POST (X-Cron-Secret)"| FastAPI
```

### 2.7. Current Scope Limits and Unverified Environments

> **Author:** Nguyễn Trần Trọng Nhân | **Reviewer:** Nguyễn Hồ Quang Hiển | **Editor:** Nguyễn Trần Trọng Nhân

1. Full PA5 domain scope (`UC-01`–`UC-26`) is delivered across `17` FastAPI routers (`95` HTTP endpoints), `24` service modules, `12` schema modules, `29` SQL migrations, and `9` numbered Spec Kits (`001`–`009`), including `UC-20` (`FloatingChatDock`, `/messages`, and `#27` Chat Inbox Preferences with `NFR-11` Admin exclusion), `UC-23` (Verified Ratings, Featured Tutor ordering, and `#29` Vietnamese role-prefix masking), Private Direct Tutor Registration (`#24`), withdrawn-application reapply (`#25`), server-side paginated `list_public_classes` (`#26`), and flexible `UC-10` self-profile & multi-entry teaching experience (`#28`).
2. Transactional business notifications (`X5`) span **28 unique templates** (`24` dual-channel `In-App Bell` via `user_notifications` + multipart HTML/plain-text `X5` Email via `smtp` or `resend`, plus `4` `in_app_only` `UC-20`/`UC-23` Bell alerts). `EMAIL_PROVIDER` defaults to `disabled` in [src/backend/.env.example](../../../src/backend/.env.example) for local runs and is configurable for live `smtp` (or `resend`) delivery on staging; `DISABLE_BACKGROUND_SWEEP=true` disables the 60 s in-process loop on serverless hosts, sending time-sensitive emails inline (broadcasts capped at `10` immediate sends) while draining pending rows via `POST /api/internal/jobs/notifications-dispatch`.
3. All **29 SQL migrations** (`#1`–`#29`) and **95 endpoints** are verified locally across **18 PGlite suites (`56` `test()` calls)** and **24 backend `unittest` files** (`src/backend/tests/test_*.py`); remote hosted Supabase schema parity across the 29-migration chain and live cloud provider execution (SePay webhooks, Gemini API keys/quotas, transactional SMTP/Resend delivery, and scheduled external cron execution) are verified via operational staging checks rather than static repository inspection.

---

## 3. Cloud and Third-Party Services Inventory (`B3`)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

> **Audit Rule:** Services actively wired in the PA5 codebase and migrations are marked **Active in Code** (or **Deployed — Staging** where hosted staging infrastructure is live). Flag-gated adapters running in sandbox/disabled mode or reserved non-active providers are marked transparently so Sections B, C, and D remain 100% consistent.

### 3.1. Summary Inventory
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| # | Cloud / Third-Party Service | Category | Status in Finalized PA5 Codebase | Primary Purpose | Primary Code / Config Evidence |
| :-: | :--- | :--- | :---: | :--- | :--- |
| **1** | **Supabase Auth** *(GoTrue, PKCE, Email OTP)* | Identity & Authentication | **Active in Code** | Email/password sign-up, 6-digit OTP verification, sign-in, PKCE password recovery, Vietnamese GoTrue error mapping, SSR route guards (`profiles.is_admin` queried only on `/sign-in` & `/register`), and Bearer JWT validation | `src/frontend/src/context/AuthContext.tsx`, `src/frontend/src/components/auth/AuthShell.tsx`, `src/frontend/src/lib/authErrors.ts`, `src/frontend/src/middleware.ts`, `src/backend/dependencies/auth.py` |
| **2** | **Supabase PostgreSQL & PostgREST** | Managed Database & Data API | **Active in Code** *(29 SQL migrations; 18 PGlite suites)* | Hosts **33 RLS-protected base tables** (`100%` RLS enabled), **5 `public` views** (`4` `security_barrier = true` + `1` `security_invoker = true` `class_message_inbox`), fail-closed `X2` RLS policies (`NFR-11` & single-tutor direct-booking privacy), and atomic `SECURITY DEFINER`/`INVOKER` RPCs across Auth, Tutor, Tuition (`list_public_classes`), Managing/Insurance, Dual-Channel Notifications, and `UC-20`/`UC-23` | `src/supabase/migrations/` (`#1`–`#29`), `src/supabase/migrations/README.md`, [x1_shared_database_schema.md](x1_shared_database_schema.md), [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md) |
| **3** | **Supabase Storage** *(3 Buckets: `avatars`, `tutor-credentials`, `insurance-evidence`)* | Object Storage | **Active in Code** *(all 3 buckets wired, 10 MB server limits)* | Public `avatars` bucket for cropped profile photos; private `tutor-credentials` and `insurance-evidence` buckets with 120 s signed-URL access and orphan-only delete guards | Migrations `#2`, `#3`, `#4`, `#6`, `#7`, `#8`, `#9`, `#10`; `accountMutation.ts`, `tutor_credentials.py`, `PrivateEvidenceUploader.tsx`, `privileged_supabase.py` |
| **4** | **Google OAuth 2.0** *(via Supabase Auth Provider)* | External Identity Provider | **Active in Code** *(connected via Supabase Dashboard)* | One-click Google sign-in via server-side PKCE exchange and automatic `full_name`/`picture` sync into `public.profiles` | `src/frontend/src/components/ui/GoogleButton.tsx`, `src/frontend/src/app/auth/callback/route.ts`, `src/frontend/src/context/AuthContext.tsx` |
| **5** | **Supabase Built-in Auth Mailer** *(3 Synced Auth Email Templates)* | Auth Email Delivery | **Active via Supabase Auth** | Delivers **3 externally configured Supabase Dashboard templates** (`Confirm signup` 6-digit OTP `{{ .Token }}`, `Reset password` PKCE recovery, and `Change email address`) styled to match `X5`'s minimalist Vietnamese card (`#f6f9fc`/`#ffffff`; authentication flows only) | `src/frontend/src/context/AuthContext.tsx`, `src/supabase/config.toml` |
| **6** | **Vercel Cloud Hosting** *(`tutorbridge-web` & `tutorbridge-api`)* | Cloud Hosting (Staging) | **Deployed — Staging** *(supersedes Cloudflare Pages / Railway)* | Hosts the Next.js 15.5 frontend (`https://tutorbridge-web-chi.vercel.app`, root `src/frontend`, `37` pages + `/auth/callback` + `/icon.svg`) and FastAPI backend (`https://tutorbridge-api-lake.vercel.app`, root `src/backend`, `17` routers / `95` endpoints / `89` OpenAPI paths, `APP_ENV=staging`) from one monorepo with TLS 1.3 | `src/frontend/next.config.mjs`, `src/backend/main.py`, [architecture_deployment.md](architecture_deployment.md) |
| **7** | **Google Gemini API** *(`generativelanguage.googleapis.com`)* | External AI Service | **Active in Code** *(requires `GEMINI_API_KEY` on hosted env)* | Server-only LLM REST inference via `httpx` for **`UC-25` AI Tutor CV** (`GEMINI_MODEL` with automatic fallback to `GEMINI_CV_FALLBACK_MODEL=gemini-3.5-flash-lite`) and **`UC-24` AI Tutor Search Assistant** (`GEMINI_CHAT_MODEL`) with pre-Gemini PII filtering | `src/backend/routers/tutor_cv.py`, `src/backend/services/gemini_cv.py`, `src/backend/routers/ai_assistant.py`, `src/backend/services/ai_assistant.py`, `src/backend/services/ai_guardrails.py` |
| **8** | **SePay Payment Gateway & VietQR Image Format** | Payment Reconciliation & QR | **Active in Code** *(Default `PAYMENT_PROVIDER_MODE=sandbox`)* | VietQR builds transfer QR image URLs (`img.vietqr.io`; inline SVG + `/sandbox-simulate` in sandbox); SePay performs incoming-transfer lookup and inbound webhook reconciliation (`POST /api/webhooks/payments/{provider}`). Outgoing refunds/deposits remain manual Admin transfers. | `src/backend/routers/payments.py`, `src/backend/services/payment_provider.py`, `src/frontend/src/components/transactions/VietQrPaymentView.tsx` |
| **9** | **Transactional Email / SMTP Service (`X5`)** | External Messaging (`X5`) | **Active in Code — Live-Ready Dual-Channel (`smtp` \| `resend`)** | Dual-channel notification engine across **28 named templates** (`24` dual-channel In-App Bell `user_notifications` + Email Outbox `email_notifications`, plus `4` `in_app_only=True` for `UC-20` messaging & `UC-23` reviews); multipart `text/plain` + minimalist left-aligned HTML (`#f6f9fc`/`#ffffff`), strict TLS (`SMTP+STARTTLS` `587` / `SMTP_SSL` `465` or Resend HTTPS), and `DISABLE_BACKGROUND_SWEEP=true` serverless inline delivery + two-phase broadcast cap `10` (concurrency `5`) | `src/backend/services/notifications.py`, `src/backend/services/class_match_notifications.py`, `src/backend/routers/notifications.py`, `src/backend/routers/internal_jobs.py`, `src/backend/.env.example` |
| **10** | **External Cron Scheduler** | Operational Automation | **Code Ready — Overflow & Sweep Endpoint** | Triggers periodic `POST /api/internal/jobs/deadline-sweep` and `POST /api/internal/jobs/notifications-dispatch` (draining `X5` broadcast overflow/retries) authenticated via `X-Cron-Secret` (`hmac.compare_digest`, failing closed with HTTP `503` on `APP_ENV in {"staging","production"}` or `VERCEL_ENV in {"preview","production"}`) | `src/backend/routers/internal_jobs.py`, `src/backend/services/deadline_sweep.py` |
| **11** | **Cloudflare R2** | Object Storage (Future Option) | **Not Used** | Reserved only as a non-default check-constraint enum value (`storage_provider = 'cloudflare_r2'`) on `tutor_credentials`; zero R2 SDK or credentials exist | `src/supabase/migrations/20261126090000_create_tutor_foundation.sql` |
| **12** | **External Font / Static Asset CDNs** | Static Delivery | **Not Used** | `Inter` is self-hosted locally via `next/font/google` compilation (offline prototypes retain `Bridge Sans` in `src/frontend/public/fonts/`) with zero runtime external font CDN requests | `src/frontend/src/app/layout.tsx`, `src/frontend/src/app/globals.css` |

### 3.2. Verified Runtime System-to-Cloud Data Flow
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

The diagram below shows all cloud and third-party integration paths wired in the finalized PA5 codebase, distinguishing core browser/app/database runtime connections (solid) from env-configured external adapters and operational cron triggers (dashed):

```mermaid
flowchart LR
    Browser["User Browser<br/>(Chrome / Edge / Safari / Firefox — Next.js 15 Client)"]
    NextServer["Vercel Web Node: tutorbridge-web<br/>(Next.js 15.5.29 SSR, Middleware, /auth/callback & /icon.svg)"]
    FastAPI["Vercel API Node: tutorbridge-api<br/>(FastAPI Backend — 17 Routers, 95 Endpoints / 89 Paths)"]

    SupaAuth["Supabase Auth<br/>(/auth/v1/* & 3 Synced Auth Email Templates)"]
    SupaDB["Supabase PostgreSQL & PostgREST<br/>(33 Tables, 5 Views, 29 Migrations, X2 RLS)"]
    SupaStorage["Supabase Storage<br/>(avatars Public 10 MB; tutor-credentials & insurance-evidence Private 10 MB)"]

    GoogleOAuth["Google OAuth 2.0<br/>(Identity Provider)"]
    Gemini["Google Gemini API<br/>(UC-24 AI Chatbot & UC-25 Tutor CV + Fallback)"]
    SePay["SePay & VietQR<br/>(Incoming QR & Webhook — Default Sandbox)"]
    EmailX5["Transactional Email / SMTP (X5)<br/>(24 Dual-Channel + 4 In-App; SMTP+STARTTLS / Resend)"]
    Cron["External Cron Scheduler<br/>(X-Cron-Secret — Fail-Closed 503 Guard)"]

    Browser -->|"HTTPS: Page Navigation & OAuth Return"| NextServer
    Browser -->|"HTTPS: signUp, verifyOtp, signIn, resetPassword, OAuth"| SupaAuth
    Browser -->|"HTTPS: REST JSON & Multipart (Bearer JWT / Public)"| FastAPI
    Browser -->|"HTTPS: Direct Uploads (avatars & insurance-evidence)"| SupaStorage
    Browser -.->|"HTTPS: Fallback profiles read & offline role switch"| SupaDB
    Browser -.->|"HTTPS GET QR image (live modes)"| SePay

    NextServer -->|"exchangeCodeForSession(code) & getUser()"| SupaAuth
    NextServer -->|"Read profiles.is_admin (/sign-in & /register SSR Guard)"| SupaDB

    FastAPI -->|"httpx: User-JWT verify & Auth Admin lookup"| SupaAuth
    FastAPI -->|"httpx: PostgREST & RPC (User-JWT + 12-module service_role)"| SupaDB
    FastAPI -->|"httpx: tutor-credentials (User-JWT) & 120s insurance-evidence sign"| SupaStorage

    SupaAuth <-->|"OAuth 2.0 Consent & PKCE Callback"| GoogleOAuth
    FastAPI -->|"HTTPS REST: x-goog-api-key (UC-24 & UC-25 + Fallback)"| Gemini
    FastAPI -.->|"HTTPS REST: SePay Transfer Lookup (Sandbox Default)"| SePay
    SePay -.->|"HTTPS POST /api/webhooks/payments/{provider}"| FastAPI
    FastAPI -.->|"HTTPS REST (Resend) / SMTP+STARTTLS (Strict TLS; Inline + Outbox)"| EmailX5
    Cron -.->|"HTTPS POST /api/internal/jobs/* (X-Cron-Secret)"| FastAPI
```

### 3.3. Detailed Breakdown of Active Cloud Services
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

#### 3.3.1. Supabase Auth (GoTrue / PKCE / Email OTP)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

- **Status:** Active in Code.
- **Purpose:** Manages canonical identities (`auth.users`) for email/password sign-up, 6-digit email OTP verification, password sign-in, Google OAuth, PKCE password recovery, resilient sign-out, unified `AuthShell.tsx` (`/icon.svg`) & strict-precedence Vietnamese GoTrue error mapping (`lib/authErrors.ts`), Next.js SSR route guards, and Bearer JWT verification (`email_confirmed_at` enforcement) on protected FastAPI routes.
- **Data Flow:** Browser (`AuthContext.tsx`) calls GoTrue directly for interactive auth; `/auth/callback/route.ts` performs server-side PKCE `exchangeCodeForSession(code)`; `middleware.ts` calls `getUser()` on matched requests and queries `profiles.is_admin` **only** on `/sign-in` and `/register` (redirecting unauthenticated guests `307 -> /sign-in?next=...` on `/account/*` and `307 -> /` on `/admin/*`, while allowing signed-in non-admin accounts on `/admin/*` to enter the page shell so `PrivateArea` renders `"Bạn không có quyền truy cập trang này"` with `0` Admin API calls); FastAPI `dependencies/auth.py` validates Bearer JWTs via `GET /auth/v1/user`.
- **Configuration & Code Locations:** `src/frontend/.env.example`, `src/backend/.env.example`, `src/supabase/config.toml`, `src/frontend/src/lib/supabase*.ts`, `src/frontend/src/lib/authErrors.ts`, `src/frontend/src/components/auth/AuthShell.tsx`, `src/frontend/src/middleware.ts`, `src/frontend/src/app/auth/callback/route.ts`, `src/backend/dependencies/auth.py`.

#### 3.3.2. Supabase PostgreSQL & PostgREST Data API
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

- **Status:** Active in Code (**29 ordered SQL migrations** verified across **18 PGlite suites** / `56` Node test nodes / `52` leaf checks).
- **Purpose:** Single relational source of truth across all domains (**33 RLS-protected base tables** with `100%` RLS enabled, **5 `public` views**, fail-closed `X2` RLS policies, and atomic RPCs) anchored on `public.profiles(id)`: Auth (`1` table, `1` security-barrier view: `public_tutor_identities`), Tutor (`7` tables including `tutor_suspension_referrals`, `1` security-barrier view: `public_tutors`, plus Migration `#28` two-tier flexible profile & multi-experience), Tuition (`5` tables plus Migration `#26` `SECURITY INVOKER` `list_public_classes` pagination RPC), Managing & 30-Day Insurance (`13` tables including `ticket_supplements`, `1` security-barrier view: `tutor_schedule_overview`), Shared Notifications (`2` tables: `email_notifications` & `user_notifications`), and Messaging & Ratings (`5` tables: `class_conversations`, `class_messages`, `class_chat_preferences`, `class_chat_hidden_messages`, `tutor_reviews`, plus `2` views: security-barrier `public_tutor_reviews` with Migration `#29` Vietnamese role-prefix masking and `security_invoker = true` `class_message_inbox` from Migration `#27`).
- **Data Flow:** FastAPI accesses PostgREST and RPCs strictly over HTTPS (`httpx.AsyncClient`), forwarding caller Bearer JWTs by default (`supabase_client.py`, `supabase_proxy.py`, `tutor_profiles.py`) and restricting `SUPABASE_SERVICE_ROLE_KEY` exclusively to `privileged_supabase.py` (invoked across `12` audited backend modules). Next.js `middleware.ts` reads `profiles.is_admin` strictly on `/sign-in` and `/register`, and `AuthContext` retains read/role fallback paths for backend outages.
- **Configuration & Code Locations:** `src/supabase/migrations/` (`#1`–`#29`), `src/supabase/migrations/README.md`, [x1_shared_database_schema.md](x1_shared_database_schema.md), [x2_rls_access_control_audit.md](x2_rls_access_control_audit.md).

#### 3.3.3. Supabase Storage (3 Active Buckets)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

- **Status:** Active in Code across all three buckets with server-enforced 10 MB limits and strict MIME allowlists.

| Bucket ID | Visibility | Server File Limit | Allowed MIME Types | Runtime Access Pattern (Finalized PA5) |
| :--- | :---: | :---: | :--- | :--- |
| `avatars` | **Public** | **10 MB** (Migration `#8`) | `image/png`, `image/jpeg` | Direct Browser upload (`accountMutation.ts`) with owner-only RLS and orphan cleanup on definitive `400`/`403`/`422` rejections. |
| `tutor-credentials` | **Private (`public = false`)** | **10 MB** | `application/pdf`, `image/png`, `image/jpeg` | Proxied via FastAPI (`POST /api/tutors/credentials/upload`) with magic-byte sniffing, SHA-256 checksum, rate limiting, `BEFORE INSERT` storage trigger verification, 120 s User-JWT signed URLs, and unreferenced-only `DELETE`. |
| `insurance-evidence` | **Private (`public = false`)** | **10 MB** | `application/pdf`, `image/png`, `image/jpeg` | Direct Browser upload (`PrivateEvidenceUploader.tsx`) under user-scoped RLS; 120 s signed URLs issued via `privileged_supabase.py` strictly after User-JWT ownership/admin authorization; unreferenced-only `DELETE`. |

#### 3.3.4. Google OAuth 2.0 (via Supabase Auth Provider)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

- **Status:** Active in Code (configured in Supabase Project Dashboard for local and Vercel staging origins).
- **Purpose:** One-click Google authentication and automatic `display_name` / `avatar_url` hydration via `provision_account_profile()` on initial sign-in.
- **Data Flow:** `GoogleButton` -> Supabase `signInWithOAuth` -> Google Consent -> Supabase `/auth/v1/callback` -> Next.js `/auth/callback?code=...` -> server-side `exchangeCodeForSession(code)` -> validated relative redirect.

#### 3.3.5. Supabase Built-in Auth Mailer (3 Synchronized Auth Email Templates)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

- **Status:** Active via Supabase Auth (configured externally on the Supabase Cloud Dashboard).
- **Purpose:** Delivers **3 synchronized authentication email templates** — **`Confirm signup`** (6-digit OTP `{{ .Token }}`), **`Reset password`** (PKCE password recovery link), and **`Change email address`** — strictly for GoTrue authentication flows (`signUp`, `resend`, `resetPasswordForEmail`, email updates). All three Dashboard templates are styled to match `X5`'s minimalist left-aligned Vietnamese HTML card (`#f6f9fc` outer canvas, `#ffffff` card), while business workflow alerts remain architecturally separated in `X5`.

#### 3.3.6. Vercel Cloud Hosting (Staging) & Google Gemini API (`UC-24` & `UC-25`)
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

- **Vercel Cloud Hosting (Staging):** Hosts two independent Vercel Hobby projects from the monorepo: `tutorbridge-web` (`https://tutorbridge-web-chi.vercel.app`, `src/frontend`, `37` App Router pages + `/auth/callback` + static `/icon.svg`) and `tutorbridge-api` (`https://tutorbridge-api-lake.vercel.app`, `src/backend`, `17` routers / `95` endpoints / `89` OpenAPI paths, `APP_ENV=staging`), providing managed HTTPS (TLS 1.3) and CORS-restricted browser-to-API communication.
- **Google Gemini API (`UC-24` & `UC-25`):** Accessed strictly server-side from FastAPI over `httpx` REST (`https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with `x-goog-api-key`). `UC-25` (`services/gemini_cv.py`, primary `GEMINI_MODEL` with automatic fallback to `GEMINI_CV_FALLBACK_MODEL=gemini-3.5-flash-lite`) curates PII-stripped excerpts from approved tutor profiles under an atomic 3-success quota (`reserve_tutor_cv_generation`); `UC-24` (`services/ai_assistant.py`, `services/ai_guardrails.py`, `GEMINI_CHAT_MODEL`) provides read-only public tutor discovery and policy answers while blocking sensitive personal identifiers prior to calling Gemini.

### 3.4. Flag-Gated Adapters, Operational Dependencies, and Non-Active Services
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

| Service | Status | Current Implementation & Operational Boundary |
| :--- | :---: | :--- |
| **SePay Payment Gateway & VietQR** | **Active in Code (Default Sandbox)** | `routers/payments.py` (`4` endpoints including `POST /api/payments/sessions/{session_id}/sandbox-simulate`) and `services/payment_provider.py` implement transfer QR URL generation, SePay lookup reconciliation, and `POST /api/webhooks/payments/{provider}` with `Apikey`/`Bearer`/HMAC-SHA256 verification. Staging runs `PAYMENT_PROVIDER_MODE=sandbox` (inline SVG QR); outgoing refunds/deposit returns remain manual Admin transfers. |
| **Transactional Email / SMTP (`X5`)** | **Active in Code — Live-Ready Dual-Channel (`smtp` \| `resend`)** | `services/notifications.py`, `services/class_match_notifications.py`, `routers/notifications.py` (`3` endpoints), and `POST /api/internal/jobs/notifications-dispatch` power **28 named templates**: **24 dual-channel templates** persisting both Header In-App Bell rows (`public.user_notifications`) and deduplicated Email Outbox rows (`public.email_notifications`) plus **4 `in_app_only=True` templates** for `UC-20` direct messaging & `UC-23` tutor reviews. Supports `EMAIL_PROVIDER` = `smtp` (`SMTP+STARTTLS` port `587` / `SMTP_SSL` port `465` with strict TLS verification), `resend` (HTTPS REST), or `disabled` (local default), sending multipart `text/plain` + minimalist left-aligned `text/html` (`#f6f9fc`/`#ffffff`). On Vercel serverless (`DISABLE_BACKGROUND_SWEEP=true`), single-recipient alerts deliver inline immediately while two-phase `notify_matching_tutors` persists 100% of rows first and sends up to `10` confirmed emails inline (concurrency `5`). |
| **External Cron Scheduler** | **Code Ready — Overflow & Sweep Endpoint** | `/api/internal/jobs/deadline-sweep` and `/api/internal/jobs/notifications-dispatch` enforce `X-Cron-Secret` via `hmac.compare_digest` — failing closed with HTTP `503` whenever `APP_ENV in {"staging", "production"}` or `VERCEL_ENV in {"preview", "production"}` uses an empty, default, or placeholder secret — to execute deadline sweeps and drain `X5` broadcast overflow/retries beyond the inline serverless cap. |
| **Cloudflare R2** | **Not Used** | Reserved solely as an unused `tutor_credentials.storage_provider` enum value (`'cloudflare_r2'`); Supabase Storage hosts all files in PA5. |

### 3.5. Environment Variables and Configuration Map
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

Frontend and backend environment templates contain zero committed secrets and separate public client variables from server-only credentials:

| Template File | Variable Group | Exposure | Active Usage & Purpose |
| :--- | :--- | :---: | :--- |
| `src/frontend/.env.example` | `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Browser & SSR) | Configures FastAPI origin and RLS-governed Supabase client/SSR connections. |
| `src/backend/.env.example` | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Configures `app.state.supabase` User-JWT client and the strictly isolated `privileged_supabase.py` server-only boundary (`12` backend modules). |
| `src/backend/.env.example` | `FRONTEND_ORIGIN`, `APP_ENV`, `CRON_SECRET` *(plus Vercel runtime `VERCEL_ENV`)* | Server-only | Configures fail-fast CORS allowlist, environment guards (`sandbox` blocked in `production`), and fail-closed `503` `X-Cron-Secret` enforcement when `APP_ENV in {"staging","production"}` or `VERCEL_ENV in {"preview","production"}`. |
| `src/backend/.env.example` | `PAYMENT_PROVIDER_MODE`, `PAYMENT_WEBHOOK_SECRET`, `SEPAY_API_BASE_URL`, `SEPAY_API_TOKEN`, `VIETQR_API_BASE_URL`, `VIETQR_BANK_BIN`, `VIETQR_ACCOUNT_NO`, `VIETQR_ACCOUNT_NAME` | Server-only | Configures sandbox/SePay/VietQR mode, webhook signature validation, transfer lookup, and QR image parameters. |
| `src/backend/.env.example` | `EMAIL_PROVIDER`, `EMAIL_FROM`, `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `DISABLE_BACKGROUND_SWEEP` | Server-only | Configures live-ready PA5 `X5` email delivery (`smtp` \| `resend` \| `disabled`), strict TLS SMTP/Resend credentials, and serverless inline delivery (`DISABLE_BACKGROUND_SWEEP=true` on Vercel with broadcast inline cap `10`). |
| `src/backend/.env.example` | `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_CV_FALLBACK_MODEL`, `GEMINI_CHAT_MODEL` | Server-only | Configures server-side Gemini REST inference for `UC-25` AI Tutor CV (`gemini-3.6-flash` with fallback `gemini-3.5-flash-lite`) and `UC-24` AI Search Assistant (`gemini-3.5-flash-lite`). |

### 3.6. Architectural & Security Findings Verified from Code
> **Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Nguyễn Hồ Quang Hiển

1. **Least-Privilege User-JWT APIs & Isolated `service_role` Boundary:** All ordinary user and Admin CRUD endpoints forward the caller's Bearer JWT + publishable/anon key so PostgreSQL `X2` RLS enforces ownership and Dual-Role isolation. `SUPABASE_SERVICE_ROLE_KEY` is declared in `src/backend/.env.example` and isolated exclusively inside [privileged_supabase.py](../../../src/backend/services/privileged_supabase.py) across `12` audited backend modules for webhooks, cron workers, dual-channel notification recipient/Auth Admin lookups & two-phase broadcasts, post-auth 120 s `insurance-evidence` signed URLs, verified-tutor profile flag self-healing (`profiles.is_tutor`), and post-reservation AI CV finalization.
2. **Unified Backend Write Path & Race-Safe Avatar Cleanup:** Account profile and role writes flow through FastAPI (`accountMutation.ts`) with `A -> B` session-switch and generation guards, cleaning up uploaded avatars only on definitive server rejections (`400`/`403`/`422`).
3. **Hardened Multi-Origin CORS & Automated Full-Stack Verification:** `parse_allowed_origins` in [main.py](../../../src/backend/main.py) enforces strict origin validation (`GET`, `PATCH`, `POST`, `DELETE`, `OPTIONS`) and fails fast on wildcards or malformed URLs, backed by **534 unit, component, and script tests plus 18 PGlite database/RLS suites (56 Node test nodes / 52 leaf checks) across 78 automated test files**: **`24` backend `unittest` files (`200` tests)** under `src/backend/tests/`, **`18` PGlite database/RLS suites (`56` Node test nodes / `52` leaf checks)** replaying all `29` migrations under `src/supabase/tests/`, and **`36` frontend/script test files (`334` tests**: `28` Vitest files/`280` tests + `5` `src/lib` `.test.mts`/`32` tests + `3` `scripts/*.test.mjs`/`22` tests).
4. **Private Storage Isolation & Pre-Gemini PII Guardrails:** `tutor-credentials` and `insurance-evidence` enforce `public = false`, 10 MB server limits, MIME/magic-byte validation, 120 s signed URLs, and unreferenced-only `DELETE`. Both `UC-24` (`ai_guardrails.py`) and `UC-25` (`gemini_cv.py`) strip or block private PII before calling Google Gemini API.
5. **Fail-Closed SSR Guards & Zero External Font CDN Dependency:** `middleware.ts` ignores demo cookies whenever Supabase is configured, queries `profiles.is_admin` strictly on `/sign-in` and `/register`, and redirects only unauthenticated guests on `/admin/*` (`307 -> /`) so signed-in non-admins reach `PrivateArea` (`"Bạn không có quyền truy cập trang này"`) with `0` Admin API calls; `Inter` typography is self-hosted via `next/font/google` compilation (offline HTML prototypes retain `src/frontend/public/fonts/`).

---

## 4. C4 Model Level 1 — System Context Diagram & Explanation (`B4`)

> **Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

> **Scope:** System Context (C4 Model Level 1) for **TutorBridge**, covering all PA1–PA5 domains: Public Landing, Authentication & Dual-Role Switching (`UC-01`–`UC-06`, `UC-26` / `HOME-01`), Tutor Onboarding, Verification, Suspension & Teaching Schedule (`UC-07`–`UC-11`, `UC-09.2`), Tuition Requests, Class Board, Non-Rate Tutor Discovery, Admin Candidate Selection & Private Direct Tutor Registration (`UC-12`–`UC-16`), Schedule Reporting, Brokerage Fees, 30-Day Insurance, Dispute Arbitration, Direct In-App Messaging & Verified Ratings (`UC-17a`–`UC-23`, `NFR-11`), and AI Tools (`UC-24` AI Search Assistant & `UC-25` AI Tutor CV).
>
> **Audit & Connector Rule:** Reflects the PA5 codebase (`31` base tables, `4` security-barrier views, `24` SQL migrations, `3` Storage buckets). Solid connectors indicate active runtime/code-wired paths; dashed connectors indicate sandbox/disabled provider adapters or unscheduled cron paths awaiting live operational activation.

### 4.1. System Overview & Context Boundary

**TutorBridge** is a web-based tutoring marketplace and class-management platform connecting Parents/Students (**Learners**) with verified **Tutors**, overseen by **Platform Administrators**. Responsibilities are structured across clear domain boundaries:

- **Public Landing, Authentication & Shared Shell (`UC-01`–`UC-06`, `UC-26`):** Registration with 6-digit email OTP, password & Google OAuth sign-in, password recovery, account settings & 10 MB avatar cropping (`1:1` account avatar & `3:4` tutor card portrait), Dual-Role switching (`Learner Mode <-> Tutor Mode`, routing manual header switches to `/` while preserving cross-mode In-App Notification Bell deep links and hiding **Hồ sơ gia sư** in Learner Mode), and a full-width role-tailored homepage (`HomeMarketplace`: tutor search and featured portraits for Guests/Learners, class cards and in-place search for Tutors, and Admin banner-only homepage staying at `/` without public fetches).
- **Tutor Onboarding, Verification, Suspension & Schedule (`UC-07`–`UC-11`, `UC-09.2`):** 5-step tutor applications with mandatory front/back CCCD and group credentials, verification tracking, Admin credential audit, Admin tutor suspension/reinstatement & `UC-22` referral intake, two-tier teaching profile management, public verified tutor directory (`/tutors`, `/tutors/[id]`), and read-only UTC+7 teaching calendar (`/tutors/schedule`).
- **Tuition Requests, Class Board & Admin Candidate Selection (`UC-12`–`UC-16`):** Non-rate verified tutor search extensions, 3-step Learner tuition requests (`VND/session`, uniform `session_minutes`, fixed/flexible schedules), public Class Board & verified non-suspended Tutor applications (`/classes`, `/applications`), Learner read-only queue tracking, and **Administrator-operated primary candidate selection** (`/admin?view=selections`).
- **Schedule Reporting, Fees, 30-Day Insurance, Disputes, Messaging, Ratings & AI Tools (`UC-17a`–`UC-25`):** Post-contact-release schedule reporting (`/bookings/*`), launch-period `30%` prepaid / `35%` postpaid + `100,000 VND` commitment deposit settlement via SePay/VietQR, 30-day insurance claims, support tickets, Admin arbitration, severe-violation suspension referrals (`22-A8` -> `UC-09.2`), manual refund/deposit disbursements (`/transactions/*`, `/support/*`, `/admin/disputes/*`), **`UC-20` Direct In-App Messaging** (`FloatingChatDock` bottom-right unified dock + `/messages` fallback with strict `NFR-11` Admin exclusion), **`UC-23` Verified Ratings & Featured Tutor** (`/bookings/[engagementId]/review`, Google Maps `/tutors/[id]` breakdown below **Đăng ký học với gia sư này**, and `>= 4.00` star Featured ordering), **`UC-24` AI Tutor Search Assistant** (pinned #1 inside `FloatingChatDock` for Guest/Learner + `/api/ai/assistant`), and **`UC-25` AI Tutor CV Image Generator** (`/tutor/ai-cv`).

At **C4 Level 1 (System Context)**, the **TutorBridge system boundary** encompasses the Next.js 15 web application (`tutorbridge-web`), the FastAPI backend API (`tutorbridge-api`), and the project's managed **Supabase** platform (Auth, PostgreSQL/PostgREST, and Storage), matching Section C (`C4 Level 2`). Four human actor groups, an external cron trigger, and third-party identity, AI, payment, and email systems interact with TutorBridge from outside this boundary.

### 4.2. C4 Level 1 — System Context Diagram

```mermaid
%%{init: {"flowchart": {"subGraphTitleMargin": {"top": 10, "bottom": 40}}}}%%
flowchart TB
    subgraph Users["Human & Operational Actors"]
        GUEST["Visitor / Guest<br/>(Unauthenticated Browser)"]
        LEARNER["Learner (Parent / Student)<br/>(active_role = learner)"]
        TUTOR["Tutor & Tutor Applicant<br/>(Dual-Role Account: learner / tutor;<br/>Tutor Applicant = onboarding state)"]
        ADMIN["Platform Administrator<br/>(is_admin = true)"]
        CRON["External Cron Trigger<br/>(X-Cron-Secret — Not Scheduled)"]
    end

    subgraph TB["TutorBridge System Boundary"]
        SYS["TutorBridge Application<br/>(Next.js 15.5.29 on Vercel tutorbridge-web +<br/>FastAPI 17 Routers / 93 Endpoints on Vercel tutorbridge-api)<br/>Auth & Home (UC-01..06, UC-26), Tutor Verification/Suspension & Schedule (UC-07..11, UC-09.2),<br/>Tuition Requests, Class Board, Admin Selection & Direct Booking (UC-12..16),<br/>Schedule Reports, Fees, 30-Day Insurance, Disputes, Messaging & Ratings (UC-17a..23),<br/>AI Search Assistant (UC-24) & AI Tutor CV (UC-25)"]

        subgraph Supa["Supabase Managed Platform"]
            SUPA_AUTH["Supabase Auth (GoTrue) & Built-in Auth Mailer<br/>(Email/Password, 6-Digit OTP,<br/>PKCE Recovery, JWT Session Management)"]
            SUPA_DATA["Supabase PostgreSQL, PostgREST & Storage<br/>(31 Base Tables, 4 Views, 25 Migrations, X2 RLS & RPCs;<br/>3 Buckets: avatars public 10 MB, tutor-credentials &<br/>insurance-evidence private 10 MB)"]
        end
    end

    subgraph ActiveExt["External Identity & AI Providers (Active in Code)"]
        GOAUTH["Google OAuth 2.0<br/>(External Identity Provider via PKCE)"]
        GEMINI["Google Gemini API<br/>(UC-24 AI Search Assistant & UC-25 AI Tutor CV;<br/>Server-Only httpx REST, Live Key Env-Dependent)"]
    end

    subgraph ConfigPending["External Payment & Messaging Systems (Sandbox / Disabled in PA4)"]
        PAY_SEPAY["SePay Bank Reconciliation<br/>(POST /api/webhooks/payments/{provider} & Lookup;<br/>Default PAYMENT_PROVIDER_MODE=sandbox)"]
        PAY_VIETQR["VietQR Transfer QR Format<br/>(img.vietqr.io URL in Live Modes;<br/>Inline SVG QR in Sandbox)"]
        EMAIL_SVC["Transactional Email / SMTP Service (X5)<br/>(Outbox notifications.py Wired;<br/>EMAIL_PROVIDER=disabled in PA4 Runtime)"]
    end

    GUEST -->|"Browses /tutors & /classes, UC-24 AI search,<br/>registers or signs in (HTTPS)"| SYS
    LEARNER -->|"Searches tutors, UC-24 AI search, UC-14 requests,<br/>tracks UC-16 queue, files disputes (HTTPS)"| SYS
    TUTOR -->|"Submits credentials; verified Tutor: UC-10, UC-11 & UC-25,<br/>applies UC-15, reports UC-17a, settles fees & claims (HTTPS)"| SYS
    ADMIN -->|"Verifies & suspends tutors (UC-09/09.2), selects UC-16 candidates,<br/>arbitrates UC-22 disputes & confirms manual payouts (HTTPS)"| SYS
    CRON -.->|"Periodic deadline-sweep & outbox dispatch<br/>(Not yet scheduled)"| SYS

    SYS -->|"Validates JWTs, OTP, PKCE,<br/>Auth emails only (HTTPS)"| SUPA_AUTH
    SYS -->|"PostgREST/RPC + X2 RLS & Storage<br/>(Caller JWT; isolated service_role for webhooks, jobs,<br/>outbox/email lookup, AI CV finalize & 120s insurance signed URLs)"| SUPA_DATA
    SUPA_AUTH <-->|"OAuth 2.0 Consent &<br/>PKCE Callback (HTTPS)"| GOAUTH

    SYS -->|"PII-filtered UC-24 search/policy &<br/>UC-25 CV excerpt curation (HTTPS REST)"| GEMINI
    SYS -.->|"Outbound transfer lookup reconciliation<br/>(Default sandbox)"| PAY_SEPAY
    PAY_SEPAY -.->|"Inbound webhook: POST /api/webhooks/payments/{provider}<br/>(Live callback unverified)"| SYS
    SYS -.->|"QR URL/payload format for bank transfer<br/>(Inline SVG in sandbox)"| PAY_VIETQR
    SYS -.->|"Dispatches outbox alerts X5<br/>(EMAIL_PROVIDER=disabled in PA4)"| EMAIL_SVC

    classDef actor fill:#eef4ff,stroke:#2b579a,stroke-width:1.5px,color:#111;
    classDef system fill:#1f4e79,stroke:#0f2c47,stroke-width:2px,color:#fff;
    classDef managed fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#111;
    classDef activeExt fill:#e8f5e9,stroke:#2e7d32,stroke-width:1.5px,color:#111;
    classDef pendingExt fill:#fff8e1,stroke:#b26a00,stroke-width:1.5px,stroke-dasharray:5 5,color:#111;

    class GUEST,LEARNER,TUTOR,ADMIN,CRON actor;
    class SYS system;
    class SUPA_AUTH,SUPA_DATA managed;
    class GOAUTH,GEMINI activeExt;
    class PAY_SEPAY,PAY_VIETQR,EMAIL_SVC pendingExt;
```

### 4.3. Written Explanation of Actors & Ownership Boundaries

| Actor | Role & Privilege Boundary | Core Interactions with TutorBridge |
| :--- | :--- | :--- |
| **Visitor / Guest** | Unauthenticated browser user (`anon`). Cannot inspect private contact/address records, publish requests, or apply to classes. | Browses live homepage (`/`), verified tutor directory (`/tutors`, `/tutors/[id]`, non-rate `UC-12`/`UC-13`), public Class Board (`/classes`, `/classes/[id]`), consults the public **`UC-24` AI Tutor Search & Policy Assistant**, registers via Email + 6-digit OTP (`UC-01`), or signs in via Email/Password or Google OAuth 2.0 (`UC-02`). |
| **Learner (Parent / Student)** | Authenticated user (`active_role = 'learner'`). Owns only their tuition requests, private addresses, and support tickets. | Searches verified tutors & consults **`UC-24` AI Search Assistant** (pinned #1 inside bottom-right `FloatingChatDock`); posts public **`UC-14` tuition requests** or private **Direct Tutor Registrations** (`Đăng ký học với gia sư này`, 7-day tutor response window); views **`UC-16` application queue outcomes read-only** (selection is executed by Admin for public classes); exchanges text-only messages with assigned tutors (`UC-20`), submits verified ratings (`UC-23`), monitors reported schedules, requests recruitment reopening, and submits support/dispute tickets (`UC-21`). |
| **Tutor & Tutor Applicant** | Operates on a single **Dual-Role (`Learner Mode <-> Tutor Mode`)** account via `active_role` (`'learner'` or `'tutor'`); **Tutor Applicant** is an onboarding state (`tutor_applications`). Verified status (`is_tutor = true`) is granted atomically by Admin approval RPC; suspended tutors lose public visibility and cannot apply for new classes. | Applicants submit 5-step credentials (`UC-07`) and track status (`UC-08`); verified Tutors manage two-tier profiles (`UC-10`), view the UTC+7 teaching calendar (`UC-11`), generate up to 3 successful **`UC-25` AI Tutor CV** PNGs, browse `/classes` & apply/withdraw (`UC-15`), report lesson schedules (`UC-17a`), settle brokerage fees/deposits via SePay/VietQR (`UC-18`), confirm post-trial continuation (`UC-17b`), and submit 30-day insurance claims (`UC-19`) or support tickets (`UC-21`). |
| **Platform Administrator** | Privileged operator (`is_admin = true`), authenticated via standard sign-in with automatic redirect to `/admin` and enforced by `middleware.ts` + `is_current_user_admin()`. | Audits initial tutor applications and profile revisions (`UC-09`), manages **tutor suspension, reinstatement, and `UC-22` suspension referrals (`UC-09.2`)**, executes **`UC-16` primary candidate selection** (`/admin?view=selections`), monitors incoming SePay payments & records manual deposit returns (`UC-18`), arbitrates disputes/insurance claims, refers severe violations (`22-A8` -> `UC-09.2`), and confirms manual refund payouts with private proof (`UC-22`). |

### 4.4. Written Explanation of Managed Services, External Systems & Hosting

#### 4.4.1. Managed Internal Services, External Identity, AI & Hosting

1. **Supabase Auth (`GoTrue`) & Built-in Auth Mailer**
   - **System Boundary:** Managed service inside TutorBridge (matching Section C `C4 Level 2`).
   - **Role:** Primary identity service managing Email/Password sign-up, 6-digit email OTP verification, PKCE password recovery, `@supabase/ssr` cookie sessions, and JWT verification (`GET /auth/v1/user`) for FastAPI endpoints. Its built-in mailer delivers **authentication emails only** (OTP and reset links).
2. **Supabase PostgreSQL, PostgREST & Storage**
   - **System Boundary:** Managed data and storage services inside TutorBridge.
   - **Role:** Hosts **31 base tables** (`1` Auth, `7` Tutor, `5` Tuition, `13` Managing/Insurance, `2` Shared Notifications: `email_notifications` & `user_notifications`, `3` Messaging & Ratings: `class_conversations`, `class_messages`, `tutor_reviews`), **4 security-barrier views** (`public_tutor_identities`, `public_tutors`, `tutor_schedule_overview`, `public_tutor_reviews`), **24 ordered SQL migrations**, atomic `SECURITY DEFINER`/`INVOKER` RPCs, and **3 Storage buckets** (`avatars` public 10 MB; `tutor-credentials` and `insurance-evidence` private 10 MB). **Cloudflare R2 is not used.**
   - **Security Boundary:** Ordinary user/Admin API operations forward the caller's Bearer JWT under `X2` RLS. Server-only `service_role` access is strictly isolated in `services/privileged_supabase.py` for inbound payment webhooks, deadline/outbox workers, `resolve_confirmed_account_email`, post-reservation AI CV finalization, and 120 s `insurance-evidence` signed URLs after User-JWT authorization.
3. **Google OAuth 2.0**
   - **Role:** External identity provider connected via Supabase Auth PKCE flow (`/auth/callback` -> `exchangeCodeForSession`), hydrating `public.profiles`.
4. **Google Gemini API (`UC-24` AI Search Assistant & `UC-25` AI Tutor CV)**
   - **Role:** External LLM service invoked strictly server-side from FastAPI over `httpx` REST (never directly from the browser). Both **`UC-25`** (`routers/tutor_cv.py`, `services/gemini_cv.py`, `GEMINI_MODEL`, atomic 3-success quota) and **`UC-24`** (`routers/ai_assistant.py`, `services/ai_assistant.py`, `services/ai_guardrails.py`, `GEMINI_CHAT_MODEL`, pre-Gemini PII blocker, read-only public tutor & policy grounding) are integrated on `main`. Live availability depends on `GEMINI_API_KEY` configuration in the hosted backend environment.
5. **Cloud Hosting Runtime — Vercel Staging**
   - **Role:** Supersedes the earlier Cloudflare Pages / Railway draft. Staging deploys as two separate Vercel Hobby projects: `tutorbridge-web` (`https://tutorbridge-web-chi.vercel.app`, `src/frontend`) and `tutorbridge-api` (`https://tutorbridge-api-lake.vercel.app`, `src/backend`, `APP_ENV=staging`), backed by Supabase Cloud (`tutorbridge-pa3-dev`). Next.js `next/font/google` self-hosts `Inter` fonts without external runtime font CDN requests.

#### 4.4.2. Payment Reconciliation & Transactional Email Integrations (Sandbox / Disabled in PA4)

6. **SePay Bank Reconciliation & VietQR Transfer QR Format**
   - **Role Split:** **VietQR** provides the bank-transfer QR format (`img.vietqr.io` in live modes; inline SVG placeholder in `sandbox`), while **SePay** provides incoming-transfer lookup (`services/payment_provider.py`) and inbound webhook callbacks (`POST /api/webhooks/payments/{provider}` in `routers/payments.py`).
   - **PA4 Runtime Status:** Integrated in code on `main`, defaulting to `PAYMENT_PROVIDER_MODE=sandbox` in development/staging; live SePay bank webhook activation is not yet verified, and all outgoing refunds/deposit returns remain manual Admin-confirmed transfers.
7. **Transactional Email / SMTP Service (`X5`)**
   - **Role:** Asynchronous business notification adapter (`services/notifications.py`) backed by `public.email_notifications` and `POST /api/internal/jobs/notifications-dispatch`.
   - **PA4 Runtime Status:** Outbox code is wired on `main` with **`EMAIL_PROVIDER=disabled`** in PA4 runtime (live SMTP delivery deferred to PA5). Tutor (`UC-09`/`UC-09.2`) and Insurance (`UC-17a`/`UC-18`/`UC-21`/`UC-22`) flows enqueue rows into `email_notifications` without sending external email, whereas Tuition `UC-16` records internal audit events solely in `tuition_request_events`.

#### 4.4.3. Alignment Across `B1`–`B4` Inventories

| Section | Unified System Facts Aligned Across Section B |
| :--- | :--- |
| **`B1` (Frontend Stack)** | Next.js `15.5.29`, React `19.3.1`, TypeScript `5.9.3`, Tailwind `3.4.19`, `37` App Router pages + `/auth/callback`, `16` component directories, `20` Vitest test suites + unit/script suites, full-width role-tailored `HomeMarketplace` (`FEATURED_LIMIT = 6` responsive portrait rail), centered `1,200 px` layout, Google Maps `/tutors/[id]` ratings below **Đăng ký học với gia sư này**, unified Shopee-style `<FloatingChatDock />` (`UC-24` AI pinned #1 in Guest/Learner + `UC-20` class chats + `/support/new`), 4-tab Admin Portal, and Direct Registration Class Board UI. |
| **`B2` (Backend, DB, Auth & Storage)** | FastAPI over `httpx` (zero vendor SDKs), `17` mounted routers (`93` endpoints), `24` services, `23` backend unit-test files, `24` SQL migrations, `31` base tables, `4` security-barrier views, `3` Storage buckets (10 MB), `13` PGlite suites (`40` tests), User-JWT `X2` RLS enforcement (`NFR-11` Admin chat isolation & single-tutor direct-booking privacy), and strictly isolated `privileged_supabase.py`. |
| **`B3` (Cloud & Third-Party Services)** | Dual-project Vercel staging (`tutorbridge-web` & `tutorbridge-api`), Supabase Auth/PostgreSQL/Storage (no Cloudflare R2, no external font CDNs), Google OAuth 2.0, Google Gemini API (`UC-24` & `UC-25`), SePay/VietQR (`sandbox` default), and `X5` outbox (`EMAIL_PROVIDER=disabled` in PA4). |

### 4.5. Runtime Integration Boundaries & Traceability

- **Source Code Fidelity vs. Operational Activation:** This Section B document reflects the PA5 source codebase across all four sub-inventories (`B1`–`B4`) with unified metrics. Operational activation on hosted environments (applying Migrations `#23`–`#24` on remote Supabase, live SePay webhooks, live Gemini API keys/quotas, external cron triggers, and live `X5` SMTP delivery) is tracked separately from source completeness.
- **Key Domain Invariants Preserved:** Public tutor profiles and `UC-12`/`UC-13` search omit Tutor pricing and price filters; per-session tuition (`VND/session`) and uniform `session_minutes` belong solely to Learner tuition requests (`UC-14`); `UC-16` candidate selection is enforced strictly for Administrators on standard public requests while private Direct Tutor Registrations route strictly to the targeted Tutor; `UC-20` private class chats isolate strictly to the assigned Learner–Tutor pair (`NFR-11`, hard-deleting on cancellation).
- **Companion PA4 Architecture Documents:** Section C Container & Component Diagrams (`architecture_container_and_component.md`), Section D Deployment Diagram & Verification (`architecture_deployment.md`), [X1 - Shared Database Schema](x1_shared_database_schema.md), and [X2 - RLS Access Control Audit](x2_rls_access_control_audit.md).
