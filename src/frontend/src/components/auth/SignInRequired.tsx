"use client";

import Link from "next/link";
import { Dialog } from "@/components/ui/Dialog";
import { authDestination } from "@/lib/authReturn";

export function SignInRequired({
  action,
  next = "/",
  onClose,
}: {
  action: string;
  next?: string;
  onClose: () => void;
}) {
  return (
    <Dialog title="Yêu cầu đăng nhập" onClose={onClose}>
      <p className="text-muted mb-6">Bạn cần đăng nhập để {action}.</p>
      <div className="flex flex-col sm:flex-row flex-wrap gap-3">
        <Link className="shared-button" href={authDestination("/sign-in", next)}>
          Đăng nhập
        </Link>
        <Link className="shared-button secondary" href={authDestination("/register", next)}>
          Tạo tài khoản
        </Link>
        <button className="shared-button ghost" type="button" onClick={onClose}>
          Quay lại
        </button>
      </div>
    </Dialog>
  );
}
