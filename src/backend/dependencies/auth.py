from dataclasses import dataclass, field
from typing import Annotated

import httpx
from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import ValidationError

from schemas.auth import CurrentUser, ProviderUser


@dataclass(frozen=True)
class AuthContext:
    user: CurrentUser
    access_token: str = field(repr=False)


bearer = HTTPBearer(auto_error=False)
profile_columns = ",".join(name for name in CurrentUser.model_fields if name != "email")


def unauthorized() -> HTTPException:
    return HTTPException(401, "Sign in with a verified account.", headers={"WWW-Authenticate": "Bearer"})


def unavailable() -> HTTPException:
    return HTTPException(503, "The account service is temporarily unavailable.")


async def get_auth_context(
    request: Request,
    response: Response,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> AuthContext:
    response.headers["Cache-Control"] = "private, no-store"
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
            "/rest/v1/profiles",
            headers=headers,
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


async def get_optional_auth_context(
    request: Request,
    response: Response,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> AuthContext | None:
    """Resolve authenticated user when Bearer credentials are provided; return None for public viewers."""
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials.strip():
        return None
    try:
        return await get_auth_context(request, response, credentials)
    except HTTPException:
        return None


OptionalAuthenticated = Annotated[AuthContext | None, Depends(get_optional_auth_context)]


async def get_current_user(context: Authenticated) -> CurrentUser:
    return context.user


CurrentAccount = Annotated[CurrentUser, Depends(get_current_user)]


async def require_verified_tutor_context(context: Authenticated, request: Request) -> AuthContext:
    """Enforce verified Tutor in Tutor Mode (is_tutor=true, active_role='tutor', tutor_profiles.verification_status='verified')."""
    if not context.user.is_tutor:
        raise HTTPException(403, "Yêu cầu tài khoản gia sư đã được xác minh.")
    if context.user.active_role != "tutor":
        raise HTTPException(403, "Vui lòng chuyển sang chế độ Gia sư để thao tác.")

    client: httpx.AsyncClient = request.app.state.supabase
    try:
        res = await client.get(
            "/rest/v1/tutor_profiles",
            headers={"Authorization": f"Bearer {context.access_token}"},
            params={"account_id": f"eq.{context.user.id}", "select": "verification_status", "limit": "1"},
        )
        if res.status_code == 401:
            raise unauthorized()
        if not res.is_success:
            raise unavailable()
        rows = res.json()
        if (not isinstance(rows, list) or not rows or not isinstance(rows[0], dict)
                or rows[0].get("verification_status") != "verified"):
            raise HTTPException(403, "Hồ sơ gia sư hiện chưa ở trạng thái đã xác minh.")
    except (httpx.RequestError, ValueError) as error:
        raise unavailable() from error
    return context


async def require_learner_context(context: Authenticated) -> AuthContext:
    """Enforce active Learner Mode (active_role='learner')."""
    if context.user.active_role != "learner":
        raise HTTPException(403, "Vui lòng chuyển sang chế độ Người học để thực hiện.")
    return context


async def require_admin_context(context: Authenticated) -> AuthContext:
    """Enforce verified Administrator User-JWT privileges (is_admin=true)."""
    if not context.user.is_admin:
        raise HTTPException(403, "Chỉ quản trị viên mới có quyền truy cập.")
    return context


async def require_verified_tutor_profile_context(context: Authenticated, request: Request) -> AuthContext:
    """Enforce verified or suspended Tutor profile regardless of active Learner/Tutor toggle (X2 payout continuity)."""
    client: httpx.AsyncClient = request.app.state.supabase
    try:
        res = await client.get(
            "/rest/v1/tutor_profiles",
            headers={"Authorization": f"Bearer {context.access_token}"},
            params={"account_id": f"eq.{context.user.id}", "select": "verification_status", "limit": "1"},
        )
        if res.status_code == 401:
            raise unauthorized()
        if not res.is_success:
            raise unavailable()
        rows = res.json()
        if (
            not isinstance(rows, list)
            or not rows
            or not isinstance(rows[0], dict)
            or rows[0].get("verification_status") not in ("verified", "suspended")
        ):
            raise HTTPException(403, "Yêu cầu tài khoản gia sư đã được xác minh.")
    except (httpx.RequestError, ValueError) as error:
        raise unavailable() from error
    return context


VerifiedTutorAccount = Annotated[AuthContext, Depends(require_verified_tutor_context)]
VerifiedTutorProfileAccount = Annotated[AuthContext, Depends(require_verified_tutor_profile_context)]
LearnerAccount = Annotated[AuthContext, Depends(require_learner_context)]
AdminAccount = Annotated[AuthContext, Depends(require_admin_context)]
