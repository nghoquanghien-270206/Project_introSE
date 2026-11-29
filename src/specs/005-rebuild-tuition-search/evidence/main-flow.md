# Main Tuition Flow: Implementation and Verification
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

Recorded2026-11-28 on `codex/tuition-speckit-rebuild`, baseline4993cd2 plus local changes. This separates implemented code, controlled fixtures and actual live observations. No peer approval, commit/push/merge or complete66-task delivery is asserted.

## Implemented path

Learner three-step publication -> public board/detail -> verified Tutor application -> owner candidate queue/selection -> both applicants' histories -> eligible pending withdrawal. Existing atomic publication/application/selection RPCs and caller JWT/RLS boundary remain; no trial booking, commission or official assignment is performed here.

Added owner-only typed selection-context endpoint over all request applications, including an active candidate outside the current queue page. It checks owner/mode/recruitment/review status and returns a fresh eligibility hint; existing SQL locking is still write authority. Queue selection remains disabled if context is missing/failed/stale or a write outcome is unknown. Stable unknown selection/withdrawal references survive tab reload and support read-only reconciliation. A successful selection now reloads only queue/context, retaining success feedback rather than unmounting it with the entire parent detail.

Candidate profile return links preserve query/page and account-scoped list scroll. Return destinations are normalized and restricted to local Tutor search or request detail paths. History reads add authoritative parent request status and derived outcomes in the existing single embedded read, distinguishing ordinary closure from assignment elsewhere. Inconsistent/missing evidence is unavailable, not guessed. Selected-only reporting/payment entries are visibly disabled because owning routes are not supplied; they are not completed handoffs.

## Verification layers

| Layer | Observed result | What it does not prove |
| --- | --- | --- |
| Backend unit/API with controlled provider |72 tests passed, including whole-request context, owner-mode denial, closure-vs-assignment read models, publication replay and a stateful request/two-applicant/selection/reserve/withdrawal sequence; live-run configuration guards included | Actual PostgreSQL transactions, RLS or real Auth behavior |
| Client units and types |26 tests passed; outcome wording, safe return paths, existing schedule/privacy/recovery checks and TypeScript validation | Persisted cross-browser state |
| Configured-session browser fixture | Full publish -> board -> two applications -> select/reserve -> histories/reload -> pending withdrawal passed using fake Supabase SDK session cookies and intercepted HTTP; no production auth bypass added | Real credentials/provider/RLS; API responses are fixture data |
| Cross-page return | Selected candidate on another page keeps selection disabled; profile return preserves queue_page2 and scroll position | A complete visual/state matrix for all seven stories |
| Unknown-result fixture | Separate run drops publication, selection and withdrawal responses after recording the fixture action; reload/reconciliation confirms original results without duplicate mutations | Actual network/database commit timing |
| Real read-only Supabase | `tuition_requests` and `public_tutors` anonymous allowlisted reads returned200 with visible rows; no record contents/secrets printed | Protected write or full RLS acceptance |
| Actual feature backend | `/api/tuition-requests?limit=1` on8002 returned200; selection-context appears in OpenAPI; Guest history/context calls returned401 with no-store | Authenticated Learner/Tutor mutations |
| Matched real preview | Frontend3109 uses backend8002 and existing shared dev public Auth configuration in ignored env files | Complete live main flow; three reserved test identities are not yet supplied |

The user confirmed only shared Supabase dev is available. Current local env files contain connection/public keys, without dedicated test logins. No team-member credentials were inferred or used. The real write smoke is **NOT RUN**. Clarification2026-11-29: the group has not agreed the live test actor setup/account count; the three actors used by the controlled fixture are an example, not a required group setup. The proposed account-setup files were withdrawn at the user's request and must not be treated as approved configuration.

## Reproduction

Backend: set `FRONTEND_ORIGIN=http://localhost:3000` for the existing default-origin CORS regression, then `python -m unittest discover -s tests -q`; client: `npm run test:tuition`, `npm run build`.

Controlled authenticated browser fixture uses a separate compiled directory: set `TUITION_FLOW_FIXTURE=1`, `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8765`, `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:8766`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=fixture-public-key-not-a-secret` before build and start on127.0.0.1:3110. Then run `node scripts/test-tuition-main-flow.mjs`; rerun with `TUITION_FIXTURE_LOST_RESPONSES=1` for response-loss recovery. These fake public settings override ignored real config only in the fixture process, not user preview files. Do not build and serve concurrently from the same output directory.

Screenshots are ignored fixture artifacts in `frontend/test-results/tuition-main-flow/` and `tuition-main-flow-recovery/`: owner-selected.png, selected-history.png, withdrawn-history.png. Normal preview and fixture have distinct ports/output directories. Real public smoke `node scripts/test-tuition-live-public.mjs` verifies the actual configured3109->8002 read path without intercepting HTTP or performing mutations.

For real writes, use `backend/tests/integration/run_main_flow.py --env-file <ignored-test-env>` per the integration README. Shared-dev mode requires explicit test-account whitelist/confirmation and never performs bulk cleanup or admin transitions. Record recovery references before publication and reconcile any prior run before creating another fixture. Do not mark T045/T052/T058 or the full live milestone complete until that run succeeds with recorded actor/RLS evidence.
