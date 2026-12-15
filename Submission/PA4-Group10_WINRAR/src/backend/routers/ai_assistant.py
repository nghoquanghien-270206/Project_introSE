"""API endpoint for the Guest/Learner AI Tutor Search & Policy Assistant (UC-24)."""

from __future__ import annotations

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

from schemas.ai_assistant import (
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantErrorResponse,
)
from services.ai_assistant import AssistantServiceError, handle_assistant_chat

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])


@router.post(
    "/assistant",
    response_model=AssistantChatResponse,
    responses={
        422: {"model": AssistantErrorResponse},
        429: {"model": AssistantErrorResponse},
        502: {"model": AssistantErrorResponse},
        503: {"model": AssistantErrorResponse},
        504: {"model": AssistantErrorResponse},
    },
)
async def assistant_chat(
    payload: AssistantChatRequest,
    request: Request,
    response: Response,
) -> AssistantChatResponse | JSONResponse:
    """Process a natural-language Tutor Search or Public Policy Q&A turn."""
    response.headers["Cache-Control"] = "private, no-store"
    supabase = getattr(request.app.state, "supabase", None)
    gemini_client = getattr(request.app.state, "gemini_client", None)
    forwarded_for = request.headers.get("x-forwarded-for", "")
    first_forwarded = forwarded_for.split(",")[0].strip() if forwarded_for else ""
    client_ip = first_forwarded or (request.client.host if request.client else "unknown")
    try:
        return await handle_assistant_chat(
            payload,
            supabase=supabase,
            client_ip=client_ip,
            gemini_client=gemini_client,
        )
    except AssistantServiceError as err:
        err_payload = AssistantErrorResponse(
            code=err.code,
            message=err.message,
            criteria=err.criteria,
        )
        return JSONResponse(
            status_code=err.status_code,
            content=err_payload.model_dump(),
            headers={"Cache-Control": "private, no-store"},
        )
