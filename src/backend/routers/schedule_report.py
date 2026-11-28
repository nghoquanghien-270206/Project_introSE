"""Schedule reporting endpoints for UC-17a."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Response

from dependencies.auth import CurrentAccount
from schemas.schedule_report import ScheduleReportRequest, ScheduleReportResponse

router = APIRouter(prefix="/api/schedule-reports", tags=["Schedule Reports"])

# In-memory mock store for schedule reports
_reports_store: dict[UUID, dict] = {}


@router.post("", response_model=ScheduleReportResponse)
async def create_schedule_report(
    payload: ScheduleReportRequest, user: CurrentAccount, response: Response
) -> ScheduleReportResponse:
    """Submit weekly schedule report and/or first trial session for an engagement (UC-17a)."""
    response.headers["Cache-Control"] = "private, no-store"
    if not user.is_tutor:
        raise HTTPException(403, "Chỉ gia sư của lớp mới có quyền báo lịch học.")

    now = datetime.now(timezone.utc)
    report_id = uuid4()

    record = {
        "id": report_id,
        "engagement_id": payload.engagement_id,
        "reported_by": user.id,
        "report_kind": payload.report_kind,
        "weekly_weekdays": payload.weekly_weekdays,
        "first_trial_start_at": payload.first_trial_start_at,
        "first_trial_end_at": payload.first_trial_end_at,
        "reported_at": now,
        "due_at": now,  # In production: fee_paid_at + 24 hours
        "status": "submitted",
    }
    _reports_store[payload.engagement_id] = record
    return ScheduleReportResponse(**record)


@router.get("/{engagement_id}", response_model=ScheduleReportResponse)
async def get_schedule_report(
    engagement_id: UUID, user: CurrentAccount
) -> ScheduleReportResponse:
    """Retrieve submitted schedule report for an engagement."""
    if engagement_id not in _reports_store:
        raise HTTPException(404, "Chưa có báo cáo lịch học cho lớp này.")
    return ScheduleReportResponse(**_reports_store[engagement_id])
