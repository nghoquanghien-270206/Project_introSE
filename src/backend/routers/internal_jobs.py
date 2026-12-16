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
    app_env = os.getenv("APP_ENV", "development").strip().lower()
    vercel_env = os.getenv("VERCEL_ENV", "").strip().lower()
    is_deployed = app_env in {"production", "staging"} or vercel_env in {"production", "preview"}
    if is_deployed and expected in {"", "dev-cron-secret", "CHANGE_ME_CRON_SECRET"}:
        raise HTTPException(503, "CRON_SECRET must be configured for this environment.")
    if not expected:
        expected = "dev-cron-secret"
    if not x_cron_secret or not hmac.compare_digest(
        x_cron_secret.strip().encode("utf-8"),
        expected.encode("utf-8"),
    ):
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
