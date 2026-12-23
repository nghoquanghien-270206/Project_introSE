"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { SignInRequired } from "./SignInRequired";

export function PrivateArea({ children, action, next, admin = false }: {
  children: React.ReactNode; action: string; next: string; admin?: boolean;
}) {
  const { user, profile, isLoading, isAdmin, refreshProfile } = useAuth();
  const router = useRouter();
  if (isLoading) return <p role="status" className="py-12">Đang kiểm tra phiên đăng nhập…</p>;
  if (!user) return <SignInRequired action={action} next={next} onClose={() => router.replace("/")} />;
  if (!profile) return <div className="py-12 space-y-4"><p role="alert">Chưa tải được thông tin tài khoản. Vui lòng thử lại.</p><button type="button" className="shared-button" onClick={() => refreshProfile()}>Thử lại</button></div>;
  if (admin && !isAdmin) return <div className="py-12 space-y-4"><h1 className="text-2xl font-bold">Bạn không có quyền truy cập trang này</h1><p>Trang này dành cho quản trị viên.</p><Link className="shared-button secondary" href="/">Về trang chủ</Link></div>;
  return children;
}
