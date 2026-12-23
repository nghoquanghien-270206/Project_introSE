"""Bookings overview, UC-17a schedule reporting, and UC-16 Learner-consented recruitment reopening."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Request

from dependencies.auth import Authenticated, VerifiedTutorAccount
from routers.payments import reconcile_transfer_event
from schemas.insurance import ReopenRecruitmentRequest, ScheduleReportCreate
from services.deadline_sweep import sweep_overdue_opening_windows
from services.notifications import enqueue_notification
from services.reviews import compute_review_lifecycle_state
from services.supabase_client import user_rest_get, user_rest_insert, user_rpc

router = APIRouter(prefix="/api/bookings", tags=["Bookings & Schedule Reports"])
ICT = ZoneInfo("Asia/Ho_Chi_Minh")


def _to_minutes(hhmm: str) -> int:
    parts = str(hhmm).strip().split(":")
    return int(parts[0]) * 60 + int(parts[1])


@router.get("/overview")
async def get_bookings_overview(
    context: Authenticated,
    request: Request,
) -> dict[str, Any]:
    if context.user.active_role == "tutor":
        if not context.user.is_tutor:
            raise HTTPException(403, "Yêu cầu tài khoản gia sư đã được xác minh.")
        await sweep_overdue_opening_windows(
            request,
            tutor_id=context.user.id,
            reconcile_callback=reconcile_transfer_event,
        )
        schedule_items = await user_rest_get(
            request,
            context.access_token,
            "tutor_schedule_overview",
            {"order": "contact_released_at.desc.nullslast"},
        )
        tutor_eng_ids = [str(it["engagement_id"]) for it in schedule_items if it.get("engagement_id")]
        tickets: list[dict[str, Any]] = []
        if tutor_eng_ids:
            allowed_engs = set(tutor_eng_ids)
            tickets_raw = await user_rest_get(
                request,
                context.access_token,
                "support_tickets",
                {
                    "engagement_id": f"in.({','.join(tutor_eng_ids)})",
                    "opened_by": f"eq.{context.user.id}",
                    "order": "created_at.desc",
                },
            )
            tickets = [
                t
                for t in tickets_raw
                if str(t.get("engagement_id")) in allowed_engs
                and str(t.get("opened_by", context.user.id)) == str(context.user.id)
            ]
        return {
            "role": "tutor",
            "items": schedule_items,
            "paused_reopen_items": [],
            "tickets": tickets,
        }

    # Learner Mode overview: strictly scoped to Learner-owned engagements and Learner-opened tickets
    await sweep_overdue_opening_windows(
        request,
        learner_id=context.user.id,
        reconcile_callback=reconcile_transfer_event,
    )
    engagements = await user_rest_get(
        request,
        context.access_token,
        "class_engagements",
        {"learner_id": f"eq.{context.user.id}", "order": "created_at.desc"},
    )
    learner_eng_ids = [str(ce["id"]) for ce in engagements]
    requests = await user_rest_get(
        request,
        context.access_token,
        "tuition_requests",
        {"user_id": f"eq.{context.user.id}", "order": "created_at.desc"},
    )
    req_map = {r["id"]: r for r in requests}

    reports: list[dict[str, Any]] = []
    tickets: list[dict[str, Any]] = []
    if learner_eng_ids:
        eng_filter = f"in.({','.join(learner_eng_ids)})"
        reports = await user_rest_get(
            request,
            context.access_token,
            "schedule_reports",
            {
                "engagement_id": eng_filter,
                "status": "eq.submitted",
                "order": "reported_at.desc",
            },
        )
        allowed_set = set(learner_eng_ids)
        reports = [r for r in reports if str(r.get("engagement_id")) in allowed_set]

        tickets = await user_rest_get(
            request,
            context.access_token,
            "support_tickets",
            {
                "engagement_id": eng_filter,
                "opened_by": f"eq.{context.user.id}",
                "order": "created_at.desc",
            },
        )
        tickets = [
            t
            for t in tickets
            if str(t.get("engagement_id")) in allowed_set
            and str(t.get("opened_by", context.user.id)) == str(context.user.id)
            and t.get("category") not in ("insurance", "deposit")
        ]

    rep_by_eng = {r["engagement_id"]: r for r in reports}
    rev_by_eng: dict[str, dict[str, Any]] = {}
    if learner_eng_ids:
        try:
            revs = await user_rest_get(
                request,
                context.access_token,
                "tutor_reviews",
                {"engagement_id": f"in.({','.join(learner_eng_ids)})"},
            )
            for rv in revs:
                if rv.get("engagement_id"):
                    rev_by_eng[str(rv["engagement_id"])] = rv
        except Exception:
            rev_by_eng = {}

    items = []
    paused_reopen_items = []
    seen_paused_requests: set[str] = set()
    for ce in engagements:
        tr = req_map.get(ce["tuition_request_id"], {})
        sr = rep_by_eng.get(ce["id"])
        rv = rev_by_eng.get(str(ce["id"]))
        rev_state, _ = compute_review_lifecycle_state(
            engagement_status=str(ce.get("status") or ""),
            assigned_at=str(ce.get("assigned_at") or "") or None,
            review=rv,
        )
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
                "assigned_at": ce.get("assigned_at"),
                "has_review": rv is not None,
                "review_status": rev_state,
                "schedule_report": sr,
            }
        )
        req_id_str = str(ce["tuition_request_id"])
        if (
            ce["status"] == "cancelled"
            and tr.get("recruitment_paused_at") is not None
            and not str(tr.get("closure_reason") or "").strip()
            and req_id_str not in seen_paused_requests
        ):
            seen_paused_requests.add(req_id_str)
            paused_reopen_items.append(
                {
                    "engagement_id": ce["id"],
                    "tuition_request_id": ce["tuition_request_id"],
                    "class_title": tr.get("title", "Lớp học TutorBridge"),
                    "pause_reason": tr.get("recruitment_pause_reason") or "Lượt chọn trước đã hủy",
                    "paused_at": tr.get("recruitment_paused_at"),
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
    submitted_report = next((r for r in existing_reports if r.get("status", "submitted") == "submitted"), None)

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
        raise HTTPException(409, "Lịch học đã được ghi nhận. Vui lòng gửi yêu cầu hỗ trợ nếu cần điều chỉnh.")

    case = ctx["applicable_case"]
    sessions_per_week = ctx["sessions_per_week"]
    available_weekdays = ctx["available_weekdays"]
    duration_minutes = ctx["session_duration_minutes"]
    posted_slots = ctx["posted_slots"] or []

    weekly_slots = None
    if case in ("prepaid_flexible", "postpaid_flexible"):
        if not payload.weekly_slots or len(payload.weekly_slots) != sessions_per_week:
            raise HTTPException(422, f"Vui lòng nhập thứ và giờ cho đủ {sessions_per_week} buổi học hàng tuần.")

        slot_weekdays = [slot.weekday for slot in payload.weekly_slots]
        unique_slot_weekdays = list(dict.fromkeys(slot_weekdays))

        if len(available_weekdays) >= sessions_per_week and len(unique_slot_weekdays) != sessions_per_week:
            raise HTTPException(422, f"Vui lòng chọn đủ {sessions_per_week} thứ khác nhau trong tuần.")

        if payload.weekly_weekdays is not None and payload.weekly_weekdays not in (slot_weekdays, unique_slot_weekdays):
            raise HTTPException(422, "Thứ trong lịch hàng tuần phải khớp các buổi đã chọn.")

        if any(day not in available_weekdays for day in slot_weekdays):
            raise HTTPException(422, "Thứ được chọn phải nằm trong khung thời gian rảnh của người học.")

        windows_by_day: dict[str, list[tuple[int, int]]] = {}
        for ps in posted_slots:
            if ps.get("day_of_week") and ps.get("start_time") and ps.get("end_time"):
                windows_by_day.setdefault(str(ps["day_of_week"]), []).append(
                    (_to_minutes(ps["start_time"]), _to_minutes(ps["end_time"]))
                )

        seen_ranges_by_day: dict[str, list[tuple[int, int]]] = {}
        for slot in payload.weekly_slots:
            s_min = slot.start_time.hour * 60 + slot.start_time.minute
            e_min = slot.end_time.hour * 60 + slot.end_time.minute
            minutes = e_min - s_min
            if minutes != duration_minutes:
                raise HTTPException(422, "Thời lượng mỗi buổi hàng tuần phải khớp thời lượng lớp đã thỏa thuận.")

            day_windows = windows_by_day.get(slot.weekday, [])
            if day_windows and not any(s_min >= w_start and e_min <= w_end for w_start, w_end in day_windows):
                raise HTTPException(422, "Khung giờ buổi học phải nằm trọn trong khoảng thời gian rảnh đã đăng của người học.")

            prior_ranges = seen_ranges_by_day.setdefault(slot.weekday, [])
            if any(s_min < prev_e and prev_s < e_min for prev_s, prev_e in prior_ranges):
                raise HTTPException(422, "Các buổi học trong cùng một thứ không được trùng hoặc chồng lấn giờ.")
            prior_ranges.append((s_min, e_min))

        agreed_weekdays = unique_slot_weekdays
        weekly_slots = [
            {
                "day_of_week": slot.weekday,
                "weekday": slot.weekday,
                "start_time": slot.start_time.strftime("%H:%M"),
                "end_time": slot.end_time.strftime("%H:%M"),
            }
            for slot in payload.weekly_slots
        ]
    else:
        if payload.weekly_slots is not None:
            raise HTTPException(422, "Chỉ lớp có lịch linh hoạt cần nhập giờ học hàng tuần.")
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
        if actual_minutes != duration_minutes:
            raise HTTPException(
                422,
                f"Thời lượng buổi đầu tiên ({actual_minutes} phút) phải khớp thời lượng đã thỏa thuận ({duration_minutes} phút).",
            )

    due_at = ctx["report_due_at"] or (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat()

    # Omit explicit "status": "submitted" so PostgREST uses DB column default without requiring column-level privilege
    insert_body: dict[str, Any] = {
        "engagement_id": str(engagement_id),
        "reported_by": str(context.user.id),
        "report_kind": report_kind,
        "weekly_weekdays": agreed_weekdays if report_kind in ("weekly_schedule", "weekly_and_first_trial") else None,
        "weekly_slots": weekly_slots,
        "first_trial_start_at": payload.first_trial_start_at.isoformat() if payload.first_trial_start_at else None,
        "first_trial_end_at": payload.first_trial_end_at.isoformat() if payload.first_trial_end_at else None,
        "due_at": due_at,
    }
    created = await user_rest_insert(request, context.access_token, "schedule_reports", insert_body)
    row = created[0] if isinstance(created, list) and created else created
    if isinstance(row, dict) and "status" not in row:
        row["status"] = "submitted"

    await enqueue_notification(
        request,
        source_event_type="schedule_report_submitted",
        source_event_id=row["id"],
        recipient_id=ce["learner_id"],
        recipient_email="",
        template_key="schedule_report_submitted",
        body_context={"weekly_slots": weekly_slots} if weekly_slots else None,
    )
    return {"report": row, "is_overdue": ctx["is_overdue"]}


@router.post("/engagements/{engagement_id}/reopen")
async def learner_reopen_recruitment(
    engagement_id: UUID,
    payload: ReopenRecruitmentRequest,
    context: Authenticated,
    request: Request,
) -> dict[str, Any]:
    if not context.user.is_admin and context.user.active_role != "learner":
        raise HTTPException(403, "Vui lòng chuyển sang chế độ Người học để thực hiện.")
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
