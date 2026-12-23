import asyncio
from collections import defaultdict
from uuid import UUID

import httpx
from fastapi import HTTPException

from dependencies.auth import AuthContext
from schemas.tuition_common import TuitionStatus
from schemas.tuition_requests import (
    CreateTuitionRequestPayload,
    OwnedTuitionRequest,
    PreferredTutorSummary,
    ScheduleSlotPayload,
)
from services.supabase_proxy import auth_headers, raise_for_supabase_error
from services.tuition_validation import (
    compose_detailed_address,
    compute_four_week_estimate,
    format_hhmm,
    validate_and_normalize_create_payload,
)

REQUEST_SELECT = (
    "id,user_id,publication_key,title,subject,additional_subjects,grade,budget,"
    "price_unit,learning_mode,status,recruitment_paused_at,recruitment_pause_reason,"
    "schedule_type,sessions_per_week,session_minutes,public_street,district,public_area,"
    "student_information,tutor_requirements,student_notes,closure_reason,closed_at,created_at,"
    "preferred_tutor_profile_id,is_direct_booking,direct_booking_expires_at"
)


def require_learner_mode(auth: AuthContext) -> None:
    if auth.user.active_role != "learner":
        raise HTTPException(
            403,
            "Bạn đang ở chế độ Gia sư. Vui lòng chuyển sang chế độ Người học để đăng hoặc quản lý yêu cầu học.",
        )


def _in_filter(values: list[str]) -> str:
    return f"in.({','.join(values)})"


async def fetch_preferred_tutor_summaries(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    profile_ids: list[str],
    *,
    is_admin: bool = False,
) -> dict[str, PreferredTutorSummary]:
    """Resolve PII-safe public preferred tutor summaries with post-suspension fallback."""
    unique_ids = list(dict.fromkeys(str(pid).strip() for pid in profile_ids if str(pid or "").strip()))
    if not unique_ids:
        return {}

    summaries: dict[str, PreferredTutorSummary] = {}
    try:
        pt_resp = await client.get(
            "/rest/v1/public_tutors",
            headers=headers,
            params={
                "profile_id": _in_filter(unique_ids),
                "select": "profile_id,display_name,avatar_url",
            },
        )
        if pt_resp.is_success and isinstance(pt_resp.json(), list):
            for row in pt_resp.json():
                pid = str(row.get("profile_id") or "").strip()
                if not pid:
                    continue
                summaries[pid] = PreferredTutorSummary(
                    profile_id=UUID(pid),
                    display_name=str(row.get("display_name") or "").strip() or "Gia sư đã xác minh",
                    avatar_url=str(row.get("avatar_url") or ""),
                )
    except (httpx.RequestError, ValueError):
        pass

    missing_ids = [pid for pid in unique_ids if pid not in summaries]
    if missing_ids and is_admin:
        try:
            tp_resp = await client.get(
                "/rest/v1/tutor_profiles",
                headers=headers,
                params={
                    "id": _in_filter(missing_ids),
                    "select": "id,account_id",
                },
            )
            account_by_profile: dict[str, str] = {}
            if tp_resp.is_success and isinstance(tp_resp.json(), list):
                for row in tp_resp.json():
                    pid = str(row.get("id") or "").strip()
                    aid = str(row.get("account_id") or "").strip()
                    if pid and aid:
                        account_by_profile[pid] = aid
            if account_by_profile:
                acc_ids = list(dict.fromkeys(account_by_profile.values()))
                prof_resp = await client.get(
                    "/rest/v1/profiles",
                    headers=headers,
                    params={
                        "id": _in_filter(acc_ids),
                        "select": "id,display_name,avatar_url",
                    },
                )
                prof_by_id: dict[str, dict] = {}
                if prof_resp.is_success and isinstance(prof_resp.json(), list):
                    for prow in prof_resp.json():
                        aid = str(prow.get("id") or "").strip()
                        if aid:
                            prof_by_id[aid] = prow
                for pid, aid in account_by_profile.items():
                    prow = prof_by_id.get(aid) or {}
                    summaries[pid] = PreferredTutorSummary(
                        profile_id=UUID(pid),
                        display_name=str(prow.get("display_name") or "").strip() or "Gia sư đã đề xuất",
                        avatar_url=str(prow.get("avatar_url") or ""),
                    )
        except (httpx.RequestError, ValueError):
            pass

    for pid in unique_ids:
        if pid not in summaries:
            try:
                summaries[pid] = PreferredTutorSummary(
                    profile_id=UUID(pid),
                    display_name="Gia sư đã đề xuất",
                    avatar_url="",
                )
            except ValueError:
                continue

    return summaries


async def _hydrate_owned_requests(
    client: httpx.AsyncClient,
    auth: AuthContext,
    rows: list[dict],
) -> list[OwnedTuitionRequest]:
    if not rows:
        return []

    request_ids = [str(row["id"]) for row in rows]
    headers = auth_headers(auth.access_token)
    id_filter = _in_filter(request_ids)

    preferred_ids = [
        str(row["preferred_tutor_profile_id"])
        for row in rows
        if row.get("preferred_tutor_profile_id")
    ]

    try:
        (slots_resp, priv_resp, apps_resp), preferred_by_id = await asyncio.gather(
            _fetch_request_children(client, headers, id_filter),
            fetch_preferred_tutor_summaries(
                client,
                headers,
                preferred_ids,
                is_admin=auth.user.is_admin,
            ),
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể kết nối tới dịch vụ dữ liệu.") from error

    for resp, msg in (
        (slots_resp, "Không tải được lịch học của yêu cầu."),
        (priv_resp, "Không tải được chi tiết địa chỉ riêng tư."),
        (apps_resp, "Không tải được số lượng ứng viên."),
    ):
        if not resp.is_success:
            raise_for_supabase_error(resp, fallback_detail=msg)

    slots_by_req: dict[str, list[ScheduleSlotPayload]] = defaultdict(list)
    for item in slots_resp.json():
        slots_by_req[str(item["request_id"])].append(
            ScheduleSlotPayload(
                day_of_week=item["day_of_week"],
                start_time=format_hhmm(item["start_time"]),
                end_time=format_hhmm(item["end_time"]),
            )
        )

    private_by_req: dict[str, str] = {
        str(item["request_id"]): str(item.get("full_address") or "")
        for item in priv_resp.json()
    }

    app_counts: dict[str, int] = defaultdict(int)
    for item in apps_resp.json():
        app_counts[str(item["request_id"])] += 1

    hydrated: list[OwnedTuitionRequest] = []
    for row in rows:
        req_id = str(row["id"])
        slots = slots_by_req.get(req_id, [])
        estimate = compute_four_week_estimate(
            budget=float(row["budget"]),
            price_unit=str(row["price_unit"]),
            sessions_per_week=int(row["sessions_per_week"]),
            session_minutes=row.get("session_minutes"),
            schedule_type=str(row["schedule_type"]),
            slots=slots,
        )
        pref_pid = str(row["preferred_tutor_profile_id"]) if row.get("preferred_tutor_profile_id") else None
        hydrated.append(
            OwnedTuitionRequest(
                id=row["id"],
                user_id=row["user_id"],
                publication_key=row["publication_key"],
                title=row["title"],
                subject=row["subject"],
                additional_subjects=list(row.get("additional_subjects") or []),
                grade=row["grade"],
                learning_mode=row["learning_mode"],
                public_street=row.get("public_street") or "",
                district=row.get("district") or "",
                public_area=row.get("public_area") or "",
                full_address=compose_detailed_address(
                    private_by_req.get(req_id, ""),
                    public_street=row.get("public_street") or "",
                    district=row.get("district") or "",
                    public_area=row.get("public_area") or "",
                    learning_mode=str(row.get("learning_mode") or "in_person"),
                ),
                schedule_type=row["schedule_type"],
                sessions_per_week=int(row["sessions_per_week"]),
                session_minutes=row.get("session_minutes"),
                budget=float(row["budget"]),
                price_unit=row["price_unit"],
                four_week_estimate_vnd=estimate,
                status=row["status"],
                recruitment_paused_at=row.get("recruitment_paused_at"),
                recruitment_pause_reason=row.get("recruitment_pause_reason") or "",
                closure_reason=row.get("closure_reason") or "",
                closed_at=row.get("closed_at"),
                created_at=row["created_at"],
                student_information=row.get("student_information") or "",
                tutor_requirements=row.get("tutor_requirements") or "",
                student_notes=row.get("student_notes") or "",
                schedule_slots=slots,
                application_count=app_counts.get(req_id, 0),
                preferred_tutor_profile_id=row.get("preferred_tutor_profile_id"),
                preferred_tutor=preferred_by_id.get(pref_pid) if pref_pid else None,
                is_direct_booking=bool(row.get("is_direct_booking", False)),
                direct_booking_expires_at=row.get("direct_booking_expires_at"),
            )
        )
    return hydrated


async def _fetch_request_children(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    id_filter: str,
) -> tuple[httpx.Response, httpx.Response, httpx.Response]:
    slots_resp, priv_resp, apps_resp = await asyncio.gather(
        client.get(
            "/rest/v1/availability_slots",
            headers=headers,
            params={
                "request_id": id_filter,
                "select": "request_id,day_of_week,start_time,end_time",
                "order": "start_time.asc",
            },
        ),
        client.get(
            "/rest/v1/tuition_request_private_details",
            headers=headers,
            params={"request_id": id_filter, "select": "request_id,full_address"},
        ),
        client.get(
            "/rest/v1/class_applications",
            headers=headers,
            params={"request_id": id_filter, "select": "request_id"},
        ),
    )
    return slots_resp, priv_resp, apps_resp


async def _get_owned_request_by_filter(
    client: httpx.AsyncClient,
    auth: AuthContext,
    extra_params: dict[str, str],
) -> OwnedTuitionRequest | None:
    try:
        response = await client.get(
            "/rest/v1/tuition_requests",
            headers=auth_headers(auth.access_token),
            params={
                "user_id": f"eq.{auth.user.id}",
                "select": REQUEST_SELECT,
                "limit": "1",
                **extra_params,
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể kết nối tới dịch vụ dữ liệu.") from error

    if not response.is_success:
        raise_for_supabase_error(response, fallback_detail="Không đọc được thông tin yêu cầu học.")
    rows = response.json()
    if not isinstance(rows, list) or not rows:
        return None
    hydrated = await _hydrate_owned_requests(client, auth, rows)
    return hydrated[0] if hydrated else None


async def publish_tuition_request(
    client: httpx.AsyncClient,
    auth: AuthContext,
    payload: CreateTuitionRequestPayload,
) -> OwnedTuitionRequest:
    require_learner_mode(auth)
    normalized = validate_and_normalize_create_payload(payload)

    rpc_body = {
        "p_key": str(payload.publication_key),
        "p_details": {
            "title": normalized.title,
            "subject": normalized.subject,
            "additional_subjects": normalized.additional_subjects,
            "grade": payload.grade,
            "budget": payload.budget,
            "price_unit": "session",
            "schedule_type": payload.schedule_type,
            "sessions_per_week": payload.sessions_per_week,
            "session_minutes": payload.session_minutes,
            "learning_mode": payload.learning_mode,
            "public_street": normalized.public_street,
            "district": normalized.district,
            "public_area": normalized.public_area,
            "student_information": normalized.student_information,
            "tutor_requirements": normalized.tutor_requirements,
            "student_notes": normalized.student_notes,
            **(
                {"preferred_tutor_profile_id": str(payload.preferred_tutor_profile_id)}
                if payload.preferred_tutor_profile_id is not None
                else {}
            ),
        },
        "p_slots": [slot.model_dump() for slot in normalized.slots],
        "p_private_address": normalized.full_address,
    }

    try:
        response = await client.post(
            "/rest/v1/rpc/publish_tuition_request",
            headers=auth_headers(auth.access_token, extra={"Content-Type": "application/json"}),
            json=rpc_body,
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không nhận được phản hồi lưu yêu cầu học. Vui lòng kiểm tra trạng thái trước khi gửi lại.") from error

    if not response.is_success:
        raise_for_supabase_error(response, fallback_detail="Dữ liệu yêu cầu học chưa hợp lệ.")

    created_id = response.json()
    if not isinstance(created_id, str):
        raise HTTPException(503, "Phản hồi đăng yêu cầu không hợp lệ.")

    record = await _get_owned_request_by_filter(client, auth, {"id": f"eq.{created_id}"})
    if not record:
        raise HTTPException(503, "Yêu cầu đã ghi nhận nhưng chưa đọc lại được chi tiết.")
    return record


async def list_owned_requests(
    client: httpx.AsyncClient,
    auth: AuthContext,
    status_filter: TuitionStatus | None = None,
) -> list[OwnedTuitionRequest]:
    require_learner_mode(auth)
    params: dict[str, str] = {
        "user_id": f"eq.{auth.user.id}",
        "select": REQUEST_SELECT,
        "order": "created_at.desc",
    }
    if status_filter:
        params["status"] = f"eq.{status_filter}"

    try:
        response = await client.get(
            "/rest/v1/tuition_requests",
            headers=auth_headers(auth.access_token),
            params=params,
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể tải danh sách yêu cầu học.") from error

    if not response.is_success:
        raise_for_supabase_error(response, fallback_detail="Không tải được danh sách yêu cầu học.")

    rows = response.json()
    if not isinstance(rows, list):
        raise HTTPException(503, "Định dạng danh sách yêu cầu không hợp lệ.")
    return await _hydrate_owned_requests(client, auth, rows)


async def find_request_by_publication_key(
    client: httpx.AsyncClient,
    auth: AuthContext,
    publication_key: UUID,
) -> OwnedTuitionRequest:
    require_learner_mode(auth)
    record = await _get_owned_request_by_filter(
        client,
        auth,
        {"publication_key": f"eq.{publication_key}"},
    )
    if not record:
        raise HTTPException(404, "Chưa ghi nhận yêu cầu học cho mã đối chiếu này.")
    return record


async def close_owned_request(
    client: httpx.AsyncClient,
    auth: AuthContext,
    request_id: UUID,
    closure_reason: str,
) -> OwnedTuitionRequest:
    require_learner_mode(auth)
    reason = closure_reason.strip()
    if not reason:
        raise HTTPException(422, "Vui lòng nhập lý do đóng yêu cầu học.")

    try:
        response = await client.post(
            "/rest/v1/rpc/close_tuition_request",
            headers=auth_headers(auth.access_token, extra={"Content-Type": "application/json"}),
            json={"p_request": str(request_id), "p_reason": reason},
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không thể đóng yêu cầu lúc này. Vui lòng thử lại.") from error

    if not response.is_success:
        raise_for_supabase_error(response, fallback_detail="Không thể đóng yêu cầu học này.")

    record = await _get_owned_request_by_filter(client, auth, {"id": f"eq.{request_id}"})
    if not record:
        raise HTTPException(404, "Không tìm thấy yêu cầu học.")
    return record
