import logging

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

from dependencies.auth import Authenticated, CurrentAccount, unauthorized
from schemas.auth import CurrentUser, UpdateProfileRequest, UpdateRoleRequest

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Auth & Account"])


@router.get("/api/auth/me", response_model=CurrentUser)
async def read_current_user(user: CurrentAccount, response: Response) -> CurrentUser:
    response.headers["Cache-Control"] = "private, no-store"
    return user


@router.patch("/api/account/role", response_model=CurrentUser)
async def update_active_role(
    payload: UpdateRoleRequest,
    context: Authenticated,
    request: Request,
    response: Response,
) -> CurrentUser:
    response.headers["Cache-Control"] = "private, no-store"
    if payload.active_role == "tutor" and not context.user.is_tutor:
        raise HTTPException(403, "Tutor mode requires approved tutor status.")

    client: httpx.AsyncClient = request.app.state.supabase
    headers = {
        "Authorization": f"Bearer {context.access_token}",
        "Prefer": "return=representation",
    }
    try:
        res = await client.patch(
            "/rest/v1/profiles",
            headers=headers,
            params={"id": f"eq.{context.user.id}"},
            json={"active_role": payload.active_role},
        )
        if res.status_code == 401:
            raise unauthorized()
        if res.status_code in (400, 403):
            raise HTTPException(403, "Tutor mode requires approved tutor status.")
        if not res.is_success:
            raise HTTPException(503, "The account service is temporarily unavailable.")
        rows = res.json()
        if not rows or not isinstance(rows, list):
            raise HTTPException(503, "The account service is temporarily unavailable.")
        return CurrentUser.model_validate({**rows[0], "email": context.user.email})
    except (httpx.RequestError, ValueError) as error:
        raise HTTPException(503, "The account service is temporarily unavailable.") from error


@router.patch("/api/account/profile", response_model=CurrentUser)
async def update_account_profile(
    payload: UpdateProfileRequest,
    context: Authenticated,
    request: Request,
    response: Response,
) -> CurrentUser:
    response.headers["Cache-Control"] = "private, no-store"
    update_data = {k: v for k, v in payload.model_dump(exclude_unset=True).items() if v is not None}
    if not update_data:
        return context.user

    client: httpx.AsyncClient = request.app.state.supabase
    headers = {
        "Authorization": f"Bearer {context.access_token}",
        "Prefer": "return=representation",
    }
    try:
        res = await client.patch(
            "/rest/v1/profiles",
            headers=headers,
            params={"id": f"eq.{context.user.id}"},
            json=update_data,
        )
        if res.status_code == 401:
            raise unauthorized()
        if res.status_code == 403:
            raise HTTPException(403, "Profile update is not permitted.")
        if res.status_code == 400:
            logger.warning(
                "Profile update rejected with 400 for user %s: %s",
                context.user.id,
                res.text,
            )
            raise HTTPException(400, "Invalid profile update data.")
        if not res.is_success:
            raise HTTPException(503, "The account service is temporarily unavailable.")
        rows = res.json()
        if not rows or not isinstance(rows, list):
            raise HTTPException(503, "The account service is temporarily unavailable.")
        return CurrentUser.model_validate({**rows[0], "email": context.user.email})
    except (httpx.RequestError, ValueError) as error:
        raise HTTPException(503, "The account service is temporarily unavailable.") from error
