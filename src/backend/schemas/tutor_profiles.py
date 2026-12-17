from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Any, Literal
from urllib.parse import urlsplit
from uuid import UUID

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

MAX_CREDENTIAL_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_CREDENTIALS_PER_SUBMISSION = 15

ApplicantGroup = Literal["student", "professional"]
GenderOption = Literal["male", "female", "other", "prefer_not_to_say"]
TeachingFormat = Literal["online", "in_person"]
GradeLevel = Literal[
    "grade_1",
    "grade_2",
    "grade_3",
    "grade_4",
    "grade_5",
    "grade_6",
    "grade_7",
    "grade_8",
    "grade_9",
    "grade_10",
    "grade_11",
    "grade_12",
    "university",
    "other",
]
CredentialCategory = Literal[
    "cccd_front",
    "cccd_back",
    "student_card",
    "enrollment_cert",
    "transcript",
    "academic_material",
    "degree_cert",
    "employment_proof",
    "experience_proof",
    "new_subject_proof",
    "teaching_proof",
]
ReviewStatus = Literal["pending", "approved", "rejected"]
TutorSuspensionReferralStatus = Literal["pending", "suspended", "dismissed"]
RevisionKind = Literal["profile_update", "credential_update", "combined"]
MimeType = Literal["application/pdf", "image/png", "image/jpeg"]
MonitoringFilter = Literal["monitoring", "ended"]


def api_error(
    status_code: int,
    code: str,
    message: str,
    field_errors: dict[str, str] | None = None,
) -> HTTPException:
    return HTTPException(
        status_code=status_code,
        detail={
            "code": code,
            "message": message,
            "field_errors": field_errors or {},
        },
    )


def _clean_string_list(values: list[str]) -> list[str]:
    seen: list[str] = []
    for raw in values:
        item = raw.strip()
        if item and item not in seen:
            seen.append(item)
    return seen


def _validate_tutor_avatar_url(value: str | None) -> str | None:
    if value is None:
        return None
    trimmed = value.strip()
    if trimmed == "":
        return ""
    parsed = urlsplit(trimmed)
    if parsed.scheme == "https" and parsed.netloc:
        return trimmed
    if parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1"):
        return trimmed
    raise ValueError("Đường dẫn ảnh thẻ gia sư không hợp lệ.")


def _validate_formats_and_areas(
    teaching_formats: list[TeachingFormat],
    teaching_areas: list[str],
) -> tuple[list[TeachingFormat], list[str]]:
    formats: list[TeachingFormat] = []
    for fmt in teaching_formats:
        if fmt not in formats:
            formats.append(fmt)
    if not formats:
        raise ValueError("Vui lòng chọn ít nhất một hình thức giảng dạy.")

    areas = _clean_string_list(teaching_areas)
    if "in_person" in formats:
        if not areas:
            raise ValueError("Vui lòng chọn ít nhất một khu vực khi giảng dạy trực tiếp.")
        return formats, areas

    # Online-only profiles always clear effective teaching_areas (draft stays in draft_teaching_areas)
    return formats, []


class StagedCredentialInput(BaseModel):
    model_config = ConfigDict(extra="ignore")

    category: CredentialCategory
    target_subjects: list[str] = Field(default_factory=list)
    file_name: Annotated[str, Field(min_length=1, max_length=255)]
    mime_type: MimeType
    file_size_bytes: Annotated[int, Field(ge=1, le=MAX_CREDENTIAL_SIZE_BYTES)]
    checksum_sha256: str | None = None
    storage_provider: Literal["supabase", "cloudflare_r2"] = "supabase"
    storage_bucket: str = "tutor-credentials"
    storage_path: Annotated[str, Field(min_length=3, max_length=1024)]
    upload_operation_id: UUID | None = None

    @field_validator("target_subjects")
    @classmethod
    def clean_target_subjects(cls, value: list[str]) -> list[str]:
        return _clean_string_list(value)

    @field_validator("storage_path")
    @classmethod
    def validate_storage_path(cls, value: str) -> str:
        cleaned = value.strip()
        if cleaned.lower().startswith(("http://", "https://")) or ".." in cleaned:
            raise ValueError("Đường dẫn tệp minh chứng không hợp lệ.")
        return cleaned


class CredentialMetadata(StagedCredentialInput):
    id: UUID
    is_active: bool = True
    created_at: datetime


class SignedUrlResponse(BaseModel):
    signed_url: str
    expires_in_seconds: int
    file_name: str
    mime_type: str


class DeactivateCredentialResponse(BaseModel):
    credential_id: UUID
    is_active: bool


class SubmitApplicationRequest(BaseModel):
    client_submission_id: UUID
    declared_full_name: Annotated[str, Field(min_length=2, max_length=120)]
    application_phone: Annotated[str, Field(min_length=8, max_length=32)]
    application_email: Annotated[str, Field(min_length=5, max_length=254)]
    gender: GenderOption | None = None
    tutor_avatar_url: Annotated[str | None, Field(max_length=2048)] = None
    applicant_group: ApplicantGroup
    institution: Annotated[str, Field(min_length=2, max_length=200)]
    academic_details: Annotated[str, Field(min_length=2, max_length=1500)]
    proposed_subjects: list[str] = Field(min_length=1)
    proposed_grade_levels: list[GradeLevel] = Field(min_length=1)
    teaching_formats: list[TeachingFormat] = Field(min_length=1)
    teaching_areas: list[str] = Field(default_factory=list)
    bio: Annotated[str, Field(min_length=10, max_length=3000)]
    teaching_methods: Annotated[str, Field(min_length=10, max_length=3000)]
    strengths: Annotated[str, Field(max_length=2000)] = ""
    has_experience: bool = False
    experience_workplace: Annotated[str | None, Field(max_length=200)] = None
    experience_period: Annotated[str | None, Field(max_length=120)] = None
    experience_summary: Annotated[str | None, Field(max_length=2000)] = None
    credentials: list[StagedCredentialInput] = Field(min_length=3, max_length=MAX_CREDENTIALS_PER_SUBMISSION)

    @field_validator("declared_full_name", "application_phone", "application_email", "institution", "academic_details", "bio", "teaching_methods")
    @classmethod
    def strip_required_strings(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Trường thông tin này không được để trống.")
        return cleaned

    @field_validator("application_email")
    @classmethod
    def validate_email_shape(cls, value: str) -> str:
        if "@" not in value or "." not in value.split("@")[-1]:
            raise ValueError("Email liên hệ không đúng định dạng.")
        return value

    @field_validator("tutor_avatar_url")
    @classmethod
    def validate_tutor_avatar_url(cls, value: str | None) -> str | None:
        return _validate_tutor_avatar_url(value)

    @field_validator("strengths")
    @classmethod
    def strip_strengths(cls, value: str) -> str:
        return value.strip()

    @field_validator("proposed_subjects")
    @classmethod
    def validate_subjects(cls, value: list[str]) -> list[str]:
        cleaned = _clean_string_list(value)
        if not cleaned:
            raise ValueError("Vui lòng chọn ít nhất một môn giảng dạy.")
        return cleaned

    @field_validator("proposed_grade_levels")
    @classmethod
    def deduplicate_grades(cls, value: list[GradeLevel]) -> list[GradeLevel]:
        seen: list[GradeLevel] = []
        for g in value:
            if g not in seen:
                seen.append(g)
        if not seen:
            raise ValueError("Vui lòng chọn ít nhất một khối lớp.")
        return seen

    @model_validator(mode="after")
    def validate_cross_fields(self) -> "SubmitApplicationRequest":
        self.teaching_formats, self.teaching_areas = _validate_formats_and_areas(
            self.teaching_formats, self.teaching_areas
        )
        if self.applicant_group == "professional" and self.has_experience:
            if not (self.experience_workplace or "").strip():
                raise ValueError("Vui lòng nhập nơi giảng dạy khi kê khai kinh nghiệm.")
            if not (self.experience_period or "").strip():
                raise ValueError("Vui lòng nhập thời gian giảng dạy khi kê khai kinh nghiệm.")
        if not self.has_experience:
            self.experience_workplace = None
            self.experience_period = None
            self.experience_summary = None
        return self


class SubmitApplicationResponse(BaseModel):
    application_id: UUID
    application_code: str
    status: ReviewStatus
    review_version: int


class ApplicationRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: UUID
    application_code: str
    account_id: UUID
    client_submission_id: UUID | None = None
    declared_full_name: str
    application_phone: str
    application_email: str
    gender: GenderOption | None = None
    tutor_avatar_url: str | None = None
    applicant_group: ApplicantGroup
    institution: str
    academic_details: str
    proposed_subjects: list[str]
    proposed_grade_levels: list[GradeLevel]
    teaching_formats: list[TeachingFormat]
    teaching_areas: list[str]
    bio: str
    teaching_methods: str
    strengths: str = ""
    has_experience: bool = False
    experience_workplace: str | None = None
    experience_period: str | None = None
    experience_summary: str | None = None
    status: ReviewStatus
    review_version: int
    decision_operation_id: UUID | None = None
    reviewer_id: UUID | None = None
    reviewed_at: datetime | None = None
    rejection_feedback: str | None = None
    created_at: datetime
    updated_at: datetime
    credentials: list[CredentialMetadata] = Field(default_factory=list)


class ExperienceItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    workplace: Annotated[str, Field(min_length=1, max_length=200)]
    period: Annotated[str, Field(min_length=1, max_length=120)]
    summary: Annotated[str, Field(max_length=500)] = ""

    @field_validator("workplace", "period")
    @classmethod
    def strip_required_item_fields(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Vui lòng nhập đầy đủ nơi giảng dạy và khoảng thời gian.")
        return cleaned

    @field_validator("summary")
    @classmethod
    def strip_summary(cls, value: str) -> str:
        return value.strip()


class ExperienceItemRecord(BaseModel):
    """Read-resilient experience milestone normalizing legacy student or pre-Migration-28 rows."""

    model_config = ConfigDict(extra="ignore")

    workplace: str = "Kinh nghiệm giảng dạy"
    period: str = "Đã kê khai"
    summary: str = ""

    @model_validator(mode="before")
    @classmethod
    def normalize_legacy_item(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return {"workplace": "Kinh nghiệm giảng dạy", "period": "Đã kê khai", "summary": ""}
        wp = str(data.get("workplace") or "").strip() or "Kinh nghiệm giảng dạy"
        per = str(data.get("period") or "").strip() or "Đã kê khai"
        sum_txt = str(data.get("summary") or "").strip()
        return {
            "workplace": wp[:200],
            "period": per[:120],
            "summary": sum_txt[:500],
        }


def sync_legacy_experience_from_items(
    items: list[ExperienceItem],
) -> tuple[bool, str | None, str | None, str | None, list[dict[str, str]]]:
    if not items:
        return False, None, None, None, []
    workplace = items[0].workplace
    period = items[0].period
    extra_lines: list[str] = []
    for it in items[1:]:
        line = f"• {it.workplace} ({it.period})"
        if it.summary:
            line = f"{line}: {it.summary}"
        extra_lines.append(line)
    parts: list[str] = []
    if items[0].summary:
        parts.append(items[0].summary)
    if extra_lines:
        parts.extend(extra_lines)
    combined = "\n".join(parts).strip()
    if len(combined) > 2000:
        combined = combined[:1997] + "..."
    return True, workplace, period, (combined or None), [it.model_dump() for it in items]


class RevisionRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: UUID
    tutor_profile_id: UUID
    account_id: UUID
    revision_kind: RevisionKind
    moderated_only: bool = False
    review_version: int
    last_operation_id: UUID | None = None
    proposed_applicant_group: ApplicantGroup | None = None
    proposed_declared_full_name: str | None = None
    proposed_gender: GenderOption | None = None
    proposed_institution: str | None = None
    proposed_academic_details: str | None = None
    proposed_subjects: list[str]
    proposed_grade_levels: list[GradeLevel]
    proposed_bio: str
    proposed_teaching_methods: str
    proposed_strengths: str = ""
    proposed_has_experience: bool = False
    proposed_experience_workplace: str | None = None
    proposed_experience_period: str | None = None
    proposed_experience_summary: str | None = None
    proposed_tutor_avatar_url: str | None = None
    status: ReviewStatus
    decision_operation_id: UUID | None = None
    reviewer_id: UUID | None = None
    reviewed_at: datetime | None = None
    rejection_feedback: str | None = None
    created_at: datetime
    updated_at: datetime
    credentials: list[CredentialMetadata] = Field(default_factory=list)


class TutorProfileRecord(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: UUID
    account_id: UUID
    tutor_code: str | None = None
    tutor_avatar_url: str | None = None
    declared_full_name: str | None = None
    verification_status: Literal["verified", "suspended"]
    current_application_id: UUID | None = None
    verified_at: datetime | None = None
    verified_by: UUID | None = None
    is_public: bool = True
    teaching_formats: list[TeachingFormat]
    teaching_areas: list[str]
    draft_teaching_areas: list[str] = Field(default_factory=list)
    last_immediate_save_op_id: UUID | None = None
    approved_applicant_group: ApplicantGroup
    approved_gender: GenderOption | None = None
    approved_institution: str
    approved_academic_details: str
    approved_subjects: list[str]
    approved_grade_levels: list[GradeLevel]
    approved_bio: str
    approved_teaching_methods: str
    approved_strengths: str = ""
    approved_has_experience: bool = False
    approved_experience_workplace: str | None = None
    approved_experience_period: str | None = None
    approved_experience_summary: str | None = None
    approved_experience_items: list[ExperienceItemRecord] = Field(default_factory=list)
    suspended_reason: str | None = None
    suspended_at: datetime | None = None
    suspended_by: UUID | None = None
    reinstated_at: datetime | None = None
    reinstated_by: UUID | None = None
    suspension_version: int = 0
    last_suspension_op_id: UUID | None = None
    created_at: datetime
    updated_at: datetime

    @model_validator(mode="after")
    def populate_legacy_experience_items(self) -> "TutorProfileRecord":
        if (
            self.approved_has_experience
            and not self.approved_experience_items
            and (
                (self.approved_experience_workplace or "").strip()
                or (self.approved_experience_period or "").strip()
                or (self.approved_experience_summary or "").strip()
            )
        ):
            self.approved_experience_items = [
                ExperienceItemRecord(
                    workplace=(self.approved_experience_workplace or "Kinh nghiệm giảng dạy").strip()
                    or "Kinh nghiệm giảng dạy",
                    period=(self.approved_experience_period or "Đã kê khai").strip() or "Đã kê khai",
                    summary=(self.approved_experience_summary or "").strip(),
                )
            ]
        return self


class TutorSuspensionState(BaseModel):
    verification_status: Literal["verified", "suspended"]
    suspended_reason: str | None = None
    suspended_at: datetime | None = None
    suspended_by_display: str | None = None
    reinstated_at: datetime | None = None
    suspension_version: int = 0


class VerificationStatusResponse(BaseModel):
    has_application: bool
    is_verified_tutor: bool
    current_verification: ApplicationRecord | None = None
    tutor_profile: TutorProfileRecord | None = None
    update_revision: RevisionRecord | None = None
    suspension: TutorSuspensionState | None = None


class OperationStatusResponse(BaseModel):
    operation_id: UUID
    state: Literal["recorded", "not_found"]
    resource_type: Literal["application", "profile", "revision", "credential", "referral"] | None = None
    resource_id: UUID | None = None
    status: str | None = None
    review_version: int | None = None
    summary: str | None = None


class ImmediateProfileChanges(BaseModel):
    is_public: bool | None = None
    teaching_formats: list[TeachingFormat] | None = None
    teaching_areas: list[str] | None = None
    draft_teaching_areas: list[str] | None = None
    gender: GenderOption | Literal[""] | None = None
    subjects: list[str] | None = None
    grade_levels: list[GradeLevel] | None = None
    bio: Annotated[str | None, Field(min_length=10, max_length=3000)] = None
    teaching_methods: Annotated[str | None, Field(min_length=10, max_length=3000)] = None
    strengths: Annotated[str | None, Field(max_length=2000)] = None
    has_experience: bool | None = None
    experience_items: Annotated[list[ExperienceItem] | None, Field(max_length=5)] = None

    @field_validator("teaching_areas", "draft_teaching_areas")
    @classmethod
    def clean_areas(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return _clean_string_list(value)

    @field_validator("subjects")
    @classmethod
    def clean_immediate_subjects(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        cleaned = _clean_string_list(value)
        if not cleaned:
            raise ValueError("Vui lòng chọn ít nhất một môn giảng dạy.")
        return cleaned

    @field_validator("grade_levels")
    @classmethod
    def clean_immediate_grades(cls, value: list[GradeLevel] | None) -> list[GradeLevel] | None:
        if value is None:
            return None
        seen: list[GradeLevel] = []
        for g in value:
            if g not in seen:
                seen.append(g)
        if not seen:
            raise ValueError("Vui lòng chọn ít nhất một khối lớp.")
        return seen

    @field_validator("bio", "teaching_methods")
    @classmethod
    def strip_immediate_required_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise ValueError("Nội dung cần ít nhất 10 ký tự.")
        return cleaned

    @field_validator("strengths")
    @classmethod
    def strip_immediate_strengths(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip()

    @model_validator(mode="after")
    def validate_experience_bundle(self) -> "ImmediateProfileChanges":
        if self.has_experience is True and self.experience_items is not None and len(self.experience_items) == 0:
            raise ValueError("Vui lòng nhập ít nhất một mốc kinh nghiệm giảng dạy.")
        return self


class ReviewedProfileChanges(BaseModel):
    revision_kind: RevisionKind = "profile_update"
    moderated_only: bool | None = None
    proposed_applicant_group: ApplicantGroup | None = None
    proposed_declared_full_name: Annotated[str | None, Field(min_length=2, max_length=120)] = None
    proposed_gender: GenderOption | None = None
    proposed_institution: Annotated[str | None, Field(min_length=2, max_length=200)] = None
    proposed_academic_details: Annotated[str | None, Field(min_length=2, max_length=1500)] = None
    proposed_subjects: list[str] | None = None
    proposed_grade_levels: list[GradeLevel] | None = None
    proposed_bio: Annotated[str | None, Field(min_length=10, max_length=3000)] = None
    proposed_teaching_methods: Annotated[str | None, Field(min_length=10, max_length=3000)] = None
    proposed_strengths: Annotated[str | None, Field(max_length=2000)] = None
    proposed_has_experience: bool | None = None
    proposed_experience_workplace: Annotated[str | None, Field(max_length=200)] = None
    proposed_experience_period: Annotated[str | None, Field(max_length=120)] = None
    proposed_experience_summary: Annotated[str | None, Field(max_length=2000)] = None
    proposed_tutor_avatar_url: Annotated[str | None, Field(max_length=2048)] = None

    @field_validator("proposed_declared_full_name", "proposed_institution", "proposed_academic_details")
    @classmethod
    def strip_reviewed_identity_strings(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Trường thông tin này cần ít nhất 2 ký tự.")
        return cleaned

    @field_validator("proposed_bio", "proposed_teaching_methods")
    @classmethod
    def strip_reviewed_prose_strings(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if len(cleaned) < 10:
            raise ValueError("Nội dung cần ít nhất 10 ký tự.")
        return cleaned

    @field_validator("proposed_strengths")
    @classmethod
    def strip_reviewed_strengths(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip()

    @field_validator("proposed_tutor_avatar_url")
    @classmethod
    def validate_proposed_tutor_avatar_url(cls, value: str | None) -> str | None:
        return _validate_tutor_avatar_url(value)

    @field_validator("proposed_subjects")
    @classmethod
    def clean_subjects(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        cleaned = _clean_string_list(value)
        if not cleaned:
            raise ValueError("Vui lòng chọn ít nhất một môn giảng dạy.")
        return cleaned

    @field_validator("proposed_grade_levels")
    @classmethod
    def clean_grades(cls, value: list[GradeLevel] | None) -> list[GradeLevel] | None:
        if value is None:
            return None
        seen: list[GradeLevel] = []
        for g in value:
            if g not in seen:
                seen.append(g)
        if not seen:
            raise ValueError("Vui lòng chọn ít nhất một khối lớp.")
        return seen


class ProfileSaveRequest(BaseModel):
    operation_id: UUID
    immediate_changes: ImmediateProfileChanges | None = None
    reviewed_changes: ReviewedProfileChanges | None = None
    new_credentials: list[StagedCredentialInput] = Field(default_factory=list, max_length=MAX_CREDENTIALS_PER_SUBMISSION)

    @model_validator(mode="after")
    def require_at_least_one_change(self) -> "ProfileSaveRequest":
        has_immediate = (
            self.immediate_changes is not None
            and (
                "gender" in self.immediate_changes.model_fields_set
                or bool(self.immediate_changes.model_dump(exclude_none=True, exclude={"gender"}))
            )
        )
        has_reviewed = (
            self.reviewed_changes is not None
            and bool(self.reviewed_changes.model_dump(exclude_none=True, exclude={"revision_kind", "moderated_only"}))
        )
        if not has_immediate and not has_reviewed and not self.new_credentials:
            raise ValueError("Chưa có thay đổi nào để lưu.")
        return self


class MyTutorProfileResponse(BaseModel):
    display_name: str
    avatar_url: str
    declared_full_name: str = ""
    application_phone: str = ""
    application_email: str = ""
    verified_credentials: list[CredentialMetadata] = Field(default_factory=list)
    profile: TutorProfileRecord
    pending_revision: RevisionRecord | None = None
    latest_rejected_revision: RevisionRecord | None = None


class ProfileSaveResponse(BaseModel):
    profile_id: UUID
    immediate_applied: bool
    revision_id: UUID | None = None
    review_version: int | None = None
    idempotent_replay: bool = False
    message: str


class SupplementCredentialsRequest(BaseModel):
    upload_operation_id: UUID
    credentials: list[StagedCredentialInput] = Field(min_length=1, max_length=MAX_CREDENTIALS_PER_SUBMISSION)


class SupplementCredentialsResponse(BaseModel):
    revision_id: UUID
    review_version: int
    added_count: int
    idempotent_replay: bool = False


class PublicTutorSummary(BaseModel):
    model_config = ConfigDict(extra="ignore")

    profile_id: UUID
    account_id: UUID
    tutor_code: str | None = None
    display_name: str
    avatar_url: str = ""
    tutor_avatar_url: str | None = None
    approved_applicant_group: ApplicantGroup
    approved_gender: GenderOption | None = None
    approved_institution: str
    approved_academic_details: str
    teaching_formats: list[TeachingFormat]
    teaching_areas: list[str]
    approved_subjects: list[str]
    approved_grade_levels: list[GradeLevel]
    approved_bio: str
    approved_teaching_methods: str
    approved_strengths: str = ""
    approved_has_experience: bool = False
    approved_experience_workplace: str | None = None
    approved_experience_period: str | None = None
    approved_experience_summary: str | None = None
    approved_experience_items: list[ExperienceItemRecord] = Field(default_factory=list)
    verified_at: datetime | None = None
    updated_at: datetime | None = None
    rating_avg: float | None = None
    rating_count: int = 0
    is_featured_tutor: bool = False
    reviews: list[dict[str, Any]] | None = None


class PublicTutorListResponse(BaseModel):
    items: list[PublicTutorSummary]
    total: int
    limit: int = 10
    offset: int = 0


class AdminApproveRequest(BaseModel):
    review_version: Annotated[int, Field(ge=1)]
    decision_operation_id: UUID


class AdminRejectRequest(BaseModel):
    review_version: Annotated[int, Field(ge=1)]
    decision_operation_id: UUID
    rejection_feedback: Annotated[str, Field(min_length=1, max_length=2000)]

    @field_validator("rejection_feedback")
    @classmethod
    def require_non_blank_feedback(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Vui lòng nhập phản hồi cho gia sư trước khi từ chối.")
        return cleaned


class AdminTutorProfileSummary(BaseModel):
    id: UUID
    account_id: UUID
    tutor_code: str | None = None
    tutor_avatar_url: str | None = None
    declared_full_name: str | None = None
    account_display_name: str = ""
    verification_status: Literal["verified", "suspended"]
    is_public: bool = False
    teaching_formats: list[TeachingFormat] = Field(default_factory=list)
    teaching_areas: list[str] = Field(default_factory=list)
    approved_applicant_group: ApplicantGroup
    approved_gender: GenderOption | None = None
    approved_institution: str
    approved_academic_details: str
    approved_subjects: list[str] = Field(default_factory=list)
    approved_grade_levels: list[GradeLevel] = Field(default_factory=list)
    approved_bio: str
    approved_teaching_methods: str
    approved_strengths: str = ""
    approved_has_experience: bool = False
    approved_experience_workplace: str | None = None
    approved_experience_period: str | None = None
    approved_experience_summary: str | None = None
    approved_experience_items: list[ExperienceItemRecord] = Field(default_factory=list)
    suspended_reason: str | None = None
    suspended_at: datetime | None = None
    suspended_by_display: str | None = None
    reinstated_at: datetime | None = None
    reinstated_by_display: str | None = None
    reinstated_note: str | None = None
    suspension_version: int = 0
    last_suspension_op_id: UUID | None = None
    latest_application_id: UUID | None = None
    has_pending_revision: bool = False


class CreateSuspensionReferralRequest(BaseModel):
    source_ticket_id: UUID
    tutor_account_id: UUID
    reason_summary: str

    @field_validator("reason_summary")
    @classmethod
    def validate_reason_summary(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 10 or len(cleaned) > 1000:
            raise ValueError("Tóm tắt lý do đề xuất tạm ngưng phải có từ 10 đến 1000 ký tự.")
        return cleaned


class AdminDismissReferralRequest(BaseModel):
    review_version: Annotated[int, Field(ge=1)]
    decision_operation_id: UUID
    note: Annotated[str | None, Field(max_length=1000)] = None

    @field_validator("note")
    @classmethod
    def clean_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class TutorSuspensionReferralItem(BaseModel):
    id: UUID
    tutor_profile_id: UUID
    account_id: UUID
    tutor_display_name: str = ""
    source_ticket_id: UUID
    reason_summary: str
    status: TutorSuspensionReferralStatus
    referred_by_display: str | None = None
    referred_at: datetime
    decided_by_display: str | None = None
    decided_at: datetime | None = None
    decision_note: str | None = None
    review_version: int
    last_decision_op_id: UUID | None = None
    deduplicated: bool | None = None


class AdminSuspensionReferralDetailResponse(BaseModel):
    referral: TutorSuspensionReferralItem
    profile: AdminTutorProfileSummary
    source_dispute_url: str


class AdminSuspendTutorRequest(BaseModel):
    reason: Annotated[str, Field(max_length=1000)]
    suspension_version: Annotated[int, Field(ge=0)]
    decision_operation_id: UUID
    referral_id: UUID | None = None

    @field_validator("reason")
    @classmethod
    def require_non_blank_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Vui lòng nhập lý do tạm ngưng hồ sơ gia sư.")
        return cleaned


class AdminReinstateTutorRequest(BaseModel):
    note: Annotated[str | None, Field(max_length=1000)] = None
    suspension_version: Annotated[int, Field(ge=0)]
    decision_operation_id: UUID

    @field_validator("note")
    @classmethod
    def clean_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class AdminSuspensionDecisionResponse(BaseModel):
    profile_id: UUID
    verification_status: Literal["verified", "suspended"]
    suspension_version: int
    decision_operation_id: UUID
    suspended_reason: str | None = None
    suspended_at: datetime | None = None
    reinstated_at: datetime | None = None
    email_dispatched: bool = False


class AdminQueueResponse(BaseModel):
    initial_applications: list[ApplicationRecord]
    profile_revisions: list[RevisionRecord]
    suspended_profiles: list[AdminTutorProfileSummary] = Field(default_factory=list)
    suspension_referrals: list[TutorSuspensionReferralItem] = Field(default_factory=list)
    initial_total: int = 0
    revision_total: int = 0
    suspended_total: int = 0
    referral_total: int = 0
    limit: int = 50
    offset: int = 0


class AdminRevisionDetailResponse(BaseModel):
    revision: RevisionRecord
    approved_profile: TutorProfileRecord
    account_display_name: str = ""
    changed_fields: list[str] = Field(default_factory=list)


class AdminDecisionResponse(BaseModel):
    resource_id: UUID
    status: ReviewStatus
    profile_id: UUID | None = None
    message: str
    email_dispatched: bool = False


class ScheduleOverlapWarning(BaseModel):
    start_time: str
    end_time: str
    conflicting_class_title: str


class ScheduleLessonEntry(BaseModel):
    entry_id: str
    engagement_id: UUID
    date: date
    start_time: str
    end_time: str
    class_title: str
    subject: str
    grade: str
    learner_display_name: str
    learning_mode: TeachingFormat
    schedule_type: str
    payment_plan: str | None = None
    commission_rate: float | None = None
    monitoring_start_date: date | None = None
    monitoring_end_date: date | None = None
    monitoring_status: MonitoringFilter
    lesson_type: Literal["trial", "official", "unknown"]
    status: Literal["recorded", "cancelled"]
    overlap_warnings: list[ScheduleOverlapWarning] = Field(default_factory=list)


class AvailabilitySlotItem(BaseModel):
    day_of_week: str
    start_time: str
    end_time: str


class UnresolvedClassItem(BaseModel):
    engagement_id: UUID
    class_title: str
    subject: str
    grade: str
    learner_display_name: str
    request_availability_slots: list[AvailabilitySlotItem] = Field(default_factory=list)


class ScheduleSlotSegment(BaseModel):
    start_time: str
    end_time: str
    kind: Literal["free", "conflict"]
    conflicting_classes: list[str] = Field(default_factory=list)


class AvailabilityOverlayEntry(BaseModel):
    engagement_id: UUID
    date: date
    start_time: str
    end_time: str
    segments: list[ScheduleSlotSegment] = Field(default_factory=list)


class ReportableClassItem(BaseModel):
    engagement_id: UUID
    class_title: str
    subject: str
    grade: str
    learner_display_name: str
    payment_plan: str | None = None
    commission_rate: float | None = None
    schedule_type: str
    contact_released_at: datetime


class TutorScheduleResponse(BaseModel):
    timezone: str = "Asia/Ho_Chi_Minh"
    week_start: date
    week_end: date
    monitoring_filter: MonitoringFilter
    lessons: list[ScheduleLessonEntry] = Field(default_factory=list)
    unresolved_classes: list[UnresolvedClassItem] = Field(default_factory=list)
    availability_overlays: list[AvailabilityOverlayEntry] = Field(default_factory=list)
    reportable_classes: list[ReportableClassItem] = Field(default_factory=list)
