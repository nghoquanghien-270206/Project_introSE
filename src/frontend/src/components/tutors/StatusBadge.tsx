"use client";

import React from "react";
import "./tutor-motion.css";

export type BadgeTone = "pending" | "approved" | "rejected" | "suspended" | "neutral";

export function StatusBadge({
  tone,
  label,
}: {
  tone: BadgeTone;
  label: string;
}) {
  const styles: Record<BadgeTone, React.CSSProperties> = {
    pending: {
      color: "var(--warning)",
      backgroundColor: "var(--warning-bg)",
      borderColor: "var(--warning-line)",
    },
    approved: {
      color: "var(--success)",
      backgroundColor: "var(--success-bg)",
      borderColor: "var(--success-line)",
    },
    rejected: {
      color: "var(--error)",
      backgroundColor: "var(--error-bg)",
      borderColor: "var(--error-line)",
    },
    suspended: {
      color: "var(--error)",
      backgroundColor: "var(--error-bg)",
      borderColor: "var(--error-line)",
    },
    neutral: {
      color: "var(--muted)",
      backgroundColor: "var(--soft)",
      borderColor: "var(--line)",
    },
  };

  return (
    <span
      style={styles[tone]}
      className="inline-flex max-w-full shrink-0 items-center gap-2 whitespace-normal rounded-full border px-3 py-1 text-left text-[14px] font-bold leading-5"
    >
      {tone === "pending" && <span aria-hidden="true" className="tutor-pending-dot" />}
      <span>{label}</span>
    </span>
  );
}

export function TutorSkeleton({ className = "h-24 w-full" }: { className?: string }) {
  return <div aria-hidden="true" className={`tutor-skeleton ${className}`} />;
}
