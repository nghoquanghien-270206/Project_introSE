from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID

import httpx
from fastapi import HTTPException, Request

from dependencies.auth import AuthContext
from schemas.classes import (
    AcceptDirectClassResponse,
    ApplyClassPayload,
    ClassApplicationSummary,
    ClassViewerState,
    DeclineDirectClassResponse,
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
from services.notifications import enqueue_notification, is_background_sweep_disabled
from services.privileged_supabase import privileged_client
from services.supabase_proxy import auth_headers, raise_for_supabase_error
from services.tuition_validation import compute_four_week_estimate, format_hhmm

PUBLIC_CLASS_SUMMARY_SELECT = (
    "id,user_id,title,subject,additional_subjects,grade,learning_mode,public_street,"
    "district,public_area,schedule_type,sessions_per_week,session_minutes,"
    "budget,price_unit,status,recruitment_paused_at,created_at,"
    "student_information,tutor_requirements,student_notes,"
    "preferred_tutor_profile_id,is_direct_booking,direct_booking_expires_at"
)

PUBLIC_CLASS_DETAIL_SELECT = PUBLIC_CLASS_SUMMARY_SELECT

CLASS_APPLICATION_SELECT = (
    "id,request_id,tutor_id,note,proposed_rate,proposed_rate_unit,"
    "status,applied_at,updated_at,selected_at,closed_by_assignment_id"
)


def _parse_iso_utc(value: object) -> datetime | None:
    raw = str(value or "").strip()
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return dt if dt.tzinfo is not None else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


async def _resolve_viewer_tutor_profile(
    client: httpx.AsyncClient,
    auth: AuthContext | None,
) -> tuple[str | None, bool]:
    if auth is None or not auth.user.is_tutor:
        return None, False
    try:
        tp_resp = await client.get(
            "/rest/v1/tutor_profiles",
            headers=auth_headers(auth.access_token),
            params={
                "account_id": f"eq.{auth.user.id}",
                "select": "id,verification_status",
                "limit": "1",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không kiểm tra được trạng thái hồ sơ gia sư.") from error

    if not tp_resp.is_success:
        return None, False
    tp_rows = tp_resp.json()
    if not isinstance(tp_rows, list) or not tp_rows or not isinstance(tp_rows[0], dict):
        return None, False
    return str(tp_rows[0].get("id") or "").strip() or None, tp_rows[0].get("verification_status") == "verified"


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


def _is_missing_rpc_function(response: httpx.Response) -> bool:
    """Return True only when PostgREST/Postgres reports the RPC function itself is missing."""
    if response.status_code != 404:
        return False
    try:
        payload = response.json()
    except ValueError:
        return False
    if not isinstance(payload, dict):
        return False
    code = str(payload.get("code") or "").strip().upper()
    return code in {"PGRST202", "42883"}


def _build_public_class_summary(
    row: dict,
    slots: list[ScheduleSlotPayload],
    *,
    is_targeted: bool,
) -> PublicClassSummary:
    estimate = compute_four_week_estimate(
        budget=float(row["budget"]),
        price_unit=str(row["price_unit"]),
        sessions_per_week=int(row["sessions_per_week"]),
        session_minutes=row.get("session_minutes"),
        schedule_type=str(row["schedule_type"]),
        slots=slots,
    )
    return PublicClassSummary(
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
        session_minutes=row.get("session_minutes"),
        budget=float(row["budget"]),
        price_unit=row["price_unit"],
        four_week_estimate_vnd=estimate,
        status=row["status"],
        created_at=row["created_at"],
        student_information=row.get("student_information") or "",
        tutor_requirements=row.get("tutor_requirements") or "",
        student_notes=row.get("student_notes") or "",
        is_direct_booking=bool(row.get("is_direct_booking", False)),
        direct_booking_expires_at=row.get("direct_booking_expires_at"),
        is_targeted_for_viewer=is_targeted,
        schedule_slots=slots,
    )


async def _list_open_classes_fallback(
    client: httpx.AsyncClient,
    *,
    auth: AuthContext | None = None,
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
    viewer_profile_id, viewer_verified = await _resolve_viewer_tutor_profile(client, auth)
    req_headers = auth_headers(auth.access_token) if auth is not None else {}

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
        resp = await client.get("/rest/v1/tuition_requests", headers=req_headers, params=params)
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể kết nối tới bảng tin lớp học.") from error

    if not resp.is_success:
        raise_for_supabase_error(resp, fallback_detail="Không tải được danh sách lớp học.")

    raw_rows = resp.json() if isinstance(resp.json(), list) else []
    now_utc = datetime.now(timezone.utc)

    # Check if targeted viewer has already accepted/engaged any visible direct-booking requests
    direct_candidate_ids: list[str] = []
    if viewer_verified and viewer_profile_id:
        for row in raw_rows:
            if (
                bool(row.get("is_direct_booking", False))
                and str(row.get("preferred_tutor_profile_id") or "") == viewer_profile_id
            ):
                direct_candidate_ids.append(str(row["id"]))

    accepted_direct_ids: set[str] = set()
    if direct_candidate_ids and auth is not None:
        try:
            app_resp = await client.get(
                "/rest/v1/class_applications",
                headers=req_headers,
                params={
                    "request_id": f"in.({','.join(direct_candidate_ids)})",
                    "tutor_id": f"eq.{auth.user.id}",
                    "status": "in.(selected,trial_scheduled,assigned)",
                    "select": "request_id",
                },
            )
            if app_resp.is_success and isinstance(app_resp.json(), list):
                accepted_direct_ids = {str(a.get("request_id") or "") for a in app_resp.json()}
        except httpx.RequestError:
            pass

    filtered: list[dict] = []
    for row in raw_rows:
        if row.get("recruitment_paused_at") is not None:
            continue
        is_direct = bool(row.get("is_direct_booking", False))
        req_id_str = str(row.get("id") or "")
        pref_pid = str(row.get("preferred_tutor_profile_id") or "").strip()
        is_targeted = bool(
            is_direct
            and auth is not None
            and viewer_verified
            and viewer_profile_id
            and pref_pid == viewer_profile_id
            and str(row.get("user_id") or "") != str(auth.user.id)
        )
        if is_direct:
            if not is_targeted:
                continue
            if req_id_str in accepted_direct_ids:
                continue
            exp_dt = _parse_iso_utc(row.get("direct_booking_expires_at"))
            if exp_dt is not None and exp_dt <= now_utc:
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
        filtered.append({**row, "_is_targeted": is_targeted})

    # Always pin targeted direct-booking invitations to the very top of page 1, preserving created_at.desc
    filtered.sort(key=lambda r: 0 if r.get("_is_targeted") else 1)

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
                headers=req_headers,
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

    items = [
        _build_public_class_summary(
            row,
            slots_by_req.get(str(row["id"]), []),
            is_targeted=bool(row.get("_is_targeted", False)),
        )
        for row in page_rows
    ]

    return PublicClassListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
    )


async def list_open_classes(
    client: httpx.AsyncClient,
    *,
    auth: AuthContext | None = None,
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

    rpc_headers = (
        auth_headers(auth.access_token, extra={"Content-Type": "application/json"})
        if auth is not None
        else {"Content-Type": "application/json"}
    )
    rpc_payload = {
        "p_subject": subject,
        "p_grade": grade,
        "p_area": area,
        "p_schedule_type": schedule_type,
        "p_min_budget_vnd": min_budget_vnd,
        "p_max_budget_vnd": max_budget_vnd,
        "p_price_unit": price_unit,
        "p_page": page,
        "p_page_size": page_size,
    }

    try:
        rpc_resp = await client.post(
            "/rest/v1/rpc/list_public_classes",
            headers=rpc_headers,
            json=rpc_payload,
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể kết nối tới bảng tin lớp học.") from error

    if not rpc_resp.is_success:
        if _is_missing_rpc_function(rpc_resp):
            return await _list_open_classes_fallback(
                client,
                auth=auth,
                subject=subject,
                grade=grade,
                area=area,
                schedule_type=schedule_type,
                min_budget_vnd=min_budget_vnd,
                max_budget_vnd=max_budget_vnd,
                price_unit=price_unit,
                page=page,
                page_size=page_size,
            )
        raise_for_supabase_error(rpc_resp, fallback_detail="Không tải được danh sách lớp học.")

    try:
        data = rpc_resp.json()
    except ValueError as error:
        raise HTTPException(503, "Không tải được danh sách lớp học.") from error

    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        raise HTTPException(503, "Không tải được danh sách lớp học.")

    try:
        total = int(data.get("total", 0))
    except (TypeError, ValueError) as error:
        raise HTTPException(503, "Không tải được danh sách lớp học.") from error

    items: list[PublicClassSummary] = []
    for row in data["items"]:
        if not isinstance(row, dict):
            raise HTTPException(503, "Không tải được danh sách lớp học.")
        slots = [
            ScheduleSlotPayload(
                day_of_week=slot["day_of_week"],
                start_time=format_hhmm(slot["start_time"]),
                end_time=format_hhmm(slot["end_time"]),
            )
            for slot in (row.get("schedule_slots") or [])
        ]
        items.append(
            _build_public_class_summary(
                row,
                slots,
                is_targeted=bool(row.get("is_targeted_for_viewer", False)),
            )
        )

    return PublicClassListResponse(
        items=items,
        total=max(total, 0),
        page=page,
        page_size=page_size,
    )


async def get_open_class_detail(
    client: httpx.AsyncClient,
    request_id: UUID,
    *,
    auth: AuthContext | None = None,
) -> PublicClassDetail:
    req_headers = auth_headers(auth.access_token) if auth is not None else {}
    try:
        req_resp = await client.get(
            "/rest/v1/tuition_requests",
            headers=req_headers,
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

    is_direct = bool(row.get("is_direct_booking", False))
    is_targeted = False
    if is_direct:
        if row.get("status") == "available":
            exp_dt = _parse_iso_utc(row.get("direct_booking_expires_at"))
            if exp_dt is not None and exp_dt <= datetime.now(timezone.utc):
                raise HTTPException(404, "Không tìm thấy lớp học công khai hoặc lớp đã đóng.")
        is_owner = auth is not None and str(row.get("user_id") or "") == str(auth.user.id)
        is_admin = auth is not None and auth.user.is_admin
        if not is_owner:
            viewer_profile_id, viewer_verified = await _resolve_viewer_tutor_profile(client, auth)
            pref_pid = str(row.get("preferred_tutor_profile_id") or "").strip()
            is_targeted = bool(
                auth is not None
                and viewer_verified
                and viewer_profile_id
                and pref_pid == viewer_profile_id
            )
        if not (is_targeted or is_owner or is_admin):
            raise HTTPException(404, "Không tìm thấy lớp học công khai hoặc lớp đã đóng.")

    try:
        slots_resp = await client.get(
            "/rest/v1/availability_slots",
            headers=req_headers,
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

    estimate = compute_four_week_estimate(
        budget=float(row["budget"]),
        price_unit=str(row["price_unit"]),
        sessions_per_week=int(row["sessions_per_week"]),
        session_minutes=row.get("session_minutes"),
        schedule_type=str(row["schedule_type"]),
        slots=slots,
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
        session_minutes=row.get("session_minutes"),
        budget=float(row["budget"]),
        price_unit=row["price_unit"],
        four_week_estimate_vnd=estimate,
        status=row["status"],
        recruitment_paused=row.get("recruitment_paused_at") is not None,
        created_at=row["created_at"],
        student_information=row.get("student_information") or "",
        tutor_requirements=row.get("tutor_requirements") or "",
        student_notes=row.get("student_notes") or "",
        is_direct_booking=is_direct,
        direct_booking_expires_at=row.get("direct_booking_expires_at"),
        is_targeted_for_viewer=is_targeted,
        schedule_slots=slots,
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
                "select": "id,user_id,status,needs_spec_review,recruitment_paused_at,price_unit,preferred_tutor_profile_id,is_direct_booking,direct_booking_expires_at",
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
    req_preferred_profile_id = str(req.get("preferred_tutor_profile_id") or "").strip()
    is_direct = bool(req.get("is_direct_booking", False))
    direct_expires_at = req.get("direct_booking_expires_at")
    is_preferred_viewer = bool(
        not is_owner
        and tutor_verified
        and tutor_profile_id
        and req_preferred_profile_id
        and tutor_profile_id == req_preferred_profile_id
    )
    if is_direct and not (is_owner or is_preferred_viewer or auth.user.is_admin):
        raise HTTPException(404, "Không tìm thấy lớp học hoặc bạn không có quyền xem lớp này.")

    direct_engagement_id: UUID | None = None
    if is_direct and is_preferred_viewer:
        try:
            eng_resp = await client.get(
                "/rest/v1/class_engagements",
                headers=headers,
                params={
                    "tuition_request_id": f"eq.{request_id}",
                    "tutor_id": f"eq.{auth.user.id}",
                    "status": "neq.cancelled",
                    "select": "id,status",
                    "limit": "1",
                },
            )
            if eng_resp.is_success and isinstance(eng_resp.json(), list) and eng_resp.json():
                direct_engagement_id = UUID(str(eng_resp.json()[0]["id"]))
        except (httpx.RequestError, ValueError):
            direct_engagement_id = None

    if is_owner:
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="self_owned",
                message="Bạn là người đăng yêu cầu học này nên không thể tự ứng tuyển vào lớp của mình.",
                existing_application=existing_app,
                is_preferred_tutor=False,
                is_direct_booking=is_direct,
                direct_booking_expires_at=direct_expires_at,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    if auth.user.active_role != "tutor" or not auth.user.is_tutor:
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="not_tutor_role",
                message=(
                    "Vui lòng chuyển sang chế độ Gia sư để xác nhận hoặc từ chối lời mời đăng ký dạy này."
                    if is_direct and is_preferred_viewer
                    else "Chỉ tài khoản ở chế độ Gia sư đã được xác minh mới có thể ứng tuyển lớp học."
                ),
                existing_application=existing_app,
                is_preferred_tutor=is_preferred_viewer,
                is_direct_booking=is_direct,
                direct_booking_expires_at=direct_expires_at,
                direct_engagement_id=direct_engagement_id,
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
                is_preferred_tutor=False,
                is_direct_booking=is_direct,
                direct_booking_expires_at=direct_expires_at,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    if is_direct:
        if direct_engagement_id is not None or existing_app is not None:
            return _EligibilityContext(
                state=ClassViewerState(
                    can_apply=False,
                    reason="already_applied",
                    message="Bạn đã xác nhận nhận lớp đăng ký trực tiếp này. Vui lòng tiếp tục hoàn tất đóng phí nhận lớp.",
                    existing_application=existing_app,
                    is_preferred_tutor=is_preferred_viewer,
                    is_direct_booking=True,
                    direct_booking_expires_at=direct_expires_at,
                    can_accept_direct=False,
                    can_decline_direct=False,
                    direct_engagement_id=direct_engagement_id,
                ),
                target_price_unit=target_unit,
                tutor_profile_id=tutor_profile_id,
            )
        exp_dt = _parse_iso_utc(direct_expires_at)
        is_expired = exp_dt is not None and exp_dt <= datetime.now(timezone.utc)
        if req.get("needs_spec_review") or req.get("status") != "available" or req.get("recruitment_paused_at") or is_expired:
            return _EligibilityContext(
                state=ClassViewerState(
                    can_apply=False,
                    reason="class_not_available",
                    message="Lời mời đăng ký học trực tiếp đã hết hạn hoặc không còn mở.",
                    existing_application=None,
                    is_preferred_tutor=is_preferred_viewer,
                    is_direct_booking=True,
                    direct_booking_expires_at=direct_expires_at,
                ),
                target_price_unit=target_unit,
                tutor_profile_id=tutor_profile_id,
            )
        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                reason="ok",
                message="Người học đã đăng ký học trực tiếp với riêng bạn. Bạn có thể Xác nhận dạy hoặc Từ chối dạy.",
                existing_application=None,
                is_preferred_tutor=True,
                is_direct_booking=True,
                direct_booking_expires_at=direct_expires_at,
                can_accept_direct=True,
                can_decline_direct=True,
                direct_engagement_id=None,
            ),
            target_price_unit=target_unit,
            tutor_profile_id=tutor_profile_id,
        )

    if existing_app is not None:
        if existing_app.status == "withdrawn":
            if req.get("needs_spec_review") or req.get("status") != "available":
                return _EligibilityContext(
                    state=ClassViewerState(
                        can_apply=False,
                        can_reapply=False,
                        reason="class_not_available",
                        message="Lớp học hiện không còn mở nhận đơn ứng tuyển lại.",
                        existing_application=existing_app,
                        is_preferred_tutor=is_preferred_viewer,
                    ),
                    target_price_unit=target_unit,
                    tutor_profile_id=tutor_profile_id,
                )
            if req.get("recruitment_paused_at") is not None:
                return _EligibilityContext(
                    state=ClassViewerState(
                        can_apply=False,
                        can_reapply=False,
                        reason="recruitment_paused",
                        message="Lớp học hiện đang tạm dừng nhận đơn ứng tuyển.",
                        existing_application=existing_app,
                        is_preferred_tutor=is_preferred_viewer,
                    ),
                    target_price_unit=target_unit,
                    tutor_profile_id=tutor_profile_id,
                )
            return _EligibilityContext(
                state=ClassViewerState(
                    can_apply=True,
                    can_reapply=True,
                    reason="can_reapply",
                    message="Bạn đã rút đơn trước đó và lớp vẫn đang mở. Bạn có thể ứng tuyển lại ngay.",
                    existing_application=existing_app,
                    is_preferred_tutor=is_preferred_viewer,
                ),
                target_price_unit=target_unit,
                tutor_profile_id=tutor_profile_id,
            )

        return _EligibilityContext(
            state=ClassViewerState(
                can_apply=False,
                can_reapply=False,
                reason="already_applied",
                message="Bạn đã gửi đơn ứng tuyển cho lớp học này rồi.",
                existing_application=existing_app,
                is_preferred_tutor=is_preferred_viewer,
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
                is_preferred_tutor=is_preferred_viewer,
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
                is_preferred_tutor=is_preferred_viewer,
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
            is_preferred_tutor=is_preferred_viewer,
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

    if reason == "can_reapply":
        try:
            rpc_resp = await client.post(
                "/rest/v1/rpc/reapply_tuition_application",
                headers=auth_headers(auth.access_token, extra={"Content-Type": "application/json"}),
                json={
                    "p_request": str(request_id),
                    "p_note": payload.note.strip(),
                    "p_proposed_rate": payload.proposed_rate,
                    "p_proposed_rate_unit": target_unit if payload.proposed_rate is not None else None,
                },
            )
        except httpx.RequestError as error:
            raise HTTPException(503, "Không gửi được đơn ứng tuyển lại tới máy chủ.") from error

        if not rpc_resp.is_success:
            raise_for_supabase_error(rpc_resp, fallback_detail="Không thể ứng tuyển lại vào lớp học này.")

        app_id_raw = rpc_resp.json()
        try:
            refreshed_resp = await client.get(
                "/rest/v1/class_applications",
                headers=auth_headers(auth.access_token),
                params={
                    "id": f"eq.{app_id_raw}",
                    "select": CLASS_APPLICATION_SELECT,
                    "limit": "1",
                },
            )
        except httpx.RequestError as error:
            raise HTTPException(503, "Đã khôi phục đơn nhưng không đọc lại được thông tin đơn ứng tuyển.") from error

        if not refreshed_resp.is_success:
            raise_for_supabase_error(
                refreshed_resp,
                fallback_detail="Không đọc được thông tin đơn ứng tuyển sau khi ứng tuyển lại.",
            )

        refreshed_rows = refreshed_resp.json()
        if not isinstance(refreshed_rows, list) or not refreshed_rows:
            raise HTTPException(503, "Không tìm thấy đơn ứng tuyển sau khi ứng tuyển lại.")

        return _format_application(
            refreshed_rows[0],
            tutor_profile_id=ctx.tutor_profile_id,
            tutor_display_name=auth.user.display_name,
        )

    headers = auth_headers(auth.access_token, extra={"Prefer": "return=representation"})
    body = {
        "request_id": str(request_id),
        "tutor_id": str(auth.user.id),
        "note": payload.note.strip(),
        "proposed_rate": payload.proposed_rate,
        "proposed_rate_unit": target_unit,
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


async def accept_direct_class(
    request: Request,
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
) -> AcceptDirectClassResponse:
    ctx = await _evaluate_tutor_eligibility(client, auth, request_id)
    if ctx.state.reason in ("not_tutor_role", "not_verified_tutor"):
        raise HTTPException(403, ctx.state.message)
    if not ctx.state.is_direct_booking or not ctx.state.is_preferred_tutor:
        raise HTTPException(403, "Chỉ gia sư được người học đăng ký trực tiếp mới có quyền xác nhận dạy lớp này.")
    if ctx.state.direct_engagement_id is not None:
        return AcceptDirectClassResponse(
            engagement_id=ctx.state.direct_engagement_id,
            request_id=request_id,
            redirect_path=f"/transactions/{ctx.state.direct_engagement_id}/plans",
        )
    if not ctx.state.can_accept_direct:
        raise HTTPException(409, ctx.state.message)

    try:
        rpc_resp = await client.post(
            "/rest/v1/rpc/accept_direct_tuition_request",
            headers=auth_headers(auth.access_token, extra={"Content-Type": "application/json"}),
            json={"p_request": str(request_id)},
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không kết nối được tới máy chủ để xác nhận dạy lớp.") from error

    if not rpc_resp.is_success:
        raise_for_supabase_error(rpc_resp, fallback_detail="Không thể xác nhận dạy lớp đăng ký trực tiếp.")

    eng_id_raw = rpc_resp.json()
    try:
        engagement_id = UUID(str(eng_id_raw))
    except (TypeError, ValueError) as error:
        raise HTTPException(503, "Phản hồi xác nhận dạy không hợp lệ.") from error

    # Best-effort Learner notification
    try:
        async with privileged_client(request) as priv:
            req_res = await priv.get(
                "/rest/v1/tuition_requests",
                params={"id": f"eq.{request_id}", "select": "user_id", "limit": "1"},
            )
            req_rows = req_res.json() if req_res.is_success and isinstance(req_res.json(), list) else []
            if req_rows and req_rows[0].get("user_id"):
                await enqueue_notification(
                    request,
                    source_event_type="direct_booking_accepted",
                    source_event_id=str(request_id),
                    recipient_id=str(req_rows[0]["user_id"]),
                    recipient_email="",
                    template_key="direct_booking_accepted",
                    deliver_now=is_background_sweep_disabled(),
                    db_client=priv,
                )
    except Exception:  # noqa: BLE001 - notification failure never rolls back accepted engagement
        pass

    return AcceptDirectClassResponse(
        engagement_id=engagement_id,
        request_id=request_id,
        redirect_path=f"/transactions/{engagement_id}/plans",
    )


async def decline_direct_class(
    request: Request,
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
    reason: str = "",
) -> DeclineDirectClassResponse:
    ctx = await _evaluate_tutor_eligibility(client, auth, request_id)
    if ctx.state.reason in ("not_tutor_role", "not_verified_tutor"):
        raise HTTPException(403, ctx.state.message)
    if not ctx.state.is_direct_booking or not ctx.state.is_preferred_tutor:
        raise HTTPException(403, "Chỉ gia sư được người học đăng ký trực tiếp mới có quyền từ chối lớp này.")
    if not ctx.state.can_decline_direct:
        raise HTTPException(409, ctx.state.message)

    clean_reason = reason.strip()[:300]
    try:
        rpc_resp = await client.post(
            "/rest/v1/rpc/decline_direct_tuition_request",
            headers=auth_headers(auth.access_token, extra={"Content-Type": "application/json"}),
            json={"p_request": str(request_id), "p_reason": clean_reason},
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không kết nối được tới máy chủ để từ chối lời mời dạy.") from error

    if not rpc_resp.is_success:
        raise_for_supabase_error(rpc_resp, fallback_detail="Không thể từ chối lời mời đăng ký trực tiếp.")

    closure_reason = (
        f"Gia sư đã từ chối lời mời dạy trực tiếp: {clean_reason}"
        if clean_reason
        else "Gia sư đã từ chối lời mời dạy trực tiếp."
    )

    try:
        async with privileged_client(request) as priv:
            req_res = await priv.get(
                "/rest/v1/tuition_requests",
                params={"id": f"eq.{request_id}", "select": "user_id", "limit": "1"},
            )
            req_rows = req_res.json() if req_res.is_success and isinstance(req_res.json(), list) else []
            if req_rows and req_rows[0].get("user_id"):
                await enqueue_notification(
                    request,
                    source_event_type="direct_booking_declined",
                    source_event_id=str(request_id),
                    recipient_id=str(req_rows[0]["user_id"]),
                    recipient_email="",
                    template_key="direct_booking_declined",
                    body_context={"decline_reason": clean_reason} if clean_reason else None,
                    deliver_now=is_background_sweep_disabled(),
                    db_client=priv,
                )
    except Exception:  # noqa: BLE001 - notification failure never rolls back decline
        pass

    return DeclineDirectClassResponse(
        request_id=request_id,
        status="cancelled",
        closure_reason=closure_reason,
    )
