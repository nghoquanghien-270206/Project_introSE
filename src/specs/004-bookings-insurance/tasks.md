# Tasks: Bookings and 30-Day Insurance

**Feature:** `004-bookings-insurance`
**Status:** In progress

## Backend

- [x] Implement pure 30-day coverage and VND rounding rules.
- [x] Define Pydantic request and response schemas.
- [x] Replace in-memory claims and schedule reports with User-JWT PostgREST calls.
- [x] Enforce Tutor Mode and participant/Admin ownership on protected endpoints.
- [x] Add an atomic claim-submission RPC migration.
- [x] Add an atomic Admin decision RPC that resolves the ticket and updates claim status.
- [x] Validate manual settlement proof and separate payout/deposit status enums.
- [ ] Verify the RPC and RLS against a clean Supabase database with real users.
- [ ] Complete payment session creation and webhook reconciliation in the shared payment workflow.

## Frontend

- [x] Connect `/bookings`, `/transactions`, and the schedule-report page to authenticated API calls.
- [x] Remove sample learner contact and financial figures from live pages.
- [x] Add Admin transaction and dispute read views.
- [ ] Complete Admin decision, payout and evidence upload flows in the interface.
- [ ] Verify all role-specific screens with real Auth sessions.

## Verification

- [x] Run pure insurance and schedule validation tests (8 passing).
- [ ] Run the complete backend suite and add endpoint-level ownership tests.
- [ ] Run a successful frontend production build.
- [ ] Complete manual end-to-end payment, claim, and payout testing.
