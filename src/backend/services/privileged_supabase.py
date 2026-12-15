"""Strictly isolated Supabase service_role helper.

Allowed callers ONLY:
  - Inbound payment webhooks (payments.py)
  - Provider transfer reconciliation lookup / deadline sweeps (deadline_sweep.py / payments.py)
  - Short-lived (120 s) signed URL generation after User-JWT authorization (support.py / transactions.py / admin_disputes.py)
  - Shared X5 email_notifications worker (notifications.py)
  - UC-25 AI CV reservation finalization after verified Tutor-JWT authorization (tutor_cv.py)
Never import or use for ordinary user/admin CRUD queries.
"""

from __future__ import annotations

import logging
import os
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

import httpx
from fastapi import HTTPException, Request

logger = logging.getLogger(__name__)


def get_service_role_key() -> str:
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not key:
        raise HTTPException(503, "Privileged Supabase service configuration is missing.")
    return key


@asynccontextmanager
async def privileged_client(request: Request | None = None) -> AsyncIterator[httpx.AsyncClient]:
    """Yield an AsyncClient configured with SUPABASE_SERVICE_ROLE_KEY."""
    injected = getattr(getattr(request, "app", None), "state", None)
    mock_client = getattr(injected, "supabase_privileged", None) if injected is not None else None
    if mock_client is not None:
        yield mock_client
        return

    base_url = os.getenv("SUPABASE_URL", "").rstrip("/")
    service_key = get_service_role_key()
    if not base_url:
        raise HTTPException(503, "SUPABASE_URL is not configured.")

    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
    }
    async with httpx.AsyncClient(base_url=base_url, headers=headers, timeout=10) as client:
        yield client


async def create_signed_evidence_url(
    request: Request | None,
    storage_path: str,
    expires_in_seconds: int = 120,
) -> str | None:
    """Issue a short-lived signed URL for a file inside private bucket `insurance-evidence`."""
    cleaned = (storage_path or "").strip().lstrip("/")
    if not cleaned or cleaned.startswith("http://") or cleaned.startswith("https://"):
        return None
    if expires_in_seconds <= 0 or expires_in_seconds > 300:
        expires_in_seconds = 120

    try:
        async with privileged_client(request) as client:
            res = await client.post(
                f"/storage/v1/object/sign/insurance-evidence/{cleaned}",
                json={"expiresIn": expires_in_seconds},
            )
            if not res.is_success:
                return None
            data: dict[str, Any] = res.json()
            signed_path = data.get("signedURL") or data.get("signedUrl")
            if not signed_path or not isinstance(signed_path, str):
                return None
            if signed_path.startswith("http://") or signed_path.startswith("https://"):
                return signed_path
            base_url = str(client.base_url).rstrip("/")
            if not signed_path.startswith("/storage/v1"):
                signed_path = f"/storage/v1{signed_path if signed_path.startswith('/') else '/' + signed_path}"
            return f"{base_url}{signed_path}"
    except Exception as exc:  # noqa: BLE001 - non-blocking evidence URL signing
        logger.warning("Failed to create signed evidence URL for %s: %s", cleaned, exc)
        return None
