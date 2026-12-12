from uuid import UUID

import httpx
from fastapi import HTTPException

from dependencies.auth import AuthContext
from schemas.candidate_queue import (
    AdminTuitionQueueItem,
    CandidateQueueApplicant,
    CandidateQueueResponse,
    CandidateSelectionResult,
    ReleasedEngagementContact,
)
from schemas.tuition_common import TuitionStatus
from schemas.tuition_requests import ScheduleSlotPayload
from services.classes import CLASS_APPLICATION_SELECT
from services.supabase_proxy import auth_headers, raise_for_supabase_error
from services.tuition_requests import REQUEST_SELECT, fetch_preferred_tutor_summaries, require_learner_mode
from services.tuition_validation import compose_detailed_address, compute_four_week_estimate, format_hhmm


async def _fetch_released_contact_if_any(
    client: httpx.AsyncClient,
    auth: AuthContext,
    engagement_row: dict | None,
    request_row: dict | None = None,
) -> ReleasedEngagementContact | None:
    if not engagement_row:
        return None
    if engagement_row.get("status") == "cancelled" or not engagement_row.get("contact_released_at"):
        return None

    try:
        rpc_resp = await client.post(
            "/rest/v1/rpc/get_released_engagement_contact",
            headers=auth_headers(auth.access_token, extra={"Content-Type": "application/json"}),
            json={"p_engagement_id": str(engagement_row["id"])},
        )
    except httpx.RequestError:
        return None

    if not rpc_resp.is_success:
        return None

    rows = rpc_resp.json()
    if not isinstance(rows, list) or not rows:
        return None
    row = rows[0]
    raw_address = str(row.get("full_address") or "")
    composed_address = (
        compose_detailed_address(
            raw_address,
            public_street=str(request_row.get("public_street") or ""),
            district=str(request_row.get("district") or ""),
            public_area=str(request_row.get("public_area") or ""),
            learning_mode=str(request_row.get("learning_mode") or "in_person"),
        )
        if request_row
        else raw_address
    )
    return ReleasedEngagementContact(
        engagement_id=row["engagement_id"],
        tuition_request_id=row["tuition_request_id"],
        learner_display_name=row.get("learner_display_name") or "",
        learner_contact_phone=row.get("learner_contact_phone") or "",
        full_address=composed_address or raw_address,
        contact_released_at=row["contact_released_at"],
    )


async def _fetch_active_engagement(
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
    selected_application_id: UUID | None = None,
) -> dict | None:
    params: dict[str, str] = {
        "tuition_request_id": f"eq.{request_id}",
        "status": "neq.cancelled",
        "select": "id,selected_application_id,status,contact_released_at",
        "limit": "1",
    }
    if selected_application_id is not None:
        params["selected_application_id"] = f"eq.{selected_application_id}"

    try:
        resp = await client.get(
            "/rest/v1/class_engagements",
            headers=auth_headers(auth.access_token),
            params=params,
        )
    except httpx.RequestError:
        return None

    if not resp.is_success:
        return None
    rows = resp.json()
    return rows[0] if isinstance(rows, list) and rows else None


async def _fetch_latest_cancelled_engagement(
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
) -> dict | None:
    try:
        resp = await client.get(
            "/rest/v1/class_engagements",
            headers=auth_headers(auth.access_token),
            params={
                "tuition_request_id": f"eq.{request_id}",
                "status": "eq.cancelled",
                "select": "id,status",
                "order": "created_at.desc",
                "limit": "1",
            },
        )
    except httpx.RequestError:
        return None

    if not resp.is_success:
        return None
    rows = resp.json()
    return rows[0] if isinstance(rows, list) and rows else None


def _format_public_location(row: dict) -> str:
    if row.get("learning_mode") == "online":
        return "Trực tuyến (Online)"
    parts = list(
        dict.fromkeys(
            str(row.get(k) or "").strip()
            for k in ("public_street", "district", "public_area")
            if str(row.get(k) or "").strip()
        )
    )
    return ", ".join(parts) or "Chưa cập nhật khu vực công khai"


async def list_admin_tuition_requests(
    client: httpx.AsyncClient,
    auth: AuthContext,
    status_filter: TuitionStatus | None = None,
) -> list[AdminTuitionQueueItem]:
    if not auth.user.is_admin:
        raise HTTPException(403, "Chỉ quản trị viên mới có quyền truy cập hàng đợi chọn gia sư.")

    headers = auth_headers(auth.access_token)
    params: dict[str, str] = {
        "select": REQUEST_SELECT,
        "is_direct_booking": "is.false",
        "order": "created_at.desc",
        "limit": "100",
    }
    if status_filter is not None:
        params["status"] = f"eq.{status_filter}"

    try:
        req_resp = await client.get("/rest/v1/tuition_requests", headers=headers, params=params)
    except httpx.RequestError as error:
        raise HTTPException(503, "Không kết nối được tới danh sách lớp học.") from error

    if not req_resp.is_success:
        raise_for_supabase_error(req_resp, fallback_detail="Không tải được danh sách lớp học.")

    raw_rows = req_resp.json()
    if not isinstance(raw_rows, list) or not raw_rows:
        return []
    req_rows = [r for r in raw_rows if not bool(r.get("is_direct_booking", False))]
    if not req_rows:
        return []

    req_ids = [str(r["id"]) for r in req_rows]
    id_filter = f"in.({','.join(req_ids)})"

    slots_by_req: dict[str, list[ScheduleSlotPayload]] = {}
    apps_by_req: dict[str, list[dict]] = {}
    try:
        slots_resp = await client.get(
            "/rest/v1/availability_slots",
            headers=headers,
            params={
                "request_id": id_filter,
                "select": "request_id,day_of_week,start_time,end_time",
                "order": "day_of_week.asc,start_time.asc",
            },
        )
        apps_resp = await client.get(
            "/rest/v1/class_applications",
            headers=headers,
            params={
                "request_id": id_filter,
                "select": "id,request_id,status",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(
            503,
            "Không kết nối được tới dữ liệu lịch học hoặc danh sách ứng viên của các lớp học.",
        ) from error

    if not slots_resp.is_success:
        raise_for_supabase_error(
            slots_resp,
            fallback_detail="Không tải được lịch học của danh sách lớp học.",
        )
    if not apps_resp.is_success:
        raise_for_supabase_error(
            apps_resp,
            fallback_detail="Không tải được danh sách ứng viên của các lớp học.",
        )

    for s in slots_resp.json():
        slots_by_req.setdefault(str(s["request_id"]), []).append(
            ScheduleSlotPayload(
                day_of_week=s["day_of_week"],
                start_time=format_hhmm(s["start_time"]),
                end_time=format_hhmm(s["end_time"]),
            )
        )
    for a in apps_resp.json():
        apps_by_req.setdefault(str(a["request_id"]), []).append(a)

    preferred_ids = [
        str(row["preferred_tutor_profile_id"])
        for row in req_rows
        if row.get("preferred_tutor_profile_id")
    ]
    preferred_by_id = await fetch_preferred_tutor_summaries(
        client,
        headers,
        preferred_ids,
        is_admin=True,
    )

    items: list[AdminTuitionQueueItem] = []
    for row in req_rows:
        rid = str(row["id"])
        slots = slots_by_req.get(rid, [])
        apps = apps_by_req.get(rid, [])
        estimate = compute_four_week_estimate(
            budget=float(row["budget"]),
            price_unit=str(row["price_unit"]),
            sessions_per_week=int(row["sessions_per_week"]),
            session_minutes=row.get("session_minutes"),
            schedule_type=str(row["schedule_type"]),
            slots=slots,
        )
        pending_count = sum(1 for a in apps if a.get("status") == "pending")
        has_active = any(
            a.get("status") in ("selected", "trial_scheduled", "assigned") for a in apps
        )
        pref_pid = str(row["preferred_tutor_profile_id"]) if row.get("preferred_tutor_profile_id") else None
        items.append(
            AdminTuitionQueueItem(
                id=row["id"],
                user_id=row["user_id"],
                title=row["title"],
                subject=row["subject"],
                grade=row["grade"],
                learning_mode=row["learning_mode"],
                schedule_type=row["schedule_type"],
                sessions_per_week=int(row["sessions_per_week"]),
                session_minutes=row.get("session_minutes"),
                budget=float(row["budget"]),
                price_unit=row["price_unit"],
                four_week_estimate_vnd=estimate,
                status=row["status"],
                recruitment_paused_at=row.get("recruitment_paused_at"),
                recruitment_pause_reason=row.get("recruitment_pause_reason") or "",
                public_location=_format_public_location(row),
                application_count=len(apps),
                pending_count=pending_count,
                has_active_selection=has_active,
                preferred_tutor_profile_id=row.get("preferred_tutor_profile_id"),
                preferred_tutor=preferred_by_id.get(pref_pid) if pref_pid else None,
                created_at=row["created_at"],
            )
        )
    return items


async def get_request_candidate_queue(
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
) -> CandidateQueueResponse:
    if not auth.user.is_admin:
        require_learner_mode(auth)
    headers = auth_headers(auth.access_token)

    req_params: dict[str, str] = {
        "id": f"eq.{request_id}",
        "select": REQUEST_SELECT,
        "limit": "1",
    }
    if not auth.user.is_admin:
        req_params["user_id"] = f"eq.{auth.user.id}"

    try:
        req_resp = await client.get(
            "/rest/v1/tuition_requests",
            headers=headers,
            params=req_params,
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không kết nối được tới thông tin yêu cầu học.") from error

    if not req_resp.is_success:
        raise_for_supabase_error(req_resp, fallback_detail="Không tải được thông tin yêu cầu học.")

    req_rows = req_resp.json()
    if not req_rows:
        raise HTTPException(
            404,
            "Không tìm thấy yêu cầu học."
            if auth.user.is_admin
            else "Không tìm thấy yêu cầu học thuộc quyền sở hữu của bạn.",
        )
    req_row = req_rows[0]

    try:
        slots_resp = await client.get(
            "/rest/v1/availability_slots",
            headers=headers,
            params={
                "request_id": f"eq.{request_id}",
                "select": "day_of_week,start_time,end_time",
                "order": "day_of_week.asc,start_time.asc",
            },
        )
        apps_resp = await client.get(
            "/rest/v1/class_applications",
            headers=headers,
            params={
                "request_id": f"eq.{request_id}",
                "select": CLASS_APPLICATION_SELECT,
                "order": "applied_at.asc",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không tải được danh sách ứng viên cho lớp học.") from error

    if not slots_resp.is_success:
        raise_for_supabase_error(slots_resp, fallback_detail="Không tải được lịch học của yêu cầu.")
    if not apps_resp.is_success:
        raise_for_supabase_error(apps_resp, fallback_detail="Không tải được danh sách ứng viên.")

    slots = [
        ScheduleSlotPayload(
            day_of_week=s["day_of_week"],
            start_time=format_hhmm(s["start_time"]),
            end_time=format_hhmm(s["end_time"]),
        )
        for s in slots_resp.json()
    ]
    app_rows = apps_resp.json()

    tutor_ids = list(dict.fromkeys(str(a["tutor_id"]) for a in app_rows))
    public_tutors_by_account: dict[str, dict] = {}
    identity_by_account: dict[str, dict] = {}

    if tutor_ids:
        id_filter = f"in.({','.join(tutor_ids)})"
        try:
            pt_resp = await client.get(
                "/rest/v1/public_tutors",
                headers=headers,
                params={
                    "account_id": id_filter,
                    "select": (
                        "profile_id,account_id,display_name,avatar_url,"
                        "approved_institution,approved_subjects,teaching_areas"
                    ),
                },
            )
            if pt_resp.is_success:
                for pt in pt_resp.json():
                    public_tutors_by_account[str(pt["account_id"])] = pt
        except httpx.RequestError:
            pass

        missing_ids = [tid for tid in tutor_ids if tid not in public_tutors_by_account]
        admin_profile_id_by_account: dict[str, str] = {}
        if missing_ids:
            try:
                ident_resp = await client.get(
                    "/rest/v1/public_tutor_identities",
                    headers=headers,
                    params={
                        "id": f"in.({','.join(missing_ids)})",
                        "select": "id,display_name,avatar_url",
                    },
                )
                if ident_resp.is_success:
                    for ident in ident_resp.json():
                        identity_by_account[str(ident["id"])] = ident
            except httpx.RequestError:
                pass
            if auth.user.is_admin:
                try:
                    tp_resp = await client.get(
                        "/rest/v1/tutor_profiles",
                        headers=headers,
                        params={
                            "account_id": f"in.({','.join(missing_ids)})",
                            "select": "id,account_id",
                        },
                    )
                    if tp_resp.is_success and isinstance(tp_resp.json(), list):
                        for tp_row in tp_resp.json():
                            aid = str(tp_row.get("account_id") or "").strip()
                            pid = str(tp_row.get("id") or "").strip()
                            if aid and pid:
                                admin_profile_id_by_account[aid] = pid
                except httpx.RequestError:
                    pass
    else:
        admin_profile_id_by_account = {}

    req_pref_pid = (
        str(req_row["preferred_tutor_profile_id"])
        if req_row.get("preferred_tutor_profile_id")
        else None
    )
    preferred_tutor_summary = None
    if req_pref_pid:
        pref_map = await fetch_preferred_tutor_summaries(
            client,
            headers,
            [req_pref_pid],
            is_admin=auth.user.is_admin,
        )
        preferred_tutor_summary = pref_map.get(req_pref_pid)

    applicants: list[CandidateQueueApplicant] = []
    active_selection_app_id: UUID | None = None
    for a in app_rows:
        tid = str(a["tutor_id"])
        pt = public_tutors_by_account.get(tid)
        ident = identity_by_account.get(tid)
        display_name = (
            (pt or {}).get("display_name")
            or (ident or {}).get("display_name")
            or "Gia sư đã xác minh"
        )
        if a["status"] in ("selected", "trial_scheduled", "assigned") and active_selection_app_id is None:
            active_selection_app_id = UUID(str(a["id"]))

        applicant_profile_id = (pt.get("profile_id") if pt else None) or admin_profile_id_by_account.get(tid)
        is_preferred_applicant = bool(
            req_pref_pid and applicant_profile_id and str(applicant_profile_id) == req_pref_pid
        )
        applicants.append(
            CandidateQueueApplicant(
                id=a["id"],
                request_id=a["request_id"],
                tutor_id=a["tutor_id"],
                tutor_profile_id=applicant_profile_id,
                tutor_display_name=display_name,
                tutor_avatar_url=(pt or ident or {}).get("avatar_url"),
                tutor_school=(pt or {}).get("approved_institution"),
                tutor_subjects=list((pt or {}).get("approved_subjects") or []),
                tutor_areas=list((pt or {}).get("teaching_areas") or []),
                note=a.get("note") or "",
                proposed_rate=(
                    float(a["proposed_rate"]) if a.get("proposed_rate") is not None else None
                ),
                proposed_rate_unit=a.get("proposed_rate_unit"),
                status=a["status"],
                applied_at=a["applied_at"],
                updated_at=a["updated_at"],
                selected_at=a.get("selected_at"),
                is_preferred_tutor=is_preferred_applicant,
            )
        )

    engagement_row = await _fetch_active_engagement(client, auth, request_id)
    reopenable_engagement_row = None
    if (
        engagement_row is None
        and req_row.get("recruitment_paused_at") is not None
        and not str(req_row.get("closure_reason") or "").strip()
    ):
        reopenable_engagement_row = await _fetch_latest_cancelled_engagement(client, auth, request_id)
    released_contact = await _fetch_released_contact_if_any(
        client, auth, engagement_row, req_row
    )

    estimate = compute_four_week_estimate(
        budget=float(req_row["budget"]),
        price_unit=str(req_row["price_unit"]),
        sessions_per_week=int(req_row["sessions_per_week"]),
        session_minutes=req_row.get("session_minutes"),
        schedule_type=str(req_row["schedule_type"]),
        slots=slots,
    )

    return CandidateQueueResponse(
        request_id=req_row["id"],
        request_title=req_row["title"],
        request_subject=req_row["subject"],
        request_grade=req_row["grade"],
        request_learning_mode=req_row["learning_mode"],
        request_schedule_type=req_row["schedule_type"],
        request_sessions_per_week=int(req_row["sessions_per_week"]),
        request_session_minutes=req_row.get("session_minutes"),
        request_budget=float(req_row["budget"]),
        request_price_unit=req_row["price_unit"],
        request_four_week_estimate_vnd=estimate,
        request_status=req_row["status"],
        request_recruitment_paused_at=req_row.get("recruitment_paused_at"),
        request_recruitment_pause_reason=req_row.get("recruitment_pause_reason") or "",
        request_public_location=_format_public_location(req_row),
        request_schedule_slots=slots,
        has_active_selection=active_selection_app_id is not None,
        selected_application_id=active_selection_app_id,
        engagement_id=UUID(str(engagement_row["id"])) if engagement_row else None,
        engagement_status=str(engagement_row["status"]) if engagement_row else None,
        reopenable_engagement_id=(
            UUID(str(reopenable_engagement_row["id"])) if reopenable_engagement_row else None
        ),
        released_contact=released_contact,
        preferred_tutor_profile_id=req_row.get("preferred_tutor_profile_id"),
        preferred_tutor=preferred_tutor_summary,
        items=applicants,
    )


async def select_candidate_for_request(
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
    application_id: UUID,
) -> CandidateSelectionResult:
    if not auth.user.is_admin:
        raise HTTPException(403, "Chỉ quản trị viên mới có quyền chọn gia sư cho lớp học.")
    headers = auth_headers(auth.access_token)

    try:
        req_resp = await client.get(
            "/rest/v1/tuition_requests",
            headers=headers,
            params={
                "id": f"eq.{request_id}",
                "select": "id,status,needs_spec_review,recruitment_paused_at,recruitment_pause_reason,public_street,district,public_area,learning_mode",
                "limit": "1",
            },
        )
        app_resp = await client.get(
            "/rest/v1/class_applications",
            headers=headers,
            params={
                "id": f"eq.{application_id}",
                "request_id": f"eq.{request_id}",
                "select": "id,status",
                "limit": "1",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(
            503,
            "Chưa xác định được trạng thái hiện tại trước khi chọn ứng viên. Vui lòng tải lại hàng đợi.",
        ) from error

    if not req_resp.is_success:
        raise_for_supabase_error(req_resp, fallback_detail="Không kiểm tra được yêu cầu học.")
    if not app_resp.is_success:
        raise_for_supabase_error(app_resp, fallback_detail="Không kiểm tra được đơn ứng tuyển.")

    req_rows = req_resp.json()
    if not req_rows:
        raise HTTPException(404, "Không tìm thấy yêu cầu học.")
    if req_rows[0].get("recruitment_paused_at") is not None:
        raise HTTPException(
            409,
            "Yêu cầu học đang tạm dừng tuyển gia sư. Vui lòng mở lại tuyển trước khi chọn ứng viên.",
        )
    app_rows = app_resp.json()
    if not app_rows:
        raise HTTPException(404, "Không tìm thấy đơn ứng tuyển thuộc yêu cầu học này.")

    try:
        rpc_resp = await client.post(
            "/rest/v1/rpc/select_tuition_candidate",
            headers=auth_headers(auth.access_token, extra={"Content-Type": "application/json"}),
            json={"p_application": str(application_id)},
        )
    except httpx.RequestError as error:
        raise HTTPException(
            503,
            "Chưa xác định được kết quả chọn ứng viên từ máy chủ. Vui lòng tải lại hàng đợi để kiểm tra trước khi thử lại.",
        ) from error

    if not rpc_resp.is_success:
        if rpc_resp.status_code >= 500:
            raise HTTPException(
                503,
                "Chưa xác định được kết quả chọn ứng viên từ máy chủ. Vui lòng tải lại hàng đợi để kiểm tra trước khi thử lại.",
            )
        raise_for_supabase_error(
            rpc_resp,
            fallback_detail="Không thể chọn ứng viên này ở trạng thái hiện tại.",
        )

    engagement_row = await _fetch_active_engagement(
        client, auth, request_id, selected_application_id=application_id
    )
    released_contact = await _fetch_released_contact_if_any(
        client, auth, engagement_row, req_rows[0] if req_rows else None
    )

    return CandidateSelectionResult(
        request_id=request_id,
        application_id=application_id,
        status="selected",
        engagement_id=UUID(str(engagement_row["id"])) if engagement_row else None,
        released_contact=released_contact,
    )
