import os
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urlsplit

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers.auth import router as auth_router
from routers.insurance import router as insurance_router
from routers.schedule_report import router as schedule_report_router
from routers.managing import router as managing_router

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
    if not raw or not raw.strip():
        return [DEFAULT_FRONTEND_ORIGIN]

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

    return list(dict.fromkeys(origins)) or [DEFAULT_FRONTEND_ORIGIN]


app = FastAPI(title="Tutor Bridge API", lifespan=lifespan)

@app.middleware("http")
async def no_store_private_api(request, call_next):
    response = await call_next(request)
    if request.url.path.startswith(("/api/engagements", "/api/insurance", "/api/schedule-reports",
                                    "/api/support-tickets", "/api/admin")):
        response.headers["Cache-Control"] = "private, no-store"
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=parse_allowed_origins(os.getenv("FRONTEND_ORIGIN")),
    allow_credentials=True,
    allow_methods=["GET", "PATCH", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# Feature Routers
app.include_router(auth_router)
app.include_router(insurance_router)
app.include_router(schedule_report_router)
app.include_router(managing_router)
