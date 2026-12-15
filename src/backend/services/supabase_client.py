"""User-JWT PostgREST/RPC helper preserving RLS and caller auth.uid()."""

from __future__ import annotations

import re
from typing import Any

import httpx
from fastapi import HTTPException, Request

_SPEC_TOKEN = (
    r"(?:17a-A\d+|18-A\d+[a-z]?|19-A\d+[a-z]?|21-A\d+|22-(?:A\d+|R\d+)|FR-\d{3}|UC-\d+(?:\.\d+)?[a-z]?)"
)
SPEC_CODE_PREFIX_RE = re.compile(
    rf"^{_SPEC_TOKEN}(?:\s*(?:/|,|&|\+)\s*{_SPEC_TOKEN})*\s*:\s*",
    re.IGNORECASE,
)
SPEC_CODE_INLINE_RE = re.compile(rf"\s*\({_SPEC_TOKEN}\)", re.IGNORECASE)
INTERNAL_TAG_INLINE_RE = re.compile(r"\s*\([A-Z][A-Z0-9_]{3,}\)")
VIETNAMESE_DIACRITIC_RE = re.compile(
    r"[àáạảãăằắặẳẵâầấậẩẫèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]",
    re.IGNORECASE,
)

SQL_ERROR_VI_TRANSLATIONS: tuple[tuple[tuple[str, ...], str], ...] = (
    (
        ("verified tutor payout account", "verified payout account", "payout account before selecting plan"),
        "Cần có tài khoản ngân hàng nhận hoàn phí đã được xác minh trước khi chọn gói Trả sau hoặc xử lý hoàn tiền.",
    ),
    (
        ("payout account ownership cannot be transferred",),
        "Không thể chuyển quyền sở hữu tài khoản nhận hoàn phí.",
    ),
    (
        ("verified payout account bank details are immutable",),
        "Thông tin tài khoản ngân hàng đã xác minh không thể sửa đổi; vui lòng thêm tài khoản mới để xác minh lại.",
    ),
    (
        ("valid bank code, bank name, account holder name, and account number",),
        "Vui lòng nhập đầy đủ mã ngân hàng, tên ngân hàng, tên chủ tài khoản và số tài khoản hợp lệ (6–34 ký tự).",
    ),
    (
        ("rejection reason is required when rejecting a payout account", "rejection feedback is required"),
        "Vui lòng nhập lý do từ chối cụ thể.",
    ),
    (
        ("invalid payout account review status",),
        "Trạng thái xét duyệt tài khoản nhận hoàn phí không hợp lệ.",
    ),
    (
        ("active tutor payout account not found", "tutor payout account not found"),
        "Không tìm thấy tài khoản ngân hàng nhận hoàn phí hợp lệ.",
    ),
    (
        ("underlying quote changed", "refresh quote before committing plan"),
        "Báo giá phí nhận lớp đã thay đổi; vui lòng tải lại trang trước khi xác nhận gói thanh toán.",
    ),
    (
        ("postpaid plan is only offered during the pilot window",),
        "Gói Trả sau hiện chỉ áp dụng trong khung thời gian thí điểm.",
    ),
    (
        ("initial 24-hour payment opening deadline has expired",),
        "Đã quá thời hạn 24 giờ mở thanh toán kể từ khi được chọn.",
    ),
    (
        ("cannot switch plan after payment session or settlement started",),
        "Không thể đổi gói thanh toán sau khi đã tạo phiên thanh toán hoặc bắt đầu đối soát.",
    ),
    (
        ("invalid payment plan",),
        "Gói thanh toán không hợp lệ.",
    ),
    (
        ("engagement is not awaiting postpaid trial continuation",),
        "Lớp học hiện không ở trạng thái chờ xác nhận tiếp tục sau buổi học thử Trả sau.",
    ),
    (
        ("postpaid first trial report is required before continuation",),
        "Vui lòng báo cáo lịch buổi học thử đầu tiên trước khi xác nhận tiếp tục giảng dạy.",
    ),
    (
        ("cannot confirm continuation before first trial end time",),
        "Chưa thể xác nhận tiếp tục trước thời điểm kết thúc buổi học thử đầu tiên.",
    ),
    (
        ("24-hour continuation window has expired",),
        "Thời hạn 24 giờ xác nhận tiếp tục sau buổi học thử đã kết thúc.",
    ),
    (
        ("reopen recruitment", "recruitment cannot reopen"),
        "Cần có sự đồng ý rõ ràng từ người học và lớp học ở trạng thái đã hủy trước khi mở lại tuyển gia sư.",
    ),
    (
        ("late transfer reinstatement", "explicit learner consent required"),
        "Cần có sự đồng ý rõ ràng từ người học trước khi khôi phục phân công lớp học.",
    ),
    (
        ("engagement must be cancelled before reopening",),
        "Lớp học phải ở trạng thái đã hủy trước khi có thể mở lại tuyển gia sư.",
    ),
    (
        ("another candidate already holds an active selection or assignment",),
        "Yêu cầu học này hiện đã có ứng viên khác đang được chọn hoặc đã nhận lớp.",
    ),
    (
        ("duplicate insurance claim", "insurance claim already exists"),
        "Lớp học này đã có hồ sơ yêu cầu bảo hiểm đang xử lý hoặc đã giải quyết.",
    ),
    (
        ("settled brokerage fee required for insurance claim",),
        "Chỉ có thể gửi yêu cầu bảo hiểm sau khi phí nhận lớp đã được thanh toán thành công.",
    ),
    (
        ("pre-start claims require sessions_taught = 0",),
        "Yêu cầu hoàn phí trước khai giảng bắt buộc số buổi đã dạy bằng 0.",
    ),
    (
        ("pre-start claim must not record official_start_date",),
        "Yêu cầu hoàn phí trước khai giảng không được phép khai báo ngày bắt đầu học chính thức.",
    ),
    (
        ("stop_date and non-negative sessions_taught required",),
        "Vui lòng nhập ngày dừng lớp và số buổi đã dạy hợp lệ.",
    ),
    (
        ("actual first lesson date must be declared or reported",),
        "Vui lòng khai báo ngày bắt đầu buổi học chính thức đầu tiên.",
    ),
    (
        ("stop date cannot precede first lesson date",),
        "Ngày dừng lớp không được sớm hơn ngày bắt đầu học chính thức.",
    ),
    (
        ("exceeds 30-day coverage window",),
        "Thời điểm dừng lớp hoặc gửi yêu cầu đã vượt quá thời hạn bảo hiểm 30 ngày (UTC+7).",
    ),
    (
        ("insurance reason is required",),
        "Vui lòng nhập lý do yêu cầu hoàn phí bảo hiểm.",
    ),
    (
        ("invalid claim_kind",),
        "Phân loại yêu cầu bảo hiểm không hợp lệ.",
    ),
    (
        ("verified insurance claim metrics cannot be altered", "insurance claim identity"),
        "Không thể thay đổi thông tin gốc hoặc số liệu thẩm định của yêu cầu bảo hiểm sau khi đã ra quyết định.",
    ),
    (
        ("admin verification of actual official_start_date is required",),
        "Quản trị viên cần xác minh ngày bắt đầu học chính thức khi số buổi đã dạy lớn hơn 0.",
    ),
    (
        ("no insurance claim attached to this ticket",),
        "Phiếu hỗ trợ này không gắn kèm hồ sơ yêu cầu bảo hiểm.",
    ),
    (
        ("ticket already resolved or closed",),
        "Phiếu hỗ trợ hoặc khiếu nại này đã được giải quyết hoặc đóng nên không thể ra thêm quyết định.",
    ),
    (
        ("support ticket is already closed and cannot accept supplements",),
        "Phiếu hỗ trợ đã kết thúc xử lý nên không thể gửi bổ sung thông tin.",
    ),
    (
        ("supplement note or evidence attachment is required",),
        "Vui lòng nhập nội dung giải trình bổ sung hoặc đính kèm ít nhất một tệp minh chứng.",
    ),
    (
        ("unsupported support ticket category",),
        "Danh mục phiếu hỗ trợ không hợp lệ.",
    ),
    (
        ("ticket description is required",),
        "Vui lòng nhập nội dung mô tả chi tiết cho phiếu hỗ trợ.",
    ),
    (
        ("invalid private evidence storage path",),
        "Đường dẫn lưu trữ tệp minh chứng không hợp lệ hoặc không thuộc quyền sở hữu của bạn.",
    ),
    (
        ("support ticket not found", "source support ticket not found"),
        "Không tìm thấy phiếu hỗ trợ.",
    ),
    (
        ("participant reason required",),
        "Vui lòng nhập lý do phản hồi gửi đến các bên liên quan.",
    ),
    (
        ("arbitration decision outcome and identity are immutable",),
        "Quyết định trọng tài đã ghi nhận không thể chỉnh sửa.",
    ),
    (
        ("unsupported arbitration action",),
        "Hành động thẩm định tranh chấp không được hỗ trợ.",
    ),
    (
        ("an active payout already exists", "already authorized"),
        "Khoản chi hoàn cho hồ sơ này đã được phê duyệt trước đó.",
    ),
    (
        (
            "completed payout is immutable",
            "completed deposit refund is immutable",
            "deposit refund is already completed",
            "completed payment exception disposition is immutable",
        ),
        "Khoản chi hoàn đã hoàn tất giải ngân nên không thể thay đổi.",
    ),
    (
        ("deposit refund review reason is required",),
        "Vui lòng nhập lý do xét duyệt hoàn tiền đặt cọc.",
    ),
    (
        ("invalid deposit refund review action", "deposit refund status"),
        "Thao tác xét duyệt tiền đặt cọc không hợp lệ với trạng thái hiện tại.",
    ),
    (
        ("deposit refund record not found", "deposit refund not found"),
        "Không tìm thấy hồ sơ hoàn tiền đặt cọc.",
    ),
    (
        ("approved exception refund cannot exceed received amount",),
        "Số tiền hoàn trả ngoại lệ không được vượt quá số tiền thực nhận.",
    ),
    (
        ("exception payment ledger entry not found", "payment exception disposition not found"),
        "Không tìm thấy giao dịch ngoại lệ thanh toán.",
    ),
    (
        ("invalid payment exception disposition",),
        "Phương án xử lý giao dịch ngoại lệ không hợp lệ.",
    ),
    (
        ("valid transfer_reference and admin private proof_storage_path required", "proof and reference required"),
        "Vui lòng nhập mã tham chiếu chuyển khoản và tải lên chứng từ giải ngân hợp lệ.",
    ),
    (
        ("payout not found",),
        "Không tìm thấy lệnh chi hoàn tiền.",
    ),
    (
        ("unsupported manual disbursement kind",),
        "Loại giao dịch giải ngân thủ công không hợp lệ.",
    ),
    (
        ("version conflict", "has already been decided"),
        "Trạng thái hồ sơ đã được cập nhật bởi phiên làm việc khác; vui lòng tải lại trang và thử lại.",
    ),
    (
        ("verified tutor in tutor mode required", "tutor mode required", "verified tutor account required", "verified tutor required"),
        "Vui lòng chuyển sang chế độ Gia sư với hồ sơ đã xác minh để thực hiện thao tác này.",
    ),
    (
        ("learner owner in learner mode", "learner owner required", "learner session required"),
        "Chỉ người học sở hữu lớp trong chế độ Người học mới được thực hiện thao tác này.",
    ),
    (
        ("participant in active role or administrator required",),
        "Bạn không có quyền truy cập hoặc thực hiện thao tác trên hồ sơ này.",
    ),
    (
        ("admin privileges required", "administrator privileges required", "must reference an admin profile"),
        "Thao tác này yêu cầu quyền Quản trị viên.",
    ),
    (
        ("authentication required", "account profile not found"),
        "Vui lòng đăng nhập bằng tài khoản đã xác thực.",
    ),
    (
        ("engagement not found", "application not found", "tuition request not found", "request not found"),
        "Không tìm thấy thông tin lớp học hoặc hồ sơ ứng tuyển yêu cầu.",
    ),
    (
        ("engagement is cancelled",),
        "Lớp học này đã bị hủy.",
    ),
    (
        ("application is not currently selected", "candidate no longer eligible"),
        "Hồ sơ ứng tuyển hiện không còn ở trạng thái được chọn hợp lệ.",
    ),
    (
        ("recruitment is paused", "request is not accepting applications"),
        "Lớp học hiện đang tạm dừng hoặc không còn nhận hồ sơ ứng tuyển.",
    ),
    (
        ("permission denied", "row-level security", "forbidden"),
        "Bạn không có quyền thực hiện thao tác này.",
    ),
    (
        ("duplicate", "unique constraint", "already exists"),
        "Dữ liệu bị trùng lặp hoặc đã tồn tại trên hệ thống.",
    ),
    (
        ("violates check constraint", "violates foreign key constraint", "violates not-null constraint"),
        "Dữ liệu gửi lên không thỏa điều kiện ràng buộc hợp lệ của hệ thống.",
    ),
)


def sanitize_spec_codes(message: str) -> str:
    cleaned = SPEC_CODE_PREFIX_RE.sub("", message or "")
    cleaned = SPEC_CODE_INLINE_RE.sub("", cleaned)
    cleaned = INTERNAL_TAG_INLINE_RE.sub("", cleaned)
    return cleaned.strip() or "Yêu cầu không hợp lệ."


def translate_sql_error_vi(message: str) -> str:
    """Translate sanitized English PostgreSQL RPC/constraint messages into natural Vietnamese."""
    cleaned = sanitize_spec_codes(message)
    if VIETNAMESE_DIACRITIC_RE.search(cleaned):
        return cleaned
    lowered = cleaned.lower()
    for needles, vi_text in SQL_ERROR_VI_TRANSLATIONS:
        if any(needle in lowered for needle in needles):
            return vi_text
    return "Không thể xử lý yêu cầu do dữ liệu hoặc trạng thái hiện tại không hợp lệ."


def raise_upstream_error(
    response: httpx.Response,
    default_detail: str = "Không thể xử lý yêu cầu lúc này.",
) -> None:
    """Map Supabase PostgREST/RPC HTTP errors cleanly to API status codes."""
    if response.status_code == 401:
        raise HTTPException(
            401,
            "Vui lòng đăng nhập bằng tài khoản đã xác thực.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if response.status_code == 403:
        raise HTTPException(403, translate_sql_error_vi(default_detail))

    message = default_detail
    code = None
    try:
        body = response.json()
        if isinstance(body, dict):
            message = body.get("message") or body.get("detail") or body.get("hint") or default_detail
            code = body.get("code")
    except ValueError:
        pass

    clean_message = translate_sql_error_vi(message)
    lowered_msg = (message or "").lower()
    is_role_forbidden = any(
        tag in lowered_msg
        for tag in (
            "forbidden",
            "tutor mode required",
            "learner owner",
            "learner session required",
            "admin privileges",
            "administrator privileges",
            "must reference an admin profile",
            "participant in active role or administrator required",
            "verified tutor account required",
            "verified tutor required",
            "tutor approval required",
            "permission denied",
            "row-level security",
        )
    )

    if response.status_code == 409 or code in {"23505", "P0001"}:
        if is_role_forbidden:
            raise HTTPException(403, clean_message)
        if response.status_code == 409 or code == "23505":
            raise HTTPException(409, clean_message)
        if any(
            tag in lowered_msg
            for tag in (
                "19-a4",
                "19-a6",
                "18-a12",
                "22-a3",
                "fr-018",
                "fr-013",
                "fr-031",
                "17a-a6",
                "expired",
                "already",
                "conflict",
                "immutable",
                "duplicate",
                "cannot",
            )
        ):
            raise HTTPException(409, clean_message)

    if response.status_code in (400, 422):
        if is_role_forbidden:
            raise HTTPException(403, clean_message)
        if any(
            tag in lowered_msg
            for tag in (
                "19-a4",
                "19-a6",
                "18-a12",
                "22-a3",
                "fr-018",
                "expired",
                "already",
                "conflict",
                "immutable",
                "duplicate",
            )
        ):
            raise HTTPException(409, clean_message)
        raise HTTPException(422, clean_message)

    if response.status_code == 404:
        raise HTTPException(404, clean_message)

    raise HTTPException(503, "Dịch vụ cơ sở dữ liệu tạm thời gián đoạn. Vui lòng thử lại sau.")


async def user_rest_get(
    request: Request,
    token: str,
    path: str,
    params: dict[str, str] | None = None,
) -> Any:
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.get(
        f"/rest/v1/{path.lstrip('/')}",
        headers={"Authorization": f"Bearer {token}"},
        params=params or {},
    )
    if not res.is_success:
        raise_upstream_error(res)
    return res.json()


async def user_rest_insert(
    request: Request,
    token: str,
    table: str,
    payload: dict[str, Any] | list[dict[str, Any]],
) -> Any:
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.post(
        f"/rest/v1/{table}",
        headers={
            "Authorization": f"Bearer {token}",
            "Prefer": "return=representation",
        },
        json=payload,
    )
    if not res.is_success:
        raise_upstream_error(res)
    return res.json()


async def user_rest_patch(
    request: Request,
    token: str,
    table: str,
    params: dict[str, str],
    payload: dict[str, Any],
) -> Any:
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.patch(
        f"/rest/v1/{table}",
        headers={
            "Authorization": f"Bearer {token}",
            "Prefer": "return=representation",
        },
        params=params,
        json=payload,
    )
    if not res.is_success:
        raise_upstream_error(res)
    return res.json()


async def user_rpc(
    request: Request,
    token: str,
    fn_name: str,
    args: dict[str, Any] | None = None,
) -> Any:
    client: httpx.AsyncClient = request.app.state.supabase
    res = await client.post(
        f"/rest/v1/rpc/{fn_name}",
        headers={"Authorization": f"Bearer {token}"},
        json=args or {},
    )
    if not res.is_success:
        raise_upstream_error(res)
    return res.json()
