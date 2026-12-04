"""Bookings overview, UC-17a schedule reporting, and UC-16 Learner-consented recruitment reopening."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Request

from dependencies.auth import Authenticated, LearnerAccount, VerifiedTutorAccount
from schemas.insurance import ReopenRecruitmentRequest, ScheduleReportCreate
from services.notifications import enqueue_notification
from services.supabase_client import user_rest_get, user_rest_insert, user_rpc

router = APIRouter(prefix="/api/bookings", tags=["Bookings & Schedule Reports"])
ICT = ZoneInfo("Asia/Ho_Chi_Minh")



@router.get("/overview")
async def get_bookings_overview(
    context: Authenticated,
    request: Request,
) -> dict[str, Any]:
    if context.user.active_role == "tutor":
        if not context.user.is_tutor:
            raise HTTPException(403, "Yêu cầu tài khoản gia sư đã được xác minh.")
        schedule_items = await user_rest_get(
            request,
            context.access_token,
            "tutor_schedule_overview",
            {"order": "contact_released_at.desc.nullslast"},
        )
        tickets = await user_rest_get(
            request,
            context.access_token,
            "support_tickets",
            {"opened_by": f"eq.{context.user.id}", "order": "created_at.desc"},
        )
        return {
            "role": "tutor",
            "items": schedule_items,
            "paused_reopen_items": [],
            "tickets": tickets,
        }

    # Learner Mode overview: engagements, schedule summaries, paused reopen requests, and Learner tickets
    engagements = await user_rest_get(
        request,
        context.access_token,
        "class_engagements",
        {"learner_id": f"eq.{context.user.id}", "order": "created_at.desc"},
    )
    requests = await user_rest_get(
        request,
        context.access_token,
        "tuition_requests",
        {"user_id": f"eq.{context.user.id}", "order": "created_at.desc"},
    )
    req_map = {r["id"]: r for r in requests}
    reports = await user_rest_get(
        request,
        context.access_token,
        "schedule_reports",
        {"status": "eq.submitted", "order": "reported_at.desc"},
    )
    rep_by_eng = {r["engagement_id"]: r for r in reports}
    tickets = await user_rest_get(
        request,
        context.access_token,
        "support_tickets",
        {"order": "created_at.desc"},
    )

    items = []
    paused_reopen_items = []
    for ce in engagements:
        tr = req_map.get(ce["tuition_request_id"], {})
        sr = rep_by_eng.get(ce["id"])
        items.append(
            {
                "engagement_id": ce["id"],
                "tuition_request_id": ce["tuition_request_id"],
                "class_title": tr.get("title", "Lớp học TutorBridge"),
                "subject": tr.get("subject", ""),
                "schedule_type": tr.get("schedule_type", "fixed"),
                "payment_plan": ce["payment_plan"],
                "status": ce["status"],
                "contact_released_at": ce.get("contact_released_at"),
                "schedule_report": sr,
            }
        )
        if ce["status"] == "cancelled" and (
            tr.get("recruitment_paused_at") is not None or tr.get("status") in ("available", "in_trial")
        ):
            paused_reopen_items.append(
                {
                    "engagement_id": ce["id"],
                    "tuition_request_id": ce["tuition_request_id"],
                    "class_title": tr.get("title", "Lớp học TutorBridge"),
                    "pause_reason": tr.get("recruitment_pause_reason") or "Lượt chọn trước đã hủy",
                    "paused_at": tr.get("recruitment_paused_at") or ce["updated_at"],
                }
            )

    return {
        "role": "learner",
        "items": items,
        "paused_reopen_items": paused_reopen_items,
        "tickets": tickets,
    }


async def _build_schedule_report_context(
    request: Request,
    token: str,
    tutor_id: UUID,
    engagement_id: UUID,
) -> dict[str, Any]:
    engs = await user_rest_get(
        request,
        token,
        "class_engagements",
        {"id": f"eq.{engagement_id}", "tutor_id": f"eq.{tutor_id}", "limit": "1"},
    )
    if not engs:
        raise HTTPException(404, "Không tìm thấy lớp học hoặc bạn không có quyền truy cập.")
    ce = engs[0]

    reqs = await user_rest_get(
        request,
        token,
        "tuition_requests",
        {"id": f"eq.{ce['tuition_request_id']}", "limit": "1"},
    )
    tr = reqs[0] if reqs else {}
    slots = await user_rest_get(
        request,
        token,
        "availability_slots",
        {"request_id": f"eq.{ce['tuition_request_id']}", "order": "start_time.asc"},
    )
    existing_reports = await user_rest_get(
        request,
        token,
        "schedule_reports",
        {"engagement_id": f"eq.{engagement_id}", "order": "reported_at.desc"},
    )
    submitted_report = next((r for r in existing_reports if r["status"] == "submitted"), None)

    obligations = await user_rest_get(
        request,
        token,
        "payment_obligations",
        {"engagement_id": f"eq.{engagement_id}"},
    )
    ob_ids = [o["id"] for o in obligations]
    matched_ledger = []
    if ob_ids:
        ledgers = await user_rest_get(
            request,
            token,
            "payment_ledger",
            {"obligation_id": f"in.({','.join(ob_ids)})", "status": "eq.matched", "order": "reconciled_at.asc"},
        )
        matched_ledger = ledgers

    schedule_type = tr.get("schedule_type", "fixed")
    plan = ce["payment_plan"]
    applicable_case = f"{plan}_{schedule_type}"

    available_weekdays: list[str] = []
    for s in slots:
        day = s["day_of_week"]
        if day not in available_weekdays:
            available_weekdays.append(day)

    paid_anchor_iso = matched_ledger[0]["reconciled_at"] if matched_ledger else ce.get("contact_released_at")
    due_at_iso: str | None = None
    is_overdue = False
    if applicable_case != "prepaid_fixed" and paid_anchor_iso:
        anchor_dt = datetime.fromisoformat(str(paid_anchor_iso).replace("Z", "+00:00"))
        due_dt = anchor_dt + timedelta(hours=24)
        due_at_iso = due_dt.isoformat()
        is_overdue = datetime.now(timezone.utc) > due_dt

    return {
        "engagement": ce,
        "class_title": tr.get("title", "Lớp học TutorBridge"),
        "schedule_type": schedule_type,
        "payment_plan": plan,
        "applicable_case": applicable_case,
        "sessions_per_week": int(ce["sessions_per_week"]),
        "session_duration_minutes": int(ce["session_duration_minutes"]),
        "available_weekdays": available_weekdays,
        "posted_slots": slots,
        "contact_released": ce.get("contact_released_at") is not None,
        "paid_at": paid_anchor_iso,
        "report_due_at": due_at_iso,
        "is_overdue": is_overdue,
        "submitted_report": submitted_report,
        "history": existing_reports,
    }


@router.get("/engagements/{engagement_id}/schedule-report")
async def get_schedule_report_context(
    engagement_id: UUID,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    return await _build_schedule_report_context(request, context.access_token, context.user.id, engagement_id)


@router.post("/engagements/{engagement_id}/schedule-report", status_code=201)
async def submit_schedule_report(
    engagement_id: UUID,
    payload: ScheduleReportCreate,
    context: VerifiedTutorAccount,
    request: Request,
) -> dict[str, Any]:
    ctx = await _build_schedule_report_context(request, context.access_token, context.user.id, engagement_id)
    ce = ctx["engagement"]

    if ce["status"] == "cancelled":
        raise HTTPException(409, "Lớp học đã bị hủy nên không thể thông báo lịch.")
    if not ctx["contact_released"]:
        raise HTTPException(409, "Cần hoàn tất thanh toán phí hoặc tiền cọc trước khi thông báo lịch học.")
    if ctx["applicable_case"] == "prepaid_fixed":
        raise HTTPException(409, "Lớp Trả trước · Lịch cố định giữ nguyên lịch đã đăng; không cần nộp báo cáo.")
    if ctx["submitted_report"] is not None:
        raise HTTPException(409, "Lịch học đã được ghi nhận (17a-A6). Vui lòng gửi yêu cầu hỗ trợ nếu cần điều chỉnh.")

    case = ctx["applicable_case"]
    sessions_per_week = ctx["sessions_per_week"]
    available_weekdays = ctx["available_weekdays"]
    duration_minutes = ctx["session_duration_minutes"]

    if case in ("prepaid_flexible", "postpaid_flexible"):
        if not payload.weekly_weekdays or len(payload.weekly_weekdays) != sessions_per_week:
            raise HTTPException(422, f"Vui lòng chọn đủ {sessions_per_week} thứ khác nhau trong tuần.")
        if any(day not in available_weekdays for day in payload.weekly_weekdays):
            raise HTTPException(422, "Thứ được chọn phải nằm trong khung thời gian rảnh của người học.")
        agreed_weekdays = payload.weekly_weekdays
    else:
        agreed_weekdays = available_weekdays

    weekly_slots = None
    if case in ("prepaid_flexible", "postpaid_flexible"):
        if not payload.weekly_slots or len(payload.weekly_slots) != sessions_per_week:
            raise HTTPException(422, f"Vui lòng nhập thứ và giờ cho đủ {sessions_per_week} buổi học hàng tuần.")
        if [slot.weekday for slot in payload.weekly_slots] != agreed_weekdays:
            raise HTTPException(422, "Thứ trong lịch hàng tuần phải khớp các buổi đã chọn.")
        for slot in payload.weekly_slots:
            minutes = (slot.end_time.hour * 60 + slot.end_time.minute) - (slot.start_time.hour * 60 + slot.start_time.minute)
            if minutes != duration_minutes:
                raise HTTPException(422, "Thời lượng mỗi buổi hàng tuần phải khớp thời lượng lớp đã thỏa thuận.")
        weekly_slots = [
            {
                "day_of_week": slot.weekday,
                "weekday": slot.weekday,
                "start_time": slot.start_time.strftime("%H:%M"),
                "end_time": slot.end_time.strftime("%H:%M"),
            }
            for slot in payload.weekly_slots
        ]
    elif payload.weekly_slots is not None:
        raise HTTPException(422, "Chỉ lớp có lịch linh hoạt cần nhập giờ học hàng tuần.")

    report_kind = (
        "weekly_schedule"
        if case == "prepaid_flexible"
        else "first_trial"
        if case == "postpaid_fixed"
        else "weekly_and_first_trial"
    )

    if case in ("postpaid_fixed", "postpaid_flexible"):
        if not payload.first_trial_start_at or not payload.first_trial_end_at:
            raise HTTPException(422, "Phương án Trả sau bắt buộc nhập ngày và giờ buổi học đầu tiên.")
        actual_minutes = int(round((payload.first_trial_end_at - payload.first_trial_start_at).total_seconds() / 60))
        if actual_minutes != duration_minutes:
            raise HTTPException(422, f"Thời lượng buổi đầu tiên ({actual_minutes} phút) phải khớp thời lượng đã thỏa thuận ({duration_minutes} phút).")

    due_at = ctx["report_due_at"] or (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat()

    insert_body: dict[str, Any] = {
        "engagement_id": str(engagement_id),
        "reported_by": str(context.user.id),
        "report_kind": report_kind,
        "weekly_weekdays": agreed_weekdays if report_kind in ("weekly_schedule", "weekly_and_first_trial") else None,
        "weekly_slots": weekly_slots,
        "first_trial_start_at": payload.first_trial_start_at.isoformat() if payload.first_trial_start_at else None,
        "first_trial_end_at": payload.first_trial_end_at.isoformat() if payload.first_trial_end_at else None,
        "due_at": due_at,
        "status": "submitted",
    }
    created = await user_rest_insert(request, context.access_token, "schedule_reports", insert_body)
    row = created[0] if isinstance(created, list) and created else created

    await enqueue_notification(
        request,
        source_event_type="schedule_report_submitted",
        source_event_id=row["id"],
        recipient_id=ce["learner_id"],
        recipient_email=f"learner-{ce['learner_id']}@tutorbridge.local",
        template_key="schedule_report_submitted",
    )
    return {"report": row, "is_overdue": ctx["is_overdue"]}


@router.post("/engagements/{engagement_id}/reopen")
async def learner_reopen_recruitment(
    engagement_id: UUID,
    payload: ReopenRecruitmentRequest,
    context: LearnerAccount,
    request: Request,
) -> dict[str, Any]:
    return await user_rpc(
        request,
        context.access_token,
        "reopen_engagement_recruitment",
        {
            "p_engagement_id": str(engagement_id),
            "p_operation_id": str(payload.operation_id),
            "p_learner_consent": payload.learner_consent,
        },
    )
