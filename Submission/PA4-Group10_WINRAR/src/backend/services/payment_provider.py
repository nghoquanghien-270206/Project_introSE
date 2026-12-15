"""Payment & VietQR provider abstraction (SePay, VietQR, and deterministic local/test sandbox)."""

from __future__ import annotations

import hashlib
import hmac
import os
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote, urlencode

import httpx
from fastapi import HTTPException, Request


@dataclass(frozen=True)
class QrSessionPayload:
    reference: str
    qr_image_url: str
    qr_payload: str
    bank_name: str
    bank_bin: str
    account_no: str
    account_name: str
    amount_vnd: int


@dataclass(frozen=True)
class WebhookTransferEvent:
    provider: str
    provider_transaction_id: str
    reference: str
    amount_received_vnd: int
    bank_completed_at: datetime
    raw_payload: dict[str, Any]


def get_payment_provider_mode() -> str:
    mode = os.getenv("PAYMENT_PROVIDER_MODE", "sandbox").strip().lower() or "sandbox"
    app_env = os.getenv("APP_ENV", "development").strip().lower()
    if app_env == "production" and mode == "sandbox":
        raise HTTPException(503, "Sandbox payment provider is disabled in production.")
    if mode not in {"sepay", "vietqr", "sandbox"}:
        raise HTTPException(503, f"Unsupported PAYMENT_PROVIDER_MODE={mode!r}")
    return mode


def verify_webhook_signature(provider: str, authorization_header: str | None, raw_body: bytes) -> None:
    mode = get_payment_provider_mode()
    secret = os.getenv("PAYMENT_WEBHOOK_SECRET", "").strip()
    app_env = os.getenv("APP_ENV", "development").strip().lower()
    if app_env in {"production", "staging"} and secret in {"", "sandbox-webhook-secret"}:
        raise HTTPException(503, "PAYMENT_WEBHOOK_SECRET must be configured for this environment.")
    if mode == "sandbox" and not secret:
        secret = "sandbox-webhook-secret"

    if not secret:
        raise HTTPException(503, "PAYMENT_WEBHOOK_SECRET is not configured.")
    if not authorization_header:
        raise HTTPException(401, "Missing webhook authorization header.")

    auth = authorization_header.strip()
    # Support both SePay "Apikey <secret>" / "Bearer <secret>" and HMAC-SHA256 hex digest ("sha256=<hex>")
    if auth.lower().startswith(("apikey ", "bearer ")):
        supplied = auth.split(" ", 1)[1].strip()
        if hmac.compare_digest(supplied, secret):
            return
    elif auth.lower().startswith("sha256="):
        supplied_sig = auth.split("=", 1)[1].strip().lower()
        expected_sig = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest().lower()
        if hmac.compare_digest(supplied_sig, expected_sig):
            return

    raise HTTPException(401, f"Invalid webhook signature for provider {provider}.")


def parse_webhook_event(provider: str, payload: dict[str, Any]) -> WebhookTransferEvent:
    provider_tx_id = str(
        payload.get("provider_transaction_id")
        or payload.get("id")
        or payload.get("referenceCode")
        or ""
    ).strip()
    reference = str(payload.get("reference") or payload.get("code") or payload.get("content") or "").strip()
    raw_amount = payload.get("amount_received_vnd") if "amount_received_vnd" in payload else payload.get("transferAmount")
    raw_time = payload.get("bank_completed_at") or payload.get("transactionDate")

    if not provider_tx_id or raw_amount is None or not raw_time:
        raise HTTPException(422, "Incomplete webhook transfer payload.")

    try:
        amount_vnd = int(raw_amount)
    except (TypeError, ValueError) as exc:
        raise HTTPException(422, "Invalid webhook transfer amount.") from exc
    if amount_vnd <= 0:
        raise HTTPException(422, "Transfer amount must be positive.")

    try:
        if isinstance(raw_time, str):
            normalized = raw_time.strip().replace("Z", "+00:00").replace(" ", "T")
            dt = datetime.fromisoformat(normalized)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
        else:
            raise ValueError("Unsupported timestamp format")
    except ValueError as exc:
        raise HTTPException(422, "Invalid bank_completed_at timestamp.") from exc

    return WebhookTransferEvent(
        provider=provider,
        provider_transaction_id=provider_tx_id,
        reference=reference,
        amount_received_vnd=amount_vnd,
        bank_completed_at=dt,
        raw_payload=payload,
    )


async def generate_vietqr_session(reference: str, amount_vnd: int) -> QrSessionPayload:
    mode = get_payment_provider_mode()
    bank_bin = os.getenv("VIETQR_BANK_BIN", "970436").strip() or "970436"
    account_no = os.getenv("VIETQR_ACCOUNT_NO", "1029384756").strip() or "1029384756"
    account_name = os.getenv("VIETQR_ACCOUNT_NAME", "CONG TY TUTORBRIDGE").strip() or "CONG TY TUTORBRIDGE"
    bank_name = "Vietcombank" if bank_bin == "970436" else f"Ngan hang {bank_bin}"

    if mode in ("sepay", "vietqr"):
        if not os.getenv("VIETQR_ACCOUNT_NO", "").strip() or not os.getenv("VIETQR_BANK_BIN", "").strip():
            raise HTTPException(503, "VietQR merchant bank account credentials are missing.")

    query = urlencode({"amount": amount_vnd, "addInfo": reference, "accountName": account_name})
    qr_url = (
        f"https://img.vietqr.io/image/{bank_bin}-{account_no}-compact2.png?{query}"
        if mode != "sandbox"
        else "data:image/svg+xml," + quote(
            '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">'
            '<rect width="240" height="240" fill="white"/>'
            '<rect x="12" y="12" width="216" height="216" rx="12" fill="#f3f4f6" stroke="#374151"/>'
            '<text x="120" y="108" text-anchor="middle" font-family="sans-serif" font-size="22">SANDBOX</text>'
            '<text x="120" y="142" text-anchor="middle" font-family="sans-serif" font-size="14">No bank transfer</text></svg>'
        )
    )
    return QrSessionPayload(
        reference=reference,
        qr_image_url=qr_url,
        qr_payload=f"VIETQR|{bank_bin}|{account_no}|{amount_vnd}|{reference}",
        bank_name=bank_name,
        bank_bin=bank_bin,
        account_no=account_no,
        account_name=account_name,
        amount_vnd=amount_vnd,
    )


async def lookup_transfer_by_reference(
    request: Request | None,
    reference: str,
) -> WebhookTransferEvent | None:
    """Query SePay / VietQR transaction lookup API (used strictly during uncertain-session check & before deadline expiry)."""
    mode = get_payment_provider_mode()
    injected = getattr(getattr(request, "app", None), "state", None)
    provider_http: httpx.AsyncClient | None = getattr(injected, "payment_provider_http", None) if injected else None

    if mode == "sandbox":
        if provider_http is None:
            return None
        res = await provider_http.get("/transactions", params={"reference": reference})
        if not res.is_success:
            return None
        items = res.json().get("transactions", [])
        return parse_webhook_event(mode, items[0]) if items else None

    if mode == "sepay":
        base_url = os.getenv("SEPAY_API_BASE_URL", "https://my.sepay.vn/userapi").rstrip("/")
        token = os.getenv("SEPAY_API_TOKEN", "").strip()
        if not token:
            return None
        client_ctx = provider_http or httpx.AsyncClient(base_url=base_url, timeout=8)
        should_close = provider_http is None
        try:
            res = await client_ctx.get(
                "/transactions/list",
                headers={"Authorization": f"Bearer {token}"},
                params={"limit": "20"},
            )
            if not res.is_success:
                return None
            for item in res.json().get("transactions", []):
                content = str(item.get("transaction_content") or "")
                if reference in content:
                    return parse_webhook_event(
                        "sepay",
                        {
                            "provider_transaction_id": item.get("id") or item.get("reference_number"),
                            "reference": reference,
                            "amount_received_vnd": item.get("amount_in"),
                            "bank_completed_at": item.get("transaction_date"),
                        },
                    )
        finally:
            if should_close:
                await client_ctx.aclose()
    return None
