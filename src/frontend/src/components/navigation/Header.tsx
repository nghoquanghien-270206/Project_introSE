"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { AuthToggle } from "@/components/auth/AuthToggle";
import { Menu, X, ShieldAlert, ShieldCheck, LogOut, User } from "lucide-react";

export function Header() {
  const { user, profile, mode, isTutor, isAdmin, switchMode, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showRestrictedDialog, setShowRestrictedDialog] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);

  const signedIn = Boolean(user || profile);
  const isTutorMode = mode === "tutor";
  const modeLabel = isTutorMode ? "Tutor Mode" : "Learner Mode";

  const handleRoleToggle = async () => {
    if (isSwitching) return;
    if (isTutorMode) {
      setIsSwitching(true);
      await switchMode("learner");
      setIsSwitching(false);
    } else {
      if (!isTutor) {
        setShowRestrictedDialog(true);
        return;
      }
      setIsSwitching(true);
      await switchMode("tutor");
      setIsSwitching(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  return (
    <>
      <header className="bg-paper border-b border-gold-line sticky top-0 z-40">
        <div className="w-min-[1200px] max-w-[1200px] mx-auto px-4 sm:px-6 min-h-[74px] flex items-center justify-between gap-4">
          {/* Brand */}
          <Link
            href="/"
            className="flex items-center gap-2.5 text-ink font-extrabold text-[22px] tracking-[-0.045em] no-underline shrink-0"
          >
            <span className="w-9 h-9 rounded-[11px] bg-accent text-white grid place-items-center shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                className="w-5 h-5"
                aria-hidden="true"
              >
                <path d="M2 19h20M5 20V5m14 15V5M2 15c4 0 8-3 10-7 2 4 6 7 10 7M9 13v6m6-6v6" />
              </svg>
            </span>
            TutorBridge
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1.5 text-xs font-bold">
            <Link
              href="/tutors"
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                pathname === "/tutors"
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink hover:bg-sage"
              }`}
            >
              Tìm gia sư
            </Link>
            <Link
              href="/requests"
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                pathname === "/requests"
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink hover:bg-sage"
              }`}
            >
              Bảng tin lớp
            </Link>
            <Link
              href="/requests/new"
              className={`px-3 py-1.5 rounded-lg transition-colors border border-accent/30 ${
                pathname === "/requests/new"
                  ? "bg-accent text-white shadow-xs"
                  : "text-accent bg-sage/60 hover:bg-sage"
              }`}
            >
              + Đăng yêu cầu
            </Link>
          </nav>

          {/* Desktop Controls */}
          <div className="hidden md:flex items-center gap-3">
            {signedIn ? (
              <>
                {/* Admin Mode Switcher Pill */}
                {isAdmin && (
                  <div className="inline-flex items-center rounded-full border border-gold-line bg-[#fbf4e8] p-0.5 shadow-xs">
                    <Link
                      href="/"
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                        pathname === "/"
                          ? "bg-accent text-white shadow-xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      Trang chủ
                    </Link>
                    <Link
                      href="/admin"
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                        pathname?.startsWith("/admin")
                          ? "bg-accent text-white shadow-xs"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                      Quản trị Admin
                    </Link>
                  </div>
                )}

                {/* Role Switcher Pill */}
                <button
                  type="button"
                  onClick={handleRoleToggle}
                  disabled={isSwitching}
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold tracking-tight bg-sage text-accent hover:bg-blue-100 transition-colors flex items-center gap-1.5 shadow-sm"
                  title="Nhấn để chuyển đổi chế độ"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isTutorMode ? "bg-amber-500 animate-pulse" : "bg-emerald-500"
                    }`}
                  />
                  {modeLabel}
                </button>

                {/* Account Settings Link */}
                <Link
                  href="/account/settings"
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-ink hover:bg-sage transition-colors ${
                    pathname === "/account/settings" ? "bg-sage" : ""
                  }`}
                >
                  <User className="w-4 h-4 text-muted" />
                  <span>{profile?.display_name || "Tài khoản"}</span>
                </Link>

                {/* Sign Out Button */}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="p-2 text-muted hover:text-error rounded-lg hover:bg-sage transition-colors"
                  title="Đăng xuất"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <AuthToggle size="md" />
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg border border-gold-line text-ink"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-gold-line bg-white px-4 py-4 space-y-3 shadow-lg">
            {/* Mobile Nav Links */}
            <div className="grid grid-cols-3 gap-2 pb-3 border-b border-gray-100 text-center">
              <Link
                href="/tutors"
                onClick={() => setMobileMenuOpen(false)}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold ${
                  pathname === "/tutors" ? "bg-accent text-white" : "bg-sage text-ink"
                }`}
              >
                Tìm gia sư
              </Link>
              <Link
                href="/requests"
                onClick={() => setMobileMenuOpen(false)}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold ${
                  pathname === "/requests" ? "bg-accent text-white" : "bg-sage text-ink"
                }`}
              >
                Bảng tin
              </Link>
              <Link
                href="/requests/new"
                onClick={() => setMobileMenuOpen(false)}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold ${
                  pathname === "/requests/new" ? "bg-accent text-white" : "bg-accent/10 text-accent font-extrabold"
                }`}
              >
                + Đăng tin
              </Link>
            </div>

            {signedIn ? (
              <>
                {isAdmin && (
                  <div className="pb-2 border-b border-gray-100 flex items-center justify-between">
                    <span className="text-xs text-muted font-medium">Phân hệ:</span>
                    <div className="inline-flex items-center gap-1">
                      <Link
                        href="/"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          pathname === "/" ? "bg-accent text-white" : "bg-sage text-ink"
                        }`}
                      >
                        Trang chủ
                      </Link>
                      <Link
                        href="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                          pathname?.startsWith("/admin") ? "bg-accent text-white" : "bg-sage text-ink"
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                        Admin
                      </Link>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs text-muted font-medium">Chế độ hiện tại:</span>
                  <button
                    type="button"
                    onClick={() => {
                      handleRoleToggle();
                      setMobileMenuOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-bold bg-sage text-accent"
                  >
                    {modeLabel} (Đổi)
                  </button>
                </div>

                <Link
                  href="/account/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-semibold text-ink hover:bg-sage"
                >
                  Tài khoản ({profile?.display_name || "Cài đặt"})
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    handleSignOut();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-error hover:bg-red-50 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Đăng xuất
                </button>
              </>
            ) : (
              <div className="pt-2 border-t border-gray-100 flex justify-center py-2">
                <AuthToggle />
              </div>
            )}
          </div>
        )}
      </header>

      {/* Restricted Tutor Mode Dialog */}
      {showRestrictedDialog && (
        <div className="fixed inset-0 z-[100] bg-[#1d2943]/60 backdrop-blur-sm grid place-items-center p-4">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-line space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 grid place-items-center">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-ink">Tutor Mode chưa mở</h2>
              <p className="text-sm text-muted mt-1 leading-relaxed">
                Bạn vẫn đang ở <strong>Learner Mode</strong>. Hồ sơ gia sư cần được quản trị viên xét
                duyệt bằng cấp và thẻ sinh viên trước khi mở quyền giảng dạy.
              </p>
            </div>
            <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 text-xs leading-relaxed">
              Hồ sơ của bạn đang ở trạng thái chờ duyệt hoặc bạn có thể nộp hồ sơ gia sư mới để được xét duyệt.
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRestrictedDialog(false)}
                className="w-full sm:w-auto flex-1 px-4 py-2.5 rounded-lg text-sm font-bold bg-accent text-white hover:bg-accent-hover transition-colors"
              >
                Về trang chính
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowRestrictedDialog(false);
                  if (typeof window !== "undefined") {
                    window.dispatchEvent(new CustomEvent("open-tutor-onboard"));
                  }
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-lg text-sm font-bold bg-[#214aa5] text-white hover:bg-[#16387d] transition-colors"
              >
                Nộp hồ sơ xét duyệt thẻ SV ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
