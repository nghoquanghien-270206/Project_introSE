import { describe, expect, it } from "vitest";
import {
  isExistingAccountError,
  isRetryableAuthError,
  isUnverifiedEmailError,
  mapAuthError,
} from "../authErrors";

describe("authErrors (strict precedence Vietnamese Supabase Auth error mapper)", () => {
  it("maps same-password error on password update into concise natural Vietnamese", () => {
    const msg = mapAuthError(
      { code: "same_password", message: "New password should be different from the old password." },
      "update_password",
    );
    expect(msg).toBe("Mật khẩu mới đang trùng mật khẩu cũ. Hãy chọn mật khẩu khác.");
  });

  it("maps weak_password (including HIBP leaked phrasing) without contradicting 8-char Zod rule", () => {
    const byCode = mapAuthError(
      { code: "weak_password", message: "Password is known to be weak and easy to guess." },
      "sign_up",
    );
    const byMsg = mapAuthError(
      { message: "Password is known to be weak and easy to guess, please choose a different one." },
      "update_password",
    );
    expect(byCode).toContain("chưa đủ mạnh");
    expect(byMsg).toContain("chưa đủ mạnh");
  });

  it("maps existing account errors cleanly and rejects false positives (identit / không tồn tại)", () => {
    const raw = { code: "user_already_exists", message: "User already registered" };
    expect(isExistingAccountError(raw)).toBe(true);
    const mapped = mapAuthError(raw, "sign_up");
    expect(mapped).toContain("đã được đăng ký");
    expect(isExistingAccountError(mapped)).toBe(true);

    // Must NOT misclassify identity_not_found, DB 500 identities errors, or negated Vietnamese text
    expect(isExistingAccountError({ code: "identity_not_found", message: "Identity not found" })).toBe(false);
    expect(isExistingAccountError({ status: 500, message: "Database error loading user identities" })).toBe(false);
    expect(isExistingAccountError("Tài khoản không tồn tại.")).toBe(false);
  });

  it("enforces precedence: 5xx/network/408/invalid email/signup_disabled beat OTP substring matches", () => {
    // Email echoing "otp" must map to invalid email, not expired OTP
    expect(
      mapAuthError(
        { code: "email_address_invalid", status: 400, message: 'Email address "info@hotpot.vn" is invalid' },
        "sign_up",
      ),
    ).toBe("Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.");

    // Emails echoing "network", "timeout", "aborted", or "rate limit" on 4xx GoTrue errors
    // must NOT be hijacked as retryable network/rate-limit errors
    for (const echoed of [
      'Email address "admin@network.vn" is invalid',
      'Email address "timeout@example.com" is invalid',
      'Email address "aborted@example.com" is invalid',
      'Email address "rate-limit@example.com" is invalid',
    ]) {
      const errWithCode = { code: "email_address_invalid", status: 400, message: echoed };
      expect(isRetryableAuthError(errWithCode)).toBe(false);
      expect(mapAuthError(errWithCode, "sign_up")).toBe(
        "Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.",
      );

      const err400NoCode = { status: 400, message: echoed };
      expect(isRetryableAuthError(err400NoCode)).toBe(false);
      expect(mapAuthError(err400NoCode, "sign_up")).toBe(
        "Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.",
      );
    }

    // otp_disabled / Signups not allowed for otp must map to signup disabled
    expect(
      mapAuthError(
        { code: "otp_disabled", message: "Signups not allowed for otp" },
        "sign_up",
      ),
    ).toBe("Hệ thống đang tạm khóa đăng ký mới. Vui lòng thử lại sau.");

    // Server 500 containing "OTP" must map to connection/service disruption
    expect(
      mapAuthError(
        { status: 500, message: "Error sending OTP email" },
        "sign_up",
      ),
    ).toBe("Kết nối đang tạm gián đoạn. Vui lòng thử lại sau ít phút.");

    // session_expired must map to session-expired, not OTP-expired
    expect(
      mapAuthError(
        { code: "session_expired", message: "Session has expired" },
        "sign_in",
      ),
    ).toBe("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  });

  it("handles AuthRetryableFetchError (status 0) and 408 timeout without blaming credentials on sign_in", () => {
    const aborted = { status: 0, message: "The user aborted a request." };
    const fetchFailed = { status: 0, message: "fetch failed" };
    const timedOut = { status: 408, code: "request_timeout", message: "Request timed out" };

    for (const err of [aborted, fetchFailed, timedOut]) {
      expect(isRetryableAuthError(err)).toBe(true);
      const msg = mapAuthError(err, "sign_in");
      expect(msg).toBe("Kết nối đang tạm gián đoạn. Vui lòng thử lại sau ít phút.");
      expect(msg).not.toContain("mật khẩu chưa đúng");
    }

    // Unknown sign_in errors must use neutral fallback, not blame password
    const unknownSignIn = mapAuthError({ code: "captcha_failed", message: "captcha verification process failed" }, "sign_in");
    expect(unknownSignIn).toBe("Chưa thể đăng nhập lúc này. Vui lòng thử lại sau ít phút.");
  });

  it("maps rate-limit cooldown errors cleanly and flags retryable=true", () => {
    const rateLimited = {
      code: "over_email_send_rate_limit",
      status: 429,
      message: "For security purposes, you can only request this after 56 seconds.",
    };
    expect(isRetryableAuthError(rateLimited)).toBe(true);
    const msg = mapAuthError(rateLimited, "resend_otp");
    expect(msg).toBe("Bạn thao tác quá nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.");
    expect(msg).not.toMatch(/security|seconds|request/i);
  });

  it("prevents account enumeration on user_not_found for sign_in and request_password_reset", () => {
    const notFound = { code: "user_not_found", message: "User not found" };
    expect(isRetryableAuthError(notFound)).toBe(false);
    expect(mapAuthError(notFound, "sign_in")).toBe("Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.");
    expect(mapAuthError(notFound, "request_password_reset")).not.toContain("Không tìm thấy");
    expect(mapAuthError(notFound, "verify_otp")).toContain("Không tìm thấy");
  });

  it("maps expired/invalid OTP and recovery link errors by action context", () => {
    expect(
      mapAuthError({ code: "otp_expired", message: "Token has expired or is invalid" }, "verify_otp"),
    ).toContain("Mã xác minh");
    expect(
      mapAuthError({ message: "Email link is invalid or has expired" }, "update_password"),
    ).toContain("Liên kết đặt lại mật khẩu");
  });

  it("detects unverified email errors cleanly and never leaks unknown GoTrue text", () => {
    const raw = { code: "email_not_confirmed", message: "Email not confirmed" };
    expect(isUnverifiedEmailError(raw)).toBe(true);
    expect(mapAuthError(raw, "sign_in")).toBe("Email chưa được xác minh.");

    const unknown = mapAuthError(
      { message: "Unexpected GoTrue internal failure: pq: connection reset" },
      "update_password",
    );
    expect(unknown).not.toMatch(/GoTrue|Unexpected|connection/i);
    expect(unknown).toContain("Chưa thể cập nhật mật khẩu");
  });
});
