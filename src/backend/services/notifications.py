"""Shared X5 Dual-Channel Notification Engine (In-App Bell + Transactional Email Outbox)."""

from __future__ import annotations

import asyncio
import html
import logging
import os
import smtplib
import ssl
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import formatdate, make_msgid, parseaddr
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


def is_background_sweep_disabled() -> bool:
    """Return True when the in-process background sweep worker is disabled (e.g. Vercel Serverless)."""
    return os.getenv("DISABLE_BACKGROUND_SWEEP", "").strip().lower() in {"1", "true"}


def _is_valid_single_email(raw: str | None) -> bool:
    """Strictly validate a single external recipient address (no commas, semicolons, whitespace, CRLF, or .local)."""
    value = str(raw or "").strip()
    if not value:
        return False
    if any(ch in value for ch in ("\r", "\n", ",", ";", " ", "\t")):
        return False
    if value.lower().endswith(".local"):
        return False
    _, parsed = parseaddr(value)
    if parsed != value or value.count("@") != 1:
        return False
    local, domain = value.split("@", 1)
    return bool(local and domain and "." in domain and not domain.startswith(".") and not domain.endswith("."))


def _sanitize_relative_href(href: str | None) -> str:
    """Allow strictly safe single-leading-slash relative app paths (blocking //, /\\, backslashes, and control chars)."""
    raw = str(href or "").strip()
    if not raw or not raw.startswith("/") or raw.startswith("//") or raw.startswith("/\\") or "\\" in raw:
        return "/"
    if any(ord(ch) < 32 or ord(ch) == 127 for ch in raw):
        return "/"
    return raw


def _escape_html_multiline(value: str) -> str:
    return html.escape(value, quote=True).replace("\r\n", "\n").replace("\r", "\n").replace("\n", "<br>")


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
    if not _is_valid_single_email(email):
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
            "title": "Hồ sơ gia sư đã được duyệt",
            "body": (
                "Chúc mừng! Hồ sơ gia sư của bạn đã được duyệt. "
                "Bạn có thể quản lý hồ sơ giảng dạy tại Trạng thái xác minh."
            ),
            "action_href": "/verification-status",
            "target_area": "tutor",
        }
    if key == "tutor_application_rejected":
        feedback = str(ctx.get("rejection_feedback") or "").strip()
        detail = f" Phản hồi: {feedback}." if feedback else ""
        return {
            "title": "Hồ sơ gia sư cần bổ sung",
            "body": (
                f"Hồ sơ gia sư của bạn chưa được duyệt và cần bổ sung thêm.{detail} "
                "Xem hướng dẫn chi tiết tại Trạng thái xác minh."
            ),
            "action_href": "/verification-status",
            "target_area": "account",
        }
    if key == "tutor_revision_approved":
        return {
            "title": "Cập nhật hồ sơ gia sư đã được duyệt",
            "body": "Chỉnh sửa hồ sơ của bạn đã được duyệt và hiển thị trên trang công khai.",
            "action_href": "/tutor/profile",
            "target_area": "tutor",
        }
    if key == "tutor_revision_rejected":
        feedback = str(ctx.get("rejection_feedback") or "").strip()
        detail = f" Phản hồi: {feedback}." if feedback else ""
        return {
            "title": "Cập nhật hồ sơ gia sư chưa được duyệt",
            "body": (
                f"Bản chỉnh sửa chưa được duyệt; thông tin đã xác minh trước đó vẫn giữ nguyên.{detail} "
                "Kiểm tra chi tiết tại Trạng thái xác minh."
            ),
            "action_href": "/verification-status",
            "target_area": "tutor",
        }
    if key == "tutor_profile_suspended":
        reason = str(ctx.get("suspended_reason") or "").strip()
        at_label = str(ctx.get("action_time_label") or "").strip()
        parts = ["Hồ sơ gia sư của bạn đang tạm ngưng."]
        if reason:
            parts.append(f"Lý do: {reason}.")
        if at_label:
            parts.append(f"Thời gian: {at_label} (giờ Việt Nam).")
        parts.append("Hồ sơ công khai và công cụ gia sư sẽ tạm ẩn.")
        return {
            "title": "Hồ sơ gia sư đang tạm ngưng",
            "body": " ".join(parts),
            "action_href": "/verification-status",
            "target_area": "account",
        }
    if key == "tutor_profile_reinstated":
        at_label = str(ctx.get("action_time_label") or "").strip()
        time_note = f" Thời gian: {at_label} (giờ Việt Nam)." if at_label else ""
        return {
            "title": "Hồ sơ gia sư đã hoạt động trở lại",
            "body": (
                "Tin vui! Hồ sơ gia sư của bạn đã được mở lại và hoạt động bình thường trên TutorBridge."
                f"{time_note}"
            ),
            "action_href": "/tutor/profile",
            "target_area": "tutor",
        }
    if key == "class_match_alert":
        return {
            "title": "Có lớp học mới phù hợp với bạn",
            "body": "Có lớp mới khớp môn học, khối lớp và hình thức dạy của bạn. Mở xem ngay trên Bảng tin lớp.",
            "action_href": f"/classes/{safe_id}" if safe_id else "/classes",
            "target_area": "tutor",
        }
    if key == "preferred_tutor_invite":
        return {
            "title": "Người học mời bạn ứng tuyển lớp mới",
            "body": (
                "Có người học vừa đề xuất mời bạn ứng tuyển lớp mới. "
                "Xem lịch học và học phí để gửi đơn nếu phù hợp."
            ),
            "action_href": f"/classes/{safe_id}" if safe_id else "/classes",
            "target_area": "tutor",
        }
    if key == "candidate_selected":
        return {
            "title": "Bạn đã được chọn cho lớp học",
            "body": (
                "Quản trị viên đã chọn bạn cho lớp học này. Mở Ứng tuyển của tôi để xem phương án phí "
                "trong 24 giờ (chưa phải giao lớp chính thức)."
            ),
            "action_href": "/applications",
            "target_area": "tutor",
        }
    if key == "class_assigned_reserve_closed":
        return {
            "title": "Lớp học đã giao cho gia sư khác",
            "body": "Lớp bạn ứng tuyển đã được giao cho gia sư khác. Bạn có thể tìm thêm lớp mới trên Bảng tin lớp.",
            "action_href": "/classes",
            "target_area": "tutor",
        }
    if key == "selection_expired_cancelled_tutor":
        return {
            "title": "Hết hạn thanh toán lượt chọn lớp",
            "body": "Lượt chọn lớp đã tự động hủy do quá hạn 24 giờ mở thanh toán. Xem chi tiết tại Ứng tuyển của tôi.",
            "action_href": "/applications",
            "target_area": "tutor",
        }
    if key == "selection_expired_cancelled_learner":
        return {
            "title": "Gia sư quá hạn xác nhận nhận lớp",
            "body": "Gia sư được chọn đã quá hạn xác nhận nhận lớp. Mở Lịch học để xem trạng thái và tìm gia sư khác.",
            "action_href": "/bookings",
            "target_area": "learner",
        }
    if key == "payment_receipt":
        return {
            "title": "Xác nhận thanh toán",
            "body": "Khoản thanh toán của bạn đã được xác nhận thành công. Xem biên nhận chi tiết tại mục Giao dịch.",
            "action_href": "/transactions",
            "target_area": "tutor",
        }
    if key == "schedule_report_submitted":
        slots_text = _format_weekly_slots_vi(ctx.get("weekly_slots"))
        detail = f" Lịch học: {slots_text}." if slots_text else ""
        return {
            "title": "Gia sư đã gửi lịch học mới",
            "body": f"Gia sư vừa cập nhật lịch học cho lớp của bạn.{detail} Kiểm tra chi tiết tại Lịch học.",
            "action_href": "/bookings",
            "target_area": "learner",
        }
    if key == "schedule_report_overdue":
        return {
            "title": "Nhắc gửi thông báo lịch học",
            "body": "Bạn chưa báo lịch học đúng hạn cho lớp đã mở liên hệ. Vào Lịch dạy để cập nhật sớm nhé.",
            "action_href": "/tutors/schedule",
            "target_area": "tutor",
        }
    if key == "ticket_submitted":
        return {
            "title": "Đã tiếp nhận yêu cầu hỗ trợ",
            "body": "TutorBridge đã tiếp nhận yêu cầu của bạn. Bạn có thể theo dõi tiến trình và bổ sung thông tin ngay trên phiếu.",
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
                "body": "Trạng thái lớp học của bạn vừa được cập nhật sau khi xử lý yêu cầu liên quan. Kiểm tra tại Lịch học.",
                "action_href": _sanitize_relative_href(learner_href) if learner_href else "/bookings",
                "target_area": "learner",
            }
        if act == "request_clarification":
            return {
                "title": "Cần bổ sung thông tin phiếu hỗ trợ",
                "body": "Quản trị viên cần bạn bổ sung thông tin hoặc minh chứng cho phiếu hỗ trợ. Mở phiếu để phản hồi.",
                "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/bookings",
                "target_area": "tutor" if role == "tutor" else "learner" if role == "learner" else "account",
            }
        if role == "tutor":
            return {
                "title": "Kết quả thẩm định phiếu hỗ trợ",
                "body": "Phiếu hỗ trợ của bạn đã có kết quả thẩm định. Mở chi tiết để xem lý do và trạng thái hoàn phí hoặc hoàn cọc (nếu có).",
                "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/transactions",
                "target_area": "tutor",
            }
        if role == "learner":
            return {
                "title": "Kết quả xử lý yêu cầu hỗ trợ",
                "body": "Yêu cầu hỗ trợ của bạn đã có kết quả xử lý từ quản trị viên. Mở chi tiết phiếu để xem nội dung.",
                "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/bookings",
                "target_area": "learner",
            }
        return {
            "title": "Kết quả xử lý phiếu hỗ trợ",
            "body": "Yêu cầu hỗ trợ của bạn đã có kết quả từ quản trị viên. Mở chi tiết phiếu để xem quyết định.",
            "action_href": f"/support/tickets/{ticket_id}" if ticket_id else "/bookings",
            "target_area": "account",
        }
    if key == "tuition_request_closed_tutor":
        return {
            "title": "Lớp học đã đóng tuyển",
            "body": "Người học đã đóng yêu cầu cho lớp bạn ứng tuyển. Bạn có thể tìm các lớp khác trên Bảng tin lớp.",
            "action_href": "/applications",
            "target_area": "tutor",
        }
    if key == "payout_completed":
        return {
            "title": "Đã hoàn tiền / hoàn cọc thành công",
            "body": "Khoản hoàn tiền hoặc hoàn cọc đã được chuyển khoản hoàn tất. Xem chi tiết tại mục Giao dịch.",
            "action_href": "/transactions",
            "target_area": "tutor",
        }
    if key == "direct_message_unlocked":
        role = str(ctx.get("recipient_role") or "").strip().lower()
        target_area = "tutor" if role == "tutor" else "learner"
        eng_id = quote(str(ctx.get("engagement_id") or source_event_id or "").strip(), safe="")
        return {
            "title": "Đã mở kênh chat lớp học",
            "body": "Lớp học đã hoàn tất giao nhận. Bạn có thể nhắn tin trao đổi trực tiếp trong khung Chat ở góc dưới màn hình.",
            "action_href": f"/messages?thread={eng_id}" if eng_id else "/messages",
            "target_area": target_area,
        }
    if key == "direct_message_received":
        role = str(ctx.get("recipient_role") or "").strip().lower()
        target_area = "tutor" if role == "tutor" else "learner"
        eng_id = quote(str(ctx.get("engagement_id") or "").strip(), safe="")
        return {
            "title": "Bạn có tin nhắn mới",
            "body": "Đối tác lớp học vừa gửi tin nhắn mới. Mở khung Chat để xem và trả lời.",
            "action_href": f"/messages?thread={eng_id}" if eng_id else "/messages",
            "target_area": target_area,
        }
    if key == "tutor_review_submitted":
        prof_id = quote(str(ctx.get("tutor_profile_id") or "").strip(), safe="")
        return {
            "title": "Bạn nhận được đánh giá mới",
            "body": "Người học vừa gửi đánh giá cho lớp đã học. Xem điểm uy tín mới trên hồ sơ công khai.",
            "action_href": f"/tutors/{prof_id}" if prof_id else "/tutor/profile",
            "target_area": "tutor",
        }
    if key == "tutor_review_updated":
        prof_id = quote(str(ctx.get("tutor_profile_id") or "").strip(), safe="")
        return {
            "title": "Đánh giá lớp học vừa được cập nhật",
            "body": "Người học vừa chỉnh sửa đánh giá trong hạn 7 ngày. Điểm uy tín trên hồ sơ đã được cập nhật.",
            "action_href": f"/tutors/{prof_id}" if prof_id else "/tutor/profile",
            "target_area": "tutor",
        }
    if key == "direct_booking_invite":
        req_id = safe_id
        return {
            "title": "Bạn có lời mời dạy trực tiếp mới",
            "body": (
                "Có người học vừa đăng ký học riêng với bạn (ghim ở đầu Bảng tin lớp). "
                "Hãy xác nhận hoặc từ chối trong vòng 7 ngày."
            ),
            "action_href": f"/classes/{req_id}" if req_id else "/classes",
            "target_area": "tutor",
        }
    if key == "direct_booking_accepted":
        return {
            "title": "Gia sư đã xác nhận dạy",
            "body": (
                "Gia sư bạn chọn đã xác nhận nhận lớp và đang làm thủ tục nhận lớp. "
                "Theo dõi tiến trình tại Yêu cầu học của tôi."
            ),
            "action_href": "/requests",
            "target_area": "learner",
        }
    if key == "direct_booking_declined":
        reason = str(ctx.get("decline_reason") or "").strip()
        reason_text = f" Lý do: {reason}." if reason else ""
        return {
            "title": "Gia sư chưa thể nhận lớp",
            "body": (
                f"Gia sư bạn chọn đã từ chối lời mời học trực tiếp nên yêu cầu đã đóng.{reason_text} "
                "Bạn có thể chọn gia sư khác."
            ),
            "action_href": "/requests",
            "target_area": "learner",
        }
    if key == "direct_booking_expired":
        return {
            "title": "Đăng ký học trực tiếp đã quá hạn 7 ngày",
            "body": (
                "Yêu cầu học trực tiếp đã tự động hủy vì gia sư chưa phản hồi sau 7 ngày. "
                "Bạn có thể chọn gia sư khác hoặc đăng lớp mới."
            ),
            "action_href": "/requests",
            "target_area": "learner",
        }
    if key == "direct_booking_unpaid_cancelled":
        return {
            "title": "Đăng ký học trực tiếp đã đóng",
            "body": (
                "Yêu cầu đã đóng vì gia sư chưa hoàn tất thủ tục nhận lớp trong 24 giờ. "
                "Bạn có thể chọn gia sư khác bất cứ lúc nào."
            ),
            "action_href": "/requests",
            "target_area": "learner",
        }
    return {
        "title": "Thông báo mới từ TutorBridge",
        "body": "Bạn có thông báo mới. Truy cập tài khoản TutorBridge để xem chi tiết.",
        "action_href": "/",
        "target_area": "account",
    }


def _email_presentation_meta(
    template_key: str,
    body_context: dict[str, Any] | None = None,
) -> tuple[str, str, list[tuple[str, str]], str | None]:
    """Return (category_label, cta_label, meta_rows, html_body_override) so dynamic details render once in HTML."""
    ctx = body_context or {}
    key = _resolve_effective_template_key(template_key, ctx)

    if key in (
        "tutor_application_approved",
        "tutor_application_rejected",
        "tutor_revision_approved",
        "tutor_revision_rejected",
        "tutor_profile_suspended",
        "tutor_profile_reinstated",
    ):
        rows: list[tuple[str, str]] = []
        if key == "tutor_application_rejected":
            feedback = str(ctx.get("rejection_feedback") or "").strip()
            if feedback:
                rows.append(("Phản hồi", feedback))
                return (
                    "Hồ sơ gia sư",
                    "Xem phản hồi",
                    rows,
                    "Hồ sơ gia sư của bạn chưa được duyệt và cần bổ sung thêm. Xem hướng dẫn chi tiết tại Trạng thái xác minh.",
                )
            return "Hồ sơ gia sư", "Xem phản hồi", rows, None
        if key == "tutor_revision_rejected":
            feedback = str(ctx.get("rejection_feedback") or "").strip()
            if feedback:
                rows.append(("Phản hồi", feedback))
                return (
                    "Hồ sơ gia sư",
                    "Xem phản hồi",
                    rows,
                    "Bản chỉnh sửa chưa được duyệt; thông tin đã xác minh trước đó vẫn giữ nguyên. Kiểm tra chi tiết tại Trạng thái xác minh.",
                )
            return "Hồ sơ gia sư", "Xem phản hồi", rows, None
        if key == "tutor_profile_suspended":
            reason = str(ctx.get("suspended_reason") or "").strip()
            at_label = str(ctx.get("action_time_label") or "").strip()
            if reason:
                rows.append(("Lý do", reason))
            if at_label:
                rows.append(("Thời gian", f"{at_label} (giờ Việt Nam)"))
            intro = (
                "Hồ sơ gia sư của bạn đang tạm ngưng. Hồ sơ công khai và công cụ gia sư sẽ tạm ẩn."
                if rows
                else None
            )
            return "Hồ sơ gia sư", "Xem trạng thái", rows, intro
        if key == "tutor_profile_reinstated":
            at_label = str(ctx.get("action_time_label") or "").strip()
            if at_label:
                rows.append(("Thời gian", f"{at_label} (giờ Việt Nam)"))
                return (
                    "Hồ sơ gia sư",
                    "Mở hồ sơ gia sư",
                    rows,
                    "Tin vui! Hồ sơ gia sư của bạn đã được mở lại và hoạt động bình thường trên TutorBridge.",
                )
            return "Hồ sơ gia sư", "Mở hồ sơ gia sư", rows, None
        cta = "Xem hồ sơ" if key == "tutor_revision_approved" else "Mở hồ sơ gia sư"
        return "Hồ sơ gia sư", cta, rows, None

    if key in ("payment_receipt", "payout_completed"):
        status_text = (
            "Đã xác nhận thanh toán"
            if key == "payment_receipt"
            else "Đã chuyển khoản hoàn tất"
        )
        return "Giao dịch", "Xem giao dịch", [("Trạng thái", status_text)], None

    if key == "schedule_report_submitted":
        slots_text = _format_weekly_slots_vi(ctx.get("weekly_slots"))
        if slots_text:
            return (
                "Lịch học",
                "Xem lịch học",
                [("Lịch học", slots_text)],
                "Gia sư vừa cập nhật lịch học cho lớp của bạn. Kiểm tra chi tiết tại Lịch học.",
            )
        return "Lịch học", "Xem lịch học", [], None

    if key == "schedule_report_overdue":
        return "Lịch học", "Mở lịch dạy", [], None

    if key in ("ticket_submitted", "arbitration_decided"):
        return "Hỗ trợ", "Xem chi tiết", [], None

    if key in ("tutor_review_submitted", "tutor_review_updated"):
        return "Đánh giá", "Xem hồ sơ", [], None

    if key in ("direct_message_unlocked", "direct_message_received"):
        return "Tin nhắn", "Mở khung Chat", [], None

    if key == "direct_booking_invite":
        return (
            "Lớp học",
            "Xem lớp học",
            [
                ("Hiển thị", "Ghim ở đầu Bảng tin lớp của bạn"),
                ("Hạn phản hồi", "Trong vòng 7 ngày"),
            ],
            "Có người học vừa đăng ký học riêng với bạn. Hãy xem chi tiết lớp và phản hồi sớm trên Bảng tin lớp.",
        )

    if key == "direct_booking_declined":
        reason = str(ctx.get("decline_reason") or "").strip()
        if reason:
            return (
                "Lớp học",
                "Xem yêu cầu học",
                [("Lý do", reason)],
                "Gia sư bạn chọn đã từ chối lời mời học trực tiếp nên yêu cầu đã đóng. Bạn có thể chọn gia sư khác.",
            )
        return "Lớp học", "Xem yêu cầu học", [], None

    if key in ("direct_booking_accepted", "direct_booking_expired", "direct_booking_unpaid_cancelled"):
        return "Lớp học", "Xem yêu cầu học", [], None

    if key in ("class_match_alert", "preferred_tutor_invite", "class_assigned_reserve_closed"):
        cta = "Xem Bảng tin lớp" if key == "class_assigned_reserve_closed" else "Xem lớp học"
        return "Lớp học", cta, [], None

    if key in ("candidate_selected", "selection_expired_cancelled_tutor", "tuition_request_closed_tutor"):
        return "Lớp học", "Xem ứng tuyển", [], None

    if key == "selection_expired_cancelled_learner":
        return "Lớp học", "Xem lịch học", [], None

    return "Thông báo", "Mở TutorBridge", [], None


def render_subject(template_key: str, body_context: dict[str, Any] | None = None) -> str:
    content = build_notification_content(template_key, body_context=body_context)
    return f"TutorBridge · {content['title']}"


def _safe_action_url(action_href: str) -> str:
    origin = _web_origin()
    clean_href = _sanitize_relative_href(action_href)
    return f"{origin}{clean_href}"


def render_body(
    template_key: str,
    body_context: dict[str, Any] | None = None,
    *,
    source_event_id: str | UUID = "",
) -> str:
    """Compose safe plain-text email body from the durable outbox row, so retries need no request context."""
    content = build_notification_content(
        template_key,
        source_event_id=source_event_id,
        body_context=body_context,
    )
    full_url = _safe_action_url(content["action_href"])
    return (
        f"{content['title']}\n\n"
        f"{content['body']}\n\n"
        f"Xem trên TutorBridge: {full_url}\n\n"
        "Cần hỗ trợ? Gửi yêu cầu tại mục Hỗ trợ trên TutorBridge."
    )


def render_html_body(
    template_key: str,
    body_context: dict[str, Any] | None = None,
    *,
    source_event_id: str | UUID = "",
) -> str:
    """Compose cross-client minimalist left-aligned HTML email matching Supabase Auth templates."""
    content = build_notification_content(
        template_key,
        source_event_id=source_event_id,
        body_context=body_context,
    )
    category, cta_label, meta_rows, html_body_override = _email_presentation_meta(template_key, body_context)
    full_url = _safe_action_url(content["action_href"])

    esc_category = html.escape(category, quote=True)
    esc_title = html.escape(content["title"], quote=True)
    esc_body = _escape_html_multiline(html_body_override or content["body"])
    esc_cta = html.escape(cta_label, quote=True)
    esc_url = html.escape(full_url, quote=True)

    meta_block = ""
    if meta_rows:
        rows_html = "".join(
            (
                '<tr><td style="padding:2px 0;font-size:12.5px;line-height:1.6;color:#475569;'
                'text-align:left;overflow-wrap:anywhere;word-break:break-word;">'
                f'<strong style="color:#0f172a;">{html.escape(label, quote=True)}:</strong> '
                f"{_escape_html_multiline(value)}"
                "</td></tr>"
            )
            for label, value in meta_rows
        )
        meta_block = (
            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
            'style="margin:0 0 16px;border-collapse:separate;border-spacing:0;">'
            '<tr><td style="padding:10px 14px;background-color:#f8fafc;border:1px solid #eef2f7;'
            'border-radius:8px;text-align:left;">'
            '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
            f"{rows_html}"
            "</table></td></tr></table>"
        )

    return (
        '<!DOCTYPE html><html lang="vi">'
        '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">'
        f"<title>{esc_title}</title></head>"
        '<body style="margin:0;padding:0;background-color:#f6f9fc;'
        "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;\">"
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        'style="background-color:#f6f9fc;">'
        '<tr><td align="center" style="padding:24px 16px;">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" '
        'style="max-width:520px;background-color:#ffffff;border:1px solid #e6ebf1;border-radius:10px;">'
        '<tr><td style="padding:24px 28px 20px;text-align:left;">'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
        '<tr>'
        '<td align="left" style="padding-bottom:14px;border-bottom:1px solid #eef2f7;'
        'font-size:15px;font-weight:800;letter-spacing:-0.02em;color:#0f172a;">TutorBridge</td>'
        '<td align="right" style="padding-bottom:14px;border-bottom:1px solid #eef2f7;'
        f'font-size:12px;font-weight:500;color:#64748b;">{esc_category}</td>'
        '</tr></table>'
        f'<h1 style="margin:18px 0 8px;font-size:18px;font-weight:700;line-height:1.35;color:#0f172a;text-align:left;">{esc_title}</h1>'
        f'<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;text-align:left;overflow-wrap:anywhere;word-break:break-word;">{esc_body}</p>'
        f"{meta_block}"
        '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">'
        '<tr><td align="left" style="background-color:#111827;border-radius:8px;">'
        f'<a href="{esc_url}" style="display:inline-block;padding:10px 18px;font-size:13.5px;'
        f'font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">{esc_cta}</a>'
        '</td></tr></table>'
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
        '<tr><td style="padding-top:14px;border-top:1px solid #eef2f7;text-align:left;">'
        '<p style="margin:0 0 6px;font-size:12px;line-height:1.5;color:#64748b;">'
        'Cần hỗ trợ? Gửi yêu cầu tại mục Hỗ trợ trên TutorBridge.</p>'
        '<p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">'
        f'Hoặc mở trực tiếp: <a href="{esc_url}" style="color:#2563eb;text-decoration:underline;">{esc_url}</a></p>'
        '</td></tr></table>'
        '</td></tr></table>'
        '</td></tr></table>'
        '</body></html>'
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
            "action_href": _sanitize_relative_href(content["action_href"]),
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

    # Channel 2: Transactional Email Outbox (resolve confirmed account email; never persist .local or malformed addresses)
    raw_email = str(recipient_email or "").strip()
    resolved_email = raw_email if _is_valid_single_email(raw_email) else ""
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

        if not deliver_now or os.getenv("EMAIL_PROVIDER", "disabled").strip().lower() == "disabled":
            return record
        return await deliver_notification_row(
            request,
            record,
            body_context=body_context,
            db_client=db_client,
        )
    except Exception as exc:  # noqa: BLE001 - non-blocking notification outbox
        logger.warning("Failed to enqueue/deliver notification %s (%s): %s", effective_key, source_event_id, exc)
        return in_app_record


async def deliver_notification_row(
    request: Request | None,
    record: dict[str, Any],
    body_context: dict[str, Any] | None = None,
    *,
    db_client: httpx.AsyncClient | None = None,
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
    if not _is_valid_single_email(recipient_addr):
        abandon_payload: dict[str, Any] = {
            "status": "abandoned",
            "last_error": "Địa chỉ email không hợp lệ hoặc thuộc miền nội bộ (.local); đã hủy gửi ngoài.",
            "next_retry_at": None,
            "updated_at": now_iso,
        }
        try:
            async with _notification_client(request, db_client) as client:
                res = await client.patch(
                    "/rest/v1/email_notifications",
                    headers={"Prefer": "return=representation"},
                    params={"id": f"eq.{record['id']}"},
                    json=abandon_payload,
                )
                if res.is_success and isinstance(res.json(), list) and res.json():
                    return res.json()[0]
                if not res.is_success:
                    logger.warning(
                        "Failed to persist abandoned status for email_notification %s: HTTP %s",
                        record.get("id"),
                        res.status_code,
                    )
        except Exception as exc:  # noqa: BLE001
            logger.warning("Failed to abandon malformed email_notification %s: %s", record.get("id"), exc)
        return {**record, **abandon_payload}

    if provider == "disabled":
        logger.info(
            "[EMAIL_PROVIDER=disabled] Notification recorded as pending (not sent) for %s -> %s (id=%s)",
            record.get("template_key"),
            recipient_addr,
            record.get("id"),
        )
        return record

    template_key = str(record.get("template_key") or "")
    source_event_id = str(record.get("source_event_id") or "")
    subject = render_subject(template_key, body_context=effective_ctx)
    body_text = render_body(
        template_key,
        body_context=effective_ctx,
        source_event_id=source_event_id,
    )
    body_html = render_html_body(
        template_key,
        body_context=effective_ctx,
        source_event_id=source_event_id,
    )

    status = "pending"
    provider_message_id: str | None = None
    last_error: str | None = None
    next_retry_at: str | None = None
    sender = (os.getenv("EMAIL_FROM") or "").strip() or "no-reply@tutorbridge.example"

    attempt_count += 1
    try:
        if provider == "resend":
            api_key = os.getenv("RESEND_API_KEY", "").strip()
            if not api_key:
                raise RuntimeError("RESEND_API_KEY is not configured.")
            async with httpx.AsyncClient(timeout=10) as email_client:
                resp = await email_client.post(
                    "https://api.resend.com/emails",
                    headers={"Authorization": f"Bearer {api_key}"},
                    json={
                        "from": sender,
                        "to": [recipient_addr],
                        "subject": subject,
                        "text": body_text,
                        "html": body_html,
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
            if not host:
                raise RuntimeError("SMTP_HOST is not configured.")
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = sender
            msg["To"] = recipient_addr
            msg["Date"] = formatdate(localtime=False)
            msg["Message-ID"] = make_msgid(domain="tutorbridge.vn")
            msg.set_content(body_text)
            msg.add_alternative(body_html, subtype="html")
            tls_context = ssl.create_default_context()

            def _send_smtp() -> None:
                if port == 465:
                    with smtplib.SMTP_SSL(host, port, timeout=10, context=tls_context) as smtp:
                        if user and password:
                            smtp.login(user, password)
                        smtp.send_message(msg)
                else:
                    with smtplib.SMTP(host, port, timeout=10) as smtp:
                        smtp.starttls(context=tls_context)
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
        "last_attempt_at": now_iso,
    }
    if status == "sent":
        patch_payload["sent_at"] = now_iso
        patch_payload["provider_message_id"] = provider_message_id
        patch_payload["next_retry_at"] = None

    try:
        async with _notification_client(request, db_client) as client:
            res = await client.patch(
                "/rest/v1/email_notifications",
                headers={"Prefer": "return=representation"},
                params={"id": f"eq.{record['id']}"},
                json=patch_payload,
            )
            if res.is_success and isinstance(res.json(), list) and res.json():
                return res.json()[0]
            if not res.is_success:
                logger.warning(
                    "Failed to update email_notifications status for %s: HTTP %s",
                    record.get("id"),
                    res.status_code,
                )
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
    sent = 0
    failed = 0
    abandoned = 0
    skipped_disabled = 0
    skipped_backoff = 0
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
            updated = await deliver_notification_row(request, row, db_client=client)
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
