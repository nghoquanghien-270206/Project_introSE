from typing import Any

import httpx
from fastapi import HTTPException


SUPABASE_ERROR_MAP: tuple[tuple[str, int, str], ...] = (
    ("administrator privileges required", 403, "Chỉ quản trị viên mới có quyền chọn gia sư cho lớp học."),
    ("recruitment is paused", 409, "Yêu cầu học đang tạm dừng tuyển gia sư. Không thể chọn ứng viên lúc này."),
    ("learner session required", 403, "Chỉ tài khoản ở chế độ Người học mới thực hiện được thao tác này."),
    ("learner owner required", 403, "Bạn không có quyền thao tác trên yêu cầu học này."),
    ("publication key required", 422, "Thiếu mã đối chiếu đăng yêu cầu học."),
    ("in-person learning requires", 422, "Học tại nhà bắt buộc có tên đường, quận/huyện và địa chỉ riêng tư."),
    ("at least one valid schedule range", 422, "Cần chọn ít nhất 1 lịch học hợp lệ."),
    ("schedule ranges must not overlap", 422, "Các khung giờ trong cùng ngày không được trùng nhau."),
    ("fixed frequency must match", 422, "Số buổi lịch cố định không khớp số buổi mỗi tuần."),
    ("flexible schedule requires session duration", 422, "Lịch linh hoạt bắt buộc có thời lượng mỗi buổi."),
    ("flexible windows cannot fit", 422, "Các khung giờ rảnh không đủ thời lượng cho số buổi dự kiến."),
    ("closure reason required", 422, "Vui lòng nhập lý do đóng yêu cầu học."),
    ("request cannot be closed", 409, "Yêu cầu hiện không ở trạng thái cho phép đóng."),
    ("request not found", 404, "Không tìm thấy yêu cầu học."),
    ("request is not accepting applications", 409, "Lớp học hiện không còn mở nhận đơn ứng tuyển."),
    ("class_applications_unique_pair", 409, "Bạn đã gửi đơn ứng tuyển cho lớp học này rồi."),
    ("duplicate key value violates unique constraint", 409, "Bạn đã gửi đơn ứng tuyển cho lớp học này rồi."),
    ("applications_insert", 403, "Chỉ tài khoản ở chế độ Gia sư và không phải chủ lớp mới được ứng tuyển."),
    ("application unavailable", 404, "Không tìm thấy đơn ứng tuyển."),
    ("candidate no longer eligible", 409, "Trạng thái lớp hoặc ứng viên đã thay đổi (có thể một ứng viên khác đã được chọn). Vui lòng tải lại hàng đợi."),
    ("applications_one_active_candidate", 409, "Yêu cầu học này đã có ứng viên được chọn. Vui lòng tải lại hàng đợi."),
    ("tutor approval required", 422, "Ứng viên này hiện chưa đủ trạng thái Gia sư đã duyệt."),
    ("verified tutor required", 403, "Chỉ Gia sư ở chế độ Gia sư mới thực hiện được thao tác rút đơn."),
    ("only pending applications can be withdrawn", 409, "Chỉ có thể rút đơn khi đơn đang ở trạng thái Đang chờ."),
    ("cannot prefer your own tutor profile", 422, "Bạn không thể tự đề xuất chính hồ sơ gia sư của mình cho yêu cầu học này."),
    ("preferred tutor must be a verified public tutor", 422, "Gia sư được đề xuất hiện chưa được xác minh hoặc không còn công khai."),
    ("preferred tutor selection is immutable", 409, "Thông tin gia sư đề xuất không thể thay đổi sau khi yêu cầu học đã được đăng."),
    ("direct booking requests require explicit tutor confirmation", 409, "Lớp đăng ký trực tiếp chỉ nhận xác nhận dạy từ đúng gia sư được mời."),
    ("only the targeted tutor can accept this direct booking", 403, "Chỉ gia sư được người học đăng ký trực tiếp mới có quyền xác nhận dạy lớp này."),
    ("only the targeted tutor can decline this direct booking", 403, "Chỉ gia sư được người học đăng ký trực tiếp mới có quyền từ chối lớp này."),
    ("tutor mode required to accept direct class", 403, "Vui lòng chuyển sang chế độ Gia sư để xác nhận dạy."),
    ("tutor mode required to decline direct class", 403, "Vui lòng chuyển sang chế độ Gia sư để từ chối dạy."),
    ("verified tutor approval required", 403, "Hồ sơ gia sư của bạn cần ở trạng thái đã xác minh để phản hồi lời mời dạy."),
    ("direct booking request has expired after 7 days", 409, "Lời mời đăng ký học đã quá hạn 7 ngày và tự động hủy."),
    ("direct booking request is no longer available", 409, "Yêu cầu đăng ký học trực tiếp không còn mở."),
    ("direct booking request can no longer be declined", 409, "Yêu cầu đăng ký học trực tiếp không còn ở trạng thái cho phép từ chối."),
    ("direct booking request not found", 404, "Không tìm thấy yêu cầu đăng ký học trực tiếp."),
    ("direct booking requests do not use admin selection", 409, "Lớp đăng ký học trực tiếp không đi qua hàng đợi chọn gia sư của quản trị viên."),
    ("verified tutor in tutor mode required", 403, "Chỉ tài khoản ở chế độ Gia sư đã xác minh và đang hoạt động mới có thể ứng tuyển lại."),
    ("no prior application found", 404, "Không tìm thấy đơn ứng tuyển trước đó để ứng tuyển lại."),
    ("only withdrawn applications can be reapplied", 409, "Chỉ có thể ứng tuyển lại đối với đơn đã rút trước đó."),
    ("request already has an active candidate", 409, "Lớp học đã có ứng viên được chọn hoặc đang xử lý nhận lớp."),
)


def auth_headers(access_token: str, *, extra: dict[str, str] | None = None) -> dict[str, str]:
    headers = {"Authorization": f"Bearer {access_token}"}
    if extra:
        headers.update(extra)
    return headers


def extract_error_message(response: httpx.Response) -> str:
    try:
        payload: Any = response.json()
    except ValueError:
        return response.text or ""
    if isinstance(payload, dict):
        for key in ("message", "error_description", "error", "hint", "details"):
            val = payload.get(key)
            if isinstance(val, str) and val.strip():
                return val.strip()
    return ""


def raise_for_supabase_error(response: httpx.Response, *, fallback_detail: str) -> None:
    if response.status_code == 401:
        raise HTTPException(401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.")

    raw_msg = extract_error_message(response)
    lowered = raw_msg.lower()
    for needle, status_code, friendly in SUPABASE_ERROR_MAP:
        if needle in lowered:
            raise HTTPException(status_code, friendly)

    if response.status_code == 403:
        raise HTTPException(403, "Bạn không có quyền truy cập hoặc thực hiện thao tác này.")
    if response.status_code == 404:
        raise HTTPException(404, "Không tìm thấy dữ liệu yêu cầu.")
    if response.status_code == 409:
        raise HTTPException(409, "Dữ liệu đã thay đổi hoặc xảy ra xung đột trạng thái.")
    if 400 <= response.status_code < 500:
        raise HTTPException(422, fallback_detail)
    raise HTTPException(503, "Dịch vụ cơ sở dữ liệu tạm thời gián đoạn. Vui lòng thử lại.")
