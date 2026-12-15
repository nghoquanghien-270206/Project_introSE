export type AuthAction =
  | "sign_up"
  | "resend_otp"
  | "verify_otp"
  | "sign_in"
  | "request_password_reset"
  | "update_password";

export interface SupabaseAuthErrorLike {
  message?: string | null;
  code?: string | null;
  status?: number | null;
}

const ACTION_FALLBACKS: Record<AuthAction, string> = {
  sign_up: "Chưa thể đăng ký lúc này. Vui lòng thử lại sau ít phút.",
  resend_otp: "Chưa thể gửi lại mã xác minh. Vui lòng thử lại sau ít phút.",
  verify_otp: "Mã xác minh chưa đúng hoặc đã hết hạn. Hãy kiểm tra lại hoặc gửi mã mới.",
  sign_in: "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.",
  request_password_reset: "Chưa thể gửi yêu cầu lúc này. Vui lòng thử lại sau ít phút.",
  update_password: "Chưa thể cập nhật mật khẩu. Hãy thử lại hoặc yêu cầu liên kết mới.",
};

function extractErrorFields(error: SupabaseAuthErrorLike | string | null | undefined): {
  code: string;
  message: string;
  status: number | null;
} {
  if (!error) {
    return { code: "", message: "", status: null };
  }
  if (typeof error === "string") {
    return { code: "", message: error.trim().toLowerCase(), status: null };
  }
  return {
    code: String(error.code ?? "").trim().toLowerCase(),
    message: String(error.message ?? "").trim().toLowerCase(),
    status: typeof error.status === "number" ? error.status : null,
  };
}

export function isExistingAccountError(
  error: SupabaseAuthErrorLike | string | null | undefined,
): boolean {
  const { code, message } = extractErrorFields(error);
  return (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("already registered") ||
    message.includes("already in use") ||
    message.includes("user already exists") ||
    message.includes("identit") ||
    message.includes("tồn tại")
  );
}

export function isUnverifiedEmailError(
  error: SupabaseAuthErrorLike | string | null | undefined,
): boolean {
  const { code, message } = extractErrorFields(error);
  return (
    code === "email_not_confirmed" ||
    message.includes("email not confirmed") ||
    message.includes("chưa được xác minh")
  );
}

/**
 * Map Supabase Auth errors into concise, natural Vietnamese (1 sentence, clear next step)
 * and guarantee zero raw English Supabase error strings leak to the UI.
 */
export function mapAuthError(
  error: SupabaseAuthErrorLike | string | null | undefined,
  action: AuthAction,
): string {
  const { code, message, status } = extractErrorFields(error);

  if (!code && !message && status === null) {
    return ACTION_FALLBACKS[action];
  }

  if (
    code === "same_password" ||
    message.includes("new password should be different from the old password") ||
    message.includes("different from the old")
  ) {
    return "Mật khẩu mới đang trùng mật khẩu cũ. Hãy chọn mật khẩu khác.";
  }

  if (
    code === "weak_password" ||
    message.includes("password should be at least") ||
    message.includes("weak password")
  ) {
    return "Mật khẩu cần tối thiểu 8 ký tự, gồm cả chữ và số.";
  }

  if (isUnverifiedEmailError(error)) {
    return "Email chưa được xác minh.";
  }

  if (isExistingAccountError(error)) {
    return "Email này đã tồn tại. Hãy đăng nhập hoặc đặt lại mật khẩu.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    code === "over_sms_send_rate_limit" ||
    status === 429 ||
    message.includes("only request this after") ||
    message.includes("rate limit") ||
    message.includes("too many requests") ||
    message.includes("for security purposes")
  ) {
    return "Bạn thao tác quá nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.";
  }

  if (
    code === "invalid_credentials" ||
    message.includes("invalid login credentials") ||
    message.includes("invalid email or password")
  ) {
    return "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.";
  }

  if (
    message.includes("already confirmed") ||
    message.includes("already verified")
  ) {
    return "Email này đã được xác minh. Bạn có thể đăng nhập ngay.";
  }

  if (
    code === "session_not_found" ||
    code === "bad_jwt" ||
    message.includes("auth session missing") ||
    message.includes("session missing")
  ) {
    return action === "update_password"
      ? "Phiên đặt lại mật khẩu đã hết hạn. Hãy yêu cầu liên kết mới."
      : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  }

  if (
    code === "otp_expired" ||
    code === "otp_disabled" ||
    code === "flow_state_expired" ||
    message.includes("token has expired") ||
    message.includes("expired") ||
    message.includes("invalid token") ||
    message.includes("invalid otp") ||
    message.includes("otp")
  ) {
    if (action === "verify_otp") {
      return "Mã xác minh chưa đúng hoặc đã hết hạn. Hãy kiểm tra lại hoặc gửi mã mới.";
    }
    if (action === "update_password") {
      return "Liên kết đặt lại mật khẩu đã hết hạn. Hãy yêu cầu liên kết mới.";
    }
    return "Mã hoặc liên kết xác thực đã hết hạn. Vui lòng thử lại.";
  }

  if (
    code === "email_address_invalid" ||
    message.includes("invalid email") ||
    message.includes("unable to validate email") ||
    (message.includes("email address") && message.includes("invalid"))
  ) {
    return "Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.";
  }

  if (
    code === "signup_disabled" ||
    message.includes("signups not allowed")
  ) {
    return "Hệ thống đang tạm khóa đăng ký mới. Vui lòng thử lại sau.";
  }

  if (
    code === "user_banned" ||
    message.includes("banned")
  ) {
    return "Tài khoản này đang bị tạm khóa. Vui lòng liên hệ Hỗ trợ.";
  }

  if (
    code === "user_not_found" ||
    message.includes("user not found")
  ) {
    return "Không tìm thấy tài khoản tương ứng với email này.";
  }

  if (
    (status !== null && status >= 500) ||
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("timeout") ||
    message.includes("load failed")
  ) {
    return "Kết nối đang tạm gián đoạn. Vui lòng thử lại sau ít phút.";
  }

  return ACTION_FALLBACKS[action];
}
