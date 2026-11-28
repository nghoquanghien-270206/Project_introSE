"""Schedule reporting endpoints for UC-17a connected to public.schedule_reports."""

from datetime import datetime, timedelta, timezone
from uuid import UUID

import httpx
from fastapi import APIRouter, HTTPException, Request, Response

from dependencies.auth import Authenticated
from schemas.schedule_report import ScheduleReportRequest, ScheduleReportResponse

router = APIRouter(prefix="/api/schedule-reports", tags=["Schedule Reports"])


@router.post("", response_model=ScheduleReportResponse)
async def create_schedule_report(
    payload: ScheduleReportRequest,
    request: Request,
    auth: Authenticated,
    response: Response,
) -> ScheduleReportResponse:
    """Persist weekly schedule report and/or first trial session into public.schedule_reports (UC-17a)."""
    response.headers["Cache-Control"] = "private, no-store"
    if not auth.user.is_tutor or auth.user.active_role != "tutor":
        raise HTTPException(403, "Chỉ gia sư đang ở chế độ Gia sư mới có quyền báo lịch học.")

    client: httpx.AsyncClient = request.app.state.supabase
    now = datetime.now(timezone.utc)
    due_at = now + timedelta(hours=24)

    db_payload = {
        "engagement_id": str(payload.engagement_id),
        "reported_by": str(auth.user.id),
        "report_kind": payload.report_kind,
        "weekly_weekdays": payload.weekly_weekdays or None,
        "first_trial_start_at": payload.first_trial_start_at.isoformat()
        if payload.first_trial_start_at
        else None,
        "first_trial_end_at": payload.first_trial_end_at.isoformat()
        if payload.first_trial_end_at
        else None,
        "due_at": due_at.isoformat(),
    }

    res = await client.post(
        "/rest/v1/schedule_reports",
        headers={
            "Authorization": f"Bearer {auth.access_token}",
            "Prefer": "return=representation",
        },
        json=db_payload,
    )
    if res.status_code in (401, 403):
        raise HTTPException(403, "Bạn không có quyền báo lịch cho lớp học này.")
    if not res.is_success:
        raise HTTPException(400, f"Không thể lưu báo cáo lịch học: {res.text}")

    rows = res.json()
    row = rows[0] if isinstance(rows, list) and rows else rows
    return ScheduleReportResponse(
        id=UUID(row["id"]),
        engagement_id=UUID(row["engagement_id"]),
        reported_by=UUID(row["reported_by"]),
        report_kind=row["report_kind"],
        weekly_weekdays=row.get("weekly_weekdays") or [],
        first_trial_start_at=row.get("first_trial_start_at"),
        first_trial_end_at=row.get("first_trial_end_at"),
        reported_at=row["reported_at"],
        due_at=row["due_at"],
        status=row["status"],
    )


@router.get("/{engagement_id}", response_model=ScheduleReportResponse)
async def get_schedule_report(
    engagement_id: UUID, request: Request, auth: Authenticated, response: Response
) -> ScheduleReportResponse:
    """Retrieve latest submitted schedule report for an engagement from public.schedule_reports."""
    response.headers["Cache-Control"] = "private, no-store"
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.get(
        "/rest/v1/schedule_reports",
        headers={"Authorization": f"Bearer {auth.access_token}"},
        params={
            "engagement_id": f"eq.{engagement_id}",
            "status": "eq.submitted",
            "order": "reported_at.desc",
            "limit": "1",
        },
    )
    if not res.is_success:
        raise HTTPException(503, "Không thể truy xuất lịch học lúc này.")
    rows = res.json()
    if not isinstance(rows, list) or not rows:
        raise HTTPException(404, "Chưa có báo cáo lịch học cho lớp này.")

    row = rows[0]
    return ScheduleReportResponse(
        id=UUID(row["id"]),
        engagement_id=UUID(row["engagement_id"]),
        reported_by=UUID(row["reported_by"]),
        report_kind=row["report_kind"],
        weekly_weekdays=row.get("weekly_weekdays") or [],
        first_trial_start_at=row.get("first_trial_start_at"),
        first_trial_end_at=row.get("first_trial_end_at"),
        reported_at=row["reported_at"],
        due_at=row["due_at"],
        status=row["status"],
    )
