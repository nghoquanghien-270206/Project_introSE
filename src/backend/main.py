import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from auth import Authenticated, CurrentAccount, CurrentUser

load_dotenv(Path(__file__).with_name(".env"))


class UpdateRoleRequest(BaseModel):
    active_role: Literal["learner", "tutor"]


class UpdateProfileRequest(BaseModel):
    display_name: Annotated[str | None, Field(max_length=100)] = None
    contact_phone: Annotated[str | None, Field(max_length=32)] = None
    avatar_url: Annotated[str | None, Field(max_length=2048)] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY")
    if not url or not key:
        raise RuntimeError("Configure SUPABASE_URL and a publishable or legacy anon key.")
    async with httpx.AsyncClient(base_url=url, headers={"apikey": key}, timeout=10) as client:
        app.state.supabase = client
        yield


app = FastAPI(title="Tutor Bridge API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("FRONTEND_ORIGIN", "http://localhost:3000")],
    allow_credentials=True,
    allow_methods=["GET", "PATCH", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/api/auth/me", response_model=CurrentUser)
async def read_current_user(user: CurrentAccount, response: Response) -> CurrentUser:
    response.headers["Cache-Control"] = "private, no-store"
    return user


@app.patch("/api/account/role", response_model=CurrentUser)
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


@app.patch("/api/account/profile", response_model=CurrentUser)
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
        if not res.is_success:
            raise HTTPException(503, "The account service is temporarily unavailable.")
        rows = res.json()
        if not rows or not isinstance(rows, list):
            raise HTTPException(503, "The account service is temporarily unavailable.")
        return CurrentUser.model_validate({**rows[0], "email": context.user.email})
    except (httpx.RequestError, ValueError) as error:
        raise HTTPException(503, "The account service is temporarily unavailable.") from error

