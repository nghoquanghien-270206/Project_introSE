"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, RegisterInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { useReturnPath } from "@/lib/useReturnPath";
import { authDestination } from "@/lib/authReturn";
import { AuthShell } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/ui/GoogleButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Alert } from "@/components/ui/Alert";
import { Loader2 } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const next = useReturnPath();
  const { signUp, signInWithGoogle, setPendingEmail } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [existingAccount, setExistingAccount] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    mode: "onBlur",
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmation: "",
    },
  });

  const onSubmit = async (data: RegisterInput) => {
    setServerError(null);
    setExistingAccount(false);

    try {
      const res = await signUp(data.email, data.password);
      if (!res.success) {
        if (
          res.error?.includes("tồn tại") ||
          res.error?.toLowerCase().includes("already registered") ||
          res.error?.toLowerCase().includes("already in use") ||
          res.error?.toLowerCase().includes("user already exists") ||
          res.error?.toLowerCase().includes("identit")
        ) {
          setExistingAccount(true);
        } else {
          setServerError(res.error || "Gửi yêu cầu thất bại. Vui lòng thử lại.");
        }
        return;
      }

      setPendingEmail(data.email);
      router.push(authDestination("/verify", next) + "&email=" + encodeURIComponent(data.email));
    } catch {
      setServerError("Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.");
    }
  };

  return (
    <AuthShell>
      <div className="max-w-md w-full mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Tạo tài khoản
          </h1>
          <p className="text-sm text-muted mt-1">
            Xác minh email để bắt đầu sử dụng TutorBridge.
          </p>
        </div>

        {existingAccount && (
          <Alert type="info">
            Nếu bạn đã có tài khoản, hãy{" "}
            <Link href={authDestination("/sign-in", next)} className="font-bold underline">
              đăng nhập
            </Link>{" "}
            hoặc{" "}
            <Link href="/forgot-password" className="font-bold underline">
              đặt lại mật khẩu
            </Link>
            .
          </Alert>
        )}

        {serverError && <Alert type="error">{serverError}</Alert>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1">
            <label htmlFor="email" className="block text-sm font-bold text-ink">
              Email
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

          <div className="space-y-1">
            <label htmlFor="password" className="block text-sm font-bold text-ink">
              Mật khẩu
            </label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự, có chữ và số"
              hasError={Boolean(errors.password)}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : undefined}
              showLabel="Hiện mật khẩu"
              hideLabel="Ẩn mật khẩu"
              {...register("password")}
            />
            {errors.password && (
              <p id="password-error" role="alert" className="text-sm text-error font-bold">{errors.password.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="confirmation" className="block text-sm font-bold text-ink">
              Xác nhận mật khẩu
            </label>
            <PasswordInput
              id="confirmation"
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              hasError={Boolean(errors.confirmation)}
              aria-invalid={Boolean(errors.confirmation)}
              aria-describedby={errors.confirmation ? "confirmation-error" : undefined}
              showLabel="Hiện xác nhận mật khẩu"
              hideLabel="Ẩn xác nhận mật khẩu"
              {...register("confirmation")}
            />
            {errors.confirmation && (
              <p id="confirmation-error" role="alert" className="text-sm text-error font-bold">{errors.confirmation.message}</p>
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
                Đang xử lý…
              </>
            ) : (
              "Gửi mã xác minh"
            )}
          </button>
        </form>

        <div className="space-y-4">
          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            <span className="text-sm font-bold text-muted">Hoặc</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <GoogleButton
            onClick={async () => {
              try { if (await signInWithGoogle(next)) router.push(next); }
              catch { setServerError("Đăng nhập bằng Google chưa hoàn tất. Bạn có thể thử lại."); }
            }}
            disabled={isSubmitting}
            className="w-full"
          />

          <p className="text-center text-sm text-muted">
            Đã có tài khoản?{" "}
            <Link
              href={authDestination("/sign-in", next)}
              className="font-bold text-accent hover:underline"
            >
              Đăng nhập
            </Link>
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
