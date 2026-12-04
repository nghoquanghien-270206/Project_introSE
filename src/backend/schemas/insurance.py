"""Pydantic v2 contracts aligned with specs/004-bookings-insurance/contracts/openapi.json."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

WeekdayCode = Literal["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]


class WeeklySlotReportItem(BaseModel):
    weekday: WeekdayCode | None = None
    day_of_week: WeekdayCode | None = None
    start_time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    end_time: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")

    @model_validator(mode="after")
    def check_weekday_and_range(self) -> "WeeklySlotReportItem":
        if self.weekday is None and self.day_of_week is None:
            raise ValueError("Mỗi buổi học cần có thứ trong tuần (weekday hoặc day_of_week).")
        if self.weekday is not None and self.day_of_week is not None and self.weekday != self.day_of_week:
            raise ValueError("weekday và day_of_week không khớp nhau.")
        sh, sm = (int(p) for p in self.start_time.split(":"))
        eh, em = (int(p) for p in self.end_time.split(":"))
        if sm % 15 != 0 or em % 15 != 0:
            raise ValueError("Giờ học trong báo cáo phải nằm trên lưới 15 phút (00, 15, 30, 45).")
        if (eh * 60 + em) <= (sh * 60 + sm):
            raise ValueError("Giờ kết thúc phải sau giờ bắt đầu.")
        return self

    @property
    def resolved_day(self) -> WeekdayCode:
        assert self.day_of_week is not None or self.weekday is not None
        return self.day_of_week or self.weekday  # type: ignore[return-value]


class ScheduleReportCreate(BaseModel):
    operation_id: UUID
    weekly_weekdays: list[WeekdayCode] | None = None
    weekly_slots: list[WeeklySlotReportItem] | None = None
    first_trial_lesson_index: int | None = Field(default=None, ge=0, le=6)
    first_trial_start_at: datetime | None = None
    first_trial_end_at: datetime | None = None

    @field_validator("weekly_weekdays")
    @classmethod
    def check_unique_weekdays(cls, value: list[WeekdayCode] | None) -> list[WeekdayCode] | None:
        if value is not None and len(set(value)) != len(value):
            raise ValueError("Các thứ trong tuần không được trùng nhau.")
        return value

    @model_validator(mode="after")
    def check_trial_range(self) -> "ScheduleReportCreate":
        if (self.first_trial_start_at is None) != (self.first_trial_end_at is None):
            raise ValueError("Cần nhập đầy đủ giờ bắt đầu và kết thúc buổi học đầu tiên.")
        if self.first_trial_start_at and self.first_trial_end_at:
            if self.first_trial_start_at.tzinfo is None or self.first_trial_end_at.tzinfo is None:
                raise ValueError("Thời gian buổi học đầu tiên phải kèm múi giờ.")
            if self.first_trial_end_at <= self.first_trial_start_at:
                raise ValueError("Giờ kết thúc phải sau giờ bắt đầu.")
        return self


class ReopenRecruitmentRequest(BaseModel):
    operation_id: UUID
    learner_consent: bool


class PlanCommitRequest(BaseModel):
    operation_id: UUID
    payment_plan: Literal["prepaid", "postpaid"]
    expected_monthly_vnd: int = Field(gt=0)
    expected_fee_vnd: int = Field(ge=0)
    expected_lesson_terms: dict[str, Any] | None = None


class ContinuePostpaidRequest(BaseModel):
    operation_id: UUID


class OpenQrRequest(BaseModel):
    operation_id: UUID
    obligation_kind: Literal["prepaid_fee", "postpaid_deposit", "postpaid_fee"]


class InsuranceEstimateQuery(BaseModel):
    claim_kind: Literal["in_coverage", "pre_start"]
    declared_start_date: date | None = None
    stop_date: date | None = None
    sessions_taught: int = Field(ge=0)

    @model_validator(mode="after")
    def check_dates(self) -> "InsuranceEstimateQuery":
        if self.claim_kind == "pre_start":
            if self.sessions_taught != 0:
                raise ValueError("Hủy trước buổi đầu bắt buộc số buổi đã dạy bằng 0.")
            if self.declared_start_date is not None:
                raise ValueError("Hủy trước buổi đầu không có ngày bắt đầu chính thức.")
        return self


class InsuranceClaimSubmit(BaseModel):
    operation_id: UUID
    claim_kind: Literal["in_coverage", "pre_start"]
    reason: str = Field(min_length=1, max_length=2000)
    declared_start_date: date | None = None
    stop_date: date | None = None
    sessions_taught: int = Field(ge=0)
    evidence_paths: list[str] = Field(default_factory=list)

    @field_validator("reason")
    @classmethod
    def check_reason(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Vui lòng nhập lý do.")
        return trimmed

    @model_validator(mode="after")
    def check_pre_start_rules(self) -> "InsuranceClaimSubmit":
        if self.claim_kind == "pre_start":
            if self.sessions_taught != 0 or self.declared_start_date is not None:
                raise ValueError("Yêu cầu hủy trước buổi đầu phải có 0 buổi dạy và không điền ngày bắt đầu.")
        elif self.stop_date is None:
            raise ValueError("Vui lòng nhập ngày dừng lớp thực tế.")
        return self


class SupportTicketCreate(BaseModel):
    operation_id: UUID
    engagement_id: UUID
    category: Literal["deposit", "trial_dispute", "payment", "general"]
    description: str = Field(min_length=1, max_length=2000)
    evidence_paths: list[str] = Field(default_factory=list)

    @field_validator("description")
    @classmethod
    def check_description(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Vui lòng nhập nội dung chi tiết.")
        return trimmed


class SupportTicketSupplementRequest(BaseModel):
    operation_id: UUID
    description: str | None = Field(default=None, max_length=2000)
    evidence_paths: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def check_non_empty_supplement(self) -> "SupportTicketSupplementRequest":
        if not (self.description and self.description.strip()) and not self.evidence_paths:
            raise ValueError("Vui lòng bổ sung thông tin hoặc tệp minh chứng.")
        return self


class ArbitrationDecisionRequest(BaseModel):
    operation_id: UUID
    action: Literal[
        "request_clarification",
        "approve_insurance_refund",
        "approve_deposit_refund",
        "reverse_deposit_forfeiture",
        "reject",
        "no_payout",
        "accept_late_reinstatement",
        "approve_unapplied_payment_refund",
    ]
    participant_reason: str = Field(min_length=1, max_length=2000)
    internal_note: str | None = Field(default=None, max_length=2000)
    admin_contact_record: str | None = Field(default=None, max_length=2000)
    verified_start_date: date | None = None
    verified_sessions_taught: int | None = Field(default=None, ge=0)
    approved_refund_vnd: int | None = Field(default=None, ge=0)
    learner_reopen_consent: bool = False
    learner_reinstatement_consent: bool = False

    @field_validator("participant_reason")
    @classmethod
    def check_participant_reason(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Vui lòng nhập lý do gửi người tham gia.")
        return trimmed


class DepositRefundReviewRequest(BaseModel):
    operation_id: UUID
    action: Literal["approve", "reject", "reverse_forfeiture"]
    participant_reason: str = Field(min_length=1, max_length=2000)
    internal_note: str | None = Field(default=None, max_length=2000)


class PaymentExceptionResolveRequest(BaseModel):
    operation_id: UUID
    disposition: Literal[
        "reinstate_with_learner_consent",
        "refund_unapplied_transfer",
        "apply_or_close_no_refund",
    ]
    participant_reason: str = Field(min_length=1, max_length=2000)
    internal_note: str | None = Field(default=None, max_length=2000)
    approved_refund_vnd: int = Field(default=0, ge=0)
    learner_consent: bool = False


class ManualPayoutCompleteRequest(BaseModel):
    operation_id: UUID
    transfer_reference: str = Field(min_length=3, max_length=120)
    proof_storage_path: str = Field(min_length=5)

    @field_validator("transfer_reference", "proof_storage_path")
    @classmethod
    def check_trimmed(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Trường này không được để trống.")
        return trimmed

    @field_validator("proof_storage_path")
    @classmethod
    def check_storage_path_not_url(cls, value: str) -> str:
        if value.lower().startswith(("http://", "https://")):
            raise ValueError("Đường dẫn chứng từ phải là khóa lưu trữ nội bộ.")
        return value
