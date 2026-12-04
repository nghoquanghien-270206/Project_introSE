"""Bookings overview, UC-17a schedule reporting, and UC-16 Learner-consented recruitment reopening."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Request

from dependencies.auth import Authenticated, LearnerAccount, VerifiedTutorAccount
from schemas.insurance import ReopenRecruitmentRequest, ScheduleReportCreate
from services.notifications import enqueue_notification
from services.supabase_client import user_rest_get, user_rest_insert, user_rpc
from services.tuition_validation import (
    WEEKDAY_ORDER,
    coalesce_same_day_windows,
    common_duration_summary,
    format_hhmm,
    parse_hhmm_minutes,
    windows_fit_lessons_exact,
)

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

    lesson_terms = ce.get("lesson_terms")
    if isinstance(lesson_terms, dict) and isinstance(lesson_terms.get("lesson_durations_minutes"), list):
        lesson_durations = [int(m) for m in lesson_terms["lesson_durations_minutes"]]
        term_slots = list(lesson_terms.get("schedule_slots") or [])
    else:
        term_slots = [
            {
                "day_of_week": s["day_of_week"],
                "start_time": format_hhmm(str(s["start_time"])),
                "end_time": format_hhmm(str(s["end_time"])),
            }
            for s in slots
        ]
        if ce.get("session_duration_minutes") is not None:
            lesson_durations = [int(ce["session_duration_minutes"])] * int(ce["sessions_per_week"])
        else:
            lesson_durations = []

    raw_ce_scalar = ce.get("session_duration_minutes")
    common_duration = (
        common_duration_summary(lesson_durations)
        if lesson_durations
        else (int(raw_ce_scalar) if raw_ce_scalar is not None else None)
    )

    available_weekdays: list[str] = []
    for s in term_slots or slots:
        day = s.get("day_of_week") or s.get("weekday")
        if day and day not in available_weekdays:
            available_weekdays.append(day)

    report_grid_incompatible_reason: str | None = None
    if applicable_case != "prepaid_fixed" and lesson_durations:
        non_quarter = [d for d in lesson_durations if d % 15 != 0]
        if non_quarter:
            report_grid_incompatible_reason = (
                f"Thời lượng {non_quarter[0]} phút không tương thích lưới báo cáo 15 phút (00/15/30/45)."
            )
        elif schedule_type == "flexible" and term_slots:
            by_day_raw: dict[str, list[tuple[int, int]]] = defaultdict(list)
            for s in term_slots:
                d = s.get("day_of_week") or s.get("weekday")
                if d:
                    by_day_raw[d].append(
                        (parse_hhmm_minutes(str(s["start_time"])), parse_hhmm_minutes(str(s["end_time"])))
                    )
            coalesced = coalesce_same_day_windows(by_day_raw)
            grid_caps: list[int] = []
            for ranges in coalesced.values():
                for start_m, end_m in ranges:
                    aligned_start = ((start_m + 14) // 15) * 15
                    aligned_end = (end_m // 15) * 15
                    if aligned_end > aligned_start:
                        grid_caps.append(aligned_end - aligned_start)
            if not windows_fit_lessons_exact(lesson_durations, grid_caps):
                report_grid_incompatible_reason = (
                    "Các khung giờ rảnh hiện tại không thể xếp đủ buổi học theo lưới báo cáo 15 phút."
                )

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
        "session_duration_minutes": common_duration,
        "lesson_durations_minutes": lesson_durations,
        "lesson_terms": lesson_terms,
        "report_grid_incompatible_reason": report_grid_incompatible_reason,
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
    lesson_durations: list[int] = ctx["lesson_durations_minutes"]
    is_variable = len(set(lesson_durations)) > 1

    if ctx.get("report_grid_incompatible_reason"):
        raise HTTPException(422, ctx["report_grid_incompatible_reason"])

    persisted_weekly_slots: list[dict[str, str]] | None = None
    if case in ("prepaid_flexible", "postpaid_flexible"):
        if payload.weekly_slots is not None:
            if len(payload.weekly_slots) != sessions_per_week:
                raise HTTPException(422, f"Vui lòng nhập đủ {sessions_per_week} buổi học theo đúng thỏa thuận.")
            if lesson_durations and len(lesson_durations) != sessions_per_week:
                raise HTTPException(422, "Thỏa thuận thời lượng của lớp chưa đầy đủ để báo cáo lịch.")

            source_slots = (
                (ctx.get("lesson_terms") or {}).get("schedule_slots")
                or ctx.get("posted_slots")
                or []
            )
            by_day_avail: dict[str, list[tuple[int, int]]] = defaultdict(list)
            for s in source_slots:
                d = s.get("day_of_week") or s.get("weekday")
                if d:
                    by_day_avail[d].append(
                        (parse_hhmm_minutes(str(s["start_time"])), parse_hhmm_minutes(str(s["end_time"])))
                    )
            coalesced_avail = coalesce_same_day_windows(by_day_avail)

            placed_by_day: dict[str, list[tuple[int, int]]] = defaultdict(list)
            persisted_weekly_slots = []
            for idx, item in enumerate(payload.weekly_slots):
                day = item.resolved_day
                start_m = parse_hhmm_minutes(item.start_time)
                end_m = parse_hhmm_minutes(item.end_time)
                actual_dur = end_m - start_m
                expected_dur = lesson_durations[idx] if lesson_durations else duration_minutes
                if expected_dur is None or actual_dur != expected_dur:
                    raise HTTPException(
                        422,
                        f"Buổi {idx + 1}: thời lượng ({actual_dur} phút) phải khớp thỏa thuận ({expected_dur} phút).",
                    )
                if not any(a_start <= start_m and end_m <= a_end for a_start, a_end in coalesced_avail.get(day, [])):
                    raise HTTPException(
                        422,
                        f"Buổi {idx + 1} phải nằm trọn trong khung giờ rảnh đã công bố của người học.",
                    )
                for prev_s, prev_e in placed_by_day[day]:
                    if start_m < prev_e and prev_s < end_m:
                        raise HTTPException(422, "Các buổi học trong cùng một ngày không được trùng nhau.")
                placed_by_day[day].append((start_m, end_m))
                persisted_weekly_slots.append(
                    {
                        "day_of_week": day,
                        "start_time": format_hhmm(item.start_time),
                        "end_time": format_hhmm(item.end_time),
                    }
                )
            agreed_weekdays = sorted(
                {slot["day_of_week"] for slot in persisted_weekly_slots},
                key=lambda d: WEEKDAY_ORDER.get(d, 99),
            )
        else:
            if is_variable:
                raise HTTPException(
                    422,
                    "Lớp có thời lượng từng buổi khác nhau bắt buộc khai báo khung giờ cụ thể cho từng buổi học.",
                )
            if not payload.weekly_weekdays or len(payload.weekly_weekdays) != sessions_per_week:
                raise HTTPException(422, f"Vui lòng chọn đủ {sessions_per_week} thứ khác nhau trong tuần.")
            if any(day not in available_weekdays for day in payload.weekly_weekdays):
                raise HTTPException(422, "Thứ được chọn phải nằm trong khung thời gian rảnh của người học.")
            agreed_weekdays = payload.weekly_weekdays
    else:
        agreed_weekdays = available_weekdays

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
        if is_variable:
            if payload.first_trial_lesson_index is None:
                raise HTTPException(
                    422,
                    "Lớp có thời lượng khác nhau giữa các buổi bắt buộc chọn buổi học tương ứng cho buổi đầu tiên.",
                )
            if payload.first_trial_lesson_index >= len(lesson_durations):
                raise HTTPException(422, "Chỉ số buổi học đầu tiên vượt quá số buổi mỗi tuần của lớp.")
            expected_trial_minutes = lesson_durations[payload.first_trial_lesson_index]
        elif payload.first_trial_lesson_index is not None:
            if not lesson_durations or payload.first_trial_lesson_index >= len(lesson_durations):
                raise HTTPException(422, "Chỉ số buổi học đầu tiên không hợp lệ.")
            expected_trial_minutes = lesson_durations[payload.first_trial_lesson_index]
        else:
            if duration_minutes is None:
                raise HTTPException(422, "Chưa có thỏa thuận thời lượng hợp lệ cho buổi học đầu tiên.")
            expected_trial_minutes = duration_minutes

        if actual_minutes != expected_trial_minutes:
            raise HTTPException(
                422,
                f"Thời lượng buổi đầu tiên ({actual_minutes} phút) phải khớp thời lượng đã thỏa thuận ({expected_trial_minutes} phút).",
            )

    due_at = ctx["report_due_at"] or (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat()

    insert_body: dict[str, Any] = {
        "engagement_id": str(engagement_id),
        "reported_by": str(context.user.id),
        "report_kind": report_kind,
        "weekly_weekdays": agreed_weekdays if report_kind in ("weekly_schedule", "weekly_and_first_trial") else None,
        "first_trial_start_at": payload.first_trial_start_at.isoformat() if payload.first_trial_start_at else None,
        "first_trial_end_at": payload.first_trial_end_at.isoformat() if payload.first_trial_end_at else None,
        "due_at": due_at,
        "status": "submitted",
    }
    if persisted_weekly_slots is not None:
        insert_body["weekly_slots"] = persisted_weekly_slots
    if payload.first_trial_lesson_index is not None:
        insert_body["first_trial_lesson_index"] = payload.first_trial_lesson_index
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
