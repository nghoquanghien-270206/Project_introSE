import React from "react";
import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface AlertProps {
  type?: "error" | "success" | "info";
  children: React.ReactNode;
  className?: string;
}

export function Alert({ type = "info", children, className }: AlertProps) {
  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg p-3 text-sm border flex items-start gap-2.5 transition-[background-color,border-color,color,opacity,transform] duration-[var(--motion-fast)] tb-alert-reveal mb-4",
        type === "error" && "bg-[var(--error-bg)] text-[var(--error)] border-[var(--error-line)]",
        type === "success" && "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-line)]",
        type === "info" && "bg-[var(--soft)] text-[var(--ink)] border-[var(--line)]",
        className
      )}
    >
      {type === "error" && <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />}
      {type === "success" && <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />}
      {type === "info" && <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />}
      <div className="flex-1">{children}</div>
    </div>
  );
}
