from __future__ import annotations

import json
from datetime import date
from typing import Literal
from uuid import UUID

import httpx
from fastapi import APIRouter, File, Form, Query, Request, Response, UploadFile
from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse

from dependencies.auth import Authenticated
from schemas.tutor_profiles import (
    MAX_CREDENTIAL_SIZE_BYTES,
    AdminApproveRequest,
    AdminDecisionResponse,
    AdminDismissReferralRequest,
    AdminQueueResponse,
    AdminReinstateTutorRequest,
    AdminRejectRequest,
    AdminRevisionDetailResponse,
    AdminSuspensionDecisionResponse,
    AdminSuspensionReferralDetailResponse,
    AdminSuspendTutorRequest,
    AdminTutorProfileSummary,
    ApplicationRecord,
    CreateSuspensionReferralRequest,
    CredentialCategory,
    DeactivateCredentialResponse,
    GradeLevel,
    MonitoringFilter,
    MyTutorProfileResponse,
    OperationStatusResponse,
    ProfileSaveRequest,
    ProfileSaveResponse,
    PublicTutorListResponse,
    PublicTutorSummary,
    SignedUrlResponse,
    StagedCredentialInput,
    SubmitApplicationRequest,
    SubmitApplicationResponse,
    SupplementCredentialsRequest,
    SupplementCredentialsResponse,
    TeachingFormat,
    TutorScheduleResponse,
    TutorSuspensionReferralItem,
    VerificationStatusResponse,
    api_error,
)
from services import tutor_credentials, tutor_profiles, tutor_schedule

router = APIRouter(prefix="/api/tutors", tags=["Tutor Profiles & Schedule"])


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "private, no-store"


def _public_cache(response: Response) -> None:
    response.headers["Cache-Control"] = "public, max-age=30"


# ============================================================================
# Public Tutor Discovery (UC-10 Public) — static list route
# ============================================================================
@router.get("", response_model=PublicTutorListResponse)
async def list_public_tutors(
    request: Request,
    response: Response,
    subject: str | None = Query(default=None),
    grade_level: GradeLevel | None = Query(default=None),
    teaching_format: TeachingFormat | None = Query(default=None),
    teaching_area: str | None = Query(default=None),
    school: str | None = Query(default=None),
    gender: Literal["male", "female", "other"] | None = Query(default=None),
    q: str | None = Query(default=None),
    limit: int = Query(default=10, ge=1, le=50),
    offset: int = Query(default=0, ge=0),
) -> PublicTutorListResponse:
    _public_cache(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.list_public_tutors(
        client,
        subject=subject,
        grade_level=grade_level,
        teaching_format=teaching_format,
        teaching_area=teaching_area,
        school=school,
        gender=gender,
        q=q,
        limit=limit,
        offset=offset,
    )


# ============================================================================
# Private Credential Upload, Preview & Pending Deactivation (UC-07.1 / X2)
# ============================================================================
@router.post("/credentials/upload", response_model=StagedCredentialInput, status_code=201)
async def upload_credential(
    request: Request,
    response: Response,
    context: Authenticated,
    category: CredentialCategory = Form(...),
    upload_operation_id: UUID = Form(...),
    target_subjects: str | None = Form(default=None),
    file: UploadFile = File(...),
) -> StagedCredentialInput:
    _no_store(response)
    tutor_credentials.check_upload_rate_limit(context.user.id)
    try:
        content = await file.read(MAX_CREDENTIAL_SIZE_BYTES + 1)
    finally:
        await file.close()
    if len(content) > MAX_CREDENTIAL_SIZE_BYTES:
        raise api_error(
            413,
            "FILE_TOO_LARGE",
            "Dung lượng tệp vượt quá giới hạn tối đa 10 MB.",
            {"file": "Mỗi tệp minh chứng tối đa 10 MB."},
        )

    parsed_subjects: list[str] = []
    if target_subjects:
        try:
            raw = json.loads(target_subjects)
            if isinstance(raw, list):
                parsed_subjects = [str(item) for item in raw if str(item).strip()]
        except ValueError as exc:
            raise api_error(422, "INVALID_TARGET_SUBJECTS", "Danh sách môn học bổ sung không hợp lệ.") from exc

    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_credentials.upload_credential_file(
        client,
        context,
        category=category,
        upload_operation_id=upload_operation_id,
        content=content,
        filename=file.filename,
        declared_content_type=file.content_type,
        target_subjects=parsed_subjects,
    )


@router.post("/credentials/{credential_id}/signed-url", response_model=SignedUrlResponse)
async def get_credential_signed_url(
    credential_id: UUID,
    request: Request,
    response: Response,
    context: Authenticated,
) -> SignedUrlResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_credentials.create_signed_credential_url(client, context, credential_id)


@router.patch("/credentials/{credential_id}/deactivate", response_model=DeactivateCredentialResponse)
async def deactivate_credential(
    credential_id: UUID,
    request: Request,
    response: Response,
    context: Authenticated,
) -> DeactivateCredentialResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_credentials.deactivate_pending_credential(client, context, credential_id)


# ============================================================================
# UC-07 Onboarding, UC-08 Verification Status & Operation Reconciliation
# ============================================================================
@router.post("/applications", response_model=SubmitApplicationResponse, status_code=201)
async def submit_application(
    payload: SubmitApplicationRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> SubmitApplicationResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.submit_tutor_application(client, context, payload)


@router.get("/verification-status", response_model=VerificationStatusResponse)
async def read_verification_status(
    request: Request,
    response: Response,
    context: Authenticated,
) -> VerificationStatusResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.get_verification_status(client, context)


@router.get("/operations/{operation_id}", response_model=OperationStatusResponse)
async def read_operation_status(
    operation_id: UUID,
    request: Request,
    response: Response,
    context: Authenticated,
) -> OperationStatusResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.reconcile_operation_status(client, context, operation_id)


# ============================================================================
# UC-10 Verified Tutor Profile Management & UC-11 Read-Only Schedule
# ============================================================================
@router.get("/me/profile", response_model=MyTutorProfileResponse)
async def read_my_tutor_profile(
    request: Request,
    response: Response,
    context: Authenticated,
) -> MyTutorProfileResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.get_my_tutor_profile(client, context)


@router.post("/me/profile/save", response_model=ProfileSaveResponse)
async def save_my_tutor_profile(
    payload: ProfileSaveRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> ProfileSaveResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.save_my_tutor_profile(client, context, payload)


@router.post("/me/revisions/current/credentials", response_model=SupplementCredentialsResponse)
async def supplement_revision_credentials(
    payload: SupplementCredentialsRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> SupplementCredentialsResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.supplement_current_revision_credentials(client, context, payload)


@router.get("/me/schedule", response_model=TutorScheduleResponse)
async def read_my_tutor_schedule(
    request: Request,
    response: Response,
    context: Authenticated,
    week_start: date | None = Query(default=None),
    monitoring_filter: MonitoringFilter = Query(default="monitoring"),
    compare_engagement_id: UUID | None = Query(default=None),
) -> TutorScheduleResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_schedule.get_my_tutor_schedule(
        client,
        context,
        week_start=week_start,
        monitoring_filter=monitoring_filter,
        compare_engagement_id=compare_engagement_id,
    )


# ============================================================================
# UC-09 / UC-09.1 Administrator Verification Queue & Atomic Decisions
# ============================================================================
@router.get("/admin/queue", response_model=AdminQueueResponse)
async def read_admin_queue(
    request: Request,
    response: Response,
    context: Authenticated,
    status: str = Query(default="pending", pattern="^(pending|approved|rejected|suspended|all)$"),
    kind: str = Query(default="all", pattern="^(all|initial|revision|profile|referral)$"),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
) -> AdminQueueResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.get_admin_queue(
        client,
        context,
        status_filter=status,
        kind_filter=kind,
        limit=limit,
        offset=offset,
    )


@router.get("/admin/applications/{application_id}", response_model=ApplicationRecord)
async def read_admin_application(
    application_id: UUID,
    request: Request,
    response: Response,
    context: Authenticated,
) -> ApplicationRecord:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.get_admin_application_detail(client, context, application_id)


@router.post("/admin/applications/{application_id}/approve", response_model=AdminDecisionResponse)
async def approve_admin_application(
    application_id: UUID,
    payload: AdminApproveRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminDecisionResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.approve_application(client, context, application_id, payload, request=request)


@router.post("/admin/applications/{application_id}/reject", response_model=AdminDecisionResponse)
async def reject_admin_application(
    application_id: UUID,
    payload: AdminRejectRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminDecisionResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.reject_application(client, context, application_id, payload, request=request)


@router.get("/admin/revisions/{revision_id}", response_model=AdminRevisionDetailResponse)
async def read_admin_revision(
    revision_id: UUID,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminRevisionDetailResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.get_admin_revision_detail(client, context, revision_id)


@router.post("/admin/revisions/{revision_id}/approve", response_model=AdminDecisionResponse)
async def approve_admin_revision(
    revision_id: UUID,
    payload: AdminApproveRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminDecisionResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.approve_revision(client, context, revision_id, payload, request=request)


@router.post("/admin/revisions/{revision_id}/reject", response_model=AdminDecisionResponse)
async def reject_admin_revision(
    revision_id: UUID,
    payload: AdminRejectRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminDecisionResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.reject_revision(client, context, revision_id, payload, request=request)


# ============================================================================
# UC-09.2 & UC-22 Referral Management Routes (Static paths BEFORE /{profile_id})
# ============================================================================
@router.get("/admin/suspension-referrals", response_model=list[TutorSuspensionReferralItem])
async def read_admin_suspension_referrals(
    request: Request,
    response: Response,
    context: Authenticated,
    status: str = Query(default="all", pattern="^(pending|suspended|dismissed|all)$"),
    source_ticket_id: UUID | None = Query(default=None),
) -> list[TutorSuspensionReferralItem]:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.list_suspension_referrals(
        client,
        context,
        status_filter=status,
        source_ticket_id=source_ticket_id,
    )


@router.post("/admin/suspension-referrals", response_model=TutorSuspensionReferralItem, status_code=201)
async def create_admin_suspension_referral(
    payload: CreateSuspensionReferralRequest,
    request: Request,
    context: Authenticated,
) -> JSONResponse:
    client: httpx.AsyncClient = request.app.state.supabase
    item, status_code = await tutor_profiles.create_suspension_referral(client, context, payload)
    return JSONResponse(
        status_code=status_code,
        content=jsonable_encoder(item),
        headers={"Cache-Control": "private, no-store"},
    )


@router.get("/admin/suspension-referrals/{referral_id}", response_model=AdminSuspensionReferralDetailResponse)
async def read_admin_suspension_referral_detail(
    referral_id: UUID,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminSuspensionReferralDetailResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.get_suspension_referral_detail(client, context, referral_id)


@router.post("/admin/suspension-referrals/{referral_id}/dismiss", response_model=TutorSuspensionReferralItem)
async def dismiss_admin_suspension_referral(
    referral_id: UUID,
    payload: AdminDismissReferralRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> TutorSuspensionReferralItem:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.dismiss_suspension_referral(client, context, referral_id, payload)


@router.get("/admin/profiles/{profile_id}", response_model=AdminTutorProfileSummary)
async def read_admin_tutor_profile_detail(
    profile_id: UUID,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminTutorProfileSummary:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.get_admin_tutor_profile_detail(client, context, profile_id)


@router.post("/admin/profiles/{profile_id}/suspend", response_model=AdminSuspensionDecisionResponse)
async def suspend_admin_tutor_profile(
    profile_id: UUID,
    payload: AdminSuspendTutorRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminSuspensionDecisionResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.suspend_tutor_profile(client, context, profile_id, payload, request=request)


@router.post("/admin/profiles/{profile_id}/reinstate", response_model=AdminSuspensionDecisionResponse)
async def reinstate_admin_tutor_profile(
    profile_id: UUID,
    payload: AdminReinstateTutorRequest,
    request: Request,
    response: Response,
    context: Authenticated,
) -> AdminSuspensionDecisionResponse:
    _no_store(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.reinstate_tutor_profile(client, context, profile_id, payload, request=request)


# ============================================================================
# Public Tutor Detail (MUST remain LAST so {profile_id} never shadows static routes)
# ============================================================================
@router.get("/{profile_id}", response_model=PublicTutorSummary)
async def read_public_tutor_detail(
    profile_id: UUID,
    request: Request,
    response: Response,
) -> PublicTutorSummary:
    _public_cache(response)
    client: httpx.AsyncClient = request.app.state.supabase
    return await tutor_profiles.get_public_tutor_detail(client, profile_id)
