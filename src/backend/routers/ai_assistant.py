"""API endpoint for the Guest/Learner AI Tutor Search & Policy Assistant (UC-24)."""

from __future__ import annotations

import ipaddress
import os

from fastapi import APIRouter, Request, Response
from fastapi.responses import JSONResponse

from schemas.ai_assistant import (
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantErrorResponse,
)
from services.ai_assistant import AssistantServiceError, handle_assistant_chat

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])

LOOPBACK_HOSTS = {"127.0.0.1", "::1", "localhost", "testclient"}


def resolve_client_rate_key_ip(request: Request) -> str:
    """Resolve client IP without trusting spoofable X-Forwarded-For from untrusted external peers."""
    peer_host = request.client.host if request.client and request.client.host else "unknown"
    trust_env = os.getenv("TRUST_PROXY_HEADERS", "").strip().lower()
    is_prod = (
        os.getenv("APP_ENV", "").strip().lower() == "production"
        or os.getenv("VERCEL_ENV", "").strip().lower() == "production"
    )
    trust_forwarded = trust_env == "true" or (
        trust_env != "false" and not is_prod and peer_host in LOOPBACK_HOSTS
    )
    if trust_forwarded:
        forwarded_for = request.headers.get("x-forwarded-for", "")
        first_hop = forwarded_for.split(",")[0].strip() if forwarded_for else ""
        if first_hop:
            try:
                return str(ipaddress.ip_address(first_hop))
            except ValueError:
                pass
    return peer_host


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
    client_ip = resolve_client_rate_key_ip(request)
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
