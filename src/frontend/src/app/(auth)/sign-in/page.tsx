"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInSchema, SignInInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { safeReturnPath, authDestination } from "@/lib/authReturn";
import { AuthShell } from "@/components/auth/AuthShell";
import { GoogleButton } from "@/components/ui/GoogleButton";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { Alert } from "@/components/ui/Alert";
import { Loader2 } from "lucide-react";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = safeReturnPath(searchParams.get("next"));
  const resetSuccess = searchParams.get("reset") === "success";
  const oauthError = searchParams.get("error");
  const oauthErrorMessage = oauthError
    ? "Đăng nhập bằng Google chưa hoàn tất hoặc phiên xác thực đã hết hạn. Vui lòng thử lại."
    : null;

  const { signIn, signInWithGoogle } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [unverifiedAlert, setUnverifiedAlert] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
    mode: "onBlur",
    resolver: zodResolver(signInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: SignInInput) => {
    setServerError(null);
    setUnverifiedAlert(false);

    try {
      const res = await signIn(data.email, data.password);
      if (!res.success) {
        if (res.unverified) {
          setUnverifiedAlert(true);
        } else {
          setServerError(res.error || "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.");
        }
        return;
      }

      router.push(searchParams.has("next") ? nextUrl : res.isAdmin ? "/admin" : "/");
    } catch {
      setServerError("Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.");
    }
  };

  const handleGoogleSignIn = async () => {
    setServerError(null);
    setUnverifiedAlert(false);
    try {
      if (await signInWithGoogle(nextUrl)) router.push(nextUrl);
    } catch {
      setServerError("Đăng nhập bằng Google chưa hoàn tất. Bạn có thể thử lại.");
    }
  };

  return (
    <AuthShell>
      <div className="max-w-md w-full mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Đăng nhập
          </h1>
          <p className="text-sm text-muted mt-1 text-balance">
            Dùng email và mật khẩu hoặc Google.
          </p>
        </div>

        {resetSuccess && !serverError && !oauthErrorMessage && !unverifiedAlert && (
          <Alert type="success">
            Mật khẩu đã được cập nhật thành công! Bạn có thể đăng nhập ngay bằng mật khẩu mới.
          </Alert>
        )}

        {unverifiedAlert && (
          <Alert type="error">
            <div className="flex flex-col gap-1">
              <p className="m-0">Email của bạn chưa được xác minh.</p>
              <Link
                href={authDestination("/verify", nextUrl)}
                className="w-fit font-bold underline hover:text-[var(--accent-hover)] py-0.5 rounded-sm"
              >
                Nhấn vào đây để xác minh email
              </Link>
            </div>
          </Alert>
        )}

        {!unverifiedAlert && (serverError || oauthErrorMessage) && (
          <Alert type="error">{serverError || oauthErrorMessage}</Alert>
        )}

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
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              hasError={Boolean(errors.password)}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "password-error" : undefined}
              {...register("password")}
            />
            {errors.password && (
              <p id="password-error" role="alert" className="text-sm text-error font-bold">{errors.password.message}</p>
            )}
            <div className="flex justify-end pt-0.5">
              <Link
                href="/forgot-password"
                className="text-sm font-bold text-accent hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>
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
              "Đăng nhập"
            )}
          </button>
        </form>

        <div className="space-y-4">
          <div className="flex items-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            <span className="text-sm font-bold text-muted">Hoặc</span>
            <span className="h-px flex-1 bg-line" />
          </div>

          <GoogleButton onClick={handleGoogleSignIn} disabled={isSubmitting} className="w-full" />

          <p className="text-center text-sm text-muted">
            Chưa có tài khoản?{" "}
            <Link
              href={authDestination("/register", nextUrl)}
              className="font-bold text-accent hover:underline"
            >
              Đăng ký
            </Link>
          </p>
        </div>
      </div>
    </AuthShell>
  );
}

export default function SignInPage() {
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
      <SignInForm />
    </Suspense>
  );
}
