"""User-scoped In-App Notification Bell REST API router (/api/notifications)."""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Query, Request, Response

from dependencies.auth import Authenticated
from services.supabase_client import user_rest_get, user_rpc

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("")
async def list_my_notifications(
    auth: Authenticated,
    request: Request,
    response: Response,
    limit: int = Query(default=20, ge=1, le=50),
) -> dict[str, Any]:
    response.headers["Cache-Control"] = "private, no-store"
    items = await user_rest_get(
        request,
        auth.access_token,
        "user_notifications",
        {
            "select": "id,target_area,source_event_type,source_event_id,template_key,title,body,action_href,read_at,created_at",
            "order": "created_at.desc",
            "limit": str(limit),
        },
    )
    unread_rows = await user_rest_get(
        request,
        auth.access_token,
        "user_notifications",
        {
            "select": "id",
            "read_at": "is.null",
        },
    )
    return {
        "items": items,
        "unread_count": len(unread_rows),
    }


@router.post("/read-all")
async def mark_all_notifications_read(
    auth: Authenticated,
    request: Request,
    response: Response,
) -> dict[str, Any]:
    response.headers["Cache-Control"] = "private, no-store"
    result = await user_rpc(
        request,
        auth.access_token,
        "mark_user_notifications_read",
        {"p_notification_id": None},
    )
    return result if isinstance(result, dict) else {"updated_count": 0, "unread_count": 0}


@router.post("/{notification_id}/read")
async def mark_single_notification_read(
    notification_id: UUID,
    auth: Authenticated,
    request: Request,
    response: Response,
) -> dict[str, Any]:
    response.headers["Cache-Control"] = "private, no-store"
    result = await user_rpc(
        request,
        auth.access_token,
        "mark_user_notifications_read",
        {"p_notification_id": str(notification_id)},
    )
    return result if isinstance(result, dict) else {"updated_count": 0, "unread_count": 0}
