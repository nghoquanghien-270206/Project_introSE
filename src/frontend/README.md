# Tuition / Tutor Search — combined frontend and backend PR27

Author: Ức Nguyễn Anh Võ. Updated 28/11/2026.

PR27 now contains this frontend and the complete PR32 backend through `1a6f97c`. Review and update both tiers here; PR32 is superseded by PR27. Run `src/frontend` and `src/backend` from this same checkout, against the final X1 schema merged through PR63. Search uses `/api/tutor-search`; public frontend URLs `/tutors/{profile_id}` resolve through `/api/tutor-search/profiles/{profile_id}`. Account IDs remain distinct from profile IDs. My Applications receives request title/subject/grade from the same scoped backend call. Historical incomplete estimates display as unknown. Set `NEXT_PUBLIC_API_BASE_URL` to FastAPI and configure the existing Supabase public Auth variables. FastAPI must allow this frontend origin. No service key is used by this frontend.

Integration ownership confirmed by Nhân's approval on `cf4b45e`: UC-12/UC-13 discovery/detail screens remain in PR27. PR68 yields `/tutors` and `/tutors/[id]` and retains its onboarding, schedule, profile, verification and Admin screens. Both use profile IDs. Coordinate the actual file merge with PR68; this branch does not edit that branch. HOME-01 is restored exactly from main; its owner retains its protected modal and return contexts.

`@playwright/test` is an existing devDependency in this PR, with its lockfile committed; it runs local fixture checks and is not a runtime application dependency. Nhân accepted this devDependency and lockfile in the approval on `cf4b45e`.

Application badges use semantic pending/success/closed colors and recorded status text. X1 can set `closed_unselected` when the Learner simply closes recruitment, so that status is not presented as proof that a different Tutor was assigned.

See [feature contract](../specs/003-tuition-requests/spec.md) for routes, retry rules, privacy boundaries and pending integrations. This change does not deploy or modify the shared database.

Local verification from `src/frontend` (Node 22.18+ for native TypeScript test imports):

```powershell
npm ci
node --test scripts/test-tuition.test.mjs
npm run build
```

Browser smoke checks use mocked API responses, with no real Supabase account or writes:

```powershell
npm run dev -- --hostname 127.0.0.1 --port 3107
# In another terminal:
node scripts/test-tuition-browser.mjs
```

Default browser is installed Microsoft Edge, headless. Set `TUITION_TEST_BROWSER=chrome` if using installed Chrome, or install Playwright Chromium and adapt the launch option for your test machine. `TUITION_TEST_BASE_URL` must point to localhost. Optional `TUITION_SNAPSHOT_DIR` saves fixture screenshots.

Executed 28/11/2026: 20/20 logic/API transport tests, 11/11 browser fixture checks, TypeScript and production build passed. New checks cover HOME guest protection and tutor return context, distinct profile IDs, board URL filters and active navigation, field-level blur validation, stale online address removal, controlled subjects after draft restoration and more than seven flexible windows. Existing checks cover public request privacy, mobile overflow, empty/error/retry states and review without automatic submission. These results do not establish real authenticated write persistence, concurrent decisions, payment/email delivery or live Supabase E2E behavior.

Pending data contracts: gender/verified reviews are absent from the current public Tutor API; financial/schedule reporting routes belong to their owning modules and are not implemented here. Tab drafts are not backend draft synchronization. Published request editing needs an atomic backend update RPC. Those limitations are documented, not simulated by success states.
