"use client";

import React, { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function Accordion({
  title,
  subtitle,
  defaultOpen = false,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const buttonId = useId();

  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--surface)]">
      <button
        id={buttonId}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className="accordion-trigger flex w-full min-h-[44px] items-center justify-between gap-3 px-4 py-3 text-left text-[15px] font-bold text-[var(--ink)] hover:bg-[var(--soft)] rounded-[var(--radius-card)]"
      >
        <span className="block">
          <span>{title}</span>
          {subtitle ? <span className="ml-2 text-[14px] font-normal text-[var(--muted)]">{subtitle}</span> : null}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn("accordion-chevron h-5 w-5 shrink-0 text-[var(--muted)]", open && "rotate-180")}
        />
      </button>
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        data-open={open ? "true" : "false"}
        className="tb-accordion-panel"
      >
        <div className="tb-accordion-inner">
          <div className="border-t border-[var(--line)] px-4 py-4">{children}</div>
        </div>
      </div>
    </div>
  );
}
