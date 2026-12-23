import asyncio
from collections import defaultdict
from uuid import UUID

import httpx
from fastapi import HTTPException

from dependencies.auth import AuthContext
from schemas.applications import (
    ApplicationClassContext,
    TutorApplicationItem,
    WithdrawApplicationResponse,
)
from schemas.tuition_requests import ScheduleSlotPayload
from services.classes import CLASS_APPLICATION_SELECT, PUBLIC_CLASS_SUMMARY_SELECT
from services.supabase_proxy import auth_headers, raise_for_supabase_error
from services.tuition_validation import compute_four_week_estimate, format_hhmm


def require_tutor_mode(auth: AuthContext) -> None:
    if auth.user.active_role != "tutor" or not auth.user.is_tutor:
        raise HTTPException(
            403,
            "Chỉ tài khoản Gia sư đang ở chế độ Gia sư mới xem hoặc quản lý được đơn ứng tuyển của mình.",
        )


async def _fetch_tutor_profile_id(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    user_id: UUID,
) -> str | None:
    try:
        tp_resp = await client.get(
            "/rest/v1/tutor_profiles",
            headers=headers,
            params={
                "account_id": f"eq.{user_id}",
                "select": "id",
                "limit": "1",
            },
        )
        if tp_resp.is_success and tp_resp.json():
            return str(tp_resp.json()[0]["id"])
    except httpx.RequestError:
        pass
    return None


async def _fetch_requests_by_ids(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    request_ids: list[str],
) -> dict[str, dict]:
    try:
        req_resp = await client.get(
            "/rest/v1/tuition_requests",
            headers=headers,
            params={
                "id": f"in.({','.join(request_ids)})",
                "select": PUBLIC_CLASS_SUMMARY_SELECT,
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không tải được thông tin lớp học cho các đơn ứng tuyển.") from error

    if not req_resp.is_success:
        raise_for_supabase_error(req_resp, fallback_detail="Không tải được thông tin lớp học liên quan.")

    return {str(r["id"]): r for r in req_resp.json()}


async def _fetch_engagements_by_app(
    client: httpx.AsyncClient,
    headers: dict[str, str],
    selected_app_ids: list[str],
) -> dict[str, tuple[str, str]]:
    if not selected_app_ids:
        return {}
    engagement_by_app: dict[str, tuple[str, str]] = {}
    try:
        eng_resp = await client.get(
            "/rest/v1/class_engagements",
            headers=headers,
            params={
                "selected_application_id": f"in.({','.join(selected_app_ids)})",
                "status": "neq.cancelled",
                "select": "id,selected_application_id,status",
            },
        )
        if eng_resp.is_success:
            for eng in eng_resp.json():
                engagement_by_app[str(eng["selected_application_id"])] = (
                    str(eng["id"]),
                    str(eng["status"]),
                )
    except httpx.RequestError:
        pass
    return engagement_by_app


async def list_my_applications(
    client: httpx.AsyncClient,
    auth: AuthContext,
) -> list[TutorApplicationItem]:
    require_tutor_mode(auth)
    headers = auth_headers(auth.access_token)

    try:
        apps_resp = await client.get(
            "/rest/v1/class_applications",
            headers=headers,
            params={
                "tutor_id": f"eq.{auth.user.id}",
                "select": CLASS_APPLICATION_SELECT,
                "order": "applied_at.desc",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(503, "Không kết nối được tới danh sách đơn ứng tuyển.") from error

    if not apps_resp.is_success:
        raise_for_supabase_error(apps_resp, fallback_detail="Không tải được đơn ứng tuyển của bạn.")

    app_rows = apps_resp.json()
    if not app_rows:
        return []

    request_ids = list(dict.fromkeys(str(row["request_id"]) for row in app_rows))
    selected_app_ids = [
        str(row["id"])
        for row in app_rows
        if row.get("status") in ("selected", "trial_scheduled", "assigned")
    ]

    tutor_profile_id, req_by_id, engagement_by_app = await asyncio.gather(
        _fetch_tutor_profile_id(client, headers, auth.user.id),
        _fetch_requests_by_ids(client, headers, request_ids),
        _fetch_engagements_by_app(client, headers, selected_app_ids),
    )

    hourly_fixed_ids = [
        str(r["id"])
        for r in req_by_id.values()
        if r.get("price_unit") == "hour" and r.get("schedule_type") == "fixed"
    ]
    slots_by_req: dict[str, list[ScheduleSlotPayload]] = defaultdict(list)
    if hourly_fixed_ids:
        try:
            slots_resp = await client.get(
                "/rest/v1/availability_slots",
                headers=headers,
                params={
                    "request_id": f"in.({','.join(hourly_fixed_ids)})",
                    "select": "request_id,day_of_week,start_time,end_time",
                    "order": "day_of_week.asc,start_time.asc",
                },
            )
            if slots_resp.is_success:
                for slot in slots_resp.json():
                    slots_by_req[str(slot["request_id"])].append(
                        ScheduleSlotPayload(
                            day_of_week=slot["day_of_week"],
                            start_time=format_hhmm(slot["start_time"]),
                            end_time=format_hhmm(slot["end_time"]),
                        )
                    )
        except httpx.RequestError:
            pass

    items: list[TutorApplicationItem] = []
    for row in app_rows:
        req_id = str(row["request_id"])
        req = req_by_id.get(req_id)
        if not req:
            continue
        estimate = compute_four_week_estimate(
            budget=float(req["budget"]),
            price_unit=str(req["price_unit"]),
            sessions_per_week=int(req["sessions_per_week"]),
            session_minutes=req.get("session_minutes"),
            schedule_type=str(req["schedule_type"]),
            slots=slots_by_req.get(req_id, []),
        )
        eng_pair = engagement_by_app.get(str(row["id"]))
        items.append(
            TutorApplicationItem(
                id=row["id"],
                request_id=row["request_id"],
                tutor_id=row["tutor_id"],
                tutor_profile_id=tutor_profile_id,
                tutor_display_name=auth.user.display_name,
                note=row.get("note") or "",
                proposed_rate=(
                    float(row["proposed_rate"]) if row.get("proposed_rate") is not None else None
                ),
                proposed_rate_unit=row.get("proposed_rate_unit"),
                status=row["status"],
                applied_at=row["applied_at"],
                updated_at=row["updated_at"],
                selected_at=row.get("selected_at"),
                closed_by_assignment_id=row.get("closed_by_assignment_id"),
                can_withdraw=row["status"] == "pending",
                engagement_id=eng_pair[0] if eng_pair else None,
                engagement_status=eng_pair[1] if eng_pair else None,
                class_summary=ApplicationClassContext(
                    title=req["title"],
                    subject=req["subject"],
                    additional_subjects=list(req.get("additional_subjects") or []),
                    grade=req["grade"],
                    learning_mode=req["learning_mode"],
                    public_street=req.get("public_street") or "",
                    district=req.get("district") or "",
                    public_area=req.get("public_area") or "",
                    schedule_type=req["schedule_type"],
                    sessions_per_week=int(req["sessions_per_week"]),
                    session_minutes=req.get("session_minutes"),
                    budget=float(req["budget"]),
                    price_unit=req["price_unit"],
                    four_week_estimate_vnd=estimate,
                    status=req["status"],
                    recruitment_paused=req.get("recruitment_paused_at") is not None,
                ),
            )
        )

    return items


async def withdraw_my_application(
    client: httpx.AsyncClient,
    auth: AuthContext,
    application_id: UUID,
) -> WithdrawApplicationResponse:
    require_tutor_mode(auth)
    headers = auth_headers(auth.access_token)

    try:
        app_resp = await client.get(
            "/rest/v1/class_applications",
            headers=headers,
            params={
                "id": f"eq.{application_id}",
                "select": "id,tutor_id,status",
                "limit": "1",
            },
        )
    except httpx.RequestError as error:
        raise HTTPException(
            503,
            "Chưa xác định được trạng thái đơn trước khi rút. Vui lòng tải lại danh sách để kiểm tra.",
        ) from error

    if not app_resp.is_success:
        raise_for_supabase_error(app_resp, fallback_detail="Không kiểm tra được đơn ứng tuyển.")

    rows = app_resp.json()
    if not rows:
        raise HTTPException(404, "Không tìm thấy đơn ứng tuyển.")
    app_row = rows[0]
    if str(app_row["tutor_id"]) != str(auth.user.id):
        raise HTTPException(403, "Bạn không có quyền rút đơn ứng tuyển của người khác.")
    if app_row["status"] not in ("pending", "withdrawn"):
        raise HTTPException(409, "Chỉ có thể rút đơn khi đơn đang ở trạng thái Đang chờ.")

    try:
        rpc_resp = await client.post(
            "/rest/v1/rpc/withdraw_tuition_application",
            headers=auth_headers(auth.access_token, extra={"Content-Type": "application/json"}),
            json={"p_application": str(application_id)},
        )
    except httpx.RequestError as error:
        raise HTTPException(
            503,
            "Chưa xác định được kết quả rút đơn từ máy chủ. Vui lòng tải lại danh sách để kiểm tra trước khi thử lại.",
        ) from error

    if not rpc_resp.is_success:
        if rpc_resp.status_code >= 500:
            raise HTTPException(
                503,
                "Chưa xác định được kết quả rút đơn từ máy chủ. Vui lòng tải lại danh sách để kiểm tra trước khi thử lại.",
            )
        raise_for_supabase_error(rpc_resp, fallback_detail="Không thể rút đơn ứng tuyển này.")

    return WithdrawApplicationResponse(application_id=application_id, status="withdrawn")
