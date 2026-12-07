/** Pure Vietnamese status label & semantic badge variant mapping (zero UC IDs or raw DB enums exposed to end users). */

export type BadgeVariant = "neutral" | "accent" | "warning" | "success" | "error";

export interface StatusUiMeta {
  label: string;
  variant: BadgeVariant;
}

export const ENGAGEMENT_STATUS_UI: Record<string, StatusUiMeta> = {
  selected: { label: "Chờ chọn phương án phí", variant: "warning" },
  awaiting_payment: { label: "Chờ thanh toán", variant: "warning" },
  trial_pending: { label: "Đang giai đoạn học thử", variant: "accent" },
  awaiting_postpaid_fee: { label: "Chờ thanh toán phí 35%", variant: "warning" },
  assigned: { label: "Đã giao lớp", variant: "success" },
  cancelled: { label: "Đã hủy", variant: "error" },
  disputed: { label: "Đang thẩm định", variant: "warning" },
};

export const PAYMENT_STATUS_UI: Record<string, StatusUiMeta> = {
  pending: { label: "Chờ thanh toán", variant: "warning" },
  open: { label: "Chờ xác nhận thanh toán", variant: "warning" },
  expired: { label: "Phiên QR đã hết hạn", variant: "error" },
  paid: { label: "Đã thanh toán phí môi giới", variant: "success" },
  uncertain: { label: "Chưa xác định kết quả thanh toán", variant: "warning" },
  exception: { label: "Chờ quản trị viên xử lý", variant: "error" },
  cancelled: { label: "Đã hủy", variant: "neutral" },
};

export const LEDGER_STATUS_UI: Record<string, StatusUiMeta> = {
  received: { label: "Chờ xác nhận thanh toán", variant: "warning" },
  matched: { label: "Đã đối soát", variant: "success" },
  exception: { label: "Chờ quản trị viên đối soát", variant: "error" },
  late: { label: "Thanh toán trễ · Chờ xử lý", variant: "error" },
  reversed: { label: "Đã hoàn tác", variant: "neutral" },
};

export const DEPOSIT_STATUS_UI: Record<string, StatusUiMeta> = {
  pending_review: { label: "Chờ hoàn cọc", variant: "warning" },
  approved: { label: "Đã duyệt · Chờ chuyển tiền", variant: "warning" },
  processing: { label: "Đang xử lý hoàn cọc", variant: "warning" },
  completed: { label: "Đã hoàn cọc", variant: "success" },
  rejected: { label: "Mất cọc", variant: "error" },
  failed: { label: "Hoàn cọc chưa thành công", variant: "error" },
};

export const TICKET_STATUS_UI: Record<string, StatusUiMeta> = {
  open: { label: "Chờ thẩm định", variant: "warning" },
  under_review: { label: "Đang thẩm định", variant: "accent" },
  awaiting_evidence: { label: "Cần bổ sung", variant: "warning" },
  resolved: { label: "Đã xử lý", variant: "success" },
  closed: { label: "Đã đóng", variant: "neutral" },
};

export const PAYOUT_STATUS_UI: Record<string, StatusUiMeta> = {
  approved: { label: "Đã duyệt · Chờ chuyển tiền", variant: "warning" },
  processing: { label: "Đang chuyển hoàn", variant: "warning" },
  completed: { label: "Đã hoàn tiền", variant: "success" },
  failed: { label: "Chuyển hoàn chưa thành công", variant: "error" },
  cancelled: { label: "Đã hủy", variant: "neutral" },
};

export const EXCEPTION_DISPOSITION_UI: Record<string, StatusUiMeta> = {
  reinstate_with_learner_consent: { label: "Đã phục hồi lớp theo đồng ý của người học", variant: "success" },
  refund_unapplied_transfer: { label: "Hoàn lại khoản chuyển chưa áp dụng", variant: "warning" },
  apply_or_close_no_refund: { label: "Đã xử lý · Không phát sinh hoàn tiền", variant: "neutral" },
  pending_review: { label: "Chờ thẩm định ngoại lệ", variant: "warning" },
  approved: { label: "Đã duyệt · Chờ chuyển hoàn", variant: "warning" },
  processing: { label: "Đang chuyển hoàn ngoại lệ", variant: "warning" },
  completed: { label: "Đã hoàn tiền ngoại lệ", variant: "success" },
  failed: { label: "Chuyển hoàn chưa thành công", variant: "error" },
  closed_no_payout: { label: "Đã xử lý · Không hoàn tiền", variant: "neutral" },
};

export const PAYMENT_EXCEPTION_STATUS_UI: Record<string, StatusUiMeta> = {
  pending_review: { label: "Chờ thẩm định ngoại lệ", variant: "warning" },
  approved: { label: "Đã duyệt · Chờ chuyển tiền", variant: "warning" },
  processing: { label: "Đang chuyển hoàn", variant: "warning" },
  completed: { label: "Đã hoàn tiền", variant: "success" },
  failed: { label: "Chuyển hoàn chưa thành công", variant: "error" },
  closed_no_payout: { label: "Đã xử lý · Không hoàn tiền", variant: "neutral" },
};

export const REFERRAL_STATUS_UI: Record<string, StatusUiMeta> = {
  pending: { label: "Chờ xem xét tạm ngưng", variant: "warning" },
  suspended: { label: "Đã tạm ngưng", variant: "error" },
  dismissed: { label: "Không tạm ngưng", variant: "neutral" },
};

export const PAYMENT_EXCEPTION_REASON_LABELS: Record<string, string> = {
  underpaid: "Số tiền chuyển khoản chưa đủ so với phí cần thanh toán",
  overpaid: "Số tiền chuyển khoản vượt quá phí cần thanh toán",
  wrong_reference: "Nội dung chuyển khoản chưa khớp mã giao dịch",
  late: "Chuyển khoản ngoài thời hạn hiệu lực của phiên QR hoặc thời hạn giữ suất",
  duplicate: "Giao dịch chuyển khoản bị trùng với khoản đã ghi nhận",
  unknown: "Ngoại lệ thanh toán đang chờ quản trị viên kiểm tra",
};

export function formatPaymentExceptionReason(reason: string | null | undefined): string {
  const key = (reason || "").trim().toLowerCase();
  if (!key) return "Đang chờ quản trị viên đối soát";
  return PAYMENT_EXCEPTION_REASON_LABELS[key] ?? "Ngoại lệ thanh toán đang chờ đối soát";
}

export const RECRUITMENT_PAUSE_REASON_LABELS: Record<string, string> = {
  selection_expired: "Ứng viên được chọn trước đó đã quá hạn 24 giờ mở thanh toán nên lượt chọn đã bị hủy.",
  postpaid_continuation_expired: "Lượt dạy thử trước đó đã quá hạn 24 giờ xác nhận tiếp tục sau buổi đầu tiên.",
  class_cancelled: "Lượt nhận lớp trước đó đã bị hủy theo kết quả xử lý yêu cầu hỗ trợ hoặc ngoại lệ.",
  payment_exception_closed: "Ngoại lệ thanh toán của lượt chọn trước đã được xử lý và đóng giao dịch.",
};

export function formatRecruitmentPauseReason(reason: string | null | undefined): string {
  const trimmed = (reason || "").trim();
  if (!trimmed) {
    return "Yêu cầu học đang tạm dừng nhận và chọn ứng viên sau khi hủy lượt trước hoặc có tranh chấp trước buổi học đầu.";
  }
  return RECRUITMENT_PAUSE_REASON_LABELS[trimmed.toLowerCase()] ?? trimmed;
}

export function getStatusUi(map: Record<string, StatusUiMeta>, status: string | null | undefined): StatusUiMeta {
  if (!status) return { label: "Không xác định", variant: "neutral" };
  return map[status] ?? { label: "Đang cập nhật", variant: "neutral" };
}
