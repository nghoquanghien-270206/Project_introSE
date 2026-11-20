"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema, ForgotPasswordInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { AuthShell } from "@/components/auth/AuthShell";
import { Alert } from "@/components/ui/Alert";
import { Loader2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [submitted, setSubmitted] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    mode: "onBlur",
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (data: ForgotPasswordInput) => {
    setServerError(null);

    try {
      await requestPasswordReset(data.email);
      setSubmitted(true);
    } catch {
      setServerError("Chưa gửi được yêu cầu. Vui lòng kiểm tra kết nối và thử lại.");
    }
  };

  return (
    <AuthShell>
      <div className="max-w-md w-full mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Quên mật khẩu
          </h1>
          <p className="text-sm text-muted mt-1">
            Nhập email tài khoản để yêu cầu liên kết đặt lại mật khẩu.
          </p>
        </div>

        {submitted && (
          <div className="space-y-4">
            <Alert type="success">
              Nếu email đủ điều kiện, bạn sẽ nhận được liên kết đặt lại mật khẩu trong hộp thư.
            </Alert>
            <div className="p-3.5 bg-soft rounded-lg text-sm text-muted border border-line">
              <span className="font-bold text-ink">Thử nghiệm nguyên mẫu (Prototype):</span>{" "}
              Bạn có thể{" "}
              <Link href="/reset-password" className="text-accent font-bold underline">
                mở liên kết mẫu tại đây
              </Link>{" "}
              để kiểm tra giao diện đổi mật khẩu.
            </div>
          </div>
        )}

        {serverError && <Alert type="error">{serverError}</Alert>}

        {!submitted && (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1">
              <label htmlFor="email" className="block text-sm font-bold text-ink">
                Email tài khoản
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="ten@example.com"
                aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "email-error" : undefined}
                {...register("email")}
                className={`w-full min-h-[46px] px-3.5 py-2 text-sm rounded-lg border bg-surface text-ink transition-colors ${
                  errors.email ? "border-error focus:ring-error" : "border-line"
                }`}
              />
              {errors.email && (
                <p id="email-error" role="alert" className="text-sm text-error font-bold">{errors.email.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[46px] rounded-full bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 disabled:cursor-wait"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang gửi yêu cầu…
                </>
              ) : (
                "Gửi liên kết đặt lại"
              )}
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-line text-center">
          <Link href="/sign-in" className="text-sm font-bold text-accent hover:underline">
            Quay lại trang Đăng nhập
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}
