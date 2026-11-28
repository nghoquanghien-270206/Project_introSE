"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function TutorModeGuard({
  children,
  featureLabel,
}: {
  children: React.ReactNode;
  featureLabel: string;
}) {
  const { mode, isTutor, isLoading, switchMode } = useAuth();

  if (isLoading) {
    return (
      <p role="status" className="py-12 text-sm text-muted">
        Đang kiểm tra chế độ tài khoản…
      </p>
    );
  }

  if (mode !== "tutor") {
    return (
      <div className="mx-auto max-w-2xl pb-16 pt-10">
        <section className="rounded-3xl border border-gold-line bg-warm p-8 shadow-sm">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-accent">
            <ShieldCheck size={16} /> Giao diện dành riêng cho Gia sư
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-ink">
            Tính năng {featureLabel} chỉ khả dụng ở chế độ Gia sư
          </h1>
          <p className="mt-2 leading-7 text-muted">
            Bạn đang sử dụng giao diện <strong>Người học</strong>. Vui lòng chuyển sang chế độ{" "}
            <strong>Gia sư</strong> trên thanh điều hướng để sử dụng chức năng này.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {isTutor ? (
              <button
                type="button"
                onClick={() => void switchMode("tutor")}
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Chuyển sang chế độ Gia sư
              </button>
            ) : (
              <Link
                href="/tutor/profile"
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Đăng ký / Kiểm tra hồ sơ gia sư
              </Link>
            )}
            <Link
              href="/"
              className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold text-ink hover:bg-soft"
            >
              Về trang chủ
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return <>{children}</>;
}
