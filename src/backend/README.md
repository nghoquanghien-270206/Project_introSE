# Authentication Foundation | QH-03

**Author:** Nguyễn Hồ Quang Hiển | **Reviewer:** Ức Nguyễn Anh Võ | **Editor:** Nguyễn Hồ Quang Hiển

## Supabase development setup

1. Apply the [profile migration](../supabase/migrations/20261116090000_create_account_profiles.sql) to the development database. Check for a pre-existing profile table or registration trigger before applying. The trigger provisions profiles when Auth creates identities, including before email confirmation. Signing in still requires a verified email.
2. Enable the Email provider and email confirmation in Supabase Auth. In the **Confirm signup** email template, include `{{ .Token }}` to send the verification code. The app will sign up with email and password, verify the signup code, and use password sign-in on later visits. Leave anonymous sign-ins disabled.
3. Enable the Google provider with the team's OAuth credentials. Allow the Supabase callback in Google Cloud and the chosen application callback and password-reset URLs in Supabase. Keep the reset-password email separate from signup verification and validate its destination against the chosen app origin.
4. Keep access tokens short-lived and enable refresh-token rotation. Supabase Auth issues and refreshes tokens. Next.js session storage and refresh wiring will be part of QH-04/QH-05. FastAPI accepts the access token only.
5. Copy `.env.example` to `.env` in this directory and set the development URL, project publishable key (or legacy anon key), and frontend origin. The public user-scoped endpoints require no privileged key.

Run from `src/backend`:

```powershell
python -m pip install -r requirements.txt
python -m uvicorn main:app --reload
```

## Integration for Tutor Profile, Tuition Requests and Booking

## Managing and insurance endpoints

The current User-JWT routes are `/api/transactions`, `/api/bookings`, `/api/support`, `/api/payments` and `/api/admin`; internal worker routes require the configured cron secret. `POST /api/transactions/{engagement_id}/insurance/claim` derives financial snapshots from the owned engagement and settled ledger; Admin decisions and manual payout completion are separate actions. Follow `../specs/004-bookings-insurance/quickstart.md` for migration order and verification. No live provider receipt is simulated as a completed payment.

Run from `src/`: `python -m unittest discover -s backend/tests -t backend -v`.

In FastAPI, use the shared dependency in a protected endpoint:

```python
from auth import CurrentAccount

async def my_module(user: CurrentAccount):
    return {"account_id": user.id, "active_role": user.active_role}
```

Use `Authenticated` from the same module when an endpoint also needs the access token to make a user-scoped Supabase request. Never serialize that context or pass its access token in a response. Check ownership and relevant permissions independently on protected actions. `active_role` describes the selected workspace. `is_tutor` means an administrator has approved the tutor. `is_admin` authorizes admin-only actions. `is_parent` represents baseline Learner access for all accounts.

Reference `public.profiles(id)` for account ownership. Only the owner may read the private row and update granted personal fields or an eligible active mode. Public tutor discovery may read `public_tutor_identities`, which exposes only account IDs and display names for verified tutors. Tutor onboarding data remains in its own module. A trusted admin operation revoking tutor verification must set `is_tutor = false` and `active_role = 'learner'` together.

Before merging, verify the migration on a clean development database and test registration, Google sign-in, email delivery, private profile access with two accounts and tutor access before and after approval.
