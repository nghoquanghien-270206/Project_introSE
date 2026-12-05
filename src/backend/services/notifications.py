"""Shared X5 transactional email outbox & deduplication delivery service."""

from __future__ import annotations

import logging
import os
import smtplib
import asyncio
from datetime import datetime, timezone
from email.message import EmailMessage
from urllib.parse import quote
from typing import Any
from uuid import UUID

import httpx
from fastapi import Request

from services.privileged_supabase import privileged_client

logger = logging.getLogger(__name__)


async def confirmed_account_email(request: Request | None, account_id: str | UUID) -> str | None:
    """Look up the recipient from Supabase Auth; never send to a synthetic .local address."""
    async with privileged_client(request) as client:
        response = await client.get(f"/auth/v1/admin/users/{account_id}")
    if not response.is_success:
        return None
    user = response.json()
    if not isinstance(user, dict) or not user.get("email_confirmed_at"):
        return None
    email = str(user.get("email") or "").strip()
    return email if "@" in email and not email.endswith(".local") else None


async def enqueue_notification(
    request: Request | None,
    *,
    source_event_type: str,
    source_event_id: str | UUID,
    recipient_id: str | UUID,
    recipient_email: str,
    template_key: str,
) -> dict[str, Any] | None:
    """Insert deduplicated record into public.email_notifications and attempt delivery without rolling back domain state."""
    if not recipient_email or "@" not in recipient_email:
        return None
    try:
        if recipient_email.endswith("@tutorbridge.local"):
            recipient_email = await confirmed_account_email(request, recipient_id) or ""
    except Exception:  # noqa: BLE001 - lookup must never block the domain event
        logger.exception("Email recipient lookup failed for %s", recipient_id)
        return None
    if not recipient_email:
        return None

    row_payload = {
        "source_event_type": source_event_type,
        "source_event_id": str(source_event_id),
        "recipient_id": str(recipient_id),
        "recipient_email": recipient_email,
        "template_key": template_key,
        "status": "pending",
    }

    try:
        async with privileged_client(request) as client:
            res = await client.post(
                "/rest/v1/email_notifications",
                headers={"Prefer": "resolution=ignore-duplicates,return=representation"},
                json=row_payload,
            )
            if not res.is_success:
                logger.warning("Failed to enqueue email_notification %s: %s", template_key, res.text)
                return None
            rows = res.json()
            if not rows:
                # Duplicate event ignored cleanly by UNIQUE (source_event_type, source_event_id, recipient_id, template_key)
                existing = await client.get(
                    "/rest/v1/email_notifications",
                    params={
                        "source_event_type": f"eq.{source_event_type}",
                        "source_event_id": f"eq.{source_event_id}",
                        "recipient_id": f"eq.{recipient_id}",
                        "template_key": f"eq.{template_key}",
                        "limit": "1",
                    },
                )
                existing_rows = existing.json() if existing.is_success else []
                return existing_rows[0] if existing_rows else None
            record = rows[0]
        return await deliver_notification_row(request, record)
    except Exception:  # noqa: BLE001 - email failure must not roll back the originating action
        logger.exception("Failed to enqueue or deliver %s notification", template_key)
        return None


async def deliver_notification_row(
    request: Request | None,
    record: dict[str, Any],
) -> dict[str, Any]:
    """Attempt outbound send for an already-persisted email_notifications row (safe for independent retry)."""
    if record.get("status") == "sent":
        return record

    if str(record.get("recipient_email") or "").endswith("@tutorbridge.local"):
        try:
            resolved_email = await confirmed_account_email(request, record["recipient_id"])
        except Exception:  # noqa: BLE001
            resolved_email = None
        if not resolved_email:
            logger.warning("Notification %s has no confirmed recipient email", record.get("id"))
            return record
        record = {**record, "recipient_email": resolved_email}

    provider = os.getenv("EMAIL_PROVIDER", "disabled").strip().lower()
    attempt_count = int(record.get("attempt_count", 0))
    now_iso = datetime.now(timezone.utc).isoformat()
    subject = render_subject(record.get("template_key", ""))
    body_text = render_body(record.get("template_key", ""), record)

    status = "pending"
    provider_message_id: str | None = None
    last_error: str | None = None

    if provider == "disabled":
        logger.info(
            "[EMAIL_PROVIDER=disabled] Notification recorded as pending (not sent) for %s -> %s (id=%s)",
            record.get("template_key"),
            record.get("recipient_email"),
            record.get("id"),
        )
        last_error = "EMAIL_PROVIDER=disabled: chưa gửi email thực tế."
    else:
        attempt_count += 1
        try:
            if provider == "resend":
                api_key = os.getenv("RESEND_API_KEY", "").strip()
                sender = os.getenv("EMAIL_FROM", "no-reply@tutorbridge.example").strip()
                if not api_key:
                    raise RuntimeError("RESEND_API_KEY is not configured.")
                async with httpx.AsyncClient(timeout=10) as email_client:
                    resp = await email_client.post(
                        "https://api.resend.com/emails",
                        headers={"Authorization": f"Bearer {api_key}"},
                        json={
                            "from": sender,
                            "to": [record["recipient_email"]],
                            "subject": subject,
                            "text": body_text,
                        },
                    )
                    if not resp.is_success:
                        raise RuntimeError(f"Resend error {resp.status_code}: {resp.text[:200]}")
                    provider_message_id = str(resp.json().get("id") or "")
                    status = "sent"
            elif provider == "smtp":
                host = os.getenv("SMTP_HOST", "").strip()
                port = int(os.getenv("SMTP_PORT", "587"))
                user = os.getenv("SMTP_USER", "").strip()
                password = os.getenv("SMTP_PASSWORD", "").strip()
                sender = os.getenv("EMAIL_FROM", "no-reply@tutorbridge.example").strip()
                if not host:
                    raise RuntimeError("SMTP_HOST is not configured.")
                msg = EmailMessage()
                msg["Subject"] = subject
                msg["From"] = sender
                msg["To"] = record["recipient_email"]
                msg.set_content(body_text)
                def send_smtp() -> None:
                    with smtplib.SMTP(host, port, timeout=10) as smtp:
                        smtp.starttls()
                        if user and password:
                            smtp.login(user, password)
                        smtp.send_message(msg)

                await asyncio.to_thread(send_smtp)
                provider_message_id = f"smtp:{record.get('id')}"
                status = "sent"
            else:
                raise RuntimeError(f"Unsupported EMAIL_PROVIDER={provider!r}")
        except Exception as exc:  # noqa: BLE001 - notification failure never fails financial state
            status = "failed"
            last_error = str(exc)[:500]
            logger.warning("Email delivery failed for %s: %s", record.get("id"), last_error)

    patch_payload: dict[str, Any] = {
        "recipient_email": record["recipient_email"],
        "status": status,
        "attempt_count": attempt_count,
        "last_error": last_error,
        "updated_at": now_iso,
    }
    if provider != "disabled":
        patch_payload["last_attempt_at"] = now_iso
    if status == "sent":
        patch_payload["sent_at"] = now_iso
        patch_payload["provider_message_id"] = provider_message_id

    try:
        async with privileged_client(request) as client:
            res = await client.patch(
                "/rest/v1/email_notifications",
                headers={"Prefer": "return=representation"},
                params={"id": f"eq.{record['id']}"},
                json=patch_payload,
            )
            if res.is_success and isinstance(res.json(), list) and res.json():
                return res.json()[0]
    except (httpx.RequestError, ValueError):
        logger.exception("Failed to persist email delivery state for %s", record.get("id"))
    return {**record, **patch_payload}


async def dispatch_pending_notifications(request: Request | None, limit: int = 50) -> dict[str, int]:
    """Batch retry pending/failed X5 notifications without altering financial/booking state."""
    async with privileged_client(request) as client:
        res = await client.get(
            "/rest/v1/email_notifications",
            params={
                "status": "in.(pending,failed)",
                "order": "created_at.asc",
                "limit": str(limit),
            },
        )
        rows = res.json() if res.is_success and isinstance(res.json(), list) else []

    sent = 0
    failed = 0
    skipped_disabled = 0
    for row in rows:
        updated = await deliver_notification_row(request, row)
        if updated.get("status") == "sent":
            sent += 1
        elif os.getenv("EMAIL_PROVIDER", "disabled").strip().lower() == "disabled":
            skipped_disabled += 1
        else:
            failed += 1
    return {"checked": len(rows), "sent": sent, "failed": failed, "skipped_disabled": skipped_disabled}


def render_subject(template_key: str) -> str:
    subjects = {
        "payment_receipt": "TutorBridge · Xác nhận thanh toán",
        "class_assigned_reserve_closed": "TutorBridge · Lớp học đã được giao cho gia sư khác",
        "selection_expired_cancelled": "TutorBridge · Hết hạn thanh toán lượt chọn lớp",
        "schedule_report_submitted": "TutorBridge · Thông báo lịch học mới từ gia sư",
        "schedule_report_overdue": "TutorBridge · Nhắc nhở thông báo lịch học",
        "ticket_submitted": "TutorBridge · Đã tiếp nhận yêu cầu hỗ trợ",
        "arbitration_decided": "TutorBridge · Kết quả thẩm định yêu cầu hỗ trợ",
        "payout_completed": "TutorBridge · Đã hoàn tiền / hoàn cọc thành công",
        "class_match_alert": "TutorBridge · Có lớp học mới phù hợp với bạn",
    }
    return subjects.get(template_key, "TutorBridge · Thông báo hệ thống")


def _web_origin() -> str:
    origins = [item.strip().rstrip("/") for item in os.getenv("FRONTEND_ORIGIN", "").split(",")]
    valid = [item for item in origins if item.startswith(("https://", "http://"))]
    return next((item for item in valid if "localhost" not in item and "127.0.0.1" not in item),
                valid[0] if valid else "http://localhost:3000")


def render_body(template_key: str, record: dict[str, Any] | None = None) -> str:
    """Compose safe text from the durable outbox row, so retries need no request context."""
    record = record or {}
    source_id = quote(str(record.get("source_event_id") or ""), safe="")
    origin = _web_origin()
    messages = {
        "schedule_report_submitted": ("Gia sư đã gửi thông báo lịch học mới. Vui lòng xem và xác nhận thông tin lịch trong tài khoản của bạn.", "/bookings"),
        "schedule_report_overdue": ("Bạn chưa gửi thông báo lịch học đúng hạn. Vui lòng kiểm tra lớp học và báo lịch sớm.", "/bookings"),
        "selection_expired_cancelled": ("Thời hạn thanh toán cho lượt được chọn nhận lớp đã kết thúc. Vui lòng xem trạng thái mới nhất của lớp.", "/bookings"),
        "class_assigned_reserve_closed": ("Lớp bạn quan tâm đã được giao cho gia sư khác. Bạn có thể xem các lớp đang tuyển.", "/classes"),
        "payment_receipt": ("Khoản thanh toán của bạn đã được đối soát. Vui lòng xem biên nhận và trạng thái khoản thanh toán trong tài khoản.", "/transactions"),
        "payout_completed": ("Khoản hoàn tiền hoặc hoàn cọc đã được Admin xác nhận chuyển khoản. Vui lòng kiểm tra thông tin giao dịch trong tài khoản.", "/transactions"),
        "class_match_alert": ("Có yêu cầu học mới phù hợp với môn học, khối lớp và hình thức giảng dạy bạn đã đăng ký. Vui lòng xem lớp còn tuyển trước khi ứng tuyển.", f"/classes/{source_id}" if source_id else "/classes"),
        "ticket_submitted": ("TutorBridge đã tiếp nhận yêu cầu hỗ trợ của bạn. Bạn có thể xem trạng thái xử lý trong tài khoản.", "/support"),
        "arbitration_decided": ("Yêu cầu hỗ trợ đã có kết quả thẩm định. Vui lòng đăng nhập để xem quyết định và các bước tiếp theo.", "/support"),
    }
    message, path = messages.get(template_key, ("Bạn có thông báo mới từ TutorBridge. Vui lòng đăng nhập để xem chi tiết.", "/"))
    return f"{message}\n\nXem trên TutorBridge: {origin}{path}\n\nNếu bạn không thực hiện hoạt động này, hãy liên hệ bộ phận Hỗ trợ."
