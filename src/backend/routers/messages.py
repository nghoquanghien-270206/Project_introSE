"""FastAPI router for UC-20 Direct In-App Messaging."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Request, Response

from dependencies.auth import Authenticated
from schemas.messages import (
    MessageThreadDetailResponse,
    MessageThreadListResponse,
    SendClassMessageRequest,
    SendClassMessageResponse,
    ThreadPreferenceRequest,
    ThreadPreferenceResponse,
)
from services.messages import (
    get_message_thread_detail,
    hide_own_message,
    list_message_threads,
    send_message_to_thread,
    update_thread_preference,
)

router = APIRouter(prefix="/api/messages", tags=["Direct Messaging"])


@router.get("/threads", response_model=MessageThreadListResponse)
async def get_threads(
    context: Authenticated,
    request: Request,
) -> MessageThreadListResponse:
    return await list_message_threads(request, context)


@router.get("/threads/{engagement_id}", response_model=MessageThreadDetailResponse)
async def get_thread_detail(
    engagement_id: UUID,
    context: Authenticated,
    request: Request,
) -> MessageThreadDetailResponse:
    return await get_message_thread_detail(request, context, engagement_id)


@router.post("/threads/{engagement_id}", response_model=SendClassMessageResponse, status_code=201)
async def post_thread_message(
    engagement_id: UUID,
    payload: SendClassMessageRequest,
    context: Authenticated,
    request: Request,
    response: Response,
) -> SendClassMessageResponse:
    res = await send_message_to_thread(request, context, engagement_id, payload)
    if res.idempotent_replay:
        response.status_code = 200
    return res


@router.patch("/threads/{engagement_id}/preferences", response_model=ThreadPreferenceResponse)
async def patch_thread_preferences(
    engagement_id: UUID,
    payload: ThreadPreferenceRequest,
    context: Authenticated,
    request: Request,
) -> ThreadPreferenceResponse:
    return await update_thread_preference(request, context, engagement_id, payload)


@router.delete("/threads/{engagement_id}/messages/{message_id}", status_code=204)
async def delete_own_message(
    engagement_id: UUID,
    message_id: UUID,
    context: Authenticated,
    request: Request,
) -> Response:
    await hide_own_message(request, context, engagement_id, message_id)
    return Response(status_code=204)
