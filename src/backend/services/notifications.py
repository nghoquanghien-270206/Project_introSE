"""Shared X5 transactional email outbox & deduplication delivery service."""

from __future__ import annotations

import logging
import os
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage
from typing import Any
from uuid import UUID

import httpx
from fastapi import Request

from services.privileged_supabase import privileged_client

logger = logging.getLogger(__name__)


async def resolve_confirmed_account_email(
    request: Request | None,
    account_id: str | UUID,
) -> str | None:
    """Resolve verified Auth account email exclusively when email_confirmed_at is non-null."""
    try:
        async with privileged_client(request) as client:
            res = await client.get(f"/auth/v1/admin/users/{account_id}")
    except Exception as exc:  # noqa: BLE001 - non-blocking confirmed email lookup
        logger.warning("Failed to resolve confirmed account email for %s: %s", account_id, exc)
        return None

    if not res.is_success:
        logger.warning("Auth admin lookup returned %s for %s", res.status_code, account_id)
        return None

    try:
        payload = res.json()
    except Exception:  # noqa: BLE001
        return None

    if not isinstance(payload, dict):
        return None
    user_obj = payload.get("user") if isinstance(payload.get("user"), dict) else payload
    if not isinstance(user_obj, dict):
        return None
    if not user_obj.get("email_confirmed_at"):
        return None
    email = str(user_obj.get("email") or "").strip()
    if not email or "@" not in email:
        return None
    return email


async def enqueue_notification(
    request: Request | None,
    *,
    source_event_type: str,
    source_event_id: str | UUID,
    recipient_id: str | UUID,
    recipient_email: str,
    template_key: str,
    body_context: dict[str, Any] | None = None,
) -> dict[str, Any] | None:
    """Insert deduplicated record into public.email_notifications and attempt delivery without rolling back domain state."""
    if not recipient_email or "@" not in recipient_email:
        return None

    row_payload = {
        "source_event_type": source_event_type,
        "source_event_id": str(source_event_id),
        "recipient_id": str(recipient_id),
        "recipient_email": recipient_email,
        "template_key": template_key,
        "status": "pending",
    }

    if body_context:
        row_payload["body_context"] = body_context

    try:
        async with privileged_client(request) as client:
            res = await client.post(
                "/rest/v1/email_notifications",
                headers={
                    "Prefer": "resolution=ignore-duplicates,return=representation",
                },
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

        return await deliver_notification_row(request, record, body_context=body_context)
    except Exception as exc:  # noqa: BLE001 - non-blocking notification outbox
        logger.warning("Failed to enqueue/deliver notification %s (%s): %s", template_key, source_event_id, exc)
        return None


async def deliver_notification_row(
    request: Request | None,
    record: dict[str, Any],
    body_context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Attempt outbound send for an already-persisted email_notifications row (safe for independent retry)."""
    if record.get("status") == "sent":
        return record

    provider = os.getenv("EMAIL_PROVIDER", "disabled").strip().lower()
    attempt_count = int(record.get("attempt_count", 0))
    now_iso = datetime.now(timezone.utc).isoformat()
    subject = render_subject(record.get("template_key", ""))
    body_text = render_body(record.get("template_key", ""), body_context=body_context)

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
                with smtplib.SMTP(host, port, timeout=10) as smtp:
                    smtp.starttls()
                    if user and password:
                        smtp.login(user, password)
                    smtp.send_message(msg)
                provider_message_id = f"smtp:{record.get('id')}"
                status = "sent"
            else:
                raise RuntimeError(f"Unsupported EMAIL_PROVIDER={provider!r}")
        except Exception as exc:  # noqa: BLE001 - notification failure never fails financial state
            status = "failed"
            last_error = str(exc)[:500]
            logger.warning("Email delivery failed for %s: %s", record.get("id"), last_error)

    patch_payload: dict[str, Any] = {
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
    except Exception as exc:  # noqa: BLE001
        logger.warning("Failed to update email_notifications status for %s: %s", record.get("id"), exc)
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
        "tutor_application_approved": "TutorBridge · Hồ sơ đăng ký gia sư đã được duyệt",
        "tutor_application_rejected": "TutorBridge · Hồ sơ đăng ký gia sư cần bổ sung thông tin",
        "tutor_revision_approved": "TutorBridge · Cập nhật hồ sơ gia sư đã được duyệt",
        "tutor_revision_rejected": "TutorBridge · Cập nhật hồ sơ gia sư chưa được duyệt",
        "tutor_profile_suspended": "TutorBridge · Hồ sơ gia sư đang tạm ngưng",
        "tutor_profile_reinstated": "TutorBridge · Hồ sơ gia sư đã được gỡ tạm ngưng",
    }
    return subjects.get(template_key, "TutorBridge · Thông báo hệ thống")


def render_body(template_key: str, body_context: dict[str, Any] | None = None) -> str:
    ctx = body_context or {}
    if template_key == "tutor_application_approved":
        return (
            "Chúc mừng bạn! Hồ sơ đăng ký gia sư của bạn tại TutorBridge đã được phê duyệt. "
            "Vui lòng đăng nhập và truy cập /verification-status để kiểm tra trạng thái xác minh "
            "và bắt đầu quản lý hồ sơ giảng dạy."
        )
    if template_key == "tutor_application_rejected":
        feedback = str(ctx.get("rejection_feedback") or "").strip()
        detail_line = f"\nPhản hồi từ quản trị viên: {feedback}" if feedback else ""
        return (
            "Hồ sơ đăng ký gia sư của bạn chưa được phê duyệt và cần chỉnh sửa hoặc bổ sung thông tin."
            f"{detail_line}\n"
            "Vui lòng đăng nhập TutorBridge và xem hướng dẫn chi tiết tại /verification-status "
            "(email này không đính kèm giấy tờ cá nhân)."
        )
    if template_key == "tutor_revision_approved":
        return (
            "Bản cập nhật hồ sơ gia sư của bạn đã được quản trị viên phê duyệt và áp dụng lên hồ sơ công khai. "
            "Bạn có thể xem lại thông tin tại /tutor/profile."
        )
    if template_key == "tutor_revision_rejected":
        feedback = str(ctx.get("rejection_feedback") or "").strip()
        detail_line = f"\nPhản hồi từ quản trị viên: {feedback}" if feedback else ""
        return (
            "Bản cập nhật hồ sơ gia sư của bạn chưa được phê duyệt; thông tin đã xác minh trước đó vẫn được giữ nguyên."
            f"{detail_line}\n"
            "Vui lòng đăng nhập TutorBridge tại /verification-status để xem phản hồi và cập nhật lại nếu cần."
        )
    if template_key == "tutor_profile_suspended":
        reason = str(ctx.get("suspended_reason") or "").strip()
        at_label = str(ctx.get("action_time_label") or "").strip()
        reason_line = f"\nLý do tạm ngưng: {reason}" if reason else ""
        time_line = f"\nThời điểm ghi nhận (UTC+7): {at_label}" if at_label else ""
        return (
            "Hồ sơ gia sư của bạn hiện đang được chuyển sang trạng thái tạm ngưng."
            f"{reason_line}{time_line}\n"
            "Trong thời gian tạm ngưng, các công cụ gia sư và hồ sơ công khai sẽ tạm ẩn. "
            "Vui lòng đăng nhập và truy cập /verification-status để xem chi tiết."
        )
    if template_key == "tutor_profile_reinstated":
        at_label = str(ctx.get("action_time_label") or "").strip()
        time_line = f"\nThời điểm gỡ tạm ngưng (UTC+7): {at_label}" if at_label else ""
        return (
            "Hồ sơ gia sư của bạn đã được quản trị viên gỡ trạng thái tạm ngưng và khôi phục quyền hoạt động."
            f"{time_line}\n"
            "Vui lòng đăng nhập và truy cập /tutor/profile để kiểm tra trạng thái hiển thị hồ sơ của bạn."
        )
    return f"Thông báo tự động từ TutorBridge ({template_key}). Vui lòng đăng nhập TutorBridge để xem chi tiết."
