"""Shared X5 Dual-Channel Notification Engine (In-App Bell + Transactional Email Outbox)."""

from __future__ import annotations

import asyncio
import logging
import os
import smtplib
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Any
from urllib.parse import quote
from uuid import UUID

import httpx
from fastapi import Request

from services.privileged_supabase import privileged_client

logger = logging.getLogger(__name__)
MAX_ATTEMPTS = 5

WEEKDAY_VI_LABELS: dict[str, str] = {
    "monday": "Thứ 2",
    "tuesday": "Thứ 3",
    "wednesday": "Thứ 4",
    "thursday": "Thứ 5",
    "friday": "Thứ 6",
    "saturday": "Thứ 7",
    "sunday": "Chủ nhật",
}


@asynccontextmanager
async def _notification_client(request: Request | None, db_client: httpx.AsyncClient | None):
    if db_client is not None:
        yield db_client
    else:
        async with privileged_client(request) as client:
            yield client


def _web_origin() -> str:
    origins = [item.strip().rstrip("/") for item in os.getenv("FRONTEND_ORIGIN", "").split(",")]
    valid = [item for item in origins if item.startswith(("https://", "http://"))]
    return next(
        (item for item in valid if "localhost" not in item and "127.0.0.1" not in item),
        valid[0] if valid else "http://localhost:3000",
    )


def _format_weekly_slots_vi(weekly_slots: Any) -> str:
    if not isinstance(weekly_slots, list) or not weekly_slots:
        return ""
    parts: list[str] = []
    for slot in weekly_slots:
        if not isinstance(slot, dict):
            continue
        day = WEEKDAY_VI_LABELS.get(str(slot.get("day_of_week") or "").lower(), str(slot.get("day_of_week") or ""))
        start = str(slot.get("start_time") or "").strip()[:5]
        end = str(slot.get("end_time") or "").strip()[:5]
        if day and start and end:
            parts.append(f"{day} ({start}–{end})")
        elif day:
            parts.append(day)
    return ", ".join(parts)


async def resolve_confirmed_account_email(
    request: Request | None,
    account_id: str | UUID,
    *,
    db_client: httpx.AsyncClient | None = None,
) -> str | None:
    """Resolve verified Auth account email exclusively when email_confirmed_at is non-null."""
    try:
        async with _notification_client(request, db_client) as client:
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
    if not email or "@" not in email or email.lower().endswith(".local"):
        return None
    return email


def _resolve_effective_template_key(
    template_key: str,
    body_context: dict[str, Any] | None = None,
) -> str:
    if template_key == "selection_expired_cancelled":
        role = str((body_context or {}).get("recipient_role") or "").strip().lower()
        if role == "learner":
            return "selection_expired_cancelled_learner"
        return "selection_expired_cancelled_tutor"
    return template_key


def build_notification_content(
    template_key: str,
    *,
    source_event_id: str | UUID = "",
    body_context: dict[str, Any] | None = None,
) -> dict[str, str]:
    """Compose role-isolated Vietnamese title, body, relative action_href, and target_area."""
    ctx = body_context or {}
    key = _resolve_effective_template_key(template_key, ctx)
    safe_id = quote(str(source_event_id or ""), safe="")
    ticket_id = quote(str(ctx.get("ticket_id") or source_event_id or ""), safe="")

    if key == "tutor_application_approved":
        return {
            "title": "Hồ sơ đăng ký gia sư đã được duyệt",
            "body": (
                "Chúc mừng bạn! Hồ sơ đăng ký gia sư của bạn tại TutorBridge đã được phê duyệt. "
                "Vui lòng truy cập Trạng thái xác minh để kiểm tra và bắt đầu quản lý hồ sơ giảng dạy."
            ),
            "action_href": "/verification-status",
            "target_area": "tutor",
        }
    if key == "tutor_application_rejected":
        feedback = str(ctx.get("rejection_feedback") or "").strip()
        detail = f" Phản hồi từ quản trị viên: {feedback}." if feedback else ""
        return {
            "title": "Hồ sơ đăng ký gia sư cần bổ sung thông tin",
            "body": (
                f"Hồ sơ đăng ký gia sư của bạn chưa được phê duyệt và cần chỉnh sửa hoặc bổ sung.{detail} "
                "Vui lòng xem hướng dẫn chi tiết tại Trạng thái xác minh."
            ),
            "action_href": "/verification-status",
            "target_area": "account",
        }
    if key == "tutor_revision_approved":
        return {
            "title": "Cập nhật hồ sơ gia sư đã được duyệt",
            "body": "Bản cập nhật hồ sơ gia sư của bạn đã được quản trị viên phê duyệt và áp dụng lên hồ sơ công khai.",
            "action_href": "/tutor/profile",
            "target_area": "tutor",
        }
    if key == "tutor_revision_rejected":
        feedback = str(ctx.get("rejection_feedback") or "").strip()
        detail = f" Phản hồi từ quản trị viên: {feedback}." if feedback else ""
        return {
            "title": "Cập nhật hồ sơ gia sư chưa được duyệt",
            "body": (
                f"Bản cập nhật hồ sơ gia sư chưa được phê duyệt; thông tin đã xác minh trước đó vẫn được giữ nguyên.{detail} "
                "Vui lòng kiểm tra tại Trạng thái xác minh."
            ),
            "action_href": "/verification-status",
            "target_area": "tutor",
        }
    if key == "tutor_profile_suspended":
        reason = str(ctx.get("suspended_reason") or "").strip()
        at_label = str(ctx.get("action_time_label") or "").strip()
        parts = ["Hồ sơ gia sư của bạn hiện đang được chuyển sang trạng thái tạm ngưng."]
        if reason:
            parts.append(f"Lý do: {reason}.")
        if at_label:
            parts.append(f"Thời điểm ghi nhận (UTC+7): {at_label}.")
        parts.append("Trong thời gian tạm ngưng, hồ sơ công khai và công cụ gia sư tạm ẩn.")
        return {
            "title": "Hồ sơ gia sư đang tạm ngưng",
            "body": " ".join(parts),
            "action_href": "/verification-status",
            "target_area": "account",
        }
    if key == "tutor_profile_reinstated":
        at_label = str(ctx.get("action_time_label") or "").strip()
        time_note = f" Thời điểm gỡ tạm ngưng (UTC+7): {at_label}." if at_label else ""
        return {
            "title": "Hồ sơ gia sư đã được gỡ tạm ngưng",
            "body": (
                "Hồ sơ gia sư của bạn đã được quản trị viên gỡ trạng thái tạm ngưng và khôi phục quyền hoạt động."
                f"{time_note}"
            ),
            "action_href": "/tutor/profile",
            "target_area": "tutor",
        }
    if key == "class_match_alert":
        return {
            "title": "Có lớp học mới phù hợp với bạn",
            "body": "Có yêu cầu học mới phù hợp với môn học, khối lớp và hình thức giảng dạy bạn đã đăng ký. Xem lớp còn tuyển trước khi ứng tuyển.",
            "action_href": f"/classes/{safe_id}" if safe_id else "/classes",
            "target_area": "tutor",
        }
    if key == "preferred_tutor_invite":
        return {
            "title": "Người học đề xuất mời bạn ứng tuyển lớp mới",
            "body": (
                "Một người học vừa đăng yêu cầu học mới và đề xuất mời bạn ứng tuyển. "
                "Mở chi tiết lớp để xem lịch học, học phí và gửi đơn ứng tuyển nếu phù hợp."
            ),
            "action_href": f"/classes/{safe_id}" if safe_id else "/classes",
            "target_area": "tutor",
        }
    if key == "candidate_selected":
        return {
            "title": "Bạn đã được chọn cho một lớp học",
            "body": (
                "Quản trị viên đã chọn bạn làm ứng viên cho một lớp học. Vui lòng mở kết nối lớp học để xem phương án phí "
                "và hạn mở thanh toán trong 24 giờ; lượt chọn chưa phải phân công chính thức."
            ),
            "action_href": "/applications",
            "target_area": "tutor",
        }
    if key == "class_assigned_reserve_closed":
        return {
            "title": "Lớp học đã được giao cho gia sư khác",
            "body": "Lớp bạn quan tâm đã hoàn tất phân công cho gia sư khác. Bạn có thể xem thêm các lớp đang tuyển trên Bảng tin lớp.",
            "action_href": "/classes",
            "target_area": "tutor",
        }
    if key == "selection_expired_cancelled_tutor":
        return {
            "title": "Hết hạn thanh toán lượt chọn lớp",
            "body": "Thời hạn 24 giờ mở thanh toán cho lượt được chọn nhận lớp đã kết thúc nên lượt chọn đã bị hủy. Vui lòng kiểm tra trạng thái tại Ứng tuyển của tôi.",
            "action_href": "/applications",
            "target_area": "tutor",
        }
    if key == "selection_expired_cancelled_learner":
        return {
            "title": "Ứng viên quá hạn xác nhận nhận lớp",
            "body": "Ứng viên được chọn đã quá hạn xác nhận nhận lớp. Bạn có thể truy cập Lịch học để xem trạng thái và mở lại tuyển dụng gia sư khác.",
            "action_href": "/bookings",
            "target_area": "learner",
        }
    if key == "payment_receipt":
        return {
            "title": "Xác nhận thanh toán",
            "body": "Khoản thanh toán của bạn đã được đối soát thành công. Vui lòng xem biên nhận và trạng thái giao dịch trong mục Giao dịch.",
            "action_href": "/transactions",
            "target_area": "tutor",
        }
    if key == "schedule_report_submitted":
        slots_text = _format_weekly_slots_vi(ctx.get("weekly_slots"))
        detail = f" Lịch học hàng tuần: {slots_text}." if slots_text else ""
        return {
            "title": "Thông báo lịch học mới từ gia sư",
            "body": f"Gia sư đã gửi thông báo lịch học cho lớp của bạn.{detail} Vui lòng kiểm tra chi tiết tại Lịch học.",
            "action_href": "/bookings",
            "target_area": "learner",
        }
    if key == "schedule_report_overdue":
        return {
            "title": "Nhắc nhở thông báo lịch học",
            "body": "Bạn chưa gửi thông báo lịch học đúng hạn cho lớp đã mở liên hệ. Vui lòng kiểm tra Lịch dạy và báo lịch sớm.",
            "action_href": "/tutors/schedule",
            "target_area": "tutor",
        }
    if key == "ticket_submitted":
        return {
            "title": "Đã tiếp nhận yêu cầu hỗ trợ",
            "body": "TutorBridge đã tiếp nhận yêu cầu hỗ trợ của bạn. Bạn có thể theo dõi tiến trình và bổ sung thông tin nếu cần.",
            "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/bookings",
            "target_area": "account",
        }
    if key == "arbitration_decided":
        role = str(ctx.get("recipient_role") or "").strip().lower()
        act = str(ctx.get("action") or "").strip().lower()
        category = str(ctx.get("ticket_category") or "").strip().lower()
        learner_href = str(ctx.get("learner_href") or "").strip()
        if role == "learner" and (category in ("insurance", "deposit", "payment") or learner_href == "/bookings"):
            return {
                "title": "Cập nhật trạng thái lớp học",
                "body": "Trạng thái lớp học của bạn vừa được quản trị viên cập nhật sau quá trình xử lý yêu cầu liên quan. Vui lòng kiểm tra thông tin mới nhất tại Lịch học.",
                "action_href": learner_href if learner_href.startswith("/") else "/bookings",
                "target_area": "learner",
            }
        if act == "request_clarification":
            return {
                "title": "Yêu cầu bổ sung thông tin phiếu hỗ trợ",
                "body": "Quản trị viên đã yêu cầu bổ sung thông tin hoặc minh chứng cho phiếu hỗ trợ của lớp học. Vui lòng mở chi tiết phiếu để phản hồi.",
                "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/bookings",
                "target_area": "tutor" if role == "tutor" else "learner" if role == "learner" else "account",
            }
        if role == "tutor":
            return {
                "title": "Kết quả thẩm định & trạng thái lớp học",
                "body": "Quản trị viên đã ban hành quyết định thẩm định cho phiếu hỗ trợ của lớp bạn nhận. Vui lòng mở chi tiết để xem lý do quyết định và trạng thái hoàn phí hoặc hoàn cọc (nếu có).",
                "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/transactions",
                "target_area": "tutor",
            }
        if role == "learner":
            return {
                "title": "Kết quả xử lý yêu cầu hỗ trợ lớp học",
                "body": "Quản trị viên đã ban hành kết quả xử lý cho yêu cầu hỗ trợ của lớp học. Vui lòng mở chi tiết phiếu hỗ trợ để xem nội dung quyết định.",
                "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/bookings",
                "target_area": "learner",
            }
        return {
            "title": "Kết quả thẩm định yêu cầu hỗ trợ",
            "body": "Yêu cầu hỗ trợ của bạn đã có kết quả thẩm định từ quản trị viên. Vui lòng mở chi tiết phiếu hỗ trợ để xem quyết định.",
            "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/bookings",
            "target_area": "account",
        }
    if key == "tuition_request_closed_tutor":
        return {
            "title": "Yêu cầu lớp học đã đóng tuyển",
            "body": "Người học đã đóng yêu cầu tìm gia sư cho lớp bạn đang ứng tuyển nên đơn ứng tuyển đã khép lại. Bạn có thể xem các lớp khác trên Bảng tin lớp.",
            "action_href": "/applications",
            "target_area": "tutor",
        }
    if key == "payout_completed":
        return {
            "title": "Đã hoàn tiền / hoàn cọc thành công",
            "body": "Khoản hoàn tiền hoặc hoàn cọc đã được quản trị viên xác nhận chuyển khoản hoàn tất. Vui lòng kiểm tra thông tin tại Giao dịch.",
            "action_href": "/transactions",
            "target_area": "tutor",
        }
    if key == "direct_message_unlocked":
        role = str(ctx.get("recipient_role") or "").strip().lower()
        target_area = "tutor" if role == "tutor" else "learner"
        eng_id = str(ctx.get("engagement_id") or source_event_id or "").strip()
        return {
            "title": "Kênh nhắn tin lớp học đã mở",
            "body": "Lớp học đã hoàn tất giao nhận. Bạn có thể trao đổi trực tiếp qua tin nhắn văn bản tại mục Tin nhắn.",
            "action_href": f"/messages?thread={eng_id}" if eng_id else "/messages",
            "target_area": target_area,
        }
    if key == "direct_message_received":
        role = str(ctx.get("recipient_role") or "").strip().lower()
        target_area = "tutor" if role == "tutor" else "learner"
        eng_id = str(ctx.get("engagement_id") or "").strip()
        return {
            "title": "Bạn có tin nhắn mới",
            "body": "Đối tác lớp học vừa gửi tin nhắn mới. Nhấn để xem và phản hồi trong mục Tin nhắn.",
            "action_href": f"/messages?thread={eng_id}" if eng_id else "/messages",
            "target_area": target_area,
        }
    if key == "tutor_review_submitted":
        prof_id = str(ctx.get("tutor_profile_id") or "").strip()
        return {
            "title": "Bạn nhận được đánh giá mới",
            "body": "Người học vừa gửi đánh giá xác thực cho lớp học đã giao. Nhấn để xem điểm uy tín trên hồ sơ công khai.",
            "action_href": f"/tutors/{prof_id}" if prof_id else "/tutor/profile",
            "target_area": "tutor",
        }
    if key == "tutor_review_updated":
        prof_id = str(ctx.get("tutor_profile_id") or "").strip()
        return {
            "title": "Đánh giá lớp học vừa được cập nhật",
            "body": "Người học vừa chỉnh sửa đánh giá trong hạn 7 ngày. Điểm uy tín trên hồ sơ công khai đã được cập nhật.",
            "action_href": f"/tutors/{prof_id}" if prof_id else "/tutor/profile",
            "target_area": "tutor",
        }
    if key == "direct_booking_invite":
        req_id = safe_id
        return {
            "title": "Bạn nhận được lời mời đăng ký học trực tiếp",
            "body": (
                "Một người học vừa đăng ký học riêng với bạn. Yêu cầu này chỉ hiển thị với bạn trên Bảng tin lớp; "
                "vui lòng xác nhận hoặc từ chối trong vòng 7 ngày."
            ),
            "action_href": f"/classes/{req_id}" if req_id else "/classes",
            "target_area": "tutor",
        }
    if key == "direct_booking_accepted":
        return {
            "title": "Gia sư đã xác nhận lời mời đăng ký học",
            "body": (
                "Gia sư bạn chọn đã xác nhận nhận lớp và đang tiến hành thủ tục giao nhận lớp. "
                "Bạn có thể theo dõi trạng thái mới nhất tại Yêu cầu học của tôi."
            ),
            "action_href": "/requests",
            "target_area": "learner",
        }
    if key == "direct_booking_declined":
        reason = str(ctx.get("decline_reason") or "").strip()
        reason_text = f" Lý do: {reason}." if reason else ""
        return {
            "title": "Gia sư chưa thể nhận lời mời đăng ký học",
            "body": (
                f"Gia sư bạn chọn đã từ chối lời mời đăng ký học trực tiếp và yêu cầu đã được đóng lại.{reason_text} "
                "Bạn có thể tìm và đăng ký một gia sư phù hợp khác."
            ),
            "action_href": "/requests",
            "target_area": "learner",
        }
    if key == "direct_booking_expired":
        return {
            "title": "Đăng ký học trực tiếp đã tự động hủy do quá hạn 7 ngày",
            "body": (
                "Đã quá hạn 7 ngày kể từ khi gửi đăng ký học trực tiếp nhưng gia sư chưa phản hồi nên yêu cầu đã tự động hủy. "
                "Bạn có thể tìm và chọn một gia sư khác hoặc đăng yêu cầu công khai mới."
            ),
            "action_href": "/requests",
            "target_area": "learner",
        }
    if key == "direct_booking_unpaid_cancelled":
        return {
            "title": "Đăng ký học trực tiếp đã đóng do gia sư chưa hoàn tất đóng phí",
            "body": (
                "Gia sư đã xác nhận nhưng chưa hoàn tất thủ tục đóng phí nhận lớp trong 24 giờ nên đăng ký học trực tiếp đã đóng lại. "
                "Bạn có thể tìm và chọn gia sư khác bất kỳ lúc nào."
            ),
            "action_href": "/requests",
            "target_area": "learner",
        }
    return {
        "title": "Thông báo hệ thống",
        "body": "Bạn có thông báo mới từ TutorBridge. Vui lòng kiểm tra chi tiết trong tài khoản của bạn.",
        "action_href": "/",
        "target_area": "account",
    }


def render_subject(template_key: str, body_context: dict[str, Any] | None = None) -> str:
    content = build_notification_content(template_key, body_context=body_context)
    return f"TutorBridge · {content['title']}"


def render_body(
    template_key: str,
    body_context: dict[str, Any] | None = None,
    *,
    source_event_id: str | UUID = "",
) -> str:
    """Compose safe email text from the durable outbox row, so retries need no request context."""
    content = build_notification_content(
        template_key,
        source_event_id=source_event_id,
        body_context=body_context,
    )
    origin = _web_origin()
    action_href = content["action_href"]
    if not action_href.startswith("/"):
        action_href = "/"
    return (
        f"{content['body']}\n\n"
        f"Xem trên TutorBridge: {origin}{action_href}\n\n"
        "Nếu bạn cần hỗ trợ thêm, vui lòng truy cập kênh Hỗ trợ trong tài khoản TutorBridge."
    )


async def enqueue_notification(
    request: Request | None,
    *,
    source_event_type: str,
    source_event_id: str | UUID,
    recipient_id: str | UUID,
    recipient_email: str = "",
    template_key: str,
    body_context: dict[str, Any] | None = None,
    deliver_now: bool = True,
    in_app_only: bool = False,
    db_client: httpx.AsyncClient | None = None,
) -> dict[str, Any] | None:
    """Insert deduplicated in-app notification & email outbox record without rolling back domain state."""
    effective_key = _resolve_effective_template_key(template_key, body_context)
    in_app_record: dict[str, Any] | None = None

    # Channel 1: In-App Notification Bell (persisted independently of external email availability)
    if recipient_id:
        content = build_notification_content(
            effective_key,
            source_event_id=source_event_id,
            body_context=body_context,
        )
        in_app_payload = {
            "recipient_id": str(recipient_id),
            "target_area": content["target_area"],
            "source_event_type": source_event_type,
            "source_event_id": str(source_event_id),
            "template_key": effective_key,
            "title": content["title"][:160],
            "body": content["body"][:600],
            "action_href": content["action_href"] if content["action_href"].startswith("/") else "/",
        }
        try:
            async with _notification_client(request, db_client) as client:
                res = await client.post(
                    "/rest/v1/user_notifications",
                    headers={"Prefer": "resolution=ignore-duplicates,return=representation"},
                    params={
                        "on_conflict": "source_event_type,source_event_id,recipient_id,template_key",
                    },
                    json=in_app_payload,
                )
                if res.is_success:
                    rows = res.json()
                    if isinstance(rows, list) and rows:
                        in_app_record = rows[0]
                else:
                    logger.warning("Failed to insert user_notification %s: %s", effective_key, res.text[:200])
        except Exception as exc:  # noqa: BLE001 - non-blocking notification channel
            logger.warning("Failed to persist user_notification %s (%s): %s", effective_key, source_event_id, exc)

    if in_app_only:
        return in_app_record

    # Channel 2: Transactional Email Outbox (resolve confirmed account email; never persist .local placeholders)
    provider = os.getenv("EMAIL_PROVIDER", "disabled").strip().lower()
    raw_email = str(recipient_email or "").strip()
    is_synthetic = raw_email.lower().endswith(".local")
    resolved_email = raw_email if (raw_email and "@" in raw_email and not is_synthetic) else ""
    if not resolved_email:
        confirmed = await resolve_confirmed_account_email(request, recipient_id, db_client=db_client)
        if confirmed:
            resolved_email = confirmed

    if not resolved_email:
        return in_app_record

    row_payload: dict[str, Any] = {
        "source_event_type": source_event_type,
        "source_event_id": str(source_event_id),
        "recipient_id": str(recipient_id),
        "recipient_email": resolved_email,
        "template_key": effective_key,
        "status": "pending",
    }
    if body_context:
        row_payload["body_context"] = body_context

    try:
        async with _notification_client(request, db_client) as client:
            res = await client.post(
                "/rest/v1/email_notifications",
                headers={
                    "Prefer": "resolution=ignore-duplicates,return=representation",
                },
                params={
                    "on_conflict": "source_event_type,source_event_id,recipient_id,template_key",
                },
                json=row_payload,
            )
            if not res.is_success:
                logger.warning("Failed to enqueue email_notification %s: %s", effective_key, res.text[:200])
                return in_app_record
            rows = res.json()
            if not rows:
                existing = await client.get(
                    "/rest/v1/email_notifications",
                    params={
                        "source_event_type": f"eq.{source_event_type}",
                        "source_event_id": f"eq.{source_event_id}",
                        "recipient_id": f"eq.{recipient_id}",
                        "template_key": f"eq.{effective_key}",
                        "limit": "1",
                    },
                )
                existing_rows = existing.json() if existing.is_success else []
                return existing_rows[0] if existing_rows else in_app_record
            record = rows[0]

        if not deliver_now:
            return record
        return await deliver_notification_row(request, record, body_context=body_context)
    except Exception as exc:  # noqa: BLE001 - non-blocking notification outbox
        logger.warning("Failed to enqueue/deliver notification %s (%s): %s", effective_key, source_event_id, exc)
        return in_app_record


async def deliver_notification_row(
    request: Request | None,
    record: dict[str, Any],
    body_context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Attempt outbound send for an already-persisted email_notifications row (safe for independent retry)."""
    if record.get("status") == "sent":
        return record

    effective_ctx = body_context if body_context is not None else (
        record.get("body_context") if isinstance(record.get("body_context"), dict) else None
    )
    provider = os.getenv("EMAIL_PROVIDER", "disabled").strip().lower()
    attempt_count = int(record.get("attempt_count", 0))
    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    recipient_addr = str(record.get("recipient_email") or "").strip()
    if not recipient_addr or "@" not in recipient_addr or recipient_addr.lower().endswith(".local"):
        abandon_payload: dict[str, Any] = {
            "status": "abandoned",
            "last_error": "Địa chỉ email không hợp lệ hoặc thuộc miền nội bộ (.local); đã hủy gửi ngoài.",
            "next_retry_at": None,
            "updated_at": now_iso,
        }
        try:
            async with privileged_client(request) as client:
                res = await client.patch(
                    "/rest/v1/email_notifications",
                    headers={"Prefer": "return=representation"},
                    params={"id": f"eq.{record['id']}"},
                    json=abandon_payload,
                )
                if res.is_success and isinstance(res.json(), list) and res.json():
                    return res.json()[0]
        except Exception as exc:  # noqa: BLE001
            logger.warning("Failed to abandon synthetic email_notification %s: %s", record.get("id"), exc)
        return {**record, **abandon_payload}
    template_key = str(record.get("template_key") or "")
    subject = render_subject(template_key, body_context=effective_ctx)
    body_text = render_body(
        template_key,
        body_context=effective_ctx,
        source_event_id=str(record.get("source_event_id") or ""),
    )

    status = "pending"
    provider_message_id: str | None = None
    last_error: str | None = None
    next_retry_at: str | None = None

    if provider == "disabled":
        logger.info(
            "[EMAIL_PROVIDER=disabled] Notification recorded as pending (not sent) for %s -> %s (id=%s)",
            template_key,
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
                port = int((os.getenv("SMTP_PORT") or "587").strip())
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

                def _send_smtp() -> None:
                    smtp_type = smtplib.SMTP_SSL if port == 465 else smtplib.SMTP
                    with smtp_type(host, port, timeout=10) as smtp:
                        if port != 465:
                            smtp.starttls()
                        if user and password:
                            smtp.login(user, password)
                        smtp.send_message(msg)

                await asyncio.to_thread(_send_smtp)
                provider_message_id = f"smtp:{record.get('id')}"
                status = "sent"
            else:
                raise RuntimeError(f"Unsupported EMAIL_PROVIDER={provider!r}")
        except Exception as exc:  # noqa: BLE001 - notification failure never fails financial state
            last_error = str(exc)[:500]
            if attempt_count >= MAX_ATTEMPTS:
                status = "abandoned"
                next_retry_at = None
            else:
                status = "failed"
                backoff_minutes = 2 ** attempt_count
                next_retry_at = (now_dt + timedelta(minutes=backoff_minutes)).isoformat()
            logger.warning("Email delivery failed for %s (attempt %s): %s", record.get("id"), attempt_count, last_error)

    patch_payload: dict[str, Any] = {
        "status": status,
        "attempt_count": attempt_count,
        "last_error": last_error,
        "next_retry_at": next_retry_at,
        "updated_at": now_iso,
    }
    if provider != "disabled":
        patch_payload["last_attempt_at"] = now_iso
    if status == "sent":
        patch_payload["sent_at"] = now_iso
        patch_payload["provider_message_id"] = provider_message_id
        patch_payload["next_retry_at"] = None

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
    """Batch retry pending/failed X5 notifications respecting next_retry_at without altering domain state."""
    provider = os.getenv("EMAIL_PROVIDER", "disabled").strip().lower()
    if provider == "disabled":
        return {
            "checked": 0,
            "sent": 0,
            "failed": 0,
            "abandoned": 0,
            "skipped_disabled": 0,
            "skipped_backoff": 0,
        }

    now_dt = datetime.now(timezone.utc)
    now_iso = now_dt.isoformat()
    async with privileged_client(request) as client:
        res = await client.get(
            "/rest/v1/email_notifications",
            params={
                "status": "in.(pending,failed)",
                "attempt_count": f"lt.{MAX_ATTEMPTS}",
                "or": f"(next_retry_at.is.null,next_retry_at.lte.{now_iso})",
                "order": "created_at.asc",
                "limit": str(limit),
            },
        )
        rows = res.json() if res.is_success and isinstance(res.json(), list) else []

    sent = 0
    failed = 0
    abandoned = 0
    skipped_disabled = 0
    skipped_backoff = 0
    for row in rows:
        raw_next_retry = row.get("next_retry_at")
        if raw_next_retry:
            try:
                due_dt = datetime.fromisoformat(str(raw_next_retry).replace("Z", "+00:00"))
                if due_dt > now_dt:
                    skipped_backoff += 1
                    continue
            except ValueError:
                pass
        updated = await deliver_notification_row(request, row)
        st = updated.get("status")
        if st == "sent":
            sent += 1
        elif st == "abandoned":
            abandoned += 1
        elif os.getenv("EMAIL_PROVIDER", "disabled").strip().lower() == "disabled":
            skipped_disabled += 1
        else:
            failed += 1
    return {
        "checked": len(rows),
        "sent": sent,
        "failed": failed,
        "abandoned": abandoned,
        "skipped_disabled": skipped_disabled,
        "skipped_backoff": skipped_backoff,
    }
