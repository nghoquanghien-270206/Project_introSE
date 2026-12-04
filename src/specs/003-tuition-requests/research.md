# Research Decisions: Tuition Request, Tutor Search & Class Applications

**Author:** Ức Nguyễn Anh Võ | **Reviewer:** Nguyễn Trần Trọng Nhân | **Editor:** Ức Nguyễn Anh Võ

## 1. Architecture & Identity

- **Decision:** Reuse Next.js App Router/React state, FastAPI/httpx and user-JWT Supabase RLS. Public profile routes use profile_id; ownership and applications use account_id. Keep one shared header/root layout and the existing authentication/dialog components.
- **Rationale:** Preserve existing authorization, public/private boundaries and tested feature flows.
- **Alternatives rejected:** Duplicate Tutor routes, feature-local authentication, privileged database keys in public feature calls, and a separate navigation bar.

## 2. Billing, Schedule & Public Data

- **Decision:** New requests use one per-session price with independent per-lesson durations (equal durations remain valid). Four-week estimate = budget × sessions_per_week × 4. Legacy hourly requests/applications keep their stored unit; proposed rates match the target class unit. Flexible schedules require exact contiguous packing of all intended duration entries; neither total minutes nor window count proves feasibility.
- **Rationale:** Keep displayed amounts, stored units and allowed schedules consistent without converting historical data.
- **Alternatives rejected:** Inferred/average fixed duration, silent hourly conversion, extra billable lessons from flexible windows, and trial-slot booking controls.
- **Data boundary:** Public class cards/details include all public schedule/context fields; private full address and contact details remain owner/release-gated. Public Tutor discovery has approved gender and no rates, price filters, fabricated reviews or private applicant fields.

## 3. Shared Components & External Workflows

- **Decision:** Reuse Header, navigation configuration, layout, SignInRequired, PrivateArea and Dialog. Keep a single main landmark, Bridge Sans 400/700 and readable controls at tested desktop/mobile widths.
- **Rationale:** Correct the wizard without changing unrelated navigation or external modules.
- **Alternatives rejected:** Rewriting Header or adding independent modal/auth systems.
- **Integration limit:** Offer one read-only “Xem kết nối lớp học” link to `/transactions/{engagementId}` only when the application is `selected`, `trial_scheduled` or `assigned`, has a nonblank server-returned engagement ID, and its server-returned engagement status is one of `selected`, `awaiting_payment`, `trial_pending`, `awaiting_postpaid_fee`, `assigned`, `disputed`. Missing ID/status, `cancelled`, unknown status, or `pending`/`withdrawn`/`closed_unselected` applications receive no link. Application status or ID alone never establishes payment/report eligibility. Opening the link performs no financial, schedule, contact-release or engagement-creation mutation. The destination uses TutorAccessGuard and backend ownership/RLS and decides all available plan/payment/report actions.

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

- **Old-policy evidence:** Migration-13 replay proved the previous uniform-duration policy and its null-scalar limit. No run yet proves variable-duration support. T009 is reclassified to per-lesson integrity/compatibility/live readiness; one new forward migration is necessary for the newly authorized rule, without editing prior migrations.
- **Rationale:** The old-12 replay intentionally measures historical gaps; only the dedicated latest-migration test proves the hardening above. Application validation does not establish shared live SQL state.
- **Alternatives rejected:** Declaring DB success from DTO validation, weakening RLS, or altering financial/contact-release contracts.

## 8. Governance Alignment

- **Decision:** Constitution v1.1.0 removes the duplicated two-day/trial-slot parameters. Source alignment is verified; no constitution edit is required. Vision governs eligibility and trial policy. School and university students may apply; Admin approval precedes public visibility and Tutor Mode. Postpaid first-trial reporting remains a real downstream workflow.
- **Limit:** Local checks do not establish live acceptance, peer review, merge or official DoD.

## 9. Public Homepage

- **Decision:** Reuse bounded existing public APIs (three tutors/classes each), typed DTOs and real detail routes; each preview owns independent loading, empty and error/retry state. Use shared SignInRequired for guest onboarding/request CTAs and keep browse available during auth loading.
- **Alternatives rejected:** Fixtures on error, local onboarding/approval, fake apply success, Tutor rates/reviews and trial booking. Legacy links navigate only; see the UI contract.

## 10. Variable-Lesson Decisions and Rejected Alternatives

- **Representation:** Store only the flexible intended duration vector; derive fixed vectors from each slot. Add versioned CE `lesson_terms` and a truthful nullable compatibility scalar. Reject a global NOT NULL scalar, a first-slot/average/default duration, duplicating fixed duration authority, or silently rewriting hourly rows.
- **Packing:** Use exact bounded subset DP (N<=7), including a feasible witness for 90,75,45,30,30,30 in 150+150. Greedy first-fit rejects that valid case; sum-only capacity incorrectly accepts 90+90 in separated 120+60. No maximum-search timeout may masquerade as a business rejection.
- **Plan refresh:** A full canonical `expected_lesson_terms` object is simpler to compare atomically than cross-language hash serialization. Preserve the five-argument commit RPC and add a distinctly named duration-aware adapter; no overloaded default arguments or breaking signature replacement. Explicit commits refresh complete metadata coherently; GET/browse/handoff never do so.
- **Trial:** Explicit lesson index resolves which agreed duration applies while preserving independently coordinated trial dates. Reject a free-text arbitrary duration, common average, or matching only total weekly minutes. Do not add a new requirement that the separately coordinated first trial occur on its template weekday.
- **Compatibility:** Keep uniform create/plan clients and historical uniform/hourly reporting valid. New variable flexible reporting requires actual per-lesson times; old weekday-only payloads cannot represent it. Read incomplete historical terms honestly rather than fabricating calendar entries.
- **External audit:** Runtime logic is in `backend/routers/transactions.py` and `backend/routers/bookings.py` (there are no services files with those names). Pending reporting work uses `weekly_slots[].weekday`, quarter-hour times and scalar equality; the current calendar reader uses `day_of_week`. Adapt only these duration/wire assumptions. Do not import the pending changes or claim the combined flow already verified.
- **Precision limit:** Publication keeps arbitrary positive minute durations, while reporting choices remain quarter-hour. Some valid published agreements cannot be reported under that grid. Expose this before payment and at reporting; no automatic rounding, new duration floor or invented common agreement. This limit needs explicit test evidence, not a blanket integration claim.
- **Authority:** The current user-approved per-lesson detail supersedes this feature's former uniform rule. Vision/Constitution/UC Model/project plan remain untouched; other policy references retain their authority. Historical green runs remain old-policy evidence only.
