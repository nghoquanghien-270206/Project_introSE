import { describe, expect, it } from "vitest";
import {
  isExistingAccountError,
  isUnverifiedEmailError,
  mapAuthError,
} from "../authErrors";

describe("authErrors (centralized Vietnamese Supabase Auth error mapper)", () => {
  it("maps same-password error on password update into concise natural Vietnamese", () => {
    const msg = mapAuthError(
      { code: "same_password", message: "New password should be different from the old password." },
      "update_password",
    );
    expect(msg).toBe("Mật khẩu mới đang trùng mật khẩu cũ. Hãy chọn mật khẩu khác.");
  });

  it("maps existing account errors cleanly and flags isExistingAccountError", () => {
    const raw = { code: "user_already_exists", message: "User already registered" };
    expect(isExistingAccountError(raw)).toBe(true);
    const mapped = mapAuthError(raw, "sign_up");
    expect(mapped).toContain("tồn tại");
    expect(isExistingAccountError(mapped)).toBe(true);
  });

  it("maps rate-limit cooldown errors without leaking raw seconds or English", () => {
    const msg = mapAuthError(
      {
        code: "over_email_send_rate_limit",
        status: 429,
        message: "For security purposes, you can only request this after 56 seconds.",
      },
      "resend_otp",
    );
    expect(msg).toBe("Bạn thao tác quá nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.");
    expect(msg).not.toMatch(/security|seconds|request/i);
  });

  it("maps expired/invalid OTP and recovery link errors by action context", () => {
    expect(
      mapAuthError({ message: "Token has expired or is invalid" }, "verify_otp"),
    ).toContain("Mã xác minh");
    expect(
      mapAuthError({ message: "Token has expired or is invalid" }, "update_password"),
    ).toContain("Liên kết đặt lại mật khẩu");
  });

  it("detects unverified email errors cleanly", () => {
    const raw = { code: "email_not_confirmed", message: "Email not confirmed" };
    expect(isUnverifiedEmailError(raw)).toBe(true);
    expect(mapAuthError(raw, "sign_in")).toBe("Email chưa được xác minh.");
  });

  it("maps network failures and never leaks unknown raw English Supabase messages", () => {
    expect(mapAuthError({ message: "Failed to fetch" }, "sign_in")).toContain("Kết nối");
    expect(mapAuthError({ status: 503, message: "Service Unavailable" }, "sign_up")).toContain(
      "Kết nối",
    );

    const unknown = mapAuthError(
      { message: "Unexpected GoTrue internal failure: pq: connection reset" },
      "update_password",
    );
    expect(unknown).not.toMatch(/GoTrue|Unexpected|connection/i);
    expect(unknown).toContain("Chưa thể cập nhật mật khẩu");
  });
});
