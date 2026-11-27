"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { AdminVerificationPortal } from "@/components/tutors/AdminVerificationPortal";
import { useAuth } from "@/context/AuthContext";

function AdminContent() {
  const { isAdmin } = useAuth();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") || "verification";

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-[720px] rounded-2xl border border-[var(--error-line)] bg-[var(--surface)] p-6 space-y-4">
        <h1 className="text-[24px] font-bold text-[var(--ink)]">
          Bạn không có quyền truy cập trang này
        </h1>
        <p className="text-[16px] text-[var(--muted)]">
          Khu vực xét duyệt và quản trị chỉ dành cho Quản trị viên được phân quyền.
        </p>
        <Link href="/" className="shared-button secondary">
          Về trang chủ
        </Link>
      </div>
    );
  }

  if (view === "transactions") {
    return (
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-[16px] text-[var(--muted)]">
        Phân hệ quản trị giao dịch đang chờ đồng đội tích hợp.
      </section>
    );
  }

  if (view === "disputes") {
    return (
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-[16px] text-[var(--muted)]">
        Phân hệ tranh chấp và hoàn phí đang chờ đồng đội tích hợp.
      </section>
    );
  }

  return <AdminVerificationPortal />;
}

export default function AdminPage() {
  return (
    <main className="mx-auto min-h-[calc(100vh-76px)] max-w-[1200px] px-4 py-8 sm:px-6">
      <Suspense fallback={null}>
        <PrivateArea action="vào trang quản trị" next="/admin">
          <AdminContent />
        </PrivateArea>
      </Suspense>
    </main>
  );
}
