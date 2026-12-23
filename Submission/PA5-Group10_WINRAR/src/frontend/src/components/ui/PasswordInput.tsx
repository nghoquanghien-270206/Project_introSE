"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PasswordInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  hasError?: boolean;
  showLabel?: string;
  hideLabel?: string;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  function PasswordInput(
    {
      className,
      hasError = false,
      disabled,
      id,
      showLabel = "Hiện mật khẩu",
      hideLabel = "Ẩn mật khẩu",
      ...props
    },
    ref
  ) {
    const [visible, setVisible] = useState(false);
    const toggleLabel = visible ? hideLabel : showLabel;

    return (
      <div className="relative flex items-center">
        <input
          ref={ref}
          id={id}
          type={visible ? "text" : "password"}
          disabled={disabled}
          className={cn(
            "w-full min-h-[46px] pl-3.5 pr-12 py-2 text-sm rounded-lg border bg-surface text-ink transition-colors",
            hasError ? "border-error focus:ring-error" : "border-line",
            className
          )}
          {...props}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => setVisible((prev) => !prev)}
          aria-label={toggleLabel}
          aria-pressed={visible}
          aria-controls={id}
          title={toggleLabel}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 grid h-11 w-11 min-h-[44px] min-w-[44px] place-items-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          {visible ? (
            <EyeOff size={20} aria-hidden="true" />
          ) : (
            <Eye size={20} aria-hidden="true" />
          )}
        </button>
      </div>
    );
  }
);

PasswordInput.displayName = "PasswordInput";
