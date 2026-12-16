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
  sign_in: "Chưa thể đăng nhập lúc này. Vui lòng thử lại sau ít phút.",
  request_password_reset: "Chưa thể gửi yêu cầu lúc này. Vui lòng thử lại sau ít phút.",
  update_password: "Chưa thể cập nhật mật khẩu. Hãy thử lại hoặc yêu cầu liên kết mới.",
};

const RATE_LIMIT_CODES = new Set([
  "over_email_send_rate_limit",
  "over_request_rate_limit",
  "over_sms_send_rate_limit",
]);

const SESSION_EXPIRED_CODES = new Set([
  "session_expired",
  "session_not_found",
  "bad_jwt",
  "invalid_jwt",
  "refresh_token_not_found",
  "refresh_token_already_used",
]);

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

function isNetworkOrServerFailure(fields: {
  code: string;
  message: string;
  status: number | null;
}): boolean {
  const { code, message, status } = fields;
  if (
    status === 0 ||
    status === 408 ||
    (status !== null && status >= 500) ||
    code === "request_timeout"
  ) {
    return true;
  }
  const hasExplicitNonTimeoutCode = Boolean(code) && code !== "request_timeout";
  const isNonTimeout4xx = status !== null && status >= 400 && status < 500 && status !== 408;
  if (hasExplicitNonTimeoutCode || isNonTimeout4xx) {
    return false;
  }
  return (
    message.includes("failed to fetch") ||
    message.includes("fetch failed") ||
    message.includes("network") ||
    message.includes("timed out") ||
    message.includes("timeout") ||
    message.includes("load failed") ||
    message.includes("aborted")
  );
}

function isRateLimitFailure(fields: {
  code: string;
  message: string;
  status: number | null;
}): boolean {
  const { code, message, status } = fields;
  if (status === 429 || RATE_LIMIT_CODES.has(code)) {
    return true;
  }
  if (code) {
    return false;
  }
  return (
    message.includes("only request this after") ||
    message.includes("rate limit") ||
    message.includes("too many requests") ||
    message.includes("for security purposes")
  );
}

/**
 * Return true strictly for transient auth errors (rate-limit, timeout, network, 5xx)
 * where the UI should retain the form and let the user retry (e.g. UC-04 branch 2a).
 */
export function isRetryableAuthError(
  error: SupabaseAuthErrorLike | string | null | undefined,
): boolean {
  const fields = extractErrorFields(error);
  return isNetworkOrServerFailure(fields) || isRateLimitFailure(fields);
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
    message.includes("email này đã được đăng ký") ||
    message.includes("tài khoản với email này đã tồn tại")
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

function expiredOtpOrLinkMessage(action: AuthAction): string {
  if (action === "verify_otp") {
    return "Mã xác minh chưa đúng hoặc đã hết hạn. Hãy kiểm tra lại hoặc gửi mã mới.";
  }
  if (action === "update_password") {
    return "Liên kết đặt lại mật khẩu đã hết hạn. Hãy yêu cầu liên kết mới.";
  }
  return "Mã hoặc liên kết xác thực đã hết hạn. Vui lòng thử lại.";
}

function userNotFoundMessage(action: AuthAction): string {
  // Never confirm account non-existence during sign-in or password recovery.
  if (action === "sign_in") {
    return "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.";
  }
  if (action === "request_password_reset") {
    return ACTION_FALLBACKS.request_password_reset;
  }
  return "Không tìm thấy tài khoản chờ xác minh cho email này.";
}

/**
 * Map Supabase Auth errors into concise, natural Vietnamese with strict precedence
 * (network/5xx -> rate limit -> exact error codes -> bounded patterns -> neutral fallback)
 * so zero raw English strings leak and errors are never misclassified by substring collision.
 */
export function mapAuthError(
  error: SupabaseAuthErrorLike | string | null | undefined,
  action: AuthAction,
): string {
  const fields = extractErrorFields(error);
  const { code, message, status } = fields;

  if (!code && !message && status === null) {
    return ACTION_FALLBACKS[action];
  }

  // 1. Transient transport / server availability failures take top precedence
  if (isNetworkOrServerFailure(fields)) {
    return "Kết nối đang tạm gián đoạn. Vui lòng thử lại sau ít phút.";
  }

  // 2. Rate limiting / security cooldown
  if (isRateLimitFailure(fields)) {
    return "Bạn thao tác quá nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.";
  }

  // 3. Exact Supabase GoTrue error codes (immune to user email echo in message text)
  if (code === "same_password") {
    return "Mật khẩu mới đang trùng mật khẩu cũ. Hãy chọn mật khẩu khác.";
  }
  if (code === "weak_password") {
    return "Mật khẩu chưa đủ mạnh hoặc quá phổ biến. Hãy chọn mật khẩu khác khó đoán hơn.";
  }
  if (code === "email_not_confirmed") {
    return "Email chưa được xác minh.";
  }
  if (code === "user_already_exists" || code === "email_exists") {
    return "Email này đã được đăng ký. Hãy đăng nhập hoặc đặt lại mật khẩu.";
  }
  if (code === "email_address_invalid") {
    return "Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.";
  }
  if (code === "signup_disabled" || code === "otp_disabled") {
    return "Hệ thống đang tạm khóa đăng ký mới. Vui lòng thử lại sau.";
  }
  if (code === "user_banned") {
    return "Tài khoản này đang bị tạm khóa. Vui lòng liên hệ Hỗ trợ.";
  }
  if (code === "invalid_credentials") {
    return "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.";
  }
  if (SESSION_EXPIRED_CODES.has(code)) {
    return action === "update_password"
      ? "Phiên đặt lại mật khẩu đã hết hạn. Hãy yêu cầu liên kết mới."
      : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  }
  if (code === "otp_expired" || code === "flow_state_expired") {
    return expiredOtpOrLinkMessage(action);
  }
  if (code === "user_not_found") {
    return userNotFoundMessage(action);
  }

  // 4. Bounded message patterns when GoTrue omits an explicit code
  if (
    message.includes("new password should be different") ||
    message.includes("different from the old")
  ) {
    return "Mật khẩu mới đang trùng mật khẩu cũ. Hãy chọn mật khẩu khác.";
  }
  if (
    message.includes("known to be weak") ||
    message.includes("weak password") ||
    message.includes("password should be at least")
  ) {
    return "Mật khẩu chưa đủ mạnh hoặc quá phổ biến. Hãy chọn mật khẩu khác khó đoán hơn.";
  }
  if (isUnverifiedEmailError(error)) {
    return "Email chưa được xác minh.";
  }
  if (isExistingAccountError(error)) {
    return "Email này đã được đăng ký. Hãy đăng nhập hoặc đặt lại mật khẩu.";
  }
  if (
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
    message.includes("unable to validate email") ||
    message.includes("invalid email") ||
    (message.includes("email address") && message.includes("invalid"))
  ) {
    return "Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.";
  }
  if (message.includes("signups not allowed")) {
    return "Hệ thống đang tạm khóa đăng ký mới. Vui lòng thử lại sau.";
  }
  if (
    message.includes("auth session missing") ||
    message.includes("session missing") ||
    message.includes("session has expired") ||
    message.includes("invalid refresh token")
  ) {
    return action === "update_password"
      ? "Phiên đặt lại mật khẩu đã hết hạn. Hãy yêu cầu liên kết mới."
      : "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  }
  if (
    message.includes("token has expired") ||
    message.includes("invalid token") ||
    message.includes("invalid otp") ||
    message.includes("otp expired") ||
    message.includes("email link is invalid or has expired")
  ) {
    return expiredOtpOrLinkMessage(action);
  }
  if (message.includes("user is banned") || message.includes("user banned")) {
    return "Tài khoản này đang bị tạm khóa. Vui lòng liên hệ Hỗ trợ.";
  }
  if (message.includes("user not found")) {
    return userNotFoundMessage(action);
  }

  return ACTION_FALLBACKS[action];
}
