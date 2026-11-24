"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordSchema, ResetPasswordInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { AuthShell } from "@/components/auth/AuthShell";
import { Alert } from "@/components/ui/Alert";
import { Loader2, CheckCircle2 } from "lucide-react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const isExpired = searchParams.get("expired") === "true";
  const hasError = Boolean(searchParams.get("error"));

  const { updatePassword, signOut } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean>(false);
  const [isInvalidLink, setIsInvalidLink] = useState<boolean>(false);
  const [isCheckingLink, setIsCheckingLink] = useState<boolean>(true);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    mode: "onBlur",
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      confirmation: "",
    },
  });

  useEffect(() => {
    let cancelled = false;
    let subscription: { unsubscribe: () => void } | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const hash = typeof window !== "undefined" ? window.location.hash : "";
    if (isExpired || hasError || hash.includes("error=")) {
      setIsInvalidLink(true);
      setIsCheckingLink(false);
      return;
    }

    if (!isSupabaseConfigured) {
      const isDemo = searchParams.get("demo") === "1";
      setIsInvalidLink(!isDemo && isExpired);
      setIsCheckingLink(false);
      return;
    }

    const verifyResetLink = async () => {
      try {
        const code = searchParams.get("code");
        if (code) {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (cancelled) return;
          if (error || !data.session) {
            setIsInvalidLink(true);
          } else {
            setIsInvalidLink(false);
          }
          setIsCheckingLink(false);
          return;
        }

        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (cancelled) return;

        if (session) {
          setIsInvalidLink(false);
          setIsCheckingLink(false);
          return;
        }

        if (!hash.includes("access_token=")) {
          setIsInvalidLink(true);
          setIsCheckingLink(false);
          return;
        }

        const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
          if (cancelled) return;
          if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && nextSession) {
            if (timeoutId) clearTimeout(timeoutId);
            subscription?.unsubscribe();
            setIsInvalidLink(false);
            setIsCheckingLink(false);
          }
        });
        subscription = data.subscription;

        timeoutId = setTimeout(() => {
          if (cancelled) return;
          subscription?.unsubscribe();
          setIsInvalidLink(true);
          setIsCheckingLink(false);
        }, 2500);
      } catch {
        if (!cancelled) {
          setIsInvalidLink(true);
          setIsCheckingLink(false);
        }
      }
    };

    verifyResetLink();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      subscription?.unsubscribe();
    };
  }, [isExpired, hasError, searchParams]);

  if (isCheckingLink) {
    return (
      <AuthShell>
        <div className="max-w-md w-full mx-auto p-8 text-center text-muted">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-accent" />
        </div>
      </AuthShell>
    );
  }

  if (isInvalidLink) {
    return (
      <AuthShell>
        <div className="max-w-md w-full mx-auto space-y-6 text-center">
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Liên kết không hợp lệ
          </h1>
          <p className="text-sm text-muted">
            Liên kết đặt lại mật khẩu có thể đã hết hạn, không hợp lệ hoặc đã được sử dụng trước đó.
          </p>
          <div className="pt-2 flex flex-col gap-3">
            <Link
              href="/forgot-password"
              className="w-full min-h-[46px] rounded-full bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center justify-center shadow-sm"
            >
              Yêu cầu liên kết mới
            </Link>
            <Link
              href="/sign-in"
              className="text-sm font-bold text-accent hover:underline py-2"
            >
              Quay lại Đăng nhập
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  const onSubmit = async (data: ResetPasswordInput) => {
    setServerError(null);

    try {
      const res = await updatePassword(data.password);
      if (!res.success) {
        setServerError(
          res.error ||
            "Chưa thể xác nhận mật khẩu đã được lưu. Hãy thử lại hoặc yêu cầu liên kết mới."
        );
        return;
      }
      try {
        await signOut();
      } catch {
        // Safe to ignore sign out error during password reset cleanup
      }
      setSuccess(true);
    } catch {
      setServerError("Không thể lưu mật khẩu. Vui lòng thử lại sau.");
    }
  };

  return (
    <AuthShell>
      <div className="max-w-md w-full mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            Đặt lại mật khẩu
          </h1>
          <p className="text-sm text-muted mt-1">
            Tạo mật khẩu mới an toàn cho tài khoản của bạn.
          </p>
        </div>

        {success ? (
          <div className="space-y-6 text-center">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full grid place-items-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-ink">Mật khẩu đã được cập nhật!</h2>
              <p className="text-sm text-muted">
                Bạn có thể đăng nhập ngay bằng mật khẩu vừa tạo.
              </p>
            </div>
            <Link
              href="/sign-in"
              className="w-full min-h-[46px] rounded-full bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center justify-center shadow-sm"
            >
              Đăng nhập ngay
            </Link>
          </div>
        ) : (
          <>
            {serverError && <Alert type="error">{serverError}</Alert>}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-1">
                <label htmlFor="password" className="block text-sm font-bold text-ink">
                  Mật khẩu mới
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Tối thiểu 8 ký tự, có chữ và số"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "password-error" : undefined}
                  {...register("password")}
                  className={`w-full min-h-[46px] px-3.5 py-2 text-sm rounded-lg border bg-surface text-ink transition-colors ${
                    errors.password ? "border-error focus:ring-error" : "border-line"
                  }`}
                />
                {errors.password && (
                  <p id="password-error" role="alert" className="text-sm text-error font-bold">{errors.password.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="confirmation" className="block text-sm font-bold text-ink">
                  Xác nhận mật khẩu mới
                </label>
                <input
                  id="confirmation"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Nhập lại đúng mật khẩu mới"
                  aria-invalid={Boolean(errors.confirmation)}
                  aria-describedby={errors.confirmation ? "confirmation-error" : undefined}
                  {...register("confirmation")}
                  className={`w-full min-h-[46px] px-3.5 py-2 text-sm rounded-lg border bg-surface text-ink transition-colors ${
                    errors.confirmation ? "border-error focus:ring-error" : "border-line"
                  }`}
                />
                {errors.confirmation && (
                  <p id="confirmation-error" role="alert" className="text-sm text-error font-bold">
                    {errors.confirmation.message}
                  </p>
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
                    Đang lưu…
                  </>
                ) : (
                  "Lưu mật khẩu mới"
                )}
              </button>
            </form>

            <div className="pt-2 border-t border-line text-center">
              <Link href="/sign-in" className="text-sm font-bold text-accent hover:underline">
                Quay lại trang Đăng nhập
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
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
      <ResetPasswordForm />
    </Suspense>
  );
}
