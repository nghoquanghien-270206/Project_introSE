from dataclasses import dataclass, field
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ValidationError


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


@dataclass(frozen=True)
class AuthContext:
    user: CurrentUser
    access_token: str = field(repr=False)


class ProviderUser(BaseModel):
    id: UUID
    email: str | None = None
    email_confirmed_at: str | None = None


bearer = HTTPBearer(auto_error=False)
profile_columns = ",".join(name for name in CurrentUser.model_fields if name != "email")


def unauthorized() -> HTTPException:
    return HTTPException(401, "Sign in with a verified account.", headers={"WWW-Authenticate": "Bearer"})


def unavailable() -> HTTPException:
    return HTTPException(503, "The account service is temporarily unavailable.")


async def get_auth_context(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> AuthContext:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise unauthorized()

    client: httpx.AsyncClient = request.app.state.supabase
    headers = {"Authorization": f"Bearer {credentials.credentials}"}
    try:
        identity = await client.get("/auth/v1/user", headers=headers)
        if identity.status_code in (400, 401, 403):
            raise unauthorized()
        if not identity.is_success:
            raise unavailable()
        user = ProviderUser.model_validate_json(identity.content)
        if not user.email or not user.email_confirmed_at:
            raise unauthorized()

        profile = await client.get(
            "/rest/v1/profiles", headers=headers,
            params={"id": f"eq.{user.id}", "select": profile_columns, "limit": "2"},
        )
        if profile.status_code == 401:
            raise unauthorized()
        if not profile.is_success:
            raise unavailable()
        rows = profile.json()
        if not isinstance(rows, list):
            raise unavailable()
        if not rows:
            raise HTTPException(409, "The account profile has not been provisioned.")
        if len(rows) != 1 or not isinstance(rows[0], dict):
            raise unavailable()
        current = CurrentUser.model_validate({**rows[0], "email": user.email})
        if current.id != user.id:
            raise unavailable()
        return AuthContext(user=current, access_token=credentials.credentials)
    except (httpx.RequestError, ValidationError, ValueError) as error:
        raise unavailable() from error


Authenticated = Annotated[AuthContext, Depends(get_auth_context)]


async def get_current_user(context: Authenticated) -> CurrentUser:
    return context.user


CurrentAccount = Annotated[CurrentUser, Depends(get_current_user)]
