"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, RegisterInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { AuthShell } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/ui/GoogleButton";
import { Alert } from "@/components/ui/Alert";
import { Loader2 } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const { signUp, signInWithGoogle, setPendingEmail } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [existingAccount, setExistingAccount] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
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
        if (res.error?.includes("tồn tại") || res.error?.includes("already registered")) {
          setExistingAccount(true);
        } else {
          setServerError(res.error || "Gửi yêu cầu thất bại. Vui lòng thử lại.");
        }
        return;
      }

      setPendingEmail(data.email);
      router.push("/verify");
    } catch {
      setServerError("Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.");
    }
  };

  return (
    <AuthShell>
      <div className="max-w-md w-full mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Tạo tài khoản
          </h1>
          <p className="text-sm text-muted mt-1">
            Xác minh email để bắt đầu sử dụng TutorBridge.
          </p>
        </div>

        {existingAccount && (
          <Alert type="info">
            Nếu bạn đã có tài khoản, hãy{" "}
            <Link href="/sign-in" className="font-bold underline">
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
            <label htmlFor="email" className="block text-xs font-bold text-ink">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="ten@example.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
              className={`w-full min-h-[46px] px-3.5 py-2 text-sm rounded-lg border bg-white text-ink transition-colors ${
                errors.email ? "border-error focus:ring-error" : "border-[#8e9bb0]"
              }`}
            />
            {errors.email && (
              <p className="text-xs text-error font-medium">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="password" className="block text-xs font-bold text-ink">
              Mật khẩu
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự, có chữ và số"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
              className={`w-full min-h-[46px] px-3.5 py-2 text-sm rounded-lg border bg-white text-ink transition-colors ${
                errors.password ? "border-error focus:ring-error" : "border-[#8e9bb0]"
              }`}
            />
            {errors.password && (
              <p className="text-xs text-error font-medium">{errors.password.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="confirmation" className="block text-xs font-bold text-ink">
              Xác nhận mật khẩu
            </label>
            <input
              id="confirmation"
              type="password"
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              aria-invalid={Boolean(errors.confirmation)}
              {...register("confirmation")}
              className={`w-full min-h-[46px] px-3.5 py-2 text-sm rounded-lg border bg-white text-ink transition-colors ${
                errors.confirmation ? "border-error focus:ring-error" : "border-[#8e9bb0]"
              }`}
            />
            {errors.confirmation && (
              <p className="text-xs text-error font-medium">{errors.confirmation.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[46px] rounded-lg bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center justify-center gap-2 shadow-sm disabled:opacity-70 disabled:cursor-wait"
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

        <div className="pt-2 border-t border-line space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <GoogleButton onClick={() => signInWithGoogle()} disabled={isSubmitting} />
            <Link
              href="/sign-in"
              className="text-xs font-bold text-accent hover:underline py-2"
            >
              Đã có tài khoản? Đăng nhập
            </Link>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
