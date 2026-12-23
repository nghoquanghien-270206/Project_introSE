# FastAPI Authentication Dependency Contract

**Module**: `dependencies.auth` (`src/backend/dependencies/auth.py`) | **Feature**: `001-authentication`  
**Author**: Nguyễn Hồ Quang Hiển | **Reviewer**: Ức Nguyễn Anh Võ | **Editor**: Nguyễn Hồ Quang Hiển

---

## 1. Overview

The backend authentication contract provides reusable FastAPI dependencies that validate incoming Supabase bearer access tokens and resolve the caller's verified account profile.

---

## 2. Dependency Signatures

### 2.1. `CurrentAccount`
- **Type**: `Annotated[CurrentUser, Depends(get_current_user)]`
- **Use Case**: Used by protected endpoints across all feature modules (Tutor Onboarding, Tuition Requests, Class Managing / Payments & 30-Day Insurance) to authenticate the caller and determine identity and active mode.
- **Example Usage**:
  ```python
  from fastapi import APIRouter
  from dependencies.auth import CurrentAccount, CurrentUser

  router = APIRouter()

  @router.get("/api/my-classes")
  async def list_user_classes(user: CurrentAccount):
      # Access user.id, user.active_role, user.is_tutor
      if user.active_role == "learner":
          return await get_learner_classes(user.id)
      return await get_tutor_classes(user.id)
  ```

### 2.2. `Authenticated`
- **Type**: `Annotated[AuthContext, Depends(get_auth_context)]`
- **Attributes**:
  - `user`: `CurrentUser` instance
  - `access_token`: Raw bearer string (hidden from representation)
- **Use Case**: Used when an endpoint needs to perform user-scoped operations against the Supabase PostgREST API using the user's token so that database RLS policies are applied.
- **Security Rule**: The access token MUST NEVER be logged, serialized into API responses, or exposed to unauthorized services.

---

## 3. Data Transfer Objects (DTO)

```python
class CurrentUser(BaseModel):
    id: UUID
    email: str
    display_name: str
    contact_phone: str
    avatar_url: str
    is_parent: bool
    is_tutor: bool
    is_admin: bool
    active_role: Literal["learner", "tutor"]
```

---

## 4. Error Responses

| HTTP Status | Detail Message | Trigger Condition |
| :--- | :--- | :--- |
| **401 Unauthorized** | `Sign in with a verified account.` | Missing `Authorization` header, invalid scheme, token expired, invalid signature, or `email_confirmed_at` is null. |
| **409 Conflict** | `The account profile has not been provisioned.` | Valid `auth.users` identity exists, but no row found in `public.profiles`. |
| **503 Service Unavailable** | `The account service is temporarily unavailable.` | Supabase connection outage, profile ID does not match auth token ID, or response validation error. |

## 5. Module handover

Use `public.profiles(id)` for foreign keys to an account and the verified `CurrentAccount.id` for the caller. Use `Authenticated` when a FastAPI endpoint needs to call the Supabase Data API under the caller's RLS permissions.

| Owner | Integration point |
| --- | --- |
| Nguyễn Trần Trọng Nhân | Link `tutor_profiles.account_id` to `public.profiles(id)`. Read `is_tutor` for approval and use the caller ID to scope profile and schedule operations. |
| Ức Nguyễn Anh Võ | Link the account that owns each tuition request to `public.profiles(id)`. Set ownership from the authenticated caller and validate Learner permissions before writing. |
| Nguyễn Thúy Hiền | Link engagement participants and audit actors to `public.profiles(id)`. Check participant ownership and domain permissions before modifying class engagements, schedules, payments, or 30-day insurance data. |

`active_role` is the selected workspace. Check `is_tutor` for tutor eligibility and `is_admin` for administrator actions. The account identity returned by `GET /api/auth/me` is scoped to the caller.
