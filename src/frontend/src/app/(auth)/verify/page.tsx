"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { verifyOtpSchema, VerifyOtpInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { useReturnPath } from "@/lib/useReturnPath";
import { authDestination } from "@/lib/authReturn";
import { AuthShell } from "@/components/auth/AuthShell";
import { Alert } from "@/components/ui/Alert";
import { Loader2 } from "lucide-react";

const mapOtpError = (err?: string): string => {
  if (!err) return "Mã xác minh chưa đúng hoặc đã hết hạn.";
  const lower = err.toLowerCase();
  if (
    lower.includes("rate limit") ||
    lower.includes("too many") ||
    lower.includes("over_email_send_rate_limit")
  ) {
    return "Bạn gửi yêu cầu quá nhanh. Vui lòng đợi 1 phút trước khi gửi lại.";
  }
  if (
    lower.includes("expired") ||
    lower.includes("invalid") ||
    lower.includes("token") ||
    lower.includes("otp")
  ) {
    return "Mã xác minh chưa đúng hoặc đã hết hạn. Vui lòng kiểm tra lại.";
  }
  if (
    lower.includes("already confirmed") ||
    lower.includes("already verified")
  ) {
    return "Email này đã được xác minh. Bạn có thể đăng nhập ngay.";
  }
  if (lower.includes("not found")) {
    return "Không tìm thấy tài khoản tương ứng với email này.";
  }
  return err;
};

function VerifyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = useReturnPath();
  const { pendingEmail, verifyOtp, resendOtp, setPendingEmail } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<number>(0);

  // 1. Lấy email chờ xác minh theo thứ tự: searchParams.get("email") -> sessionStorage.getItem("tb_pending_email") -> pendingEmail -> "learner@example.test"
  const emailParam = searchParams.get("email");
  const [activeEmail, setActiveEmail] = useState<string>(() => {
    if (emailParam) return emailParam;
    if (typeof window !== "undefined") {
      const stored = sessionStorage.getItem("tb_pending_email");
      if (stored) return stored;
    }
    return pendingEmail || "learner@example.test";
  });

  // 2. Lưu email vào sessionStorage.setItem("tb_pending_email", email) khi render để người dùng F5 trang không bị mất email thật
  useEffect(() => {
    let resolved = emailParam;
    if (!resolved && typeof window !== "undefined") {
      resolved = sessionStorage.getItem("tb_pending_email");
    }
    if (!resolved) {
      resolved = pendingEmail;
    }
    if (!resolved) {
      resolved = "learner@example.test";
    }

    setActiveEmail(resolved);
    if (typeof window !== "undefined" && resolved) {
      sessionStorage.setItem("tb_pending_email", resolved);
    }
    if (setPendingEmail && resolved) {
      setPendingEmail(resolved);
    }
  }, [emailParam, pendingEmail, setPendingEmail]);

  // Mask destination email: e.g. "nhqhien@gmail.com" -> "n•••@gmail.com"
  const maskEmail = (emailStr: string) => {
    const parts = emailStr.split("@");
    if (parts.length !== 2) return "e•••@example.com";
    const name = parts[0];
    const domain = parts[1];
    return `${name.slice(0, 1)}•••@${domain}`;
  };

  const maskedEmail = maskEmail(activeEmail);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<VerifyOtpInput>({
    mode: "onBlur",
    resolver: zodResolver(verifyOtpSchema),
    defaultValues: {
      code: "",
    },
  });

  // Countdown timer effect
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const onSubmit = async (data: VerifyOtpInput) => {
    setServerError(null);
    setSuccessNotice(null);

    try {
      const res = await verifyOtp(activeEmail, data.code);
      if (!res.success) {
        setServerError(mapOtpError(res.error));
        return;
      }

      router.push(next);
    } catch {
      setServerError("Không thể kết nối máy chủ để xác minh mã. Vui lòng thử lại.");
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setServerError(null);
    setSuccessNotice(null);

    try {
      const res = await resendOtp(activeEmail);
      if (!res.success) {
        setServerError(mapOtpError(res.error) || "Chưa thể gửi lại mã xác minh. Vui lòng thử lại sau ít phút.");
        return;
      }
      setSuccessNotice("Đã gửi mã xác minh mới vào hộp thư của bạn.");
      setCooldown(60); // 60s cooldown
    } catch {
      setServerError("Chưa thể gửi lại mã. Vui lòng thử lại sau ít phút.");
    }
  };

  return (
    <AuthShell>
      <div className="max-w-md w-full mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Xác minh email
          </h1>
          <p className="text-sm text-muted mt-1">
            Nhập mã xác minh OTP đã gửi đến{" "}
            <strong className="text-ink font-bold">{maskedEmail}</strong>.
          </p>
        </div>

        {serverError && <Alert type="error">{serverError}</Alert>}
        {successNotice && <Alert type="success">{successNotice}</Alert>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1">
            <label htmlFor="code" className="block text-sm font-bold text-ink">
              Mã xác minh (OTP)
            </label>
            <input
              id="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={10}
              placeholder="Nhập mã xác minh (6–8 số)"
              aria-invalid={Boolean(errors.code)}
              aria-describedby={errors.code ? "code-error" : undefined}
              {...register("code")}
              className={`w-full min-h-[46px] text-center tracking-widest text-lg font-sans px-3.5 py-2 rounded-lg border bg-surface text-ink transition-colors ${
                errors.code ? "border-error focus:ring-error" : "border-line"
              }`}
            />
            {errors.code && (
              <p id="code-error" role="alert" className="text-sm text-error font-bold">{errors.code.message}</p>
            )}
            <p className="text-sm text-muted">
              Gợi ý: Nhập đủ mã gồm 6 đến 8 chữ số nhận qua email của bạn.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[46px] rounded-full bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 disabled:cursor-wait"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Đang xác minh…
              </>
            ) : (
              "Xác minh"
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-3 text-sm font-bold">
          <button
            type="button"
            onClick={handleResend}
            disabled={cooldown > 0}
            className="text-accent hover:underline disabled:text-muted disabled:no-underline py-2"
          >
            {cooldown > 0 ? `Gửi lại mã sau (${cooldown}s)` : "Gửi lại mã xác minh"}
          </button>

          <Link href={authDestination("/register", next)} className="text-muted hover:text-ink hover:underline py-2">
            Đổi địa chỉ email
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

export default function VerifyPage() {
  return (
    <Suspense
      fallback={
        <AuthShell>
          <div className="max-w-md w-full mx-auto p-8 text-center text-muted">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-accent" />
          </div>
        </AuthShell>
      }
    >
      <VerifyForm />
    </Suspense>
  );
}
