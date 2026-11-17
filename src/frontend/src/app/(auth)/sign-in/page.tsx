"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInSchema, SignInInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthToggle } from "@/components/auth/AuthToggle";
import { GoogleButton } from "@/components/ui/GoogleButton";
import { Alert } from "@/components/ui/Alert";
import { Loader2, ShieldCheck } from "lucide-react";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/";

  const { signIn, signInWithGoogle, setAdminForDemo } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [unverifiedAlert, setUnverifiedAlert] = useState<boolean>(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput>({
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

      router.push(nextUrl);
    } catch {
      setServerError("Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng và thử lại.");
    }
  };

  const handleGoogleSignIn = async () => {
    setServerError(null);
    try {
      await signInWithGoogle();
      router.push(nextUrl);
    } catch {
      setServerError("Đăng nhập bằng Google chưa hoàn tất. Bạn có thể thử lại.");
    }
  };

  return (
    <AuthShell>
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex justify-center">
          <AuthToggle current="sign-in" />
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            Đăng nhập
          </h1>
          <p className="text-sm text-muted mt-1">
            Dùng email và mật khẩu hoặc tiếp tục với Google.
          </p>
        </div>

        {unverifiedAlert && (
          <Alert type="error">
            Email của bạn chưa được xác minh.{" "}
            <Link href="/verify" className="font-bold underline">
              Nhấn vào đây để xác minh email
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
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block text-xs font-bold text-ink">
                Mật khẩu
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-accent hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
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
              "Đăng nhập"
            )}
          </button>
        </form>

        <div className="pt-2 border-t border-line space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <GoogleButton onClick={handleGoogleSignIn} disabled={isSubmitting} />
            <Link
              href="/register"
              className="text-xs font-bold text-accent hover:underline py-2"
            >
              Chưa có tài khoản? Đăng ký
            </Link>
          </div>

          {/* Evaluator / Admin Demo Shortcut */}
          <div className="pt-2 border-t border-dashed border-[#d4dbe8]">
            <button
              type="button"
              onClick={async () => {
                await setAdminForDemo(true);
                router.push("/admin");
              }}
              className="w-full py-2.5 px-3 rounded-lg border border-[#d5bf87] bg-[#fbf4e8] hover:bg-[#f2dea0]/40 text-ink text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
            >
              <ShieldCheck className="w-4 h-4 text-[#214aa5]" />
              <span>🛡️ Đăng nhập thử nghiệm quyền Quản trị viên (Admin Seed)</span>
            </button>
          </div>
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
