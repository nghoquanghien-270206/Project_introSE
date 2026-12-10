"use client";

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function Dialog({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const titleId = useId();
  const [mounted, setMounted] = useState(() => typeof document !== "undefined");

  useEffect(() => {
    setMounted(true);
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!mounted || typeof document === "undefined") return;
    const trigger = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (ref.current && typeof ref.current.showModal === "function" && !ref.current.open) {
      ref.current.showModal();
    }
    return () => {
      if (ref.current && typeof ref.current.close === "function" && ref.current.open) {
        ref.current.close();
      }
      document.body.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [mounted]);

  if (!mounted || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={wide ? "shared-dialog wide" : "shared-dialog"}
      onCancel={(event) => {
        event.preventDefault();
        closeRef.current();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) {
          closeRef.current();
        }
      }}
    >
      <div className="flex items-start justify-between gap-4 mb-4">
        <h2 id={titleId} className="text-xl font-bold">
          {title}
        </h2>
        <button type="button" onClick={onClose} className="shared-icon-button" aria-label="Đóng hộp thoại">
          <X aria-hidden="true" size={20} />
        </button>
      </div>
      {children}
    </dialog>,
    document.body,
  );
}
