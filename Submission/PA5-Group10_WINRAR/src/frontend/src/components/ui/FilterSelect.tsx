import React from "react";
import { ChevronDown } from "lucide-react";

// Native selects cannot wrap their closed value. In a narrow container the same
// option label wraps underneath the native control, which still receives input.
export function FilterSelect({ children, ...props }: React.ComponentPropsWithoutRef<"select">) {
  const selected = React.Children.toArray(children).find(
    (child): child is React.ReactElement<React.ComponentProps<"option">> =>
      React.isValidElement<React.ComponentProps<"option">>(child) && child.props.value === props.value,
  );
  return (
    <div className="tb-filter-select">
      <select
        className="w-full min-h-[44px] md:min-h-[38px] rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 text-base md:text-sm font-semibold text-[var(--ink)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        {...props}
      >
        {children}
      </select>
      <span aria-hidden="true" className="tb-filter-value">
        <span>{selected?.props.children ?? props.value}</span>
        <ChevronDown size={16} className="shrink-0" />
      </span>
    </div>
  );
}
