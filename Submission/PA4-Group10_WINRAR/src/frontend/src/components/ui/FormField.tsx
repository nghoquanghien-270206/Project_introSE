import React from "react";
import { cn } from "@/lib/utils";

export function FormField({
  id,
  label,
  required = false,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-[14px] font-bold text-[var(--ink)]">
        {label}
        {required ? <span className="ml-1 text-[var(--error)]" aria-hidden="true">*</span> : null}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="text-[14px] text-[var(--muted)]">
          {hint}
        </p>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[14px] font-bold text-[var(--error)] tb-alert-reveal">
          {error}
        </p>
      ) : null}
    </div>
  );
}
