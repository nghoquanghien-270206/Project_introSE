import os
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers.admin_disputes import router as admin_disputes_router
from routers.ai_assistant import router as ai_assistant_router
from routers.applications import router as applications_router
from routers.auth import router as auth_router
from routers.bookings import router as bookings_router
from routers.classes import router as classes_router
from routers.internal_jobs import router as internal_jobs_router
from routers.payments import router as payments_router
from routers.payout_accounts import router as payout_accounts_router
from routers.support import router as support_router
from routers.transactions import router as transactions_router
from routers.tuition_requests import router as tuition_requests_router
from routers.tutor_cv import router as tutor_cv_router
from routers.tutor_profiles import router as tutor_profiles_router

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


DEFAULT_FRONTEND_ORIGINS = ["http://localhost:3000", "http://127.0.0.1:3000"]


def parse_allowed_origins(raw: str | None) -> list[str]:
    if not raw or not raw.strip():
        return list(DEFAULT_FRONTEND_ORIGINS)

    origins: list[str] = []
    for item in raw.split(","):
        candidate = item.strip()
        if not candidate:
            continue
        if "*" in candidate:
            raise ValueError("Wildcard '*' is not allowed in FRONTEND_ORIGIN when allow_credentials=True.")

        normalized = candidate.rstrip("/")
        parsed = urlsplit(normalized)
        if (
            parsed.scheme not in ("http", "https")
            or not parsed.netloc
            or parsed.username
            or parsed.password
            or parsed.path
            or parsed.query
            or parsed.fragment
        ):
            raise ValueError(
                f"Invalid FRONTEND_ORIGIN entry {candidate!r}. Expected scheme://host[:port] without path or query."
            )
        origins.append(f"{parsed.scheme}://{parsed.netloc}")

    return list(dict.fromkeys(origins)) or list(DEFAULT_FRONTEND_ORIGINS)


app = FastAPI(title="Tutor Bridge API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_allowed_origins(os.getenv("FRONTEND_ORIGIN")),
    allow_credentials=True,
    allow_methods=["GET", "PATCH", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# Feature Routers
app.include_router(auth_router)
app.include_router(tuition_requests_router)
app.include_router(classes_router)
app.include_router(applications_router)
app.include_router(tutor_profiles_router)
app.include_router(payout_accounts_router)
app.include_router(tutor_cv_router)
app.include_router(ai_assistant_router)
app.include_router(bookings_router)
app.include_router(transactions_router)
app.include_router(payments_router)
app.include_router(support_router)
app.include_router(admin_disputes_router)
app.include_router(internal_jobs_router)
