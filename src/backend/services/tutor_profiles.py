from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID, NAMESPACE_URL, uuid4, uuid5

import httpx
from fastapi import Request

from dependencies.auth import AuthContext
from schemas.tuition_common import normalize_area_name, normalize_subject_name
from schemas.tutor_profiles import (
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
    CredentialMetadata,
    ExperienceItemRecord,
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
    TutorSuspensionReferralItem,
    TutorSuspensionState,
    VerificationStatusResponse,
    api_error,
    sync_legacy_experience_from_items,
)
from services.notifications import enqueue_notification, resolve_confirmed_account_email
from services.reviews import normalize_masked_reviewer_name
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
            "tutor_avatar_url": (payload.tutor_avatar_url or "").strip() or None,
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
    suspension_state: TutorSuspensionState | None = None
    if tutor_profile is not None:
        suspended_by_display: str | None = None
        if tutor_profile.verification_status == "suspended" and tutor_profile.suspended_by:
            try:
                name_map = await _fetch_display_name_map(client, context, [tutor_profile.suspended_by])
                suspended_by_display = name_map.get(str(tutor_profile.suspended_by)) or "Quản trị viên TutorBridge"
            except Exception:  # noqa: BLE001
                suspended_by_display = "Quản trị viên TutorBridge"
        elif tutor_profile.verification_status == "suspended":
            suspended_by_display = "Quản trị viên TutorBridge"
        suspension_state = TutorSuspensionState(
            verification_status=tutor_profile.verification_status,
            suspended_reason=tutor_profile.suspended_reason if tutor_profile.verification_status == "suspended" else None,
            suspended_at=tutor_profile.suspended_at if tutor_profile.verification_status == "suspended" else None,
            suspended_by_display=suspended_by_display,
            reinstated_at=tutor_profile.reinstated_at,
            suspension_version=tutor_profile.suspension_version,
        )
    update_rev: RevisionRecord | None = (
        RevisionRecord.model_validate({**rev_row, "credentials": rev_creds}) if rev_row else None
    )

    return VerificationStatusResponse(
        has_application=current_app is not None,
        is_verified_tutor=bool(tutor_profile and tutor_profile.verification_status == "verified"),
        current_verification=current_app,
        tutor_profile=tutor_profile,
        update_revision=update_rev,
        suspension=suspension_state,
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
    prof_params = (
        {
            "or": f"(last_immediate_save_op_id.eq.{op_str},last_suspension_op_id.eq.{op_str})",
            "select": "id,verification_status,suspension_version,last_suspension_op_id",
            "limit": "1",
        }
        if context.user.is_admin
        else {
            "last_immediate_save_op_id": f"eq.{op_str}",
            "select": "id,verification_status",
            "limit": "1",
        }
    )
    try:
        tasks = [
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
                params=prof_params,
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
        ]
        if context.user.is_admin:
            tasks.append(
                client.get(
                    "/rest/v1/tutor_suspension_referrals",
                    headers=auth_headers(context),
                    params={
                        "last_decision_op_id": f"eq.{op_str}",
                        "select": "id,status,review_version",
                        "limit": "1",
                    },
                )
            )
        results = await asyncio.gather(*tasks)
    except httpx.RequestError as exc:
        raise api_error(
            503,
            "RECONCILIATION_UNAVAILABLE",
            "Chưa thể kiểm tra trạng thái thao tác lúc này. Vui lòng thử lại.",
        ) from exc

    app_res, rev_res, prof_res, cred_res = results[0], results[1], results[2], results[3]
    ref_res = results[4] if len(results) > 4 else None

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
        is_susp_op = row.get("last_suspension_op_id") == op_str
        return OperationStatusResponse(
            operation_id=operation_id,
            state="recorded",
            resource_type="profile",
            resource_id=row["id"],
            status=row["verification_status"],
            review_version=row.get("suspension_version") if is_susp_op else None,
            summary=(
                "Quyết định tạm ngưng / gỡ tạm ngưng hồ sơ gia sư đã được ghi nhận."
                if is_susp_op
                else "Cập nhật tức thì trên hồ sơ đã được áp dụng."
            ),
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

    if ref_res is not None and ref_res.is_success and ref_res.json():
        row = ref_res.json()[0]
        return OperationStatusResponse(
            operation_id=operation_id,
            state="recorded",
            resource_type="referral",
            resource_id=row["id"],
            status=row["status"],
            review_version=row.get("review_version"),
            summary="Quyết định xử lý đề xuất tạm ngưng đã được ghi nhận.",
        )

    checked_responses = [app_res, rev_res, prof_res, cred_res]
    if ref_res is not None:
        checked_responses.append(ref_res)
    if not all(res.is_success for res in checked_responses):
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


async def _fetch_display_name_map(
    client: httpx.AsyncClient,
    context: AuthContext,
    account_ids: list[UUID | str | None],
) -> dict[str, str]:
    ids: list[str] = []
    for raw in account_ids:
        if raw is None:
            continue
        val = str(raw).strip()
        if val and val not in ids:
            ids.append(val)
    if not ids:
        return {}

    result: dict[str, str] = {}
    if context.user.is_admin:
        try:
            prof_res = await client.get(
                "/rest/v1/profiles",
                headers=auth_headers(context),
                params={"id": f"in.({','.join(ids)})", "select": "id,display_name"},
            )
            if prof_res.is_success and isinstance(prof_res.json(), list):
                for row in prof_res.json():
                    if isinstance(row, dict) and row.get("id") and row.get("display_name"):
                        result[str(row["id"])] = str(row["display_name"])
        except httpx.RequestError:
            pass

    missing_ids = [uid for uid in ids if uid not in result]
    if missing_ids:
        try:
            res = await client.get(
                "/rest/v1/public_tutor_identities",
                headers=auth_headers(context),
                params={"id": f"in.({','.join(missing_ids)})", "select": "id,display_name"},
            )
            if res.is_success and isinstance(res.json(), list):
                for row in res.json():
                    if isinstance(row, dict) and row.get("id") and row.get("display_name"):
                        result[str(row["id"])] = str(row["display_name"])
        except httpx.RequestError:
            pass

    if str(context.user.id) in ids and str(context.user.id) not in result and context.user.display_name:
        result[str(context.user.id)] = context.user.display_name

    return result


def _format_utc7_timestamp(raw_dt: datetime | str | None) -> str:
    tz_vn = timezone(timedelta(hours=7))
    if isinstance(raw_dt, datetime):
        dt = raw_dt
    elif isinstance(raw_dt, str) and raw_dt.strip():
        try:
            dt = datetime.fromisoformat(raw_dt.replace("Z", "+00:00"))
        except ValueError:
            return ""
    else:
        dt = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(tz_vn).strftime("%d/%m/%Y %H:%M")


async def _dispatch_tutor_decision_email(
    request: Request | None,
    *,
    client: httpx.AsyncClient,
    context: AuthContext,
    account_id: UUID | str | None = None,
    lookup_table: str | None = None,
    lookup_id: UUID | None = None,
    source_event_type: str,
    source_event_id: UUID,
    template_key: str,
    body_context: dict[str, Any] | None = None,
) -> bool:
    """Resolve confirmed Auth email and enqueue non-blocking X5 notification."""
    try:
        resolved_account_id = str(account_id) if account_id else None
        if not resolved_account_id and lookup_table and lookup_id is not None:
            res = await client.get(
                f"/rest/v1/{lookup_table}",
                headers=auth_headers(context),
                params={"id": f"eq.{lookup_id}", "select": "account_id", "limit": "1"},
            )
            if res.is_success and isinstance(res.json(), list) and res.json():
                resolved_account_id = str(res.json()[0].get("account_id") or "")
        if not resolved_account_id:
            return False

        confirmed_email = await resolve_confirmed_account_email(request, resolved_account_id)

        enqueued = await enqueue_notification(
            request,
            source_event_type=source_event_type,
            source_event_id=source_event_id,
            recipient_id=resolved_account_id,
            recipient_email=confirmed_email or "",
            template_key=template_key,
            body_context=body_context,
        )
        return enqueued is not None
    except Exception as exc:  # noqa: BLE001 - email failure must never roll back Admin decisions
        logger.warning("Non-blocking tutor email dispatch skipped (%s): %s", template_key, exc)
        return False


def _build_admin_profile_summary(
    row: dict[str, Any],
    *,
    name_map: dict[str, str],
    latest_application_id: UUID | None = None,
    has_pending_revision: bool = False,
) -> AdminTutorProfileSummary:
    acc_id = str(row["account_id"])
    susp_by = str(row["suspended_by"]) if row.get("suspended_by") else None
    rein_by = str(row["reinstated_by"]) if row.get("reinstated_by") else None
    raw_items = list(row.get("approved_experience_items") or [])
    normalized_items = [ExperienceItemRecord.model_validate(item) for item in raw_items]
    if (
        bool(row.get("approved_has_experience", False))
        and not normalized_items
        and (
            (row.get("approved_experience_workplace") or "").strip()
            or (row.get("approved_experience_period") or "").strip()
            or (row.get("approved_experience_summary") or "").strip()
        )
    ):
        normalized_items = [
            ExperienceItemRecord(
                workplace=(row.get("approved_experience_workplace") or "Kinh nghiệm giảng dạy").strip()
                or "Kinh nghiệm giảng dạy",
                period=(row.get("approved_experience_period") or "Đã kê khai").strip() or "Đã kê khai",
                summary=(row.get("approved_experience_summary") or "").strip(),
            )
        ]
    return AdminTutorProfileSummary(
        id=row["id"],
        account_id=row["account_id"],
        tutor_code=row.get("tutor_code"),
        tutor_avatar_url=row.get("tutor_avatar_url"),
        declared_full_name=row.get("declared_full_name"),
        account_display_name=name_map.get(acc_id, ""),
        verification_status=row["verification_status"],
        is_public=bool(row.get("is_public", False)),
        teaching_formats=list(row.get("teaching_formats") or []),
        teaching_areas=list(row.get("teaching_areas") or []),
        approved_applicant_group=row["approved_applicant_group"],
        approved_gender=row.get("approved_gender"),
        approved_institution=row["approved_institution"],
        approved_academic_details=row["approved_academic_details"],
        approved_subjects=list(row.get("approved_subjects") or []),
        approved_grade_levels=list(row.get("approved_grade_levels") or []),
        approved_bio=row["approved_bio"],
        approved_teaching_methods=row["approved_teaching_methods"],
        approved_strengths=row.get("approved_strengths") or "",
        approved_has_experience=bool(row.get("approved_has_experience", False)),
        approved_experience_workplace=row.get("approved_experience_workplace"),
        approved_experience_period=row.get("approved_experience_period"),
        approved_experience_summary=row.get("approved_experience_summary"),
        approved_experience_items=normalized_items,
        suspended_reason=row.get("suspended_reason"),
        suspended_at=row.get("suspended_at"),
        suspended_by_display=(name_map.get(susp_by) or "Quản trị viên TutorBridge") if susp_by else None,
        reinstated_at=row.get("reinstated_at"),
        reinstated_by_display=(name_map.get(rein_by) or "Quản trị viên TutorBridge") if rein_by else None,
        reinstated_note=row.get("reinstated_note"),
        suspension_version=int(row.get("suspension_version") or 0),
        last_suspension_op_id=row.get("last_suspension_op_id"),
        latest_application_id=latest_application_id or row.get("current_application_id"),
        has_pending_revision=has_pending_revision,
    )


def _build_referral_item(
    row: dict[str, Any],
    *,
    name_map: dict[str, str],
    deduplicated: bool | None = None,
) -> TutorSuspensionReferralItem:
    acc_id = str(row["account_id"])
    ref_by = str(row["referred_by"]) if row.get("referred_by") else None
    dec_by = str(row["decided_by"]) if row.get("decided_by") else None
    raw_dedup = row.get("deduplicated") if deduplicated is None else deduplicated
    return TutorSuspensionReferralItem(
        id=row["id"],
        tutor_profile_id=row["tutor_profile_id"],
        account_id=row["account_id"],
        tutor_display_name=name_map.get(acc_id, ""),
        source_ticket_id=row["source_ticket_id"],
        reason_summary=row["reason_summary"],
        status=row["status"],
        referred_by_display=(name_map.get(ref_by) or "Quản trị viên TutorBridge") if ref_by else None,
        referred_at=row["referred_at"],
        decided_by_display=(name_map.get(dec_by) or "Quản trị viên TutorBridge") if dec_by else None,
        decided_at=row.get("decided_at"),
        decision_note=row.get("decision_note"),
        review_version=int(row.get("review_version") or 1),
        last_decision_op_id=row.get("last_decision_op_id"),
        deduplicated=raw_dedup,
    )


# ============================================================================
# UC-09 / UC-09.1 / UC-09.2: Admin Queue, Referrals & Atomic RPC Decisions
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
    suspended_profiles: list[AdminTutorProfileSummary] = []
    suspension_referrals: list[TutorSuspensionReferralItem] = []
    initial_total = 0
    revision_total = 0
    suspended_total = 0
    referral_total = 0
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

    def _profile_params() -> dict[str, str]:
        p_params: dict[str, str] = {
            "order": "suspended_at.desc.nullslast,updated_at.desc",
            "limit": str(limit),
            "offset": str(offset),
        }
        if status_filter == "suspended":
            p_params["verification_status"] = "eq.suspended"
        elif status_filter == "approved":
            p_params["verification_status"] = "eq.verified"
        return p_params

    def _referral_params() -> dict[str, str]:
        r_params: dict[str, str] = {
            "order": "referred_at.asc",
            "limit": str(limit),
            "offset": str(offset),
        }
        if status_filter in ("pending", "suspended", "dismissed"):
            r_params["status"] = f"eq.{status_filter}"
        return r_params

    try:
        if status_filter == "suspended" and kind_filter in ("all", "profile"):
            res = await client.get("/rest/v1/tutor_profiles", headers=count_headers, params=_profile_params())
            if not res.is_success:
                raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách hồ sơ đang tạm ngưng.")
            rows = res.json()
            name_map = await _fetch_display_name_map(
                client,
                context,
                [r.get("account_id") for r in rows]
                + [r.get("suspended_by") for r in rows]
                + [r.get("reinstated_by") for r in rows],
            )
            suspended_profiles = [_build_admin_profile_summary(r, name_map=name_map) for r in rows]
            suspended_total = _parse_content_range_total(res.headers, len(suspended_profiles))
        elif kind_filter == "profile":
            res = await client.get("/rest/v1/tutor_profiles", headers=count_headers, params=_profile_params())
            if not res.is_success:
                raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách hồ sơ gia sư.")
            rows = res.json()
            name_map = await _fetch_display_name_map(
                client,
                context,
                [r.get("account_id") for r in rows]
                + [r.get("suspended_by") for r in rows]
                + [r.get("reinstated_by") for r in rows],
            )
            suspended_profiles = [_build_admin_profile_summary(r, name_map=name_map) for r in rows]
            suspended_total = _parse_content_range_total(res.headers, len(suspended_profiles))
        elif kind_filter == "referral":
            res = await client.get(
                "/rest/v1/tutor_suspension_referrals", headers=count_headers, params=_referral_params()
            )
            if not res.is_success:
                raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách hồ sơ đề xuất tạm ngưng.")
            rows = res.json()
            name_map = await _fetch_display_name_map(
                client,
                context,
                [r.get("account_id") for r in rows]
                + [r.get("referred_by") for r in rows]
                + [r.get("decided_by") for r in rows],
            )
            suspension_referrals = [_build_referral_item(r, name_map=name_map) for r in rows]
            referral_total = _parse_content_range_total(res.headers, len(suspension_referrals))
        elif kind_filter == "all":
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
        suspended_profiles=suspended_profiles,
        suspension_referrals=suspension_referrals,
        initial_total=initial_total,
        revision_total=revision_total,
        suspended_total=suspended_total,
        referral_total=referral_total,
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

        prof_res, name_map, creds = await asyncio.gather(
            client.get(
                "/rest/v1/tutor_profiles",
                headers=auth_headers(context),
                params={"id": f"eq.{rev_row['tutor_profile_id']}", "limit": "1"},
            ),
            _fetch_display_name_map(client, context, [rev_row.get("account_id")]),
            _fetch_credentials_for_parent(client, context, revision_id=revision_id, active_only=True),
        )
        if not prof_res.is_success or not prof_res.json():
            raise api_error(404, "PROFILE_NOT_FOUND", "Không tìm thấy hồ sơ gia sư gốc.")
        prof = TutorProfileRecord.model_validate(prof_res.json()[0])

        acc_display_name = name_map.get(str(rev_row.get("account_id") or ""), "")
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải chi tiết bản cập nhật.") from exc

    rev = RevisionRecord.model_validate({**rev_row, "credentials": creds})

    changed: list[str] = []
    baseline_declared_name = (prof.declared_full_name or acc_display_name or "").strip()
    if (rev.proposed_tutor_avatar_url or None) != (prof.tutor_avatar_url or None):
        changed.append("tutor_avatar_url")
    if rev.proposed_declared_full_name and rev.proposed_declared_full_name.strip() != baseline_declared_name:
        changed.append("declared_full_name")
    if rev.proposed_applicant_group and rev.proposed_applicant_group != prof.approved_applicant_group:
        changed.append("applicant_group")
    if rev.proposed_institution and rev.proposed_institution != prof.approved_institution:
        changed.append("institution")
    if rev.proposed_academic_details and rev.proposed_academic_details != prof.approved_academic_details:
        changed.append("academic_details")
    if rev.credentials:
        changed.append("credentials")

    if not rev.moderated_only:
        if rev.proposed_gender and rev.proposed_gender != prof.approved_gender:
            changed.append("gender")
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
    if "record_not_found" in msg or "not found" in msg:
        raise api_error(404, "RECORD_NOT_FOUND", "Không tìm thấy hồ sơ cần xử lý.")
    if "tutor_suspended" in msg:
        raise api_error(
            409,
            "TUTOR_SUSPENDED",
            "Không thể phê duyệt bản cập nhật khi hồ sơ gia sư đang bị tạm ngưng.",
        )
    if "already_suspended" in msg:
        raise api_error(
            409,
            "ALREADY_SUSPENDED",
            "Hồ sơ gia sư này hiện đã ở trạng thái tạm ngưng.",
        )
    if "not_suspended" in msg:
        raise api_error(
            409,
            "NOT_SUSPENDED",
            "Hồ sơ gia sư hiện không ở trạng thái tạm ngưng.",
        )
    if "referral_already_decided" in msg:
        raise api_error(
            409,
            "REFERRAL_ALREADY_DECIDED",
            "Đề xuất tạm ngưng từ phiếu tranh chấp này đã được xử lý trước đó.",
        )
    if "stale_state" in msg or "suspension version conflict" in msg:
        raise api_error(
            409,
            "STALE_STATE",
            "Hồ sơ vừa được cập nhật lên phiên bản mới hơn. Vui lòng tải lại trước khi quyết định.",
        )
    if "review_version conflict" in msg:
        raise api_error(
            409,
            "REVIEW_VERSION_CONFLICT",
            "Hồ sơ vừa được cập nhật lên phiên bản mới hơn. Vui lòng tải lại trước khi quyết định.",
        )
    if "already_decided" in msg or "only pending" in msg:
        raise api_error(
            409,
            "ALREADY_DECIDED",
            "Hồ sơ này đã được một quản trị viên khác xử lý trước đó.",
        )
    if "suspension_reason_required" in msg:
        raise api_error(
            422,
            "SUSPENSION_REASON_REQUIRED",
            "Vui lòng nhập lý do tạm ngưng hồ sơ gia sư.",
            {"reason": "Lý do tạm ngưng không được để trống."},
        )
    if "reason_summary_invalid" in msg:
        raise api_error(
            422,
            "REASON_SUMMARY_INVALID",
            "Tóm tắt lý do đề xuất tạm ngưng phải có từ 10 đến 1000 ký tự.",
            {"reason_summary": "Tóm tắt lý do phải từ 10 đến 1000 ký tự."},
        )
    if "invalid_referral_target" in msg:
        raise api_error(
            422,
            "INVALID_REFERRAL_TARGET",
            "Hồ sơ đề xuất tạm ngưng không khớp với gia sư đang xử lý.",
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
    request: Request | None = None,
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
    email_sent = await _dispatch_tutor_decision_email(
        request,
        client=client,
        context=context,
        lookup_table="tutor_applications",
        lookup_id=application_id,
        source_event_type="tutor_application",
        source_event_id=application_id,
        template_key="tutor_application_approved",
    )
    return AdminDecisionResponse(
        resource_id=application_id,
        status="approved",
        profile_id=profile_id,
        message="Đã phê duyệt hồ sơ gia sư và mở quyền giảng dạy.",
        email_dispatched=email_sent,
    )


async def reject_application(
    client: httpx.AsyncClient,
    context: AuthContext,
    application_id: UUID,
    payload: AdminRejectRequest,
    request: Request | None = None,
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

    email_sent = await _dispatch_tutor_decision_email(
        request,
        client=client,
        context=context,
        lookup_table="tutor_applications",
        lookup_id=application_id,
        source_event_type="tutor_application",
        source_event_id=application_id,
        template_key="tutor_application_rejected",
        body_context={"rejection_feedback": payload.rejection_feedback},
    )
    return AdminDecisionResponse(
        resource_id=application_id,
        status="rejected",
        message="Đã ghi nhận kết quả từ chối và phản hồi cho gia sư.",
        email_dispatched=email_sent,
    )


async def approve_revision(
    client: httpx.AsyncClient,
    context: AuthContext,
    revision_id: UUID,
    payload: AdminApproveRequest,
    request: Request | None = None,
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
    email_sent = await _dispatch_tutor_decision_email(
        request,
        client=client,
        context=context,
        lookup_table="tutor_profile_revisions",
        lookup_id=revision_id,
        source_event_type="tutor_profile_revision",
        source_event_id=revision_id,
        template_key="tutor_revision_approved",
    )
    return AdminDecisionResponse(
        resource_id=revision_id,
        status="approved",
        profile_id=profile_id,
        message="Đã phê duyệt bản cập nhật và công khai thông tin mới.",
        email_dispatched=email_sent,
    )


async def reject_revision(
    client: httpx.AsyncClient,
    context: AuthContext,
    revision_id: UUID,
    payload: AdminRejectRequest,
    request: Request | None = None,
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

    email_sent = await _dispatch_tutor_decision_email(
        request,
        client=client,
        context=context,
        lookup_table="tutor_profile_revisions",
        lookup_id=revision_id,
        source_event_type="tutor_profile_revision",
        source_event_id=revision_id,
        template_key="tutor_revision_rejected",
        body_context={"rejection_feedback": payload.rejection_feedback},
    )
    return AdminDecisionResponse(
        resource_id=revision_id,
        status="rejected",
        message="Đã từ chối bản cập nhật; hồ sơ công khai hiện tại vẫn được giữ nguyên.",
        email_dispatched=email_sent,
    )


async def list_suspension_referrals(
    client: httpx.AsyncClient,
    context: AuthContext,
    *,
    status_filter: str = "all",
    source_ticket_id: UUID | None = None,
) -> list[TutorSuspensionReferralItem]:
    require_admin(context)
    params: dict[str, str] = {"order": "referred_at.asc"}
    if status_filter != "all":
        params["status"] = f"eq.{status_filter}"
    if source_ticket_id is not None:
        params["source_ticket_id"] = f"eq.{source_ticket_id}"
    try:
        res = await client.get(
            "/rest/v1/tutor_suspension_referrals",
            headers=auth_headers(context),
            params=params,
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách hồ sơ đề xuất tạm ngưng.") from exc

    if not res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách hồ sơ đề xuất tạm ngưng.")

    rows = res.json()
    name_map = await _fetch_display_name_map(
        client,
        context,
        [r.get("account_id") for r in rows]
        + [r.get("referred_by") for r in rows]
        + [r.get("decided_by") for r in rows],
    )
    return [_build_referral_item(r, name_map=name_map) for r in rows]


async def create_suspension_referral(
    client: httpx.AsyncClient,
    context: AuthContext,
    payload: CreateSuspensionReferralRequest,
) -> tuple[TutorSuspensionReferralItem, int]:
    require_admin(context)
    try:
        res = await client.post(
            "/rest/v1/rpc/create_tutor_suspension_referral",
            headers=auth_headers(context),
            json={
                "p_source_ticket_id": str(payload.source_ticket_id),
                "p_tutor_account_id": str(payload.tutor_account_id),
                "p_reason_summary": payload.reason_summary,
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa thể chuyển hồ sơ đề xuất tạm ngưng.") from exc

    if not res.is_success:
        _map_admin_rpc_error(res)

    row = res.json()
    dedup = bool(row.get("deduplicated", False))
    name_map = await _fetch_display_name_map(
        client,
        context,
        [row.get("account_id"), row.get("referred_by"), row.get("decided_by")],
    )
    item = _build_referral_item(row, name_map=name_map, deduplicated=dedup)
    return item, (200 if dedup else 201)


async def get_admin_tutor_profile_detail(
    client: httpx.AsyncClient,
    context: AuthContext,
    profile_id: UUID,
) -> AdminTutorProfileSummary:
    require_admin(context)
    try:
        prof_res, rev_res = await asyncio.gather(
            client.get(
                "/rest/v1/tutor_profiles",
                headers=auth_headers(context),
                params={"id": f"eq.{profile_id}", "limit": "1"},
            ),
            client.get(
                "/rest/v1/tutor_profile_revisions",
                headers=auth_headers(context),
                params={
                    "tutor_profile_id": f"eq.{profile_id}",
                    "status": "eq.pending",
                    "select": "id",
                    "limit": "1",
                },
            ),
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải chi tiết hồ sơ gia sư.") from exc

    if not prof_res.is_success or not prof_res.json():
        raise api_error(404, "RECORD_NOT_FOUND", "Không tìm thấy hồ sơ gia sư cần xem.")

    row = prof_res.json()[0]
    has_pending = bool(rev_res.is_success and rev_res.json())
    name_map = await _fetch_display_name_map(
        client,
        context,
        [row.get("account_id"), row.get("suspended_by"), row.get("reinstated_by")],
    )
    return _build_admin_profile_summary(
        row,
        name_map=name_map,
        has_pending_revision=has_pending,
    )


async def get_suspension_referral_detail(
    client: httpx.AsyncClient,
    context: AuthContext,
    referral_id: UUID,
) -> AdminSuspensionReferralDetailResponse:
    require_admin(context)
    try:
        ref_res = await client.get(
            "/rest/v1/tutor_suspension_referrals",
            headers=auth_headers(context),
            params={"id": f"eq.{referral_id}", "limit": "1"},
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải chi tiết đề xuất tạm ngưng.") from exc

    if not ref_res.is_success or not ref_res.json():
        raise api_error(404, "RECORD_NOT_FOUND", "Không tìm thấy hồ sơ đề xuất tạm ngưng.")

    ref_row = ref_res.json()[0]
    profile_summary = await get_admin_tutor_profile_detail(
        client,
        context,
        UUID(str(ref_row["tutor_profile_id"])),
    )
    name_map = await _fetch_display_name_map(
        client,
        context,
        [ref_row.get("account_id"), ref_row.get("referred_by"), ref_row.get("decided_by")],
    )
    referral_item = _build_referral_item(ref_row, name_map=name_map)
    return AdminSuspensionReferralDetailResponse(
        referral=referral_item,
        profile=profile_summary,
        source_dispute_url=f"/admin/disputes/{ref_row['source_ticket_id']}?kind=ticket",
    )


async def dismiss_suspension_referral(
    client: httpx.AsyncClient,
    context: AuthContext,
    referral_id: UUID,
    payload: AdminDismissReferralRequest,
) -> TutorSuspensionReferralItem:
    require_admin(context)
    try:
        res = await client.post(
            "/rest/v1/rpc/dismiss_tutor_suspension_referral",
            headers=auth_headers(context),
            json={
                "p_referral_id": str(referral_id),
                "p_note": payload.note,
                "p_expected_review_version": payload.review_version,
                "p_operation_id": str(payload.decision_operation_id),
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả đóng đề xuất.") from exc

    if not res.is_success:
        _map_admin_rpc_error(res)

    row = res.json()
    name_map = await _fetch_display_name_map(
        client,
        context,
        [row.get("account_id"), row.get("referred_by"), row.get("decided_by")],
    )
    return _build_referral_item(row, name_map=name_map)


async def suspend_tutor_profile(
    client: httpx.AsyncClient,
    context: AuthContext,
    profile_id: UUID,
    payload: AdminSuspendTutorRequest,
    request: Request | None = None,
) -> AdminSuspensionDecisionResponse:
    require_admin(context)
    try:
        res = await client.post(
            "/rest/v1/rpc/suspend_tutor_profile",
            headers=auth_headers(context),
            json={
                "p_profile_id": str(profile_id),
                "p_reason": payload.reason,
                "p_expected_suspension_version": payload.suspension_version,
                "p_operation_id": str(payload.decision_operation_id),
                "p_referral_id": str(payload.referral_id) if payload.referral_id else None,
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả tạm ngưng.") from exc

    if not res.is_success:
        _map_admin_rpc_error(res)

    row = res.json()
    susp_version = int(row.get("suspension_version") or 1)
    event_uuid = uuid5(NAMESPACE_URL, f"tutor_profile:{profile_id}:suspended:{susp_version}")
    email_sent = await _dispatch_tutor_decision_email(
        request,
        client=client,
        context=context,
        account_id=row.get("account_id"),
        lookup_table="tutor_profiles",
        lookup_id=profile_id,
        source_event_type="tutor_profile",
        source_event_id=event_uuid,
        template_key="tutor_profile_suspended",
        body_context={
            "suspended_reason": row.get("suspended_reason") or payload.reason,
            "action_time_label": _format_utc7_timestamp(row.get("suspended_at")),
        },
    )
    return AdminSuspensionDecisionResponse(
        profile_id=row["profile_id"],
        verification_status=row["verification_status"],
        suspension_version=susp_version,
        decision_operation_id=row["decision_operation_id"],
        suspended_reason=row.get("suspended_reason"),
        suspended_at=row.get("suspended_at"),
        reinstated_at=row.get("reinstated_at"),
        email_dispatched=email_sent,
    )


async def reinstate_tutor_profile(
    client: httpx.AsyncClient,
    context: AuthContext,
    profile_id: UUID,
    payload: AdminReinstateTutorRequest,
    request: Request | None = None,
) -> AdminSuspensionDecisionResponse:
    require_admin(context)
    try:
        res = await client.post(
            "/rest/v1/rpc/reinstate_tutor_profile",
            headers=auth_headers(context),
            json={
                "p_profile_id": str(profile_id),
                "p_note": payload.note,
                "p_expected_suspension_version": payload.suspension_version,
                "p_operation_id": str(payload.decision_operation_id),
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa xác định được kết quả gỡ tạm ngưng.") from exc

    if not res.is_success:
        _map_admin_rpc_error(res)

    row = res.json()
    susp_version = int(row.get("suspension_version") or 1)
    event_uuid = uuid5(NAMESPACE_URL, f"tutor_profile:{profile_id}:reinstated:{susp_version}")
    # Strictly omit internal payload.note from tutor_profile_reinstated notification
    email_sent = await _dispatch_tutor_decision_email(
        request,
        client=client,
        context=context,
        account_id=row.get("account_id"),
        lookup_table="tutor_profiles",
        lookup_id=profile_id,
        source_event_type="tutor_profile",
        source_event_id=event_uuid,
        template_key="tutor_profile_reinstated",
        body_context={
            "action_time_label": _format_utc7_timestamp(row.get("reinstated_at")),
        },
    )
    return AdminSuspensionDecisionResponse(
        profile_id=row["profile_id"],
        verification_status=row["verification_status"],
        suspension_version=susp_version,
        decision_operation_id=row["decision_operation_id"],
        suspended_reason=row.get("suspended_reason"),
        suspended_at=row.get("suspended_at"),
        reinstated_at=row.get("reinstated_at"),
        email_dispatched=email_sent,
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
        "order": "is_featured_tutor.desc,rating_avg.desc.nullslast,rating_count.desc,verified_at.desc.nullslast",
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
                f"(display_name.ilike.*{clean_q}*,approved_institution.ilike.*{clean_q}*,approved_bio.ilike.*{clean_q}*,tutor_code.ilike.*{clean_q}*)"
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
    tutor_row = dict(rows[0])
    reviews_list: list[dict[str, Any]] = []
    try:
        rev_res = await client.get(
            "/rest/v1/public_tutor_reviews",
            params={
                "tutor_profile_id": f"eq.{profile_id}",
                "select": "id,reviewer_masked_name,stars,comment,created_at,updated_at,is_edited",
                "order": "created_at.desc",
            },
        )
        if rev_res.is_success and isinstance(rev_res.json(), list):
            reviews_list = [
                {
                    **row,
                    "reviewer_masked_name": normalize_masked_reviewer_name(row.get("reviewer_masked_name")),
                }
                if isinstance(row, dict)
                else row
                for row in rev_res.json()
            ]
    except httpx.RequestError:
        reviews_list = []
    tutor_row["reviews"] = reviews_list
    return PublicTutorSummary.model_validate(tutor_row)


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

        app_params = (
            {
                "id": f"eq.{profile.current_application_id}",
                "select": "id,declared_full_name,application_phone,application_email,status",
                "limit": "1",
            }
            if profile.current_application_id
            else {
                "account_id": f"eq.{context.user.id}",
                "status": "eq.approved",
                "order": "created_at.desc",
                "select": "id,declared_full_name,application_phone,application_email,status",
                "limit": "1",
            }
        )

        rev_res, app_res, cred_res = await asyncio.gather(
            client.get(
                "/rest/v1/tutor_profile_revisions",
                headers=auth_headers(context),
                params={
                    "tutor_profile_id": f"eq.{profile.id}",
                    "order": "created_at.desc",
                },
            ),
            client.get(
                "/rest/v1/tutor_applications",
                headers=auth_headers(context),
                params=app_params,
            ),
            client.get(
                "/rest/v1/tutor_credentials",
                headers=auth_headers(context),
                params={
                    "account_id": f"eq.{context.user.id}",
                    "is_active": "eq.true",
                    "order": "created_at.asc",
                    "select": "id,application_id,revision_id,category,target_subjects,file_name,mime_type,file_size_bytes,checksum_sha256,storage_provider,storage_bucket,storage_path,upload_operation_id,is_active,created_at",
                },
            ),
        )
        if not rev_res.is_success:
            raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải trạng thái bản cập nhật.")
        if not app_res.is_success:
            raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải thông tin đơn đăng ký gốc.")
        if not cred_res.is_success:
            raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải danh sách minh chứng gia sư.")
        rev_rows = rev_res.json()
        app_rows = app_res.json() if isinstance(app_res.json(), list) else []
        cred_rows = cred_res.json() if isinstance(cred_res.json(), list) else []
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể tải hồ sơ gia sư.") from exc

    if (
        profile.approved_has_experience
        and not profile.approved_experience_items
        and (
            (profile.approved_experience_workplace or "").strip()
            or (profile.approved_experience_period or "").strip()
            or (profile.approved_experience_summary or "").strip()
        )
    ):
        profile.approved_experience_items = [
            ExperienceItemRecord(
                workplace=(profile.approved_experience_workplace or "Kinh nghiệm giảng dạy").strip() or "Kinh nghiệm giảng dạy",
                period=(profile.approved_experience_period or "Đã kê khai").strip() or "Đã kê khai",
                summary=(profile.approved_experience_summary or "").strip(),
            )
        ]

    app_row = app_rows[0] if app_rows else None
    pending_row = next((r for r in rev_rows if r.get("status") == "pending"), None)
    rejected_row = next((r for r in rev_rows if r.get("status") == "rejected"), None)
    approved_rev_rows = [r for r in rev_rows if r.get("status") == "approved"]
    approved_rev_ids = {str(r["id"]) for r in approved_rev_rows if r.get("id")}
    approved_app_id = str(app_row["id"]) if app_row and app_row.get("id") else None
    pending_id = str(pending_row["id"]) if pending_row and pending_row.get("id") else None
    rejected_id = str(rejected_row["id"]) if rejected_row and rejected_row.get("id") else None

    verified_credentials: list[CredentialMetadata] = []
    pending_creds: list[CredentialMetadata] = []
    rejected_creds: list[CredentialMetadata] = []

    for row in cred_rows:
        row_app_id = str(row.get("application_id") or "")
        row_rev_id = str(row.get("revision_id") or "")
        if pending_id and row_rev_id == pending_id:
            pending_creds.append(CredentialMetadata.model_validate(row))
        elif rejected_id and row_rev_id == rejected_id:
            rejected_creds.append(CredentialMetadata.model_validate(row))
        elif (approved_app_id and row_app_id == approved_app_id) or (row_rev_id and row_rev_id in approved_rev_ids):
            verified_credentials.append(CredentialMetadata.model_validate(row))

    latest_approved_name = next(
        (
            str(r.get("proposed_declared_full_name") or "").strip()
            for r in approved_rev_rows
            if str(r.get("proposed_declared_full_name") or "").strip()
        ),
        "",
    )
    resolved_declared_name = (
        (profile.declared_full_name or "").strip()
        or latest_approved_name
        or str((app_row or {}).get("declared_full_name") or "").strip()
        or context.user.display_name
    )
    resolved_phone = (
        str((app_row or {}).get("application_phone") or "").strip()
        or (getattr(context.user, "contact_phone", None) or "").strip()
    )
    resolved_email = (
        str((app_row or {}).get("application_email") or "").strip()
        or (context.user.email or "").strip()
    )

    pending_rev = (
        RevisionRecord.model_validate({**pending_row, "credentials": pending_creds}) if pending_row else None
    )
    rejected_rev = (
        RevisionRecord.model_validate({**rejected_row, "credentials": rejected_creds}) if rejected_row else None
    )

    return MyTutorProfileResponse(
        display_name=context.user.display_name,
        avatar_url=(profile.tutor_avatar_url or "").strip() or context.user.avatar_url,
        declared_full_name=resolved_declared_name,
        application_phone=resolved_phone,
        application_email=resolved_email,
        verified_credentials=verified_credentials,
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
    if payload.immediate_changes is not None and payload.immediate_changes.model_fields_set:
        imm = payload.immediate_changes
        fields_set = imm.model_fields_set
        immediate_dict = {}

        if any(
            getattr(imm, field) is not None
            for field in ("is_public", "teaching_formats", "teaching_areas", "draft_teaching_areas")
        ):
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
            immediate_dict.update(
                {
                    "is_public": imm.is_public if imm.is_public is not None else prof.is_public,
                    "teaching_formats": next_formats,
                    "teaching_areas": effective_areas,
                    "draft_teaching_areas": draft_areas,
                }
            )

        if "gender" in fields_set:
            immediate_dict["gender"] = imm.gender or ""
        if "subjects" in fields_set and imm.subjects is not None:
            immediate_dict["subjects"] = imm.subjects
        if "grade_levels" in fields_set and imm.grade_levels is not None:
            immediate_dict["grade_levels"] = imm.grade_levels
        if "bio" in fields_set and imm.bio is not None:
            immediate_dict["bio"] = imm.bio
        if "teaching_methods" in fields_set and imm.teaching_methods is not None:
            immediate_dict["teaching_methods"] = imm.teaching_methods
        if "strengths" in fields_set and imm.strengths is not None:
            immediate_dict["strengths"] = imm.strengths

        if "has_experience" in fields_set or "experience_items" in fields_set:
            if imm.has_experience is False:
                immediate_dict.update(
                    {
                        "has_experience": False,
                        "experience_items": [],
                        "experience_workplace": None,
                        "experience_period": None,
                        "experience_summary": None,
                    }
                )
            elif imm.experience_items is not None:
                has_exp, wp, per, sum_txt, serialized_items = sync_legacy_experience_from_items(imm.experience_items)
                if imm.has_experience is True and not has_exp:
                    raise api_error(
                        422,
                        "EXPERIENCE_DETAILS_REQUIRED",
                        "Vui lòng nhập ít nhất một mốc kinh nghiệm giảng dạy.",
                        {"experience": "Cần ít nhất một mốc kinh nghiệm khi đã đánh dấu có kinh nghiệm."},
                    )
                immediate_dict.update(
                    {
                        "has_experience": has_exp,
                        "experience_items": serialized_items,
                        "experience_workplace": wp,
                        "experience_period": per,
                        "experience_summary": sum_txt,
                    }
                )
            elif imm.has_experience is True and not prof.approved_experience_items:
                raise api_error(
                    422,
                    "EXPERIENCE_DETAILS_REQUIRED",
                    "Vui lòng nhập ít nhất một mốc kinh nghiệm giảng dạy.",
                    {"experience": "Cần ít nhất một mốc kinh nghiệm giảng dạy."},
                )

        if not immediate_dict:
            immediate_dict = None

    _LEGACY_TEACHING_KEYS = {
        "proposed_gender",
        "proposed_subjects",
        "proposed_grade_levels",
        "proposed_bio",
        "proposed_teaching_methods",
        "proposed_strengths",
        "proposed_has_experience",
        "proposed_experience_workplace",
        "proposed_experience_period",
        "proposed_experience_summary",
    }

    reviewed_dict: dict[str, Any] | None = None
    if payload.reviewed_changes is not None:
        rev_data = payload.reviewed_changes.model_dump(exclude_none=True)
        rev_data.pop("moderated_only", None)
        if set(rev_data.keys()) - {"revision_kind"}:
            has_legacy_teaching = bool(set(rev_data.keys()) & _LEGACY_TEACHING_KEYS)
            rev_data["moderated_only"] = (
                False
                if (has_legacy_teaching or (pending is not None and not pending.moderated_only))
                else True
            )
            if has_legacy_teaching:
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
        reviewed_dict = {
            "revision_kind": "credential_update",
            "moderated_only": False if (pending is not None and not pending.moderated_only) else True,
        }

    if immediate_dict is None and reviewed_dict is None and not prepared_creds:
        raise api_error(422, "EMPTY_PROFILE_SAVE", "Cần ít nhất một thay đổi hợp lệ để lưu.")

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
        if rpc_res.status_code in (400, 422) or "check" in err_text or "validation_error" in err_text:
            raise api_error(422, "VALIDATION_ERROR", "Dữ liệu hồ sơ không hợp lệ. Vui lòng kiểm tra lại.")
        raise api_error(503, "SAVE_FAILED", "Chưa thể lưu thay đổi hồ sơ. Vui lòng thử lại.")

    result = rpc_res.json()
    imm_done = bool(result.get("immediate_applied"))
    rev_id = result.get("revision_id")
    if imm_done and reviewed_dict is not None:
        msg = "Các thông tin giảng dạy, giới thiệu và kinh nghiệm đã cập nhật ngay. Thay đổi liên quan đến ảnh thẻ, CCCD, học vấn và giấy tờ đã gửi Quản trị viên xét duyệt."
    elif imm_done:
        msg = "Thông tin giảng dạy, giới thiệu và kinh nghiệm cá nhân đã được cập nhật trực tiếp lên hồ sơ."
    else:
        msg = "Các thay đổi về định danh, học vấn và giấy tờ đã được lưu vào bản chờ Quản trị viên xét duyệt."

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
