"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { verifyOtpSchema, VerifyOtpInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { mapAuthError } from "@/lib/authErrors";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useReturnPath } from "@/lib/useReturnPath";
import { authDestination } from "@/lib/authReturn";
import { AuthShell } from "@/components/auth/AuthShell";
import { Alert } from "@/components/ui/Alert";
import { Loader2 } from "lucide-react";

function VerifyForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = useReturnPath();
  const { pendingEmail, verifyOtp, resendOtp, setPendingEmail } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<number>(0);
  const [resending, setResending] = useState<boolean>(false);
  const resendingRef = useRef<boolean>(false);

  // 1. Khởi tạo thuần đồng bộ giữa SSR và Client (không đọc sessionStorage trong initializer để tránh lệch hydration)
  const emailParam = (searchParams.get("email") || "").trim();
  const [activeEmail, setActiveEmail] = useState<string>(
    () => emailParam || pendingEmail.trim() || (isSupabaseConfigured ? "" : "learner@example.test"),
  );

  // 2. Đồng bộ email từ/vào sessionStorage trong useEffect (bọc try/catch) để F5 trang không mất email đang xác minh
  useEffect(() => {
    let resolved = emailParam || pendingEmail.trim();
    if (!resolved && typeof window !== "undefined") {
      try {
        resolved = (sessionStorage.getItem("tb_pending_email") || "").trim();
      } catch {
        // Ignore storage restrictions in private browsing
      }
    }
    if (!resolved && !isSupabaseConfigured) {
      resolved = "learner@example.test";
    }

    setActiveEmail(resolved);
    if (typeof window !== "undefined" && resolved) {
      try {
        sessionStorage.setItem("tb_pending_email", resolved);
      } catch {
        // Ignore storage quota / private-mode restrictions
      }
    }
    if (setPendingEmail && resolved && resolved !== pendingEmail) {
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
    if (!activeEmail) {
      setServerError("Không tìm thấy địa chỉ email cần xác minh. Hãy quay lại đăng ký hoặc đăng nhập.");
      return;
    }
    setServerError(null);
    setSuccessNotice(null);

    try {
      const res = await verifyOtp(activeEmail, data.code);
      if (!res.success) {
        setServerError(res.error || mapAuthError(null, "verify_otp"));
        return;
      }

      router.push(next);
    } catch {
      setServerError("Không thể kết nối máy chủ để xác minh mã. Vui lòng thử lại.");
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resendingRef.current || !activeEmail) return;
    resendingRef.current = true;
    setResending(true);
    setServerError(null);
    setSuccessNotice(null);

    try {
      const res = await resendOtp(activeEmail);
      if (!res.success) {
        setServerError(res.error || mapAuthError(null, "resend_otp"));
        return;
      }
      setSuccessNotice("Đã gửi mã xác minh mới vào hộp thư của bạn.");
      setCooldown(60); // 60s cooldown
    } catch {
      setServerError("Chưa thể gửi lại mã. Vui lòng thử lại sau ít phút.");
    } finally {
      resendingRef.current = false;
      setResending(false);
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
            {activeEmail ? (
              <>
                Nhập mã xác minh OTP đã gửi đến{" "}
                <strong className="text-ink font-bold">{maskedEmail}</strong>.
              </>
            ) : (
              "Chưa có email chờ xác minh. Hãy quay lại đăng ký hoặc đăng nhập."
            )}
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
            disabled={isSubmitting || !activeEmail}
            className={`w-full min-h-[46px] rounded-full bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 ${
              isSubmitting ? "disabled:cursor-wait" : "disabled:cursor-not-allowed"
            }`}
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
            disabled={cooldown > 0 || resending || !activeEmail}
            className="text-accent hover:underline disabled:text-muted disabled:no-underline py-2"
          >
            {resending
              ? "Đang gửi lại mã…"
              : cooldown > 0
                ? `Gửi lại mã sau (${cooldown}s)`
                : "Gửi lại mã xác minh"}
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
