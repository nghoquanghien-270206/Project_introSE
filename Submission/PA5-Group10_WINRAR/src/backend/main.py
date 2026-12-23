import asyncio
import logging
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
from routers.messages import router as messages_router
from routers.notifications import router as notifications_router
from routers.payments import reconcile_transfer_event, router as payments_router
from routers.payout_accounts import router as payout_accounts_router
from routers.reviews import router as reviews_router
from routers.support import router as support_router
from routers.transactions import router as transactions_router
from routers.tuition_requests import router as tuition_requests_router
from routers.tutor_cv import router as tutor_cv_router
from routers.tutor_profiles import router as tutor_profiles_router
from services.deadline_sweep import run_deadline_sweep
from services.notifications import dispatch_pending_notifications

load_dotenv(Path(__file__).with_name(".env"))
logger = logging.getLogger(__name__)


async def _background_maintenance_loop() -> None:
    """Periodically reconcile & sweep expired 24h windows and retry pending email outbox rows."""
    await asyncio.sleep(5)
    while True:
        try:
            await run_deadline_sweep(None, reconcile_callback=reconcile_transfer_event)
            await dispatch_pending_notifications(None)
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - keep background worker alive
            logger.warning("Background deadline sweep tick failed: %s", exc)
        await asyncio.sleep(60)


@asynccontextmanager
async def lifespan(app: FastAPI):
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    key = os.getenv("SUPABASE_PUBLISHABLE_KEY") or os.getenv("SUPABASE_ANON_KEY")
    if not url or not key:
        raise RuntimeError("Configure SUPABASE_URL and a publishable or legacy anon key.")
    worker_task: asyncio.Task[None] | None = None
    async with httpx.AsyncClient(base_url=url, headers={"apikey": key}, timeout=10) as client:
        app.state.supabase = client
        app.state.background_sweep_active = False
        app.state.background_sweep_task = None
        if (
            os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
            and os.getenv("DISABLE_BACKGROUND_SWEEP", "").strip().lower() not in {"1", "true"}
        ):
            worker_task = asyncio.create_task(_background_maintenance_loop())
            app.state.background_sweep_task = worker_task
            app.state.background_sweep_active = True
        try:
            yield
        finally:
            app.state.background_sweep_active = False
            app.state.background_sweep_task = None
            if worker_task is not None:
                worker_task.cancel()
                try:
                    await worker_task
                except asyncio.CancelledError:
                    pass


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
app.include_router(notifications_router)
app.include_router(messages_router)
app.include_router(reviews_router)
