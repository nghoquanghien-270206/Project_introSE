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
  signIn: vi.fn(),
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
import SignInPage from "@/app/(auth)/sign-in/page";
import VerifyPage from "@/app/(auth)/verify/page";

describe("Auth pages (UC-04 forgot-password retryable errors, register duplicate, verify email & resend lock)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockSearchParams = new URLSearchParams();
    authMock.pendingEmail = "";
    authMock.signIn.mockResolvedValue({ success: true });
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

  it("SignInPage renders unified /icon.svg brand logo without priority preload and separates unverified-email notice into two aligned lines", async () => {
    const user = userEvent.setup();
    authMock.signIn.mockResolvedValueOnce({
      success: false,
      unverified: true,
      error: "Email chưa được xác minh.",
    });

    const { container } = render(<SignInPage />);
    const brandImg = container.querySelector('.brand-art img[src="/icon.svg"]');
    expect(brandImg).toBeInTheDocument();
    expect(brandImg).toHaveAttribute("alt", "");
    expect(brandImg).toHaveAttribute("width", "84");
    expect(brandImg).toHaveAttribute("height", "84");
    expect(brandImg).toHaveAttribute("loading", "lazy");
    expect(brandImg).not.toHaveAttribute("fetchpriority", "high");

    await user.type(screen.getByLabelText("Email"), "unverified@example.com");
    await user.type(screen.getByLabelText("Mật khẩu"), "TutorBridge2026");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    const notice = await screen.findByText("Email của bạn chưa được xác minh.");
    const verifyLink = screen.getByRole("link", { name: "Nhấn vào đây để xác minh email" });
    expect(notice.tagName).toBe("P");
    expect(notice).toHaveClass("m-0");
    expect(verifyLink).toHaveAttribute("href", "/verify?next=%2F");
    expect(notice.parentElement).toBe(verifyLink.parentElement);
    expect(notice.parentElement).toHaveClass("flex", "flex-col", "gap-1");
    expect(verifyLink).toHaveClass(
      "w-fit",
      "font-bold",
      "underline",
      "hover:text-[var(--accent-hover)]",
      "py-0.5",
      "rounded-sm",
    );
    expect(verifyLink).not.toHaveClass("-my-1");
  });

  it("SignInPage never stacks overlapping alert banners across reset success, OAuth error, unverified email, and Google retry", async () => {
    const user = userEvent.setup();
    mockSearchParams = new URLSearchParams("reset=success");
    authMock.signIn.mockResolvedValueOnce({
      success: false,
      unverified: true,
      error: "Email chưa được xác minh.",
    });
    authMock.signInWithGoogle.mockRejectedValueOnce(new Error("OAuth error"));

    const { unmount } = render(<SignInPage />);
    expect(screen.getByRole("status")).toHaveTextContent(/Mật khẩu đã được cập nhật thành công/i);

    await user.type(screen.getByLabelText("Email"), "unverified@example.com");
    await user.type(screen.getByLabelText("Mật khẩu"), "TutorBridge2026");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    expect(await screen.findByText("Email của bạn chưa được xác minh.")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Tiếp tục với Google" }));

    expect(
      await screen.findByText("Đăng nhập bằng Google chưa hoàn tất. Bạn có thể thử lại."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Email của bạn chưa được xác minh.")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    unmount();

    mockSearchParams = new URLSearchParams("error=oauth_failed");
    authMock.signIn.mockResolvedValueOnce({
      success: false,
      unverified: true,
      error: "Email chưa được xác minh.",
    });

    render(<SignInPage />);
    expect(
      screen.getByText(/Đăng nhập bằng Google chưa hoàn tất hoặc phiên xác thực đã hết hạn/i),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Email"), "unverified@example.com");
    await user.type(screen.getByLabelText("Mật khẩu"), "TutorBridge2026");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    expect(await screen.findByText("Email của bạn chưa được xác minh.")).toBeInTheDocument();
    expect(
      screen.queryByText(/Đăng nhập bằng Google chưa hoàn tất hoặc phiên xác thực đã hết hạn/i),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
