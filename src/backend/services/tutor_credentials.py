from __future__ import annotations

import asyncio
import hashlib
import re
import time
from collections import deque
from typing import Any
from urllib.parse import quote
from uuid import UUID, uuid4

import httpx

from dependencies.auth import AuthContext
from schemas.tutor_profiles import (
    MAX_CREDENTIAL_SIZE_BYTES,
    CredentialCategory,
    DeactivateCredentialResponse,
    MimeType,
    SignedUrlResponse,
    StagedCredentialInput,
    api_error,
)

BUCKET_NAME = "tutor-credentials"
SIGNED_URL_TTL_SECONDS = 120
UPLOAD_RATE_LIMIT_MAX_REQUESTS = 20
UPLOAD_RATE_LIMIT_WINDOW_SECONDS = 300

_SAFE_FILENAME_RE = re.compile(r"[^a-zA-Z0-9._-]+")
# In-memory sliding-window limiter per process; multi-instance deployments should use Redis/API gateway.
_upload_timestamps: dict[UUID, deque[float]] = {}


def check_upload_rate_limit(user_id: UUID) -> None:
    now = time.monotonic()
    cutoff = now - UPLOAD_RATE_LIMIT_WINDOW_SECONDS
    bucket = _upload_timestamps.setdefault(user_id, deque())
    while bucket and bucket[0] < cutoff:
        bucket.popleft()
    if len(bucket) >= UPLOAD_RATE_LIMIT_MAX_REQUESTS:
        raise api_error(
            429,
            "UPLOAD_RATE_LIMITED",
            "Bạn đã tải lên quá nhiều tệp trong thời gian ngắn. Vui lòng thử lại sau ít phút.",
        )
    bucket.append(now)


def reset_upload_rate_limits() -> None:
    _upload_timestamps.clear()


def sniff_and_validate_file(
    content: bytes,
    filename: str | None,
    declared_content_type: str | None = None,
) -> tuple[MimeType, str]:
    """Validate file size (1..10 MB) and magic bytes for PDF, PNG, or JPEG."""
    if not content:
        raise api_error(
            415,
            "EMPTY_FILE",
            "Tệp minh chứng trống hoặc không thể đọc được.",
            {"file": "Tệp không có nội dung. Vui lòng chọn tệp hợp lệ."},
        )
    if len(content) > MAX_CREDENTIAL_SIZE_BYTES:
        raise api_error(
            413,
            "FILE_TOO_LARGE",
            "Dung lượng tệp vượt quá giới hạn tối đa 10 MB.",
            {"file": "Mỗi tệp minh chứng tối đa 10 MB."},
        )

    detected_mime: MimeType | None = None
    ext = ""
    if content.startswith(b"%PDF-"):
        detected_mime = "application/pdf"
        ext = ".pdf"
    elif content.startswith(b"\x89PNG\r\n\x1a\n"):
        detected_mime = "image/png"
        ext = ".png"
    elif len(content) >= 3 and content[:3] == b"\xff\xd8\xff":
        detected_mime = "image/jpeg"
        ext = ".jpg"

    if detected_mime is None:
        raise api_error(
            415,
            "UNSUPPORTED_MEDIA_TYPE",
            "Định dạng tệp không được hỗ trợ hoặc tệp bị hỏng. Chỉ chấp nhận PDF, PNG, JPG/JPEG.",
            {"file": "Chỉ chấp nhận tệp PDF, PNG hoặc JPG/JPEG đọc được."},
        )

    if declared_content_type:
        normalized = declared_content_type.split(";")[0].strip().lower()
        if normalized in ("image/jpg",):
            normalized = "image/jpeg"
        if normalized not in ("", "application/octet-stream", detected_mime):
            raise api_error(
                415,
                "MIME_MISMATCH",
                "Nội dung tệp không khớp với định dạng khai báo.",
                {"file": "Tệp không đúng định dạng PDF, PNG hoặc JPG/JPEG."},
            )

    return detected_mime, ext


def sanitize_filename(filename: str | None, fallback_ext: str) -> str:
    raw = (filename or "").strip().split("/")[-1].split("\\")[-1]
    if not raw:
        return f"document{fallback_ext}"
    cleaned = _SAFE_FILENAME_RE.sub("_", raw)[:180]
    if "." not in cleaned:
        cleaned = f"{cleaned}{fallback_ext}"
    return cleaned


def compute_sha256(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def auth_headers(context: AuthContext, extra: dict[str, str] | None = None) -> dict[str, str]:
    headers = {"Authorization": f"Bearer {context.access_token}"}
    if extra:
        headers.update(extra)
    return headers


def _encode_object_path(storage_path: str) -> str:
    return "/".join(quote(part, safe="") for part in storage_path.split("/"))


async def upload_credential_file(
    client: httpx.AsyncClient,
    context: AuthContext,
    category: CredentialCategory,
    upload_operation_id: UUID,
    content: bytes,
    filename: str | None,
    declared_content_type: str | None,
    target_subjects: list[str] | None = None,
) -> StagedCredentialInput:
    detected_mime, ext = sniff_and_validate_file(content, filename, declared_content_type)
    clean_name = sanitize_filename(filename, ext)
    checksum = compute_sha256(content)
    storage_path = f"{context.user.id}/staging/{upload_operation_id}/{category}/{uuid4()}{ext}"

    try:
        res = await client.post(
            f"/storage/v1/object/{BUCKET_NAME}/{_encode_object_path(storage_path)}",
            headers=auth_headers(
                context,
                {
                    "Content-Type": detected_mime,
                    "x-upsert": "false",
                },
            ),
            content=content,
        )
    except httpx.RequestError as exc:
        raise api_error(
            503,
            "STORAGE_UNAVAILABLE",
            "Không thể kết nối kho lưu trữ minh chứng. Vui lòng thử lại sau.",
        ) from exc

    if res.status_code in (401, 403):
        raise api_error(403, "STORAGE_FORBIDDEN", "Bạn không có quyền tải tệp minh chứng lên mục này.")
    if res.status_code == 413:
        raise api_error(413, "FILE_TOO_LARGE", "Dung lượng tệp vượt quá giới hạn tối đa 10 MB.")
    if not res.is_success:
        raise api_error(
            503,
            "STORAGE_UPLOAD_FAILED",
            "Chưa thể lưu tệp minh chứng. Vui lòng thử lại.",
        )

    return StagedCredentialInput(
        category=category,
        target_subjects=target_subjects or [],
        file_name=clean_name,
        mime_type=detected_mime,
        file_size_bytes=len(content),
        checksum_sha256=checksum,
        storage_provider="supabase",
        storage_bucket=BUCKET_NAME,
        storage_path=storage_path,
        upload_operation_id=upload_operation_id,
    )


async def copy_credential_object(
    client: httpx.AsyncClient,
    context: AuthContext,
    source_path: str,
    category: str,
    operation_id: UUID,
) -> str:
    """Copy an existing owned credential object to a fresh unique path for rejected resubmission."""
    owner_prefix = f"{context.user.id}/"
    if not source_path.startswith(owner_prefix):
        raise api_error(403, "CREDENTIAL_FORBIDDEN", "Không có quyền sử dụng tệp minh chứng này.")

    ext = ""
    if "." in source_path.rsplit("/", 1)[-1]:
        ext = "." + source_path.rsplit(".", 1)[-1].lower()
    destination_path = f"{context.user.id}/resubmit/{operation_id}/{category}/{uuid4()}{ext}"

    try:
        res = await client.post(
            "/storage/v1/object/copy",
            headers=auth_headers(context),
            json={
                "bucketId": BUCKET_NAME,
                "sourceKey": source_path,
                "destinationKey": destination_path,
            },
        )
    except httpx.RequestError as exc:
        raise api_error(
            503,
            "STORAGE_UNAVAILABLE",
            "Không thể sao chép tệp minh chứng đã lưu. Vui lòng thử lại.",
        ) from exc

    if not res.is_success:
        raise api_error(
            503,
            "STORAGE_COPY_FAILED",
            "Chưa thể chuẩn bị lại tệp minh chứng trước đó. Vui lòng tải lại tệp.",
        )
    return destination_path


async def create_signed_credential_url(
    client: httpx.AsyncClient,
    context: AuthContext,
    credential_id: UUID,
) -> SignedUrlResponse:
    try:
        meta_res = await client.get(
            "/rest/v1/tutor_credentials",
            headers=auth_headers(context),
            params={
                "id": f"eq.{credential_id}",
                "select": "id,account_id,file_name,mime_type,storage_bucket,storage_path,is_active",
                "limit": "1",
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Không thể kiểm tra tệp minh chứng. Vui lòng thử lại.") from exc

    if meta_res.status_code in (401, 403):
        raise api_error(403, "CREDENTIAL_FORBIDDEN", "Bạn không có quyền xem tệp minh chứng này.")
    if not meta_res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Dịch vụ lưu trữ tạm thời gián đoạn.")

    rows = meta_res.json()
    if not isinstance(rows, list) or not rows:
        raise api_error(404, "CREDENTIAL_NOT_FOUND", "Không tìm thấy tệp minh chứng hoặc bạn không có quyền truy cập.")

    row: dict[str, Any] = rows[0]
    if str(row["account_id"]) != str(context.user.id) and not context.user.is_admin:
        raise api_error(403, "CREDENTIAL_FORBIDDEN", "Bạn không có quyền xem tệp minh chứng này.")

    bucket = row.get("storage_bucket") or BUCKET_NAME
    storage_path = str(row["storage_path"])
    try:
        sign_res = await client.post(
            f"/storage/v1/object/sign/{bucket}/{_encode_object_path(storage_path)}",
            headers=auth_headers(context),
            json={"expiresIn": SIGNED_URL_TTL_SECONDS},
        )
    except httpx.RequestError as exc:
        raise api_error(503, "STORAGE_UNAVAILABLE", "Chưa thể tạo đường dẫn xem tệp. Vui lòng thử lại.") from exc

    if sign_res.status_code in (401, 403):
        raise api_error(403, "CREDENTIAL_FORBIDDEN", "Bạn không có quyền xem tệp minh chứng này.")
    if not sign_res.is_success:
        raise api_error(503, "STORAGE_SIGN_FAILED", "Chưa thể tải bản xem trước tệp. Vui lòng thử lại.")

    payload = sign_res.json()
    signed_path = payload.get("signedURL") or payload.get("signedUrl") or ""
    if not signed_path:
        raise api_error(503, "STORAGE_SIGN_FAILED", "Chưa thể tạo đường dẫn xem tệp. Vui lòng thử lại.")

    if signed_path.startswith("http://") or signed_path.startswith("https://"):
        full_url = signed_path
    else:
        base_url = str(client.base_url).rstrip("/")
        prefix = "" if signed_path.startswith("/storage/v1") else "/storage/v1"
        slash = "" if signed_path.startswith("/") else "/"
        full_url = f"{base_url}{prefix}{slash}{signed_path}"

    return SignedUrlResponse(
        signed_url=full_url,
        expires_in_seconds=SIGNED_URL_TTL_SECONDS,
        file_name=str(row["file_name"]),
        mime_type=str(row["mime_type"]),
    )


async def deactivate_pending_credential(
    client: httpx.AsyncClient,
    context: AuthContext,
    credential_id: UUID,
) -> DeactivateCredentialResponse:
    try:
        meta_res = await client.get(
            "/rest/v1/tutor_credentials",
            headers=auth_headers(context),
            params={
                "id": f"eq.{credential_id}",
                "select": "id,account_id,application_id,revision_id,storage_bucket,storage_path,is_active",
                "limit": "1",
            },
        )
    except httpx.RequestError as exc:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Dịch vụ tạm thời gián đoạn. Vui lòng thử lại.") from exc

    if not meta_res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Dịch vụ tạm thời gián đoạn. Vui lòng thử lại.")

    rows = meta_res.json()
    if not isinstance(rows, list) or not rows:
        raise api_error(404, "CREDENTIAL_NOT_FOUND", "Không tìm thấy tệp minh chứng.")

    row = rows[0]
    if str(row["account_id"]) != str(context.user.id):
        raise api_error(403, "CREDENTIAL_FORBIDDEN", "Bạn không có quyền gỡ tệp minh chứng này.")

    if not row.get("is_active", True):
        return DeactivateCredentialResponse(credential_id=credential_id, is_active=False)

    # Verify parent record is strictly pending before calling PATCH under X2 RLS policy
    parent_is_pending = False
    if row.get("application_id"):
        parent_res = await client.get(
            "/rest/v1/tutor_applications",
            headers=auth_headers(context),
            params={"id": f"eq.{row['application_id']}", "select": "status", "limit": "1"},
        )
        if parent_res.is_success and parent_res.json():
            parent_is_pending = parent_res.json()[0].get("status") == "pending"
    elif row.get("revision_id"):
        parent_res = await client.get(
            "/rest/v1/tutor_profile_revisions",
            headers=auth_headers(context),
            params={"id": f"eq.{row['revision_id']}", "select": "status", "limit": "1"},
        )
        if parent_res.is_success and parent_res.json():
            parent_is_pending = parent_res.json()[0].get("status") == "pending"

    if not parent_is_pending:
        raise api_error(
            403,
            "CREDENTIAL_IMMUTABLE",
            "Chỉ có thể gỡ hoặc thay tệp minh chứng khi hồ sơ đang chờ xét duyệt.",
        )

    patch_res = await client.patch(
        "/rest/v1/tutor_credentials",
        headers=auth_headers(context, {"Prefer": "return=representation"}),
        params={"id": f"eq.{credential_id}"},
        json={"is_active": False},
    )
    if patch_res.status_code in (401, 403):
        raise api_error(403, "CREDENTIAL_IMMUTABLE", "Không có quyền gỡ tệp minh chứng này.")
    if not patch_res.is_success:
        raise api_error(503, "SERVICE_UNAVAILABLE", "Chưa thể cập nhật trạng thái tệp minh chứng.")

    # Best-effort object cleanup under tightened X2 Storage DELETE policy
    bucket = row.get("storage_bucket") or BUCKET_NAME
    storage_path = str(row["storage_path"])
    try:
        await client.delete(
            f"/storage/v1/object/{bucket}/{_encode_object_path(storage_path)}",
            headers=auth_headers(context),
        )
    except httpx.RequestError:
        pass

    return DeactivateCredentialResponse(credential_id=credential_id, is_active=False)


async def delete_storage_objects_best_effort(
    client: httpx.AsyncClient,
    context: AuthContext,
    storage_paths: list[str],
    bucket: str = BUCKET_NAME,
) -> None:
    """Best-effort cleanup for orphaned copied/staged objects after a confirmed failed submission."""
    if not storage_paths:
        return

    async def _delete_one(path: str) -> None:
        await client.delete(
            f"/storage/v1/object/{bucket}/{_encode_object_path(path)}",
            headers=auth_headers(context),
        )

    await asyncio.gather(*(_delete_one(p) for p in storage_paths), return_exceptions=True)


async def verify_staged_credential_object(
    client: httpx.AsyncClient,
    context: AuthContext,
    cred: StagedCredentialInput,
) -> dict[str, Any]:
    """Verify an uploaded credential object exists in Storage and matches its declared size, MIME, magic bytes, and checksum."""
    owner_prefix = f"{context.user.id}/"
    if not cred.storage_path.startswith(owner_prefix):
        raise api_error(403, "CREDENTIAL_FORBIDDEN", "Tệp minh chứng không thuộc tài khoản của bạn.")
    if cred.storage_bucket != BUCKET_NAME:
        raise api_error(
            422,
            "INVALID_CREDENTIAL_METADATA",
            "Kho lưu trữ tệp minh chứng không hợp lệ.",
            {"credentials": "Kho lưu trữ tệp minh chứng không hợp lệ."},
        )

    object_url = f"/storage/v1/object/{BUCKET_NAME}/{_encode_object_path(cred.storage_path)}"
    chunks = bytearray()
    try:
        async with client.stream("GET", object_url, headers=auth_headers(context)) as res:
            if res.status_code in (400, 404):
                raise api_error(
                    422,
                    "CREDENTIAL_NOT_FOUND",
                    "Tệp minh chứng không tồn tại trong kho lưu trữ. Vui lòng tải lại tệp.",
                    {"credentials": "Tệp minh chứng không tồn tại trong kho lưu trữ."},
                )
            if res.status_code in (401, 403):
                raise api_error(403, "CREDENTIAL_FORBIDDEN", "Bạn không có quyền sử dụng tệp minh chứng này.")
            if not res.is_success:
                raise api_error(
                    503,
                    "STORAGE_UNAVAILABLE",
                    "Không thể xác minh tệp minh chứng trong kho lưu trữ. Vui lòng thử lại.",
                )

            async for chunk in res.aiter_bytes():
                chunks.extend(chunk)
                if len(chunks) > MAX_CREDENTIAL_SIZE_BYTES:
                    raise api_error(
                        413,
                        "FILE_TOO_LARGE",
                        "Dung lượng tệp vượt quá giới hạn tối đa 10 MB.",
                        {"credentials": "Mỗi tệp minh chứng tối đa 10 MB."},
                    )
    except httpx.RequestError as exc:
        raise api_error(
            503,
            "STORAGE_UNAVAILABLE",
            "Không thể kết nối kho lưu trữ để xác minh minh chứng. Vui lòng thử lại.",
        ) from exc

    content = bytes(chunks)
    detected_mime, _ = sniff_and_validate_file(content, cred.file_name, cred.mime_type)
    actual_size = len(content)
    actual_checksum = compute_sha256(content)

    if actual_size != cred.file_size_bytes:
        raise api_error(
            422,
            "CREDENTIAL_METADATA_MISMATCH",
            "Kích thước tệp minh chứng không khớp với dữ liệu thực tế trong kho lưu trữ.",
            {"credentials": "Kích thước tệp minh chứng không khớp với tệp đã tải lên."},
        )

    if cred.checksum_sha256 is not None and cred.checksum_sha256.strip().lower() != actual_checksum.lower():
        raise api_error(
            422,
            "CREDENTIAL_METADATA_MISMATCH",
            "Mã kiểm tra (checksum) tệp minh chứng không khớp với dữ liệu thực tế trong kho lưu trữ.",
            {"credentials": "Checksum tệp minh chứng không khớp với tệp đã tải lên."},
        )

    verified = cred.model_dump(mode="json")
    verified["mime_type"] = detected_mime
    verified["file_size_bytes"] = actual_size
    verified["checksum_sha256"] = actual_checksum
    verified["storage_bucket"] = BUCKET_NAME
    verified["storage_provider"] = "supabase"
    return verified


async def verify_staged_credentials(
    client: httpx.AsyncClient,
    context: AuthContext,
    credentials: list[StagedCredentialInput],
) -> list[dict[str, Any]]:
    """Verify all staged credential objects exist in Storage and match declared metadata before DB persistence."""
    if not credentials:
        return []
    return list(
        await asyncio.gather(*(verify_staged_credential_object(client, context, cred) for cred in credentials))
    )
