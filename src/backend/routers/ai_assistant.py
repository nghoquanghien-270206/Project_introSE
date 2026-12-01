"""API endpoints for the Guest/Learner MCP AI Tutor Search & Policy Assistant (UC-24)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from dependencies.auth import AuthContext, get_auth_context
from schemas.ai_assistant import (
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantErrorResponse,
    McpToolManifestResponse,
)
from services.ai_assistant import TOOL_REGISTRY, AssistantServiceError, handle_assistant_chat

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])

optional_bearer = HTTPBearer(auto_error=False)


async def get_optional_auth_context(
    request: Request,
    response: Response,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(optional_bearer)],
) -> AuthContext | None:
    """Allow Guest access when no Authorization header is sent; fail closed (401) if a token is sent."""
    response.headers["Cache-Control"] = "private, no-store"
    if credentials is None:
        return None
    return await get_auth_context(request, response, credentials)


OptionalAuth = Annotated[AuthContext | None, Depends(get_optional_auth_context)]


@router.get("/assistant/tools", response_model=McpToolManifestResponse)
async def list_assistant_tools(
    response: Response,
    auth: OptionalAuth,
) -> McpToolManifestResponse:
    """Return read-only MCP tool definitions permitted for the caller's session role."""
    response.headers["Cache-Control"] = "private, no-store"
    role_scope, tools = TOOL_REGISTRY.list_tools_for(auth)
    return McpToolManifestResponse(role_scope=role_scope, tools=tools)  # type: ignore[arg-type]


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
    auth: OptionalAuth,
) -> AssistantChatResponse | JSONResponse:
    """Process a natural-language Tutor Search, Policy Q&A, or Learner lookup turn."""
    response.headers["Cache-Control"] = "private, no-store"
    supabase = getattr(request.app.state, "supabase", None)
    gemini_client = getattr(request.app.state, "gemini_client", None)
    client_ip = request.client.host if request.client else "unknown"
    try:
        return await handle_assistant_chat(
            payload,
            supabase=supabase,
            auth=auth,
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
