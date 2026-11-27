"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { verifyOtpSchema, VerifyOtpInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { useReturnPath } from "@/lib/useReturnPath";
import { authDestination } from "@/lib/authReturn";
import { AuthShell } from "@/components/auth/AuthShell";
import { Alert } from "@/components/ui/Alert";
import { Loader2 } from "lucide-react";

export default function VerifyPage() {
  const router = useRouter();
  const next = useReturnPath();
  const { pendingEmail, verifyOtp, resendOtp } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState<number>(0);

  // Mask destination email: e.g. "nhqhien@gmail.com" -> "n•••@gmail.com"
  const maskEmail = (emailStr: string) => {
    const parts = emailStr.split("@");
    if (parts.length !== 2) return "e•••@example.com";
    const name = parts[0];
    const domain = parts[1];
    return `${name.slice(0, 1)}•••@${domain}`;
  };

  const maskedEmail = maskEmail(pendingEmail || "learner@example.test");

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
      const res = await verifyOtp(pendingEmail, data.code);
      if (!res.success) {
        setServerError(res.error || "Mã xác minh chưa đúng hoặc đã hết hạn.");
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
      const targetEmail = pendingEmail || "learner@example.test";
      const res = await resendOtp(targetEmail);
      if (!res.success) {
        if (res.error?.toLowerCase().includes("rate limit") || res.error?.toLowerCase().includes("too many")) {
          setServerError("Bạn gửi yêu cầu quá nhanh. Vui lòng đợi 1 phút trước khi gửi lại.");
        } else {
          setServerError(res.error || "Chưa thể gửi lại mã xác minh. Vui lòng thử lại sau ít phút.");
        }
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
