# Transport and stale-response follow-up
**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân (pending) | **Editor:** Ức Nguyễn Anh Võ

2026-11-29, baseline4993cd2 plus uncommitted work; partial T006 evidence.

Read failures now explain that data could not be loaded. HTTP408/5xx mutation failures explain that the outcome is uncertain and require checking recorded state before resubmission. Neither path automatically retries. Legacy strings, structured JSON and arbitrary upstream bodies remain redacted behind local status-based messages; upstream SQL, tokens and field text are never displayed.

`useResource` now scopes errors and loading together with data. Changing route/account/mode immediately withholds the previous scope's result/error, and a cancelled late response cannot resolve the new scope. Existing abort and private-session identity checks remain in place.

Two new test cases first failed against the earlier behavior, then passed after the change. All30 client tests passed. Browser search fixture (delayed reply, loading/error/retry), normal stateful Tuition journey and lost-publication/selection/withdrawal-response journey passed after the change. These are controlled HTTP fixtures, not live authenticated persistence or RLS evidence. The fixture production build passed.

T006 remains open pending full account/mode-change browser evidence and the complete structured field-error contract. No new API/source/schema contract, migration, live write or test-account count was introduced. Backend was unchanged; its prior78-test result was not rerun for this frontend-only change. No push/merge is asserted.

## Session follow-up — 2026-11-29

The pending session browser evidence is now supplied by `frontend/scripts/test-tuition-session-browser.mjs`. With controlled SDK cookies and intercepted HTTP it holds an owner read, switches to Tutor mode, releases the old response, switches back, then repeats a held read while signing out and signing in as another owner. It asserts the old owner's private card is absent and the new request carries the new session's bearer. The fixture passed; no real account was created or used.

This test initially exposed a real browser bug: `executeRoleSwitch` called native `window.fetch` as `params.fetchImpl(...)`, binding an invalid receiver. Browser reported `Illegal invocation` before PATCH. `accountMutation.ts` now invokes the injected fetch through a local function variable for the role operation. The existing account tests plus a native-like receiver regression pass12/12. The session fixture passes after the fix. Other account mutations were not changed by this focused fix.

T006 is now complete for its scoped transport contract: safe status-based handling supports legacy/structured bodies without reflecting arbitrary upstream text, and delayed/session-context handling has fixture evidence. Rich per-field draft errors remain with draft integration tasks; real Auth/RLS acceptance remains open. Completed-task count is21/66. The earlier paragraph describes the preceding checkpoint, superseded by this follow-up. These checks do not establish live concurrent database writes, approval, push or merge.
