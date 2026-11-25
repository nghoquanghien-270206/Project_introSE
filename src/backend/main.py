import os
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers.auth import router as auth_router

load_dotenv(Path(__file__).with_name(".env"))


@asynccontextmanager
async def lifespan(app: FastAPI):
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY")
    if not url or not key:
        raise RuntimeError("Configure SUPABASE_URL and a publishable or legacy anon key.")
    async with httpx.AsyncClient(base_url=url, headers={"apikey": key}, timeout=10) as client:
        app.state.supabase = client
        yield


DEFAULT_FRONTEND_ORIGIN = "http://localhost:3000"


def parse_allowed_origins(raw: str | None) -> list[str]:
    if not raw:
        return [DEFAULT_FRONTEND_ORIGIN]
    origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip().rstrip("/")]
    return origins or [DEFAULT_FRONTEND_ORIGIN]


app = FastAPI(title="Tutor Bridge API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_allowed_origins(os.getenv("FRONTEND_ORIGIN")),
    allow_credentials=True,
    allow_methods=["GET", "PATCH", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# Feature Routers
app.include_router(auth_router)
