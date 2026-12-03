# Research Decisions: Tuition Request, Tutor Search & Class Applications

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

## 1. Architecture & Identity

- **Decision:** Reuse Next.js App Router/React state, FastAPI/httpx and user-JWT Supabase RLS. Public profile routes use profile_id; ownership and applications use account_id. Keep one shared header/root layout and the existing authentication/dialog components.
- **Rationale:** Preserve existing authorization, public/private boundaries and tested feature flows.
- **Alternatives rejected:** Duplicate Tutor routes, feature-local authentication, privileged database keys in public feature calls, and a separate navigation bar.

## 2. Billing, Schedule & Public Data

- **Decision:** New requests use per-session tuition and uniform duration. Four-week estimate = budget × sessions_per_week × 4. Legacy hourly requests/applications keep their stored unit; proposed rates match the target class unit. Flexible schedules use total window capacity, not the number of windows as billable lessons.
- **Rationale:** Keep displayed amounts, stored units and allowed schedules consistent without converting historical data.
- **Alternatives rejected:** Inferred/average fixed duration, silent hourly conversion, extra billable lessons from flexible windows, and trial-slot booking controls.
- **Data boundary:** Public class cards/details include all public schedule/context fields; private full address and contact details remain owner/release-gated. Public Tutor discovery has approved gender and no rates, price filters, fabricated reviews or private applicant fields.

## 3. Shared Components & External Workflows

- **Decision:** Reuse Header, navigation configuration, layout, SignInRequired, PrivateArea and Dialog. Keep a single main landmark, Bridge Sans 400/700 and readable controls at tested desktop/mobile widths.
- **Rationale:** Correct the wizard without changing unrelated navigation or external modules.
- **Alternatives rejected:** Rewriting Header or adding independent modal/auth systems.
- **Integration limit:** Selected applications display disabled schedule/payment placeholders even with engagement_id. Actual navigation remains incomplete. Schedule reporting/payment forms and APIs and the Tutor teaching calendar are externally owned.

## 4. Draft Lifetime & Leave Intent

- **Decision:** Keep the draft in memory across wizard steps only. One wizard-local coordinator manages href or history-traversal intent, Dialog state, initiating focus and a one-shot navigation bypass.
- **Rationale:** A form-only handler misses shared-header Next Link exits. beforeunload does not guard same-document client routing.
- **Alternatives rejected:** Durable drafts, optional localStorage, copying draft values to history/URL, unrelated global click blockers and unconditional prompts on pristine forms.
- **Required outcomes:** Cancel/Escape retains URL/step/fields and restores focus. Confirm discards once and reaches the original destination once. Modified/new-tab/download/hash actions retain their normal behavior.

## 5. Browser Back/Forward

- **Decision:** Use Navigation API entry keys/indexes without adding history entries. Cancel a cancelable traverse in the navigate event before the URL changes; verify defaultPrevented rather than assuming cancellation succeeded. Confirm uses traverseTo with a one-shot bypass. A post-traversal recovery path captures popstate before Next, restores the original entry, and defers confirmation until recovery finishes; failed recovery never authorizes an exit.
- **Rationale:** popstate is post-traversal and cannot be canceled with preventDefault. A duplicate sentinel entry violates the accepted no-duplicate-history requirement.
- **Alternatives rejected:** Pages Router beforePopState in an App Router feature, assuming all navigate events are cancelable, and blind history.go calls with unknown target/direction.
- **Proof boundary:** The isolated history proof and real Edge/App Router suite passed: desktop/mobile header exits, Back/Forward cancel and confirm after re-entry, rapid attempts, unchanged history length and forward stack. The additional cancelability-property override is an adversarial metadata test, not proof of genuinely noncancelable browser traversal. Missing capability and failed noncancelable recovery are unit-tested; recovery across other engines and genuine noncancelable browser-UI traversal remain unverified. Without required Navigation API methods, the editable form is unavailable. No universal browser or mobile-warning claim is made.
- **Document exits:** Native beforeunload remains for reload, close and cross-document transitions where supported; do not promise custom warning text.

## 6. Authentication & Publication Safety

- **Decision:** Revoke pending intents/listeners immediately on sign-out, account change, expiry or loss of Learner access. Successful publication/reconciliation uses an explicit bypass; in-progress or unknown-result cancellation retains the same operation reference and never resends automatically.
- **Rationale:** Draft protection cannot delay authorization revocation, expose previous-account data or create duplicate requests.
- **Alternatives rejected:** Treating confirmed leave as failed publication, restoring a draft after sign-out, and guarding only the form's Cancel button.

## 7. Data-Layer Verification Limits

- **Decision:** Keep T009 open until direct enforcement of per-session defaults, uniform fixed duration and proposed-unit parity is independently verified, preserving legacy hourly records. An applied update has been reported; application/mock tests do not prove its live state.
- **Rationale:** The tested data baseline permits direct-write cases that application validation rejects. This correction must not hide those gaps or author a competing migration.
- **Alternatives rejected:** Declaring DB success from DTO validation, weakening RLS, or altering financial/contact-release contracts.

## 8. Planning Gate

- **Decision:** Retain T001 as an unresolved CRITICAL governance conflict: the constitution still requires two available days and in-system trial-slot selection, while the feature requires official schedules from one day and external trial coordination.
- **Rationale:** Only the separate constitution governance process can resolve the conflict. Local tests and a review comment do not amend the governing text.
- **Result:** Local corrective implementation and regression checks are recorded in tasks and quickstart. The governance conflict remains unresolved; local checks do not establish live acceptance or module-integration completion.
