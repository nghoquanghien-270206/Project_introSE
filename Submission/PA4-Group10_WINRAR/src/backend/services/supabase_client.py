"""User-JWT PostgREST/RPC helper preserving RLS and caller auth.uid()."""

from __future__ import annotations

from typing import Any

import httpx
from fastapi import HTTPException, Request


def raise_upstream_error(response: httpx.Response, default_detail: str = "Service error.") -> None:
    """Map Supabase PostgREST/RPC HTTP errors cleanly to API status codes."""
    if response.status_code == 401:
        raise HTTPException(401, "Sign in with a verified account.", headers={"WWW-Authenticate": "Bearer"})
    if response.status_code == 403:
        raise HTTPException(403, default_detail)

    message = default_detail
    code = None
    try:
        body = response.json()
        if isinstance(body, dict):
            message = body.get("message") or body.get("detail") or body.get("hint") or default_detail
            code = body.get("code")
    except ValueError:
        pass

    if response.status_code == 409 or code in {"23505", "P0001"}:
        if any(tag in message for tag in ("forbidden", "Tutor Mode required", "Learner owner", "Admin privileges")):
            raise HTTPException(403, message)
        if any(
            tag in message
            for tag in (
                "19-A4",
                "18-A12",
                "22-A3",
                "FR-018",
                "FR-013",
                "FR-031",
                "17a-A6",
                "expired",
                "already",
                "conflict",
                "immutable",
                "Duplicate",
                "cannot",
                "Already",
            )
        ):
            raise HTTPException(409, message)

    if response.status_code in (400, 422):
        if any(tag in message for tag in ("forbidden", "Tutor Mode required", "Learner owner", "Admin privileges")):
            raise HTTPException(403, message)
        if any(tag in message for tag in ("19-A4", "18-A12", "22-A3", "FR-018", "expired", "already", "immutable")):
            raise HTTPException(409, message)
        raise HTTPException(422, message)

    if response.status_code == 404:
        raise HTTPException(404, message)

    raise HTTPException(503, "Database service temporarily unavailable.")


async def user_rest_get(
    request: Request,
    token: str,
    path: str,
    params: dict[str, str] | None = None,
) -> Any:
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.get(
        f"/rest/v1/{path.lstrip('/')}",
        headers={"Authorization": f"Bearer {token}"},
        params=params or {},
    )
    if not res.is_success:
        raise_upstream_error(res)
    return res.json()


async def user_rest_insert(
    request: Request,
    token: str,
    table: str,
    payload: dict[str, Any] | list[dict[str, Any]],
) -> Any:
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.post(
        f"/rest/v1/{table}",
        headers={
            "Authorization": f"Bearer {token}",
            "Prefer": "return=representation",
        },
        json=payload,
    )
    if not res.is_success:
        raise_upstream_error(res)
    return res.json()


async def user_rest_patch(
    request: Request,
    token: str,
    table: str,
    params: dict[str, str],
    payload: dict[str, Any],
) -> Any:
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.patch(
        f"/rest/v1/{table}",
        headers={
            "Authorization": f"Bearer {token}",
            "Prefer": "return=representation",
        },
        params=params,
        json=payload,
    )
    if not res.is_success:
        raise_upstream_error(res)
    return res.json()


async def user_rpc(
    request: Request,
    token: str,
    fn_name: str,
    args: dict[str, Any] | None = None,
) -> Any:
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.post(
        f"/rest/v1/rpc/{fn_name}",
        headers={"Authorization": f"Bearer {token}"},
        json=args or {},
    )
    if not res.is_success:
        raise_upstream_error(res)
    return res.json()
