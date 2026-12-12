"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useReturnPath } from "@/lib/useReturnPath";
import { authDestination } from "@/lib/authReturn";

interface AuthToggleProps {
  current?: "sign-in" | "register";
  className?: string;
  size?: "sm" | "md";
}

export function AuthToggle({ current, className = "", size = "md" }: AuthToggleProps) {
  const pathname = usePathname();
  const next = useReturnPath();

  const activeSegment: "sign-in" | "register" =
    current ?? (pathname === "/register" ? "register" : "sign-in");

  const isSignIn = activeSegment === "sign-in";

  const paddingClass =
    size === "sm"
      ? "px-3.5 py-2 text-sm min-h-[44px]"
      : "px-4 sm:px-5 py-2 text-sm min-h-[44px]";

  return (
    <div
      className={`inline-flex items-center p-1 rounded-full bg-[#eee5d3] border border-[#d5bf87] shadow-inner select-none transition-[border-color,box-shadow] duration-[var(--motion-fast)] ${className}`}
      role="group"
      aria-label="Lựa chọn phương thức xác thực"
    >
      <Link
        href={authDestination("/sign-in", next)}
        className={`relative z-10 rounded-full font-bold transition-[background-color,color,box-shadow,transform] duration-[var(--motion-base)] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] flex items-center justify-center text-center ${paddingClass} ${
          isSignIn
            ? "bg-[#214aa5] text-white shadow-md font-bold"
            : "text-[#3b4861] hover:text-[#1d2943] font-semibold hover:bg-black/5"
        }`}
        aria-current={isSignIn ? "page" : undefined}
      >
        Đăng nhập
      </Link>

      <Link
        href={authDestination("/register", next)}
        className={`relative z-10 rounded-full font-bold transition-[background-color,color,box-shadow,transform] duration-[var(--motion-base)] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] flex items-center justify-center text-center ${paddingClass} ${
          !isSignIn
            ? "bg-[#214aa5] text-white shadow-md font-bold"
            : "text-[#3b4861] hover:text-[#1d2943] font-semibold hover:bg-black/5"
        }`}
        aria-current={!isSignIn ? "page" : undefined}
      >
        Tạo tài khoản
      </Link>
    </div>
  );
}
