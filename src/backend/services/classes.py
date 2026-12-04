from collections import defaultdict
from dataclasses import dataclass
from uuid import UUID

import httpx
from fastapi import HTTPException

from dependencies.auth import AuthContext
from schemas.classes import (
    ApplyClassPayload,
    ClassApplicationSummary,
    ClassViewerState,
    PublicClassDetail,
    PublicClassListResponse,
    PublicClassSummary,
)
from schemas.tuition_common import (
    GradeLevel,
    PriceUnit,
    ScheduleType,
    normalize_area_name,
    normalize_subject_name,
)
from schemas.tuition_requests import ScheduleSlotPayload
from services.supabase_proxy import auth_headers, raise_for_supabase_error
from services.tuition_validation import (
    compute_four_week_estimate,
    format_hhmm,
    resolve_request_durations,
)

PUBLIC_CLASS_SUMMARY_SELECT = (
    "id,title,subject,additional_subjects,grade,learning_mode,public_street,"
    "district,public_area,schedule_type,sessions_per_week,session_minutes,lesson_durations_minutes,"
    "budget,price_unit,status,recruitment_paused_at,created_at,"
    "student_information,tutor_requirements,student_notes"
)

PUBLIC_CLASS_DETAIL_SELECT = PUBLIC_CLASS_SUMMARY_SELECT

CLASS_APPLICATION_SELECT = (
    "id,request_id,tutor_id,note,proposed_rate,proposed_rate_unit,"
    "status,applied_at,updated_at,selected_at,closed_by_assignment_id"
)


def _format_application(
    row: dict,
    *,
    tutor_profile_id: str | None = None,
    tutor_display_name: str | None = None,
) -> ClassApplicationSummary:
    return ClassApplicationSummary(
        id=row["id"],
        request_id=row["request_id"],
        tutor_id=row["tutor_id"],
        tutor_profile_id=tutor_profile_id,
        tutor_display_name=tutor_display_name,
        note=row.get("note") or "",
        proposed_rate=float(row["proposed_rate"]) if row.get("proposed_rate") is not None else None,
        proposed_rate_unit=row.get("proposed_rate_unit"),
        status=row["status"],
        applied_at=row["applied_at"],
        updated_at=row["updated_at"],
        selected_at=row.get("selected_at"),
        closed_by_assignment_id=row.get("closed_by_assignment_id"),
    )


def _matches_subject(row: dict, needle: str) -> bool:
    normalized = normalize_subject_name(needle).lower()
    if not normalized:
        return True
    candidates = [str(row.get("subject") or ""), *[str(s) for s in (row.get("additional_subjects") or [])]]
    return any(
        normalized in normalize_subject_name(item).lower() or normalized in item.lower()
        for item in candidates
        if item
    )


def _matches_area(row: dict, needle: str) -> bool:
    normalized = normalize_area_name(needle).lower()
    if not normalized:
        return True
    if normalized == "online":
        return row.get("learning_mode") == "online"
    haystacks = [
        normalize_area_name(str(row.get("district") or "")).lower(),
        normalize_area_name(str(row.get("public_area") or "")).lower(),
        normalize_area_name(str(row.get("public_street") or "")).lower(),
    ]
    return any(normalized in h for h in haystacks if h)


async def list_open_classes(
    client: httpx.AsyncClient,
    *,
    subject: str | None = None,
    grade: GradeLevel | None = None,
    area: str | None = None,
    schedule_type: ScheduleType | None = None,
    min_budget_vnd: int | None = None,
    max_budget_vnd: int | None = None,
    price_unit: PriceUnit | None = None,
    page: int = 1,
    page_size: int = 12,
) -> PublicClassListResponse:
    if (
        min_budget_vnd is not None
        and max_budget_vnd is not None
        and min_budget_vnd > max_budget_vnd
    ):
        raise HTTPException(422, "Ngân sách tối thiểu không được lớn hơn ngân sách tối đa.")

    params: dict[str, str] = {
        "select": PUBLIC_CLASS_SUMMARY_SELECT,
        "status": "eq.available",
        "needs_spec_review": "is.false",
        "recruitment_paused_at": "is.null",
        "order": "created_at.desc",
    }
    if grade:
        params["grade"] = f"eq.{grade}"
    if schedule_type:
        params["schedule_type"] = f"eq.{schedule_type}"

    effective_unit_filter = price_unit
    if effective_unit_filter is None and (min_budget_vnd is not None or max_budget_vnd is not None):
        effective_unit_filter = "session"
    if effective_unit_filter is not None:
        params["price_unit"] = f"eq.{effective_unit_filter}"

    try:
        resp = await client.get("/rest/v1/tuition_requests", params=params)
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể kết nối tới bảng tin lớp học.") from error

    if not resp.is_success:
        raise_for_supabase_error(resp, fallback_detail="Không tải được danh sách lớp học.")

    filtered: list[dict] = []
    for row in resp.json():
        if row.get("recruitment_paused_at") is not None:
            continue
        if subject and not _matches_subject(row, subject):
            continue
        if area and not _matches_area(row, area):
            continue
        if effective_unit_filter and str(row.get("price_unit")) != effective_unit_filter:
            continue
        budget = float(row["budget"])
        if min_budget_vnd is not None and budget < min_budget_vnd:
            continue
        if max_budget_vnd is not None and budget > max_budget_vnd:
            continue
        filtered.append(row)

    total = len(filtered)
    start = (page - 1) * page_size
    page_rows = filtered[start : start + page_size]

    slots_by_req: dict[str, list[ScheduleSlotPayload]] = defaultdict(list)
    page_ids = [
        str(row["id"])
        for row in page_rows
    ]
    if page_ids:
        try:
            slots_resp = await client.get(
                "/rest/v1/availability_slots",
                params={
                    "request_id": f"in.({','.join(page_ids)})",
                    "select": "request_id,day_of_week,start_time,end_time",
                    "order": "day_of_week.asc,start_time.asc",
                },
            )
            if not slots_resp.is_success:
                raise_for_supabase_error(slots_resp, fallback_detail="Không tải được lịch học của lớp.")
            if slots_resp.is_success:
                for slot in slots_resp.json():
                    slots_by_req[str(slot["request_id"])].append(
                        ScheduleSlotPayload(
                            day_of_week=slot["day_of_week"],
                            start_time=format_hhmm(slot["start_time"]),
                            end_time=format_hhmm(slot["end_time"]),
                        )
                    )
        except httpx.RequestError as error:
            raise HTTPException(503, "Không tải được lịch học của lớp.") from error

    items: list[PublicClassSummary] = []
    for row in page_rows:
        req_id = str(row["id"])
        lesson_durations, common_minutes, canonical_slots = resolve_request_durations(
            schedule_type=str(row["schedule_type"]),
            sessions_per_week=int(row["sessions_per_week"]),
            slots=slots_by_req.get(req_id, []),
            stored_durations=row.get("lesson_durations_minutes"),
            stored_session_minutes=row.get("session_minutes"),
        )
        estimate = compute_four_week_estimate(
            budget=float(row["budget"]),
            price_unit=str(row["price_unit"]),
            sessions_per_week=int(row["sessions_per_week"]),
            session_minutes=common_minutes,
            schedule_type=str(row["schedule_type"]),
            slots=canonical_slots,
            lesson_durations_minutes=lesson_durations,
        )
        items.append(
            PublicClassSummary(
                id=row["id"],
                title=row["title"],
                subject=row["subject"],
                additional_subjects=list(row.get("additional_subjects") or []),
                grade=row["grade"],
                learning_mode=row["learning_mode"],
                public_street=row.get("public_street") or "",
                district=row.get("district") or "",
                public_area=row.get("public_area") or "",
                schedule_type=row["schedule_type"],
                sessions_per_week=int(row["sessions_per_week"]),
                session_minutes=common_minutes,
                lesson_durations_minutes=lesson_durations,
                budget=float(row["budget"]),
                price_unit=row["price_unit"],
                four_week_estimate_vnd=estimate,
                status=row["status"],
                created_at=row["created_at"],
                student_information=row.get("student_information") or "",
                tutor_requirements=row.get("tutor_requirements") or "",
                student_notes=row.get("student_notes") or "",
                schedule_slots=canonical_slots,
            )
        )

    return PublicClassListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


async def get_open_class_detail(
    client: httpx.AsyncClient,
    request_id: UUID,
) -> PublicClassDetail:
    try:
        req_resp = await client.get(
            "/rest/v1/tuition_requests",
            params={
                "id": f"eq.{request_id}",
                "needs_spec_review": "is.false",
                "status": "in.(available,in_trial)",
                "select": PUBLIC_CLASS_DETAIL_SELECT,
                "limit": "1",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể kết nối tới chi tiết lớp học.") from error

    if not req_resp.is_success:
        raise_for_supabase_error(req_resp, fallback_detail="Không tải được chi tiết lớp học.")

    rows = req_resp.json()
    if not rows:
        raise HTTPException(404, "Không tìm thấy lớp học công khai hoặc lớp đã đóng.")
    row = rows[0]

    try:
        slots_resp = await client.get(
            "/rest/v1/availability_slots",
            params={
                "request_id": f"eq.{request_id}",
                "select": "day_of_week,start_time,end_time",
                "order": "day_of_week.asc,start_time.asc",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không tải được lịch học của lớp.") from error

    if not slots_resp.is_success:
        raise_for_supabase_error(slots_resp, fallback_detail="Không tải được lịch học của lớp.")

    slots = [
        ScheduleSlotPayload(
            day_of_week=slot["day_of_week"],
            start_time=format_hhmm(slot["start_time"]),
            end_time=format_hhmm(slot["end_time"]),
        )
        for slot in slots_resp.json()
    ]

    lesson_durations, common_minutes, canonical_slots = resolve_request_durations(
        schedule_type=str(row["schedule_type"]),
        sessions_per_week=int(row["sessions_per_week"]),
        slots=slots,
        stored_durations=row.get("lesson_durations_minutes"),
        stored_session_minutes=row.get("session_minutes"),
    )

    estimate = compute_four_week_estimate(
        budget=float(row["budget"]),
        price_unit=str(row["price_unit"]),
        sessions_per_week=int(row["sessions_per_week"]),
        session_minutes=common_minutes,
        schedule_type=str(row["schedule_type"]),
        slots=canonical_slots,
        lesson_durations_minutes=lesson_durations,
    )

    return PublicClassDetail(
        id=row["id"],
        title=row["title"],
        subject=row["subject"],
        additional_subjects=list(row.get("additional_subjects") or []),
        grade=row["grade"],
        learning_mode=row["learning_mode"],
        public_street=row.get("public_street") or "",
        district=row.get("district") or "",
        public_area=row.get("public_area") or "",
        schedule_type=row["schedule_type"],
        sessions_per_week=int(row["sessions_per_week"]),
        session_minutes=common_minutes,
        lesson_durations_minutes=lesson_durations,
        budget=float(row["budget"]),
        price_unit=row["price_unit"],
        four_week_estimate_vnd=estimate,
        status=row["status"],
        recruitment_paused=row.get("recruitment_paused_at") is not None,
        created_at=row["created_at"],
        student_information=row.get("student_information") or "",
        tutor_requirements=row.get("tutor_requirements") or "",
        student_notes=row.get("student_notes") or "",
        schedule_slots=canonical_slots,
    )


@dataclass
class _EligibilityContext:
    state: ClassViewerState
    target_price_unit: PriceUnit
    tutor_profile_id: str | None


async def _evaluate_tutor_eligibility(
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
) -> _EligibilityContext:
    headers = auth_headers(auth.access_token)
    try:
        req_resp = await client.get(
            "/rest/v1/tuition_requests",
            headers=headers,
            params={
                "id": f"eq.{request_id}",
                "select": "id,user_id,status,needs_spec_review,recruitment_paused_at,price_unit",
                "limit": "1",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể kết nối tới thông tin lớp học.") from error

    if not req_resp.is_success:
        raise_for_supabase_error(req_resp, fallback_detail="Không kiểm tra được thông tin lớp học.")

    req_rows = req_resp.json()
    if not req_rows:
        raise HTTPException(404, "Không tìm thấy lớp học hoặc bạn không có quyền xem lớp này.")
    req = req_rows[0]
    target_unit: PriceUnit = "hour" if str(req.get("price_unit")) == "hour" else "session"

    tutor_profile_id: str | None = None
    tutor_verified = False
    if auth.user.is_tutor:
        try:
            tp_resp = await client.get(
                "/rest/v1/tutor_profiles",
                headers=headers,
                params={
                    "account_id": f"eq.{auth.user.id}",
                    "select": "id,verification_status",
                    "limit": "1",
                },
            )
        except httpx.RequestError as error:
            raise HTTPException(503, "Không kiểm tra được trạng thái hồ sơ gia sư.") from error

        if not tp_resp.is_success:
            raise_for_supabase_error(tp_resp, fallback_detail="Không kiểm tra được trạng thái hồ sơ gia sư.")

        tp_rows = tp_resp.json()
        if tp_rows:
            tutor_profile_id = str(tp_rows[0]["id"])
            tutor_verified = tp_rows[0].get("verification_status") == "verified"

    existing_app: ClassApplicationSummary | None = None
    try:
        app_resp = await client.get(
            "/rest/v1/class_applications",
            headers=headers,
            params={
                "request_id": f"eq.{request_id}",
                "tutor_id": f"eq.{auth.user.id}",
                "select": CLASS_APPLICATION_SELECT,
                "limit": "1",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không kiểm tra được trạng thái ứng tuyển hiện tại.") from error

    if not app_resp.is_success:
        raise_for_supabase_error(app_resp, fallback_detail="Không kiểm tra được trạng thái ứng tuyển hiện tại.")

    app_rows = app_resp.json()
    if app_rows:
        existing_app = _format_application(
            app_rows[0],
            tutor_profile_id=tutor_profile_id,
            tutor_display_name=auth.user.display_name,
        )

    is_owner = str(req["user_id"]) == str(auth.user.id)
    if is_owner:
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="self_owned",
                message="Bạn là người đăng yêu cầu học này nên không thể tự ứng tuyển vào lớp của mình.",
                existing_application=existing_app,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    if auth.user.active_role != "tutor" or not auth.user.is_tutor:
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="not_tutor_role",
                message="Chỉ tài khoản ở chế độ Gia sư đã được xác minh mới có thể ứng tuyển lớp học.",
                existing_application=existing_app,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    if not tutor_verified:
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="not_verified_tutor",
                message="Hồ sơ gia sư của bạn chưa ở trạng thái đã xác minh để ứng tuyển lớp học.",
                existing_application=existing_app,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    if existing_app is not None:
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="already_applied",
                message="Bạn đã gửi đơn ứng tuyển cho lớp học này rồi.",
                existing_application=existing_app,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    if req.get("needs_spec_review") or req.get("status") != "available":
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="class_not_available",
                message="Lớp học hiện không còn mở nhận đơn ứng tuyển.",
                existing_application=None,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    if req.get("recruitment_paused_at") is not None:
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="recruitment_paused",
                message="Lớp học hiện đang tạm dừng nhận đơn ứng tuyển mới.",
                existing_application=None,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    return _EligibilityContext(
        state=ClassViewerState(
            can_apply=True,
            reason="ok",
            message="Tài khoản Gia sư đã xác minh đủ điều kiện gửi đơn ứng tuyển.",
            existing_application=None,
        ),
        target_price_unit=target_unit,
        tutor_profile_id=tutor_profile_id,
    )


async def get_class_viewer_state(
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
) -> ClassViewerState:
    ctx = await _evaluate_tutor_eligibility(client, auth, request_id)
    return ctx.state


async def apply_to_class(
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
    payload: ApplyClassPayload,
) -> ClassApplicationSummary:
    ctx = await _evaluate_tutor_eligibility(client, auth, request_id)
    reason = ctx.state.reason
    if reason in ("not_tutor_role", "not_verified_tutor"):
        raise HTTPException(403, ctx.state.message)
    if reason == "self_owned":
        raise HTTPException(422, ctx.state.message)
    if reason in ("already_applied", "recruitment_paused", "class_not_available"):
        raise HTTPException(409, ctx.state.message)

    target_unit = ctx.target_price_unit
    expected_label = "buổi" if target_unit == "session" else "giờ"

    if payload.proposed_rate is not None:
        if payload.proposed_rate_unit is None or payload.proposed_rate_unit != target_unit:
            raise HTTPException(
                422,
                f"Đơn vị học phí đề xuất phải khớp đơn vị của lớp ('{target_unit}' — theo {expected_label}). Không quy đổi ngầm giữa theo buổi và theo giờ.",
            )
    elif payload.proposed_rate_unit is not None and payload.proposed_rate_unit != target_unit:
        raise HTTPException(
            422,
            f"Đơn vị học phí đề xuất phải khớp đơn vị của lớp ('{target_unit}' — theo {expected_label}).",
        )

    headers = auth_headers(auth.access_token, extra={"Prefer": "return=representation"})
    body = {
        "request_id": str(request_id),
        "tutor_id": str(auth.user.id),
        "note": payload.note.strip(),
        "proposed_rate": payload.proposed_rate,
        "proposed_rate_unit": target_unit,
        "status": "pending",
    }

    try:
        insert_resp = await client.post("/rest/v1/class_applications", headers=headers, json=body)
    except httpx.RequestError as error:
        raise HTTPException(503, "Không gửi được đơn ứng tuyển tới máy chủ.") from error

    if not insert_resp.is_success:
        raise_for_supabase_error(insert_resp, fallback_detail="Không gửi được đơn ứng tuyển lớp học.")

    inserted_rows = insert_resp.json()
    if not isinstance(inserted_rows, list) or not inserted_rows:
        raise HTTPException(503, "Máy chủ không trả về thông tin đơn ứng tuyển vừa tạo.")

    return _format_application(
        inserted_rows[0],
        tutor_profile_id=ctx.tutor_profile_id,
        tutor_display_name=auth.user.display_name,
    )
