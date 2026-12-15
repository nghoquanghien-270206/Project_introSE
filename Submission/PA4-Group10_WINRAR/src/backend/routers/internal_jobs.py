"""Cron-authenticated internal scheduled workers for deadline sweeps and X5 notification delivery."""

from __future__ import annotations

import hmac
import os

from fastapi import APIRouter, Header, HTTPException, Request

from routers.payments import reconcile_transfer_event
from services.deadline_sweep import run_deadline_sweep
from services.notifications import dispatch_pending_notifications

router = APIRouter(prefix="/api/internal/jobs", tags=["Internal Workers"])


def verify_cron_secret(x_cron_secret: str | None) -> None:
    expected = os.getenv("CRON_SECRET", "").strip()
    if os.getenv("APP_ENV", "development").strip().lower() in {"production", "staging"} and expected in {"", "dev-cron-secret"}:
        raise HTTPException(503, "CRON_SECRET must be configured for this environment.")
    if not expected:
        if os.getenv("APP_ENV", "development").strip().lower() == "production":
            raise HTTPException(503, "CRON_SECRET is not configured.")
        expected = "dev-cron-secret"
    if not x_cron_secret or not hmac.compare_digest(x_cron_secret.strip(), expected):
        raise HTTPException(401, "Invalid cron secret.")


@router.post("/deadline-sweep")
async def trigger_deadline_sweep(
    request: Request,
    x_cron_secret: str | None = Header(default=None, alias="X-Cron-Secret"),
) -> dict[str, int]:
    verify_cron_secret(x_cron_secret)
    return await run_deadline_sweep(request, reconcile_callback=reconcile_transfer_event)


@router.post("/notifications-dispatch")
async def trigger_notifications_dispatch(
    request: Request,
    x_cron_secret: str | None = Header(default=None, alias="X-Cron-Secret"),
) -> dict[str, int]:
    verify_cron_secret(x_cron_secret)
    return await dispatch_pending_notifications(request)
