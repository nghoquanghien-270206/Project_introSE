"use client";
import React, { useState } from "react";
import { cn } from "@/lib/utils";

interface GoogleButtonProps {
  onClick?: () => void | Promise<void>;
  disabled?: boolean;
  className?: string;
}

export function GoogleButton({ onClick, disabled, className }: GoogleButtonProps) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (busy) return;
        setBusy(true);
        try { await onClick?.(); } finally { setBusy(false); }
      }}
      disabled={disabled || busy}
      aria-busy={busy}
      className={cn("shared-button secondary disabled:opacity-70 disabled:cursor-wait", className)}
    >
      <svg className="w-[19px] h-[19px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285f4"
          d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z"
        />
        <path
          fill="#34a853"
          d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.2v3.1C3.2 21.3 7.3 24 12 24Z"
        />
        <path
          fill="#fbbc05"
          d="M5.3 14.2c-.2-.7-.4-1.5-.4-2.2s.2-1.5.4-2.2V6.7H1.2C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l4.1-3.1Z"
        />
        <path
          fill="#ea4335"
          d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.7l4.1 3.1c.9-2.9 3.6-5 6.7-5Z"
        />
      </svg>
      <span className="grid"><span className={busy ? "invisible col-start-1 row-start-1" : "col-start-1 row-start-1"} aria-hidden={busy}>Tiếp tục với Google</span>{busy && <span className="col-start-1 row-start-1">Đang kết nối…</span>}</span>
    </button>
  );
}
