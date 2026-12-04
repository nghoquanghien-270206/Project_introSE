from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

import httpx

from dependencies.auth import AuthContext
from schemas.tuition_common import normalize_area_name, normalize_subject_name
from schemas.tutor_profiles import (
    AdminApproveRequest,
    AdminDecisionResponse,
    AdminQueueResponse,
    AdminRejectRequest,
    AdminRevisionDetailResponse,
    ApplicationRecord,
    CredentialMetadata,
    MyTutorProfileResponse,
    OperationStatusResponse,
    ProfileSaveRequest,
    ProfileSaveResponse,
    PublicTutorListResponse,
    PublicTutorSummary,
    RevisionRecord,
    StagedCredentialInput,
    SubmitApplicationRequest,
    SubmitApplicationResponse,
    SupplementCredentialsRequest,
    SupplementCredentialsResponse,
    TutorProfileRecord,
    VerificationStatusResponse,
    api_error,
)
from services.tutor_credentials import (
    auth_headers,
    copy_credential_object,
    delete_storage_objects_best_effort,
    verify_staged_credentials,
)

logger = logging.getLogger(__name__)


def _parse_content_range_total(headers: httpx.Headers, fallback: int) -> int:
    raw = headers.get("content-range") or headers.get("Content-Range") or ""
    if "/" not in raw:
        return fallback
    total_part = raw.rsplit("/", 1)[-1].strip()
    if total_part == "*":
        return fallback
    try:
        return int(total_part)
    except ValueError:
        return fallback


def require_admin(context: AuthContext) -> None:
    if not context.user.is_admin:
        raise api_error(403, "ADMIN_REQUIRED", "Bạn không có quyền truy cập trang này.")


def require_verified_tutor(context: AuthContext) -> None:
    if not context.user.is_tutor:
        raise api_error(
            403,
            "TUTOR_VERIFICATION_REQUIRED",
            "Hồ sơ gia sư cần được quản trị viên xác minh trước khi thực hiện thao tác này.",
        )


def require_tutor_mode(context: AuthContext) -> None:
    require_verified_tutor(context)
    if context.user.active_role != "tutor":
        raise api_error(
            403,
            "TUTOR_MODE_REQUIRED",
            "Vui lòng chuyển sang chế độ Gia sư để thực hiện thao tác này.",
        )


def _validate_application_credentials(
    applicant_group: str,
    has_experience: bool,
    credentials: list[StagedCredentialInput],
    owner_id: UUID,
) -> None:
    owner_prefix = f"{owner_id}/"
    active_categories: set[str] = set()
    for cred in credentials:
        if not cred.storage_path.startswith(owner_prefix):
            raise api_error(403, "CREDENTIAL_FORBIDDEN", "Tệp minh chứng không thuộc tài khoản của bạn.")
        active_categories.add(cred.category)

    field_errors: dict[str, str] = {}
    if "cccd_front" not in active_categories:
        field_errors["cccd_front"] = "Vui lòng tải lên ảnh mặt trước CCCD."
    if "cccd_back" not in active_categories:
        field_errors["cccd_back"] = "Vui lòng tải lên ảnh mặt sau CCCD."

    if applicant_group == "student":
        if not ({"student_card", "enrollment_cert"} & active_categories):
            field_errors["student_identity"] = "Vui lòng tải thẻ học sinh/sinh viên hoặc giấy xác nhận đang theo học."
        if not ({"transcript", "academic_material"} & active_categories):
            field_errors["academic_proof"] = "Vui lòng tải bảng điểm hoặc tài liệu học tập liên quan."
    elif applicant_group == "professional":
        if not ({"degree_cert", "employment_proof"} & active_categories):
            field_errors["professional_proof"] = "Vui lòng tải bằng cấp, chứng chỉ hoặc giấy xác nhận công tác."
        if has_experience and "experience_proof" not in active_categories:
            field_errors["experience_proof"] = "Vui lòng tải minh chứng kinh nghiệm giảng dạy đã kê khai."

    if field_errors:
        raise api_error(
            422,
            "MISSING_REQUIRED_CREDENTIALS",
            "Hồ sơ còn thiếu giấy tờ bắt buộc theo nhóm ứng viên đã chọn.",
            field_errors,
        )


async def _fetch_credentials_for_parent(
    client: httpx.AsyncClient,
    context: AuthContext,
    *,
    application_id: UUID | None = None,
    revision_id: UUID | None = None,
    active_only: bool = True,
) -> list[CredentialMetadata]:
    params: dict[str, str] = {
        "select": "id,category,target_subjects,file_name,mime_type,file_size_bytes,checksum_sha256,storage_provider,storage_bucket,storage_path,upload_operation_id,is_active,created_at",
        "order": "created_at.asc",
    }
    if application_id is not None:
        params["application_id"] = f"eq.{application_id}"
    elif revision_id is not None:
        params["revision_id"] = f"eq.{revision_id}"
    if active_only:
        params["is_active"] = "eq.true"

    res = await client.get("/rest/v1/tutor_credentials", headers=auth_headers(context), params=params)
    if not res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách tệp minh chứng.")
    rows = res.json()
    return [CredentialMetadata.model_validate(item) for item in rows]


def _extract_pg_error_text(res: httpx.Response) -> str:
    try:
        data = res.json()
        if isinstance(data, dict):
            return " ".join(
                str(data.get(k) or "") for k in ("message", "details", "hint", "error")
            ).lower()
    except ValueError:
        pass
    return (res.text or "").lower()


# ============================================================================
# UC-07 / UC-07.1: Submit Application
# ============================================================================
async def submit_tutor_application(
    client: httpx.AsyncClient,
    context: AuthContext,
    payload: SubmitApplicationRequest,
) -> SubmitApplicationResponse:
    _validate_application_credentials(
        payload.applicant_group,
        payload.has_experience,
        payload.credentials,
        context.user.id,
    )

    copied_paths: list[str] = []
    try:
        # Check idempotency and pending application state in parallel
        idem_res, pending_res = await asyncio.gather(
            client.get(
                "/rest/v1/tutor_applications",
                headers=auth_headers(context),
                params={
                    "account_id": f"eq.{context.user.id}",
                    "client_submission_id": f"eq.{payload.client_submission_id}",
                    "select": "id,application_code,status,review_version",
                    "limit": "1",
                },
            ),
            client.get(
                "/rest/v1/tutor_applications",
                headers=auth_headers(context),
                params={
                    "account_id": f"eq.{context.user.id}",
                    "status": "eq.pending",
                    "select": "id,application_code",
                    "limit": "1",
                },
            ),
        )
        if idem_res.is_success and idem_res.json():
            existing = idem_res.json()[0]
            return SubmitApplicationResponse(
                application_id=existing["id"],
                application_code=existing["application_code"],
                status=existing["status"],
                review_version=existing["review_version"],
            )

        if pending_res.is_success and pending_res.json():
            raise api_error(
                409,
                "ALREADY_PENDING",
                "Bạn đang có hồ sơ chờ xét duyệt. Vui lòng theo dõi tại trang Trạng thái xác minh.",
            )

        # Verify every credential actually exists in Storage and matches size, magic bytes, MIME, and checksum
        verified_creds = await verify_staged_credentials(client, context, payload.credentials)

        # Check which storage paths already exist in tutor_credentials (rejected resubmission reuse)
        existing_paths: set[str] = set()
        cred_check = await client.get(
            "/rest/v1/tutor_credentials",
            headers=auth_headers(context),
            params={
                "account_id": f"eq.{context.user.id}",
                "select": "storage_path",
            },
        )
        if cred_check.is_success:
            existing_paths = {str(r["storage_path"]) for r in cred_check.json()}

        prepared_creds: list[dict[str, Any]] = []
        for cred_dict in verified_creds:
            if cred_dict["storage_path"] in existing_paths:
                try:
                    copied_path = await copy_credential_object(
                        client,
                        context,
                        cred_dict["storage_path"],
                        cred_dict["category"],
                        payload.client_submission_id,
                    )
                except Exception:
                    await delete_storage_objects_best_effort(client, context, copied_paths)
                    raise
                copied_paths.append(copied_path)
                cred_dict["storage_path"] = copied_path
                cred_dict["upload_operation_id"] = str(payload.client_submission_id)
            prepared_creds.append(cred_dict)

        app_code = f"APP-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{str(uuid4())[:6].upper()}"
        app_payload = {
            "application_code": app_code,
            "client_submission_id": str(payload.client_submission_id),
            "declared_full_name": payload.declared_full_name,
            "application_phone": payload.application_phone,
            "application_email": payload.application_email,
            "gender": payload.gender,
            "applicant_group": payload.applicant_group,
            "institution": payload.institution,
            "academic_details": payload.academic_details,
            "proposed_subjects": payload.proposed_subjects,
            "proposed_grade_levels": payload.proposed_grade_levels,
            "teaching_formats": payload.teaching_formats,
            "teaching_areas": payload.teaching_areas,
            "bio": payload.bio,
            "teaching_methods": payload.teaching_methods,
            "strengths": payload.strengths,
            "has_experience": payload.has_experience,
            "experience_workplace": payload.experience_workplace,
            "experience_period": payload.experience_period,
            "experience_summary": payload.experience_summary,
        }

        rpc_res = await client.post(
            "/rest/v1/rpc/submit_tutor_application",
            headers=auth_headers(context),
            json={"p_payload": app_payload, "p_credentials": prepared_creds},
        )
    except httpx.RequestError as exc:
        # Do NOT delete copied_paths on uncertain network errors; the RPC may have committed.
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả gửi hồ sơ.") from exc

    if not rpc_res.is_success:
        # Clean up copied objects only when the RPC definitely failed with a client/constraint 4xx.
        if rpc_res.status_code in (400, 403, 404, 409, 422):
            await delete_storage_objects_best_effort(client, context, copied_paths)
        err_text = _extract_pg_error_text(rpc_res)
        if "one_pending_per_account" in err_text or "duplicate" in err_text:
            raise api_error(
                409,
                "ALREADY_PENDING",
                "Bạn đang có hồ sơ chờ xét duyệt. Vui lòng kiểm tra trạng thái xác minh.",
            )
        if "storage object not found" in err_text:
            raise api_error(
                422,
                "CREDENTIAL_NOT_FOUND",
                "Tệp minh chứng không tồn tại trong kho lưu trữ. Vui lòng tải lại tệp.",
            )
        if "size mismatch" in err_text or "mime_type mismatch" in err_text or "storage provider" in err_text:
            raise api_error(
                422,
                "CREDENTIAL_METADATA_MISMATCH",
                "Thông tin tệp minh chứng không khớp với dữ liệu trong kho lưu trữ.",
            )
        if rpc_res.status_code in (400, 422):
            raise api_error(422, "VALIDATION_ERROR", "Thông tin hồ sơ chưa hợp lệ. Vui lòng kiểm tra lại.")
        raise api_error(503, "SUBMISSION_FAILED", "Chưa thể lưu hồ sơ đăng ký. Vui lòng thử lại.")

    app_id = rpc_res.json()
    fetch_res = await client.get(
        "/rest/v1/tutor_applications",
        headers=auth_headers(context),
        params={
            "id": f"eq.{app_id}",
            "select": "id,application_code,status,review_version",
            "limit": "1",
        },
    )
    if fetch_res.is_success and fetch_res.json():
        row = fetch_res.json()[0]
        return SubmitApplicationResponse(
            application_id=row["id"],
            application_code=row["application_code"],
            status=row["status"],
            review_version=row["review_version"],
        )

    return SubmitApplicationResponse(
        application_id=app_id,
        application_code=app_code,
        status="pending",
        review_version=1,
    )


# ============================================================================
# UC-08: Verification Status
# ============================================================================
async def get_verification_status(
    client: httpx.AsyncClient,
    context: AuthContext,
) -> VerificationStatusResponse:
    try:
        app_res, profile_res, rev_res = await asyncio.gather(
            client.get(
                "/rest/v1/tutor_applications",
                headers=auth_headers(context),
                params={
                    "account_id": f"eq.{context.user.id}",
                    "order": "created_at.desc",
                    "limit": "1",
                },
            ),
            client.get(
                "/rest/v1/tutor_profiles",
                headers=auth_headers(context),
                params={
                    "account_id": f"eq.{context.user.id}",
                    "limit": "1",
                },
            ),
            client.get(
                "/rest/v1/tutor_profile_revisions",
                headers=auth_headers(context),
                params={
                    "account_id": f"eq.{context.user.id}",
                    "order": "created_at.desc",
                    "limit": "1",
                },
            ),
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải trạng thái xác minh. Vui lòng thử lại.") from exc

    if not (app_res.is_success and profile_res.is_success and rev_res.is_success):
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải trạng thái xác minh. Vui lòng thử lại.")

    apps = app_res.json()
    profiles = profile_res.json()
    revs = rev_res.json()

    app_row = apps[0] if apps else None
    rev_row = revs[0] if revs else None

    if app_row and rev_row:
        app_creds, rev_creds = await asyncio.gather(
            _fetch_credentials_for_parent(
                client, context, application_id=UUID(str(app_row["id"])), active_only=True
            ),
            _fetch_credentials_for_parent(
                client, context, revision_id=UUID(str(rev_row["id"])), active_only=True
            ),
        )
    elif app_row:
        app_creds = await _fetch_credentials_for_parent(
            client, context, application_id=UUID(str(app_row["id"])), active_only=True
        )
        rev_creds = []
    elif rev_row:
        app_creds = []
        rev_creds = await _fetch_credentials_for_parent(
            client, context, revision_id=UUID(str(rev_row["id"])), active_only=True
        )
    else:
        app_creds = []
        rev_creds = []

    current_app: ApplicationRecord | None = (
        ApplicationRecord.model_validate({**app_row, "credentials": app_creds}) if app_row else None
    )
    tutor_profile = TutorProfileRecord.model_validate(profiles[0]) if profiles else None
    update_rev: RevisionRecord | None = (
        RevisionRecord.model_validate({**rev_row, "credentials": rev_creds}) if rev_row else None
    )

    return VerificationStatusResponse(
        has_application=current_app is not None,
        is_verified_tutor=bool(tutor_profile and tutor_profile.verification_status == "verified"),
        current_verification=current_app,
        tutor_profile=tutor_profile,
        update_revision=update_rev,
    )


# ============================================================================
# UC-07 3c / UC-09 3d / UC-10 3c: Uncertain-Outcome Operation Reconciliation
# ============================================================================
async def reconcile_operation_status(
    client: httpx.AsyncClient,
    context: AuthContext,
    operation_id: UUID,
) -> OperationStatusResponse:
    op_str = str(operation_id)
    try:
        app_res, rev_res, prof_res, cred_res = await asyncio.gather(
            client.get(
                "/rest/v1/tutor_applications",
                headers=auth_headers(context),
                params={
                    "or": f"(client_submission_id.eq.{op_str},decision_operation_id.eq.{op_str})",
                    "select": "id,status,review_version,application_code",
                    "limit": "1",
                },
            ),
            client.get(
                "/rest/v1/tutor_profile_revisions",
                headers=auth_headers(context),
                params={
                    "or": f"(last_operation_id.eq.{op_str},decision_operation_id.eq.{op_str})",
                    "select": "id,status,review_version",
                    "limit": "1",
                },
            ),
            client.get(
                "/rest/v1/tutor_profiles",
                headers=auth_headers(context),
                params={
                    "last_immediate_save_op_id": f"eq.{op_str}",
                    "select": "id,verification_status",
                    "limit": "1",
                },
            ),
            client.get(
                "/rest/v1/tutor_credentials",
                headers=auth_headers(context),
                params={
                    "upload_operation_id": f"eq.{op_str}",
                    "select": "id,category,file_name",
                    "limit": "1",
                },
            ),
        )
    except httpx.RequestError as exc:
        raise api_error(
            503,
            "RECONCILIATION_UNAVAILABLE",
            "Chưa thể kiểm tra trạng thái thao tác lúc này. Vui lòng thử lại.",
        ) from exc

    if app_res.is_success and app_res.json():
        row = app_res.json()[0]
        return OperationStatusResponse(
            operation_id=operation_id,
            state="recorded",
            resource_type="application",
            resource_id=row["id"],
            status=row["status"],
            review_version=row["review_version"],
            summary=f"Hồ sơ {row['application_code']} đã được ghi nhận.",
        )

    if rev_res.is_success and rev_res.json():
        row = rev_res.json()[0]
        return OperationStatusResponse(
            operation_id=operation_id,
            state="recorded",
            resource_type="revision",
            resource_id=row["id"],
            status=row["status"],
            review_version=row["review_version"],
            summary="Bản cập nhật hồ sơ đã được ghi nhận.",
        )

    if prof_res.is_success and prof_res.json():
        row = prof_res.json()[0]
        return OperationStatusResponse(
            operation_id=operation_id,
            state="recorded",
            resource_type="profile",
            resource_id=row["id"],
            status=row["verification_status"],
            summary="Cập nhật tức thì trên hồ sơ đã được áp dụng.",
        )

    if cred_res.is_success and cred_res.json():
        row = cred_res.json()[0]
        return OperationStatusResponse(
            operation_id=operation_id,
            state="recorded",
            resource_type="credential",
            resource_id=row["id"],
            status="active",
            summary=f"Minh chứng {row['file_name']} đã được bổ sung.",
        )

    if not all(res.is_success for res in (app_res, rev_res, prof_res, cred_res)):
        raise api_error(
            503,
            "RECONCILIATION_UNAVAILABLE",
            "Chưa thể kiểm tra trạng thái thao tác lúc này. Vui lòng thử lại.",
        )

    return OperationStatusResponse(
        operation_id=operation_id,
        state="not_found",
        summary="Hệ thống chưa ghi nhận thao tác này. Bạn có thể thử gửi lại.",
    )


# ============================================================================
# UC-09 / UC-09.1: Admin Queue, Detail & Atomic RPC Decisions
# ============================================================================
async def get_admin_queue(
    client: httpx.AsyncClient,
    context: AuthContext,
    status_filter: str = "pending",
    kind_filter: str = "all",
    limit: int = 50,
    offset: int = 0,
) -> AdminQueueResponse:
    require_admin(context)

    initial_apps: list[ApplicationRecord] = []
    profile_revs: list[RevisionRecord] = []
    initial_total = 0
    revision_total = 0
    count_headers = auth_headers(context, {"Prefer": "count=exact"})

    def _queue_params() -> dict[str, str]:
        q_params: dict[str, str] = {
            "order": "created_at.asc",
            "limit": str(limit),
            "offset": str(offset),
        }
        if status_filter != "all":
            q_params["status"] = f"eq.{status_filter}"
        return q_params

    try:
        if kind_filter == "all":
            app_res, rev_res = await asyncio.gather(
                client.get("/rest/v1/tutor_applications", headers=count_headers, params=_queue_params()),
                client.get("/rest/v1/tutor_profile_revisions", headers=count_headers, params=_queue_params()),
            )
            if not app_res.is_success:
                raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách hồ sơ đăng ký.")
            if not rev_res.is_success:
                raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách yêu cầu cập nhật.")
            initial_apps = [ApplicationRecord.model_validate(r) for r in app_res.json()]
            profile_revs = [RevisionRecord.model_validate(r) for r in rev_res.json()]
            initial_total = _parse_content_range_total(app_res.headers, len(initial_apps))
            revision_total = _parse_content_range_total(rev_res.headers, len(profile_revs))
        elif kind_filter == "initial":
            res = await client.get("/rest/v1/tutor_applications", headers=count_headers, params=_queue_params())
            if not res.is_success:
                raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách hồ sơ đăng ký.")
            initial_apps = [ApplicationRecord.model_validate(r) for r in res.json()]
            initial_total = _parse_content_range_total(res.headers, len(initial_apps))
        elif kind_filter == "revision":
            res = await client.get("/rest/v1/tutor_profile_revisions", headers=count_headers, params=_queue_params())
            if not res.is_success:
                raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách yêu cầu cập nhật.")
            profile_revs = [RevisionRecord.model_validate(r) for r in res.json()]
            revision_total = _parse_content_range_total(res.headers, len(profile_revs))
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải hàng đợi xét duyệt.") from exc

    return AdminQueueResponse(
        initial_applications=initial_apps,
        profile_revisions=profile_revs,
        initial_total=initial_total,
        revision_total=revision_total,
        limit=limit,
        offset=offset,
    )


async def get_admin_application_detail(
    client: httpx.AsyncClient,
    context: AuthContext,
    application_id: UUID,
) -> ApplicationRecord:
    require_admin(context)
    try:
        res = await client.get(
            "/rest/v1/tutor_applications",
            headers=auth_headers(context),
            params={"id": f"eq.{application_id}", "limit": "1"},
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải chi tiết hồ sơ.") from exc

    if not res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải chi tiết hồ sơ.")
    rows = res.json()
    if not rows:
        raise api_error(404, "APPLICATION_NOT_FOUND", "Không tìm thấy hồ sơ gia sư.")

    creds = await _fetch_credentials_for_parent(client, context, application_id=application_id, active_only=True)
    return ApplicationRecord.model_validate({**rows[0], "credentials": creds})


async def get_admin_revision_detail(
    client: httpx.AsyncClient,
    context: AuthContext,
    revision_id: UUID,
) -> AdminRevisionDetailResponse:
    require_admin(context)
    try:
        rev_res = await client.get(
            "/rest/v1/tutor_profile_revisions",
            headers=auth_headers(context),
            params={"id": f"eq.{revision_id}", "limit": "1"},
        )
        if not rev_res.is_success:
            raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải chi tiết bản cập nhật.")
        rev_rows = rev_res.json()
        if not rev_rows:
            raise api_error(404, "REVISION_NOT_FOUND", "Không tìm thấy yêu cầu cập nhật.")
        rev_row = rev_rows[0]

        prof_res, name_res, creds = await asyncio.gather(
            client.get(
                "/rest/v1/tutor_profiles",
                headers=auth_headers(context),
                params={"id": f"eq.{rev_row['tutor_profile_id']}", "limit": "1"},
            ),
            client.get(
                "/rest/v1/public_tutor_identities",
                headers=auth_headers(context),
                params={"id": f"eq.{rev_row['account_id']}", "select": "display_name", "limit": "1"},
            ),
            _fetch_credentials_for_parent(client, context, revision_id=revision_id, active_only=True),
        )
        if not prof_res.is_success or not prof_res.json():
            raise api_error(404, "PROFILE_NOT_FOUND", "Không tìm thấy hồ sơ gia sư gốc.")
        prof = TutorProfileRecord.model_validate(prof_res.json()[0])

        acc_display_name = ""
        if name_res.is_success and name_res.json():
            acc_display_name = str(name_res.json()[0].get("display_name") or "")
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải chi tiết bản cập nhật.") from exc

    rev = RevisionRecord.model_validate({**rev_row, "credentials": creds})

    changed: list[str] = []
    if rev.proposed_applicant_group and rev.proposed_applicant_group != prof.approved_applicant_group:
        changed.append("applicant_group")
    if rev.proposed_institution and rev.proposed_institution != prof.approved_institution:
        changed.append("institution")
    if rev.proposed_academic_details and rev.proposed_academic_details != prof.approved_academic_details:
        changed.append("academic_details")
    if rev.proposed_subjects != prof.approved_subjects:
        changed.append("subjects")
    if rev.proposed_grade_levels != prof.approved_grade_levels:
        changed.append("grade_levels")
    if rev.proposed_bio != prof.approved_bio:
        changed.append("bio")
    if rev.proposed_teaching_methods != prof.approved_teaching_methods:
        changed.append("teaching_methods")
    if rev.proposed_strengths != prof.approved_strengths:
        changed.append("strengths")
    if (
        rev.proposed_has_experience != prof.approved_has_experience
        or rev.proposed_experience_workplace != prof.approved_experience_workplace
        or rev.proposed_experience_period != prof.approved_experience_period
        or rev.proposed_experience_summary != prof.approved_experience_summary
    ):
        changed.append("experience")

    return AdminRevisionDetailResponse(
        revision=rev,
        approved_profile=prof,
        account_display_name=acc_display_name,
        changed_fields=changed,
    )


def _map_admin_rpc_error(res: httpx.Response) -> None:
    msg = _extract_pg_error_text(res)
    if "admin privileges required" in msg:
        raise api_error(403, "ADMIN_REQUIRED", "Bạn không có quyền truy cập trang này.")
    if "not found" in msg:
        raise api_error(404, "RECORD_NOT_FOUND", "Không tìm thấy hồ sơ cần xử lý.")
    if "review_version conflict" in msg:
        raise api_error(
            409,
            "REVIEW_VERSION_CONFLICT",
            "Hồ sơ vừa được cập nhật lên phiên bản mới hơn. Vui lòng tải lại trước khi quyết định.",
        )
    if "only pending" in msg:
        raise api_error(
            409,
            "ALREADY_DECIDED",
            "Hồ sơ này đã được một quản trị viên khác xử lý trước đó.",
        )
    if "rejection feedback is required" in msg:
        raise api_error(
            422,
            "REJECTION_FEEDBACK_REQUIRED",
            "Vui lòng nhập phản hồi cho gia sư trước khi từ chối.",
            {"rejection_feedback": "Phản hồi cho gia sư không được để trống."},
        )
    raise api_error(503, "ADMIN_DECISION_FAILED", "Chưa thể ghi nhận quyết định xét duyệt. Vui lòng thử lại.")


async def approve_application(
    client: httpx.AsyncClient,
    context: AuthContext,
    application_id: UUID,
    payload: AdminApproveRequest,
) -> AdminDecisionResponse:
    require_admin(context)
    try:
        res = await client.post(
            "/rest/v1/rpc/approve_tutor_application",
            headers=auth_headers(context),
            json={
                "p_application_id": str(application_id),
                "p_review_version": payload.review_version,
                "p_decision_operation_id": str(payload.decision_operation_id),
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả phê duyệt.") from exc

    if not res.is_success:
        _map_admin_rpc_error(res)

    profile_id = res.json()
    return AdminDecisionResponse(
        resource_id=application_id,
        status="approved",
        profile_id=profile_id,
        message="Đã phê duyệt hồ sơ gia sư và mở quyền giảng dạy.",
    )


async def reject_application(
    client: httpx.AsyncClient,
    context: AuthContext,
    application_id: UUID,
    payload: AdminRejectRequest,
) -> AdminDecisionResponse:
    require_admin(context)
    try:
        res = await client.post(
            "/rest/v1/rpc/reject_tutor_application",
            headers=auth_headers(context),
            json={
                "p_application_id": str(application_id),
                "p_review_version": payload.review_version,
                "p_rejection_feedback": payload.rejection_feedback,
                "p_decision_operation_id": str(payload.decision_operation_id),
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả từ chối.") from exc

    if not res.is_success:
        _map_admin_rpc_error(res)

    return AdminDecisionResponse(
        resource_id=application_id,
        status="rejected",
        message="Đã ghi nhận kết quả từ chối và phản hồi cho gia sư.",
    )


async def approve_revision(
    client: httpx.AsyncClient,
    context: AuthContext,
    revision_id: UUID,
    payload: AdminApproveRequest,
) -> AdminDecisionResponse:
    require_admin(context)
    try:
        res = await client.post(
            "/rest/v1/rpc/approve_tutor_profile_revision",
            headers=auth_headers(context),
            json={
                "p_revision_id": str(revision_id),
                "p_review_version": payload.review_version,
                "p_decision_operation_id": str(payload.decision_operation_id),
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả phê duyệt.") from exc

    if not res.is_success:
        _map_admin_rpc_error(res)

    profile_id = res.json()
    return AdminDecisionResponse(
        resource_id=revision_id,
        status="approved",
        profile_id=profile_id,
        message="Đã phê duyệt bản cập nhật và công khai thông tin mới.",
    )


async def reject_revision(
    client: httpx.AsyncClient,
    context: AuthContext,
    revision_id: UUID,
    payload: AdminRejectRequest,
) -> AdminDecisionResponse:
    require_admin(context)
    try:
        res = await client.post(
            "/rest/v1/rpc/reject_tutor_profile_revision",
            headers=auth_headers(context),
            json={
                "p_revision_id": str(revision_id),
                "p_review_version": payload.review_version,
                "p_rejection_feedback": payload.rejection_feedback,
                "p_decision_operation_id": str(payload.decision_operation_id),
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả từ chối.") from exc

    if not res.is_success:
        _map_admin_rpc_error(res)

    return AdminDecisionResponse(
        resource_id=revision_id,
        status="rejected",
        message="Đã từ chối bản cập nhật; hồ sơ công khai hiện tại vẫn được giữ nguyên.",
    )


# ============================================================================
# UC-10: Public Discovery & Verified Tutor Mixed-Save Profile Management
# ============================================================================
_AREA_VARIANT_GROUPS: dict[str, tuple[str, ...]] = {
    "Thủ Đức": ("Thủ Đức", "TP. Thủ Đức", "TP Thủ Đức", "Thành phố Thủ Đức"),
}


def _sanitize_postgrest_text(raw: str) -> str:
    cleaned = (
        raw.strip()
        .replace("*", "")
        .replace("%", "")
        .replace("_", "")
        .replace(",", " ")
        .replace("(", " ")
        .replace(")", " ")
    )
    return " ".join(cleaned.split())


async def list_public_tutors(
    client: httpx.AsyncClient,
    *,
    subject: str | None = None,
    grade_level: str | None = None,
    teaching_format: str | None = None,
    teaching_area: str | None = None,
    school: str | None = None,
    gender: str | None = None,
    q: str | None = None,
    limit: int = 10,
    offset: int = 0,
) -> PublicTutorListResponse:
    params: dict[str, str] = {
        "order": "verified_at.desc.nullslast",
        "limit": str(limit),
        "offset": str(offset),
    }
    or_groups: list[str] = []
    if gender:
        params["approved_gender"] = f"eq.{gender}"
    if teaching_format:
        params["teaching_formats"] = f"cs.{{{teaching_format}}}"
    if grade_level:
        params["approved_grade_levels"] = f"cs.{{{grade_level}}}"
    if subject and subject.strip():
        norm_subject = normalize_subject_name(subject)
        if norm_subject:
            params["approved_subjects"] = f"cs.{{{json.dumps(norm_subject, ensure_ascii=False)}}}"
    if teaching_area and teaching_area.strip():
        norm_area = normalize_area_name(teaching_area)
        if norm_area.lower() == "online":
            if teaching_format and teaching_format != "online":
                return PublicTutorListResponse(items=[], total=0, limit=limit, offset=offset)
            params["teaching_formats"] = "cs.{online}"
        elif norm_area:
            variants = _AREA_VARIANT_GROUPS.get(norm_area)
            if variants:
                area_clauses = ",".join(
                    f"teaching_areas.cs.{{{json.dumps(variant, ensure_ascii=False)}}}"
                    for variant in variants
                )
                or_groups.append(f"({area_clauses})")
            else:
                params["teaching_areas"] = f"cs.{{{json.dumps(norm_area, ensure_ascii=False)}}}"
    if school and school.strip():
        clean_school = _sanitize_postgrest_text(school)
        if clean_school:
            params["approved_institution"] = f"ilike.*{clean_school}*"
    if q and q.strip():
        clean_q = _sanitize_postgrest_text(q)
        if clean_q:
            or_groups.append(
                f"(display_name.ilike.*{clean_q}*,approved_institution.ilike.*{clean_q}*,approved_bio.ilike.*{clean_q}*)"
            )

    if len(or_groups) == 1:
        params["or"] = or_groups[0]
    elif len(or_groups) > 1:
        nested_ors = ",".join(f"or{group}" for group in or_groups)
        params["and"] = f"({nested_ors})"

    try:
        res = await client.get(
            "/rest/v1/public_tutors",
            headers={"Prefer": "count=exact"},
            params=params,
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách gia sư lúc này.") from exc

    if not res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách gia sư lúc này.")

    items = [PublicTutorSummary.model_validate(row) for row in res.json()]
    total = _parse_content_range_total(res.headers, len(items))
    return PublicTutorListResponse(items=items, total=total, limit=limit, offset=offset)


async def get_public_tutor_detail(
    client: httpx.AsyncClient,
    profile_id: UUID,
) -> PublicTutorSummary:
    try:
        res = await client.get(
            "/rest/v1/public_tutors",
            params={"profile_id": f"eq.{profile_id}", "limit": "1"},
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải thông tin gia sư.") from exc

    if not res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải thông tin gia sư.")
    rows = res.json()
    if not rows:
        raise api_error(404, "TUTOR_NOT_FOUND", "Không tìm thấy hồ sơ gia sư công khai.")
    return PublicTutorSummary.model_validate(rows[0])


async def get_my_tutor_profile(
    client: httpx.AsyncClient,
    context: AuthContext,
) -> MyTutorProfileResponse:
    require_verified_tutor(context)
    try:
        prof_res = await client.get(
            "/rest/v1/tutor_profiles",
            headers=auth_headers(context),
            params={"account_id": f"eq.{context.user.id}", "limit": "1"},
        )
        if not prof_res.is_success:
            raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải hồ sơ gia sư.")
        prof_rows = prof_res.json()
        if not prof_rows:
            raise api_error(404, "TUTOR_PROFILE_NOT_FOUND", "Chưa tìm thấy hồ sơ gia sư đã xác minh.")
        profile = TutorProfileRecord.model_validate(prof_rows[0])

        rev_res = await client.get(
            "/rest/v1/tutor_profile_revisions",
            headers=auth_headers(context),
            params={
                "tutor_profile_id": f"eq.{profile.id}",
                "order": "created_at.desc",
                "limit": "5",
            },
        )
        if not rev_res.is_success:
            raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải trạng thái bản cập nhật.")
        rev_rows = rev_res.json()
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải hồ sơ gia sư.") from exc

    pending_row = next((r for r in rev_rows if r["status"] == "pending"), None)
    rejected_row = next((r for r in rev_rows if r["status"] == "rejected"), None)

    if pending_row and rejected_row:
        pending_creds, rejected_creds = await asyncio.gather(
            _fetch_credentials_for_parent(
                client, context, revision_id=UUID(str(pending_row["id"])), active_only=True
            ),
            _fetch_credentials_for_parent(
                client, context, revision_id=UUID(str(rejected_row["id"])), active_only=True
            ),
        )
    elif pending_row:
        pending_creds = await _fetch_credentials_for_parent(
            client, context, revision_id=UUID(str(pending_row["id"])), active_only=True
        )
        rejected_creds = []
    elif rejected_row:
        pending_creds = []
        rejected_creds = await _fetch_credentials_for_parent(
            client, context, revision_id=UUID(str(rejected_row["id"])), active_only=True
        )
    else:
        pending_creds = []
        rejected_creds = []

    pending_rev = (
        RevisionRecord.model_validate({**pending_row, "credentials": pending_creds}) if pending_row else None
    )
    rejected_rev = (
        RevisionRecord.model_validate({**rejected_row, "credentials": rejected_creds}) if rejected_row else None
    )

    return MyTutorProfileResponse(
        display_name=context.user.display_name,
        avatar_url=context.user.avatar_url,
        profile=profile,
        pending_revision=pending_rev,
        latest_rejected_revision=rejected_rev,
    )


async def save_my_tutor_profile(
    client: httpx.AsyncClient,
    context: AuthContext,
    payload: ProfileSaveRequest,
) -> ProfileSaveResponse:
    require_tutor_mode(context)

    current_state = await get_my_tutor_profile(client, context)
    prof = current_state.profile
    pending = current_state.pending_revision

    immediate_dict: dict[str, Any] | None = None
    if payload.immediate_changes is not None:
        imm = payload.immediate_changes
        next_formats = imm.teaching_formats if imm.teaching_formats is not None else prof.teaching_formats
        raw_areas = imm.teaching_areas if imm.teaching_areas is not None else prof.teaching_areas
        if "in_person" in next_formats and not raw_areas:
            raise api_error(
                422,
                "TEACHING_AREA_REQUIRED",
                "Vui lòng chọn ít nhất một khu vực khi giảng dạy trực tiếp.",
                {"teaching_areas": "Cần chọn ít nhất một khu vực dạy trực tiếp."},
            )
        effective_areas = raw_areas if "in_person" in next_formats else []
        draft_areas = (
            imm.draft_teaching_areas
            if imm.draft_teaching_areas is not None
            else (raw_areas if raw_areas else prof.draft_teaching_areas)
        )
        immediate_dict = {
            "is_public": imm.is_public if imm.is_public is not None else prof.is_public,
            "teaching_formats": next_formats,
            "teaching_areas": effective_areas,
            "draft_teaching_areas": draft_areas,
        }

    reviewed_dict: dict[str, Any] | None = None
    if payload.reviewed_changes is not None:
        rev_data = payload.reviewed_changes.model_dump(exclude_none=True)
        if set(rev_data.keys()) - {"revision_kind"}:
            eff_group = rev_data.get("proposed_applicant_group") or (
                pending.proposed_applicant_group if pending else prof.approved_applicant_group
            )
            eff_has_exp = rev_data.get(
                "proposed_has_experience",
                pending.proposed_has_experience if pending else prof.approved_has_experience,
            )
            eff_workplace = rev_data.get(
                "proposed_experience_workplace",
                pending.proposed_experience_workplace if pending else prof.approved_experience_workplace,
            )
            eff_period = rev_data.get(
                "proposed_experience_period",
                pending.proposed_experience_period if pending else prof.approved_experience_period,
            )
            if eff_group == "professional" and eff_has_exp:
                if not (eff_workplace or "").strip() or not (eff_period or "").strip():
                    raise api_error(
                        422,
                        "EXPERIENCE_DETAILS_REQUIRED",
                        "Vui lòng nhập đầy đủ nơi giảng dạy và thời gian giảng dạy.",
                        {"experience": "Cần nhập nơi giảng dạy và thời gian giảng dạy."},
                    )
            reviewed_dict = rev_data

    # Verify any newly attached credentials exist in Storage and match declared metadata
    prepared_creds = await verify_staged_credentials(client, context, payload.new_credentials)

    if prepared_creds and reviewed_dict is None:
        reviewed_dict = {"revision_kind": "credential_update"}

    try:
        rpc_res = await client.post(
            "/rest/v1/rpc/save_tutor_profile_changes",
            headers=auth_headers(context),
            json={
                "p_operation_id": str(payload.operation_id),
                "p_immediate": immediate_dict,
                "p_revision": reviewed_dict,
                "p_credentials": prepared_creds,
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả lưu hồ sơ.") from exc

    if not rpc_res.is_success:
        err_text = _extract_pg_error_text(rpc_res)
        if "storage object not found" in err_text:
            raise api_error(
                422,
                "CREDENTIAL_NOT_FOUND",
                "Tệp minh chứng không tồn tại trong kho lưu trữ. Vui lòng tải lại tệp.",
            )
        if "size mismatch" in err_text or "mime_type mismatch" in err_text or "storage provider" in err_text:
            raise api_error(
                422,
                "CREDENTIAL_METADATA_MISMATCH",
                "Thông tin tệp minh chứng không khớp với dữ liệu trong kho lưu trữ.",
            )
        if rpc_res.status_code in (400, 422) or "check" in err_text:
            raise api_error(422, "VALIDATION_ERROR", "Dữ liệu hồ sơ không hợp lệ. Vui lòng kiểm tra lại.")
        raise api_error(503, "SAVE_FAILED", "Chưa thể lưu thay đổi hồ sơ. Vui lòng thử lại.")

    result = rpc_res.json()
    imm_done = bool(result.get("immediate_applied"))
    rev_id = result.get("revision_id")
    if imm_done and reviewed_dict is not None:
        msg = "Thông tin áp dụng ngay đã được cập nhật. Các thay đổi chuyên môn đã gửi chờ xét duyệt."
    elif imm_done:
        msg = "Thông tin giảng dạy đã được cập nhật công khai."
    else:
        msg = "Thay đổi chuyên môn đã được lưu vào bản chờ xét duyệt."

    return ProfileSaveResponse(
        profile_id=result["profile_id"],
        immediate_applied=imm_done,
        revision_id=rev_id,
        review_version=result.get("review_version"),
        idempotent_replay=bool(result.get("idempotent_replay", False)),
        message=msg,
    )


async def supplement_current_revision_credentials(
    client: httpx.AsyncClient,
    context: AuthContext,
    payload: SupplementCredentialsRequest,
) -> SupplementCredentialsResponse:
    require_tutor_mode(context)

    current_state = await get_my_tutor_profile(client, context)
    if current_state.pending_revision is None:
        raise api_error(
            404,
            "NO_PENDING_REVISION",
            "Hiện không có bản cập nhật nào đang chờ duyệt để bổ sung minh chứng.",
        )

    prepared_creds = await verify_staged_credentials(client, context, payload.credentials)

    try:
        rpc_res = await client.post(
            "/rest/v1/rpc/supplement_tutor_revision_credentials",
            headers=auth_headers(context),
            json={
                "p_revision_id": str(current_state.pending_revision.id),
                "p_upload_operation_id": str(payload.upload_operation_id),
                "p_credentials": prepared_creds,
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả bổ sung minh chứng.") from exc

    if not rpc_res.is_success:
        err_text = _extract_pg_error_text(rpc_res)
        if "storage object not found" in err_text:
            raise api_error(
                422,
                "CREDENTIAL_NOT_FOUND",
                "Tệp minh chứng không tồn tại trong kho lưu trữ. Vui lòng tải lại tệp.",
            )
        if "size mismatch" in err_text or "mime_type mismatch" in err_text or "storage provider" in err_text:
            raise api_error(
                422,
                "CREDENTIAL_METADATA_MISMATCH",
                "Thông tin tệp minh chứng không khớp với dữ liệu trong kho lưu trữ.",
            )
        if rpc_res.status_code in (400, 422):
            raise api_error(422, "VALIDATION_ERROR", "Tệp minh chứng bổ sung chưa hợp lệ.")
        raise api_error(503, "SUPPLEMENT_FAILED", "Chưa thể bổ sung minh chứng cho bản chờ duyệt.")

    result = rpc_res.json()
    return SupplementCredentialsResponse(
        revision_id=result["revision_id"],
        review_version=result["review_version"],
        added_count=result["added_count"],
        idempotent_replay=bool(result.get("idempotent_replay", False)),
    )
