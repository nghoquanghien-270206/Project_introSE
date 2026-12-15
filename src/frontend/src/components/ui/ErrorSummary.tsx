"use client";

import { scrollBehavior } from "@/lib/utils";

import React, { useEffect, useRef } from "react";
import { AlertCircle } from "lucide-react";

export interface ValidationErrorItem {
  fieldId: string;
  message: string;
}

export function ErrorSummary({
  title = "Vui lòng kiểm tra lại thông tin trước khi tiếp tục",
  errors,
  focusTrigger,
}: {
  title?: string;
  errors: ValidationErrorItem[];
  focusTrigger?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (errors.length > 0 && focusTrigger) {
      ref.current?.focus({ preventScroll: false });
    }
  }, [errors.length, focusTrigger]);

  if (errors.length === 0) return null;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-live="assertive"
      className="rounded-[var(--radius-card)] border border-[var(--error-line)] bg-[var(--error-bg)] p-4 text-[var(--error)] tb-alert-reveal mb-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-2">
          <p className="text-[15px] font-bold">{title}</p>
          <ul className="list-disc pl-5 space-y-1 text-[14px]">
            {errors.map((err) => (
              <li key={`${err.fieldId}-${err.message}`}>
                <a
                  href={`#${err.fieldId}`}
                  onClick={(event) => {
                    const target = document.getElementById(err.fieldId);
                    if (target) {
                      event.preventDefault();
                      target.focus();
                      target.scrollIntoView({ behavior: scrollBehavior(), block: "center" });
                    }
                  }}
                  className="underline font-bold text-[var(--error)]"
                >
                  {err.message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
