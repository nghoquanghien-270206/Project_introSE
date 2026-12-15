import React from "react";
import { cn } from "@/lib/utils";

export function Card({
  children,
  className,
  as: Component = "section",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "section" | "article" | "div";
}) {
  return (
    <Component
      className={cn(
        "rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)] p-5 md:p-6 shadow-[var(--shadow-panel)] tb-panel-enter",
        className,
      )}
    >
      {children}
    </Component>
  );
}
