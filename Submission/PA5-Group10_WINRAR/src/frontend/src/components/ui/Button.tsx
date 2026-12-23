"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  loadingText?: string;
}

export function Button({
  variant = "primary",
  loading = false,
  loadingText = "Đang gửi…",
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const variantClass =
    variant === "secondary"
      ? "secondary"
      : variant === "ghost"
        ? "ghost"
        : variant === "danger"
          ? "bg-[var(--error)] border-[var(--error)] text-white hover:opacity-95"
          : "";

  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn("shared-button", variantClass, className)}
      {...rest}
    >
      <span className="submit-action">
        <span aria-hidden={loading ? "true" : undefined} className="inline-flex items-center justify-center gap-2">
          {children}
        </span>
        {loading ? (
          <span className="inline-flex items-center justify-center gap-2">{loadingText}</span>
        ) : (
          <span aria-hidden="true">{loadingText}</span>
        )}
      </span>
    </button>
  );
}
