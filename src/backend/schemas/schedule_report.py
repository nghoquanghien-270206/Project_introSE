from datetime import datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field, model_validator


ReportKind = Literal["weekly_schedule", "first_trial", "weekly_and_first_trial"]
Weekday = Literal["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]


class ScheduleReportRequest(BaseModel):
    engagement_id: UUID
    report_kind: ReportKind
    weekly_weekdays: list[Weekday] = Field(default_factory=list)
    weekly_slots: list[dict[str, str]] | None = None
    first_trial_start_at: datetime | None = None
    first_trial_end_at: datetime | None = None

    @model_validator(mode="after")
    def validate_schedule_rules(self) -> "ScheduleReportRequest":
        # Rule: Không trùng ngày trong tuần
        if len(self.weekly_weekdays) != len(set(self.weekly_weekdays)):
            raise ValueError("Không được chọn trùng các thứ trong tuần")

        # Rule cho first_trial nếu có
        if self.report_kind in ("first_trial", "weekly_and_first_trial"):
            if not self.first_trial_start_at or not self.first_trial_end_at:
                raise ValueError("Bắt buộc phải nhập ngày giờ học thử cho lớp trả sau")
            if self.first_trial_end_at <= self.first_trial_start_at:
                raise ValueError("Thời gian kết thúc buổi học thử phải sau thời gian bắt đầu")
        return self


class ScheduleReportResponse(BaseModel):
    id: UUID
    engagement_id: UUID
    reported_by: UUID
    report_kind: ReportKind
    weekly_weekdays: list[str]
    weekly_slots: list[dict[str, str]] | None = None
    first_trial_start_at: datetime | None = None
    first_trial_end_at: datetime | None = None
    reported_at: datetime
    due_at: datetime
    status: Literal["submitted", "superseded"]
