import logging

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

from dependencies.auth import Authenticated, profile_columns, unauthorized
from schemas.auth import CurrentUser, UpdateProfileRequest, UpdateRoleRequest
from services.deadline_sweep import has_privileged_access
from services.privileged_supabase import privileged_client

logger = logging.getLogger(__name__)
router = APIRouter(tags=["Auth & Account"])


async def _sync_verified_tutor_flag(
    request: Request,
    user: CurrentUser,
    access_token: str,
) -> CurrentUser:
    """Self-heal profiles.is_tutor when an approved tutor profile exists in tutor_profiles."""
    if user.is_tutor:
        return user
    try:
        if has_privileged_access(request):
            async with privileged_client(request) as priv:
                tp_res = await priv.get(
                    "/rest/v1/tutor_profiles",
                    params={
                        "account_id": f"eq.{user.id}",
                        "verification_status": "eq.verified",
                        "select": "id",
                        "limit": "1",
                    },
                )
                rows = tp_res.json() if tp_res.is_success and isinstance(tp_res.json(), list) else []
                if rows:
                    patch_res = await priv.patch(
                        "/rest/v1/profiles",
                        headers={"Prefer": "return=representation"},
                        params={"id": f"eq.{user.id}", "select": profile_columns},
                        json={"is_tutor": True},
                    )
                    if patch_res.is_success:
                        return user.model_copy(update={"is_tutor": True})
        else:
            client: httpx.AsyncClient = request.app.state.supabase
            tp_res = await client.get(
                "/rest/v1/tutor_profiles",
                headers={"Authorization": f"Bearer {access_token}"},
                params={
                    "account_id": f"eq.{user.id}",
                    "verification_status": "eq.verified",
                    "select": "id",
                    "limit": "1",
                },
            )
            rows = tp_res.json() if tp_res.is_success and isinstance(tp_res.json(), list) else []
            if rows:
                return user.model_copy(update={"is_tutor": True})
    except Exception as exc:  # noqa: BLE001 - non-blocking profile flag sync
        logger.warning("Verified tutor flag sync skipped for %s: %s", user.id, exc)
    return user


@router.get("/api/auth/me", response_model=CurrentUser)
async def read_current_user(
    context: Authenticated,
    request: Request,
    response: Response,
) -> CurrentUser:
    response.headers["Cache-Control"] = "private, no-store"
    return await _sync_verified_tutor_flag(request, context.user, context.access_token)


@router.patch("/api/account/role", response_model=CurrentUser)
async def update_active_role(
    payload: UpdateRoleRequest,
    context: Authenticated,
    request: Request,
    response: Response,
) -> CurrentUser:
    response.headers["Cache-Control"] = "private, no-store"
    effective_user = context.user
    if payload.active_role == "tutor" and not effective_user.is_tutor:
        effective_user = await _sync_verified_tutor_flag(request, effective_user, context.access_token)
        if not effective_user.is_tutor:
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
            params={"id": f"eq.{context.user.id}", "select": profile_columns},
            json={"active_role": payload.active_role},
        )
        if res.status_code == 401:
            raise unauthorized()
        if res.status_code in (400, 403):
            if payload.active_role == "tutor":
                raise HTTPException(403, "Tutor mode requires approved tutor status.")
            logger.warning(
                "Learner role switch rejected with %s for user %s: %s",
                res.status_code,
                context.user.id,
                res.text[:200],
            )
            raise HTTPException(503, "The account service is temporarily unavailable.")
        if not res.is_success:
            raise HTTPException(503, "The account service is temporarily unavailable.")
        rows = res.json()
        if not rows or not isinstance(rows, list):
            raise HTTPException(503, "The account service is temporarily unavailable.")
        return CurrentUser.model_validate({**rows[0], "email": effective_user.email})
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
