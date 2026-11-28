# Tuition / Tutor Search frontend integration — PR27

Author: Ức Nguyễn Anh Võ. Updated 27/11/2026.

Requires the PR32 backend contract updated after the 28/11 review and final X1 schema merged through PR63. Search uses `/api/tutor-search` and `/api/tutor-search/{account_id}`; PR68 owns `/api/tutors/{profile_id}`. Historical incomplete estimates display as unknown. Set `NEXT_PUBLIC_API_BASE_URL` to FastAPI and configure the existing Supabase public Auth variables. FastAPI must allow this frontend origin. No service key is used by this frontend.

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

Executed 27/11/2026: 14/14 logic/API transport tests, 7/7 browser fixture checks, TypeScript and production build passed. Browser checks cover public request privacy, protected-action return path, Tutor search/detail return context, mobile overflow, empty/error/retry states and review of a valid one-day sub100k form without automatic submission. These results do not establish real authenticated write persistence, concurrent decisions, payment/email delivery or live Supabase E2E behavior.

Pending data contracts: gender/verified reviews are absent from the current public Tutor API; financial/schedule reporting routes belong to their owning modules and are not implemented here. Tab drafts are not backend draft synchronization. Published request editing needs an atomic backend update RPC. Those limitations are documented, not simulated by success states.
