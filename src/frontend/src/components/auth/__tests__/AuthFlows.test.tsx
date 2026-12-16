import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const routerPushMock = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPushMock, replace: vi.fn() }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock("@/lib/useReturnPath", () => ({
  useReturnPath: () => "/",
}));

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {},
}));

const authMock = {
  pendingEmail: "",
  setPendingEmail: vi.fn(),
  signUp: vi.fn(),
  signInWithGoogle: vi.fn(),
  verifyOtp: vi.fn(),
  resendOtp: vi.fn(),
  requestPasswordReset: vi.fn(),
};

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => authMock,
}));

import ForgotPasswordPage from "@/app/(auth)/forgot-password/page";
import RegisterPage from "@/app/(auth)/register/page";
import VerifyPage from "@/app/(auth)/verify/page";

describe("Auth pages (UC-04 forgot-password retryable errors, register duplicate, verify email & resend lock)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockSearchParams = new URLSearchParams();
    authMock.pendingEmail = "";
    authMock.signUp.mockResolvedValue({ success: true });
    authMock.verifyOtp.mockResolvedValue({ success: true });
    authMock.resendOtp.mockResolvedValue({ success: true });
    authMock.requestPasswordReset.mockResolvedValue({ success: true });
  });

  it("ForgotPasswordPage keeps form visible and shows error on retryable 429/503 failures (UC-04 2a)", async () => {
    const user = userEvent.setup();
    authMock.requestPasswordReset.mockResolvedValueOnce({
      success: false,
      retryable: true,
      error: "Bạn thao tác quá nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại.",
    });

    render(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText("Email tài khoản"), "member@example.com");
    await user.click(screen.getByRole("button", { name: "Gửi liên kết đặt lại" }));

    expect(
      await screen.findByText("Bạn thao tác quá nhanh. Vui lòng đợi khoảng 1 phút rồi thử lại."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Gửi liên kết đặt lại" })).toBeInTheDocument();
    expect(screen.queryByText(/Nếu email đủ điều kiện/i)).not.toBeInTheDocument();
  });

  it("ForgotPasswordPage shows neutral anti-enumeration notice on non-retryable missing-account failures (UC-04 2b)", async () => {
    const user = userEvent.setup();
    authMock.requestPasswordReset.mockResolvedValueOnce({
      success: false,
      retryable: false,
      error: "Chưa thể gửi yêu cầu lúc này. Vui lòng thử lại sau ít phút.",
    });

    render(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText("Email tài khoản"), "missing@example.com");
    await user.click(screen.getByRole("button", { name: "Gửi liên kết đặt lại" }));

    expect(await screen.findByText(/Nếu email đủ điều kiện/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Gửi liên kết đặt lại" })).not.toBeInTheDocument();
  });

  it("RegisterPage displays existing-account guidance banner on structured existingAccount=true (silent duplicate)", async () => {
    const user = userEvent.setup();
    authMock.signUp.mockResolvedValueOnce({
      success: false,
      existingAccount: true,
      error: "Email này đã được đăng ký. Hãy đăng nhập hoặc đặt lại mật khẩu.",
    });

    render(<RegisterPage />);
    await user.type(screen.getByLabelText("Email"), "existing@example.com");
    await user.type(screen.getByLabelText("Mật khẩu"), "TutorBridge2026");
    await user.type(screen.getByLabelText("Xác nhận mật khẩu"), "TutorBridge2026");
    await user.click(screen.getByRole("button", { name: "Gửi mã xác minh" }));

    expect(await screen.findByText(/Nếu bạn đã có tài khoản/i)).toBeInTheDocument();
    expect(routerPushMock).not.toHaveBeenCalled();
  });

  it("VerifyPage prioritizes fresh pendingEmail over stale sessionStorage and blocks double-click resends", async () => {
    const user = userEvent.setup();
    window.sessionStorage.setItem("tb_pending_email", "stale-typo@example.com");
    authMock.pendingEmail = "fresh-user@example.com";

    let resolveResend!: (value: { success: boolean }) => void;
    authMock.resendOtp.mockImplementationOnce(
      () =>
        new Promise<{ success: boolean }>((resolve) => {
          resolveResend = resolve;
        }),
    );

    render(<VerifyPage />);
    expect(screen.getByText("f•••@example.com")).toBeInTheDocument();

    const resendBtn = screen.getByRole("button", { name: "Gửi lại mã xác minh" });
    await user.click(resendBtn);
    await user.click(resendBtn);

    expect(authMock.resendOtp).toHaveBeenCalledTimes(1);
    expect(authMock.resendOtp).toHaveBeenCalledWith("fresh-user@example.com");
    expect(resendBtn).toBeDisabled();

    resolveResend({ success: true });
    await waitFor(() => {
      expect(screen.getByText("Đã gửi mã xác minh mới vào hộp thư của bạn.")).toBeInTheDocument();
    });
  });

  it("VerifyPage never falls back to learner@example.test in live Supabase mode when no email context exists", () => {
    render(<VerifyPage />);
    expect(screen.queryByText(/learner@example\.test|l•••@example\.test/)).not.toBeInTheDocument();
    expect(screen.getByText(/Chưa có email chờ xác minh/i)).toBeInTheDocument();
    const submitBtn = screen.getByRole("button", { name: "Xác minh" });
    expect(submitBtn).toBeDisabled();
    expect(submitBtn.className).toContain("disabled:cursor-not-allowed");
    expect(submitBtn.className).not.toContain("disabled:cursor-wait");
  });

  it("VerifyPage hydrates sessionStorage safely inside effect and blocks same-tick double clicks via ref", async () => {
    window.sessionStorage.setItem("tb_pending_email", "stored@example.com");
    let resolveResend!: (value: { success: boolean }) => void;
    authMock.resendOtp.mockImplementationOnce(
      () =>
        new Promise<{ success: boolean }>((resolve) => {
          resolveResend = resolve;
        }),
    );

    render(<VerifyPage />);
    expect(await screen.findByText("s•••@example.com")).toBeInTheDocument();

    const resendBtn = screen.getByRole("button", { name: "Gửi lại mã xác minh" });
    // Two synchronous clicks in the exact same tick before React flushes resending=true
    fireEvent.click(resendBtn);
    fireEvent.click(resendBtn);
    expect(authMock.resendOtp).toHaveBeenCalledTimes(1);
    expect(authMock.resendOtp).toHaveBeenCalledWith("stored@example.com");

    resolveResend({ success: true });
    await waitFor(() => {
      expect(screen.getByText("Đã gửi mã xác minh mới vào hộp thư của bạn.")).toBeInTheDocument();
    });
  });

  it("VerifyPage tolerates blocked sessionStorage without throwing", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Blocked", "SecurityError");
    });
    try {
      render(<VerifyPage />);
      expect(screen.getByText(/Chưa có email chờ xác minh/i)).toBeInTheDocument();
    } finally {
      spy.mockRestore();
    }
  });
});
