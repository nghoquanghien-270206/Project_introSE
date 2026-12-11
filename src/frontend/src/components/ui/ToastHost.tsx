"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastVariant = "info" | "success" | "error";

interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  pushToast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue>({ pushToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, variant: ToastVariant = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, variant }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(380px,calc(100vw-32px))] flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.variant === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex items-start gap-2.5 rounded-[var(--radius-card)] border p-3.5 text-[14px] shadow-[var(--shadow-overlay)] tb-toast-in",
              toast.variant === "success" && "border-[var(--success-line)] bg-[var(--success-bg)] text-[var(--success)]",
              toast.variant === "error" && "border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]",
              toast.variant === "info" && "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
            )}
          >
            {toast.variant === "success" && <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />}
            {toast.variant === "error" && <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />}
            {toast.variant === "info" && <Info className="h-4 w-4 shrink-0 mt-0.5 text-[var(--accent)]" aria-hidden="true" />}
            <span className="flex-1 font-bold leading-5">{toast.message}</span>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => dismiss(toast.id)}
              className="shared-icon-button -mr-1.5 -mt-1.5 transition-colors duration-[var(--motion-fast)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
