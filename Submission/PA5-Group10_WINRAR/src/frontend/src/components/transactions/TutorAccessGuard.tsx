"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeftRight } from "lucide-react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/ToastHost";

function TutorRoleCheck({ children }: { children: React.ReactNode }) {
  const { profile, isTutor, mode, switchMode } = useAuth();
  const { pushToast } = useToast();
  const [switching, setSwitching] = useState(false);

  if (!profile) return null;

  if (!isTutor) {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="space-y-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-6 w-6 text-[var(--warning)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-[var(--ink)]">Hồ sơ gia sư cần được xác minh</h1>
              <p className="text-[15px] text-[var(--muted)]">
                Chỉ gia sư đã được quản trị viên xác minh mới có thể xem nghĩa vụ phí môi giới, lịch sử thanh toán hoặc bảo hiểm lớp học.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link className="shared-button" href="/verification-status">
                  Xem hồ sơ & trạng thái xác minh
                </Link>
                <Link className="shared-button secondary" href="/bookings">
                  Về Lịch học
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (mode !== "tutor") {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="space-y-4">
          <div className="flex items-start gap-3">
            <ArrowLeftRight className="h-6 w-6 text-[var(--accent)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-[var(--ink)]">Chuyển sang chế độ Gia sư</h1>
              <p className="text-[15px] text-[var(--muted)]">
                Bạn đang thao tác ở chế độ Người học. Các giao dịch nhận lớp, đặt cọc và bảo hiểm lớp học chỉ hiển thị khi bật chế độ Gia sư.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  loading={switching}
                  loadingText="Đang chuyển…"
                  onClick={async () => {
                    setSwitching(true);
                    const res = await switchMode("tutor");
                    setSwitching(false);
                    if (!res.success) {
                      pushToast(res.error || "Không thể chuyển sang chế độ Gia sư.", "error");
                    }
                  }}
                >
                  Chuyển sang chế độ Gia sư
                </Button>
                <Link className="shared-button secondary" href="/bookings">
                  Về Lịch học
                </Link>
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}

export function TutorAccessGuard({
  action,
  next,
  children,
}: {
  action: string;
  next: string;
  children: React.ReactNode;
}) {
  return (
    <PrivateArea action={action} next={next}>
      <TutorRoleCheck>{children}</TutorRoleCheck>
    </PrivateArea>
  );
}
