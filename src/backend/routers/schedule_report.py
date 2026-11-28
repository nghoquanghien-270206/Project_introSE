"""UC-17a reports backed by Supabase, with ownership and payment checks."""
from datetime import datetime, timedelta, timezone
from uuid import UUID
from fastapi import APIRouter, HTTPException, Request, Response
from dependencies.auth import Authenticated
from schemas.schedule_report import ScheduleReportRequest
from .insurance_db import rows, post

router = APIRouter(prefix="/api/schedule-reports", tags=["Schedule Reports"])
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
VIETNAM = timezone(timedelta(hours=7))

@router.post("", status_code=201)
async def create_schedule_report(payload: ScheduleReportRequest, request: Request,
                                 auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    if not auth.user.is_tutor or auth.user.active_role != "tutor":
        raise HTTPException(403, "Vui lòng chuyển sang chế độ Gia sư đã xác minh.")
    engagement_rows = await rows(request, auth, "class_engagements", {
        "id": f"eq.{payload.engagement_id}", "select": "*", "limit": "1"})
    if not engagement_rows or engagement_rows[0]["tutor_id"] != str(auth.user.id):
        raise HTTPException(404, "Không tìm thấy lớp học của bạn.")
    engagement = engagement_rows[0]
    if engagement["status"] == "cancelled":
        raise HTTPException(409, "Lớp đã hủy.")
    requests = await rows(request, auth, "tuition_requests", {
        "id": f"eq.{engagement['tuition_request_id']}", "select": "schedule_type", "limit": "1"})
    if not requests:
        raise HTTPException(404, "Không tìm thấy yêu cầu học.")
    schedule_type = requests[0]["schedule_type"]
    if engagement["payment_plan"] == "prepaid" and schedule_type == "fixed":
        raise HTTPException(422, "Lịch cố định trả trước không cần báo lại.")
    previous = await rows(request, auth, "schedule_reports", {
        "engagement_id": f"eq.{payload.engagement_id}", "status": "eq.submitted", "select": "id", "limit": "1"})
    if previous:
        raise HTTPException(409, "Lịch đã gửi; vui lòng liên hệ hỗ trợ nếu cần sửa.")
    if schedule_type == "flexible":
        if payload.report_kind not in ("weekly_schedule", "weekly_and_first_trial"):
            raise HTTPException(422, "Cần báo lịch học hàng tuần cho lớp tự sắp xếp.")
        if len(payload.weekly_weekdays) != int(engagement["sessions_per_week"]):
            raise HTTPException(422, "Số ngày học không khớp số buổi mỗi tuần.")
        slots = await rows(request, auth, "availability_slots", {
            "request_id": f"eq.{engagement['tuition_request_id']}", "select": "day_of_week"})
        allowed = {item["day_of_week"] for item in slots}
        if not set(payload.weekly_weekdays) <= allowed:
            raise HTTPException(422, "Ngày học phải nằm trong lịch người học đã đăng.")
    elif payload.weekly_weekdays:
        raise HTTPException(422, "Lịch cố định dùng lịch đã đăng; chỉ cần báo buổi đầu nếu trả sau.")
    if payload.weekly_slots:
        if any(slot.get("day_of_week") not in payload.weekly_weekdays for slot in payload.weekly_slots):
            raise HTTPException(422, "Khung giờ không khớp ngày đã chọn.")
    if engagement["payment_plan"] == "postpaid":
        if schedule_type == "flexible" and payload.report_kind != "weekly_and_first_trial":
            raise HTTPException(422, "Cần báo cả lịch hàng tuần và buổi học đầu.")
        if schedule_type == "fixed" and payload.report_kind != "first_trial":
            raise HTTPException(422, "Lịch cố định chỉ cần báo buổi học đầu.")
        if not payload.first_trial_start_at or not payload.first_trial_end_at:
            raise HTTPException(422, "Cần báo giờ học thử đầu tiên.")
        if payload.first_trial_start_at.tzinfo is None or payload.first_trial_end_at.tzinfo is None:
            raise HTTPException(422, "Giờ học phải kèm múi giờ.")
        duration = (payload.first_trial_end_at - payload.first_trial_start_at).total_seconds() / 60
        if duration != int(engagement["session_duration_minutes"]):
            raise HTTPException(422, "Thời lượng buổi đầu không khớp thời lượng lớp đã thống nhất.")
        trial_day = WEEKDAYS[payload.first_trial_start_at.astimezone(VIETNAM).weekday()]
        if payload.weekly_weekdays and trial_day not in payload.weekly_weekdays:
            raise HTTPException(422, "Ngày học thử không nằm trong lịch đã chọn.")
        if schedule_type == "fixed":
            slots = await rows(request, auth, "availability_slots", {
                "request_id": f"eq.{engagement['tuition_request_id']}", "select": "day_of_week"})
            if trial_day not in {slot["day_of_week"] for slot in slots}:
                raise HTTPException(422, "Ngày học đầu không khớp lịch cố định đã đăng.")
    elif payload.report_kind != "weekly_schedule":
        raise HTTPException(422, "Lớp trả trước chỉ cần báo lịch hàng tuần.")
    payment_kind = "prepaid_fee" if engagement["payment_plan"] == "prepaid" else "postpaid_deposit"
    obligations = await rows(request, auth, "payment_obligations", {
        "engagement_id": f"eq.{payload.engagement_id}", "kind": f"eq.{payment_kind}", "select": "id"})
    if not obligations:
        raise HTTPException(422, "Chưa có khoản thanh toán để đối chiếu hạn báo lịch.")
    ledger = await rows(request, auth, "payment_ledger", {
        "obligation_id": "in.(" + ",".join(o["id"] for o in obligations) + ")",
        "status": "eq.matched", "select": "bank_completed_at", "order": "bank_completed_at.desc", "limit": "1"})
    if not ledger:
        raise HTTPException(422, "Khoản thanh toán chưa được xác nhận.")
    paid_at = datetime.fromisoformat(ledger[0]["bank_completed_at"].replace("Z", "+00:00"))
    due_at = paid_at + timedelta(hours=24)
    if datetime.now(timezone.utc) > due_at:
        raise HTTPException(422, "Đã quá hạn báo lịch.")
    result = await post(request, auth, "schedule_reports", {
        "engagement_id": str(payload.engagement_id), "reported_by": str(auth.user.id),
        "report_kind": payload.report_kind, "weekly_weekdays": payload.weekly_weekdays or None,
        "weekly_slots": payload.weekly_slots,
        "first_trial_start_at": payload.first_trial_start_at.isoformat() if payload.first_trial_start_at else None,
        "first_trial_end_at": payload.first_trial_end_at.isoformat() if payload.first_trial_end_at else None,
        "due_at": due_at.isoformat(),
    })
    return result[0]

@router.get("/{engagement_id}")
async def get_schedule_report(engagement_id: UUID, request: Request, auth: Authenticated, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    engagement = await rows(request, auth, "class_engagements", {
        "id": f"eq.{engagement_id}", "select": "learner_id,tutor_id", "limit": "1"})
    if not engagement or (not auth.user.is_admin and str(auth.user.id) not in
                          (engagement[0]["learner_id"], engagement[0]["tutor_id"])):
        raise HTTPException(404, "Không tìm thấy lịch học.")
    reports = await rows(request, auth, "schedule_reports", {
        "engagement_id": f"eq.{engagement_id}", "status": "eq.submitted",
        "order": "reported_at.desc", "limit": "1"})
    if not reports:
        raise HTTPException(404, "Chưa có báo cáo lịch học cho lớp này.")
    return reports[0]
