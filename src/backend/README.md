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

Frontend modules use `GET /api/auth/me` with the Supabase access token in the `Authorization: Bearer <access_token>` header. It returns `id`, account details, eligibility flags and `active_role`. Treat 401 as a missing, invalid or unverified session, 409 as a missing profile and 503 as a provider outage. Keep tokens out of local logs. A frontend hook can wrap this endpoint after the shared session client is available.

In FastAPI, use the shared dependency in a protected endpoint:

```python
from auth import CurrentAccount

async def my_module(user: CurrentAccount):
    return {"account_id": user.id, "active_role": user.active_role}
```

Use `Authenticated` from the same module when an endpoint also needs the access token to make a user-scoped Supabase request. Never serialize that context or pass its access token in a response. Check ownership and relevant permissions independently on protected actions. `active_role` describes the selected workspace. `is_tutor` means an administrator has approved the tutor. `is_admin` authorizes admin-only actions. `is_parent` represents baseline Learner access for all accounts.

Reference `public.profiles(id)` for account ownership. Only the owner may read the private row and update granted personal fields or an eligible active mode. Public tutor discovery may read `public_tutor_identities`, which exposes only account IDs and display names for verified tutors. Tutor onboarding data remains in its own module. A trusted admin operation revoking tutor verification must set `is_tutor = false` and `active_role = 'learner'` together.

Before merging, verify the migration on a clean development database and test registration, Google sign-in, email delivery, private profile access with two accounts and tutor access before and after approval.

## Tuition Request & Tutor Search API (Phân hệ 3 - Ức Nguyễn Anh Võ)

### Endpoints Overview

| Method | Endpoint | Access / Role | Description |
|---|---|---|---|
| `POST` | `/api/tuition-requests` | Authenticated (`learner`) | Create tuition request with weekly availability slots (enforces $\ge 2$ distinct days rule, budget $\ge 100,000$ VND). |
| `GET` | `/api/tuition-requests` | Public / Authenticated | List open tuition requests with query filters (`subject`, `grade`, `learning_mode`, `status`). |
| `GET` | `/api/tuition-requests/{id}` | Public / Authenticated | Fetch single tuition request details and associated availability schedule slots. |
| `POST` | `/api/tuition-requests/{id}/apply` | Authenticated (`tutor`) | Tutor applies for class request (strictly enforces initial `status = 'pending'` for Trial Reserve Protocol). |
| `GET` | `/api/tuition-requests/{id}/applications` | Authenticated (`learner` owner) | Class owner inspects candidate queue for their request. |
| `PATCH` | `/api/class-applications/{id}/status` | Authenticated (`learner` / `tutor`) | Update application status (`trial_scheduled`, `assigned`, `withdrawn`). Strictly blocks tutor self-assignment. |
| `GET` | `/api/tutors/search` | Public | Multi-criteria search & filter verified tutors (`q`, `subject`, `district`, `min_price`, `max_price`). |
| `GET` | `/api/tutors/{tutor_id}` | Public | View verified tutor profile, bio, qualifications, and ratings. |

### Running Backend Tests

Run all unit & integration tests from `src/backend`:

```powershell
python -m unittest discover tests
```
