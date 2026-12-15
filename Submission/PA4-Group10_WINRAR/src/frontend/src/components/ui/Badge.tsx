import React from "react";
import { cn } from "@/lib/utils";
import type { BadgeVariant } from "@/lib/insuranceStatus";

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-[var(--soft)] text-[var(--ink)] border-[var(--line)]",
  accent: "bg-[var(--sage)] text-[var(--accent)] border-[var(--line)]",
  warning: "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-line)]",
  success: "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-line)]",
  error: "bg-[var(--error-bg)] text-[var(--error)] border-[var(--error-line)]",
};

export function Badge({
  variant = "neutral",
  children,
  className,
}: {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-center rounded-[var(--radius-pill)] border px-3 py-1 text-[14px] font-bold leading-5 whitespace-normal break-words",
        VARIANT_CLASSES[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
