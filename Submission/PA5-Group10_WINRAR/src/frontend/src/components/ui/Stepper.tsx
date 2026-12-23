import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface StepItem {
  key: string;
  label: string;
}

export function Stepper({
  steps,
  currentIndex,
}: {
  steps: StepItem[];
  currentIndex: number;
}) {
  return (
    <nav aria-label="Các bước thực hiện" className="mb-6">
      <ol className="flex flex-wrap items-center gap-3">
        {steps.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;
          return (
            <li
              key={step.key}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-[var(--radius-pill)] border px-3 py-1.5 text-[14px] font-bold transition-[background-color,border-color,color,transform] duration-[var(--motion-base)]",
                isCompleted && "border-[var(--success-line)] bg-[var(--success-bg)] text-[var(--success)]",
                isCurrent && "border-[var(--accent)] bg-[var(--sage)] text-[var(--accent)]",
                !isCompleted && !isCurrent && "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]",
              )}
            >
              <span
                className={cn(
                  "inline-flex h-6 w-6 items-center justify-center rounded-full text-sm tb-tabular transition-[background-color,color,transform] duration-[var(--motion-base)]",
                  isCompleted && "bg-[var(--success)] text-white",
                  isCurrent && "bg-[var(--accent)] text-white",
                  !isCompleted && !isCurrent && "bg-[var(--soft)] text-[var(--muted)]",
                )}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5 tb-pop-in" aria-hidden="true" /> : index + 1}
              </span>
              <span>{step.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
