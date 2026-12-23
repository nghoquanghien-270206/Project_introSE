"use client";

import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

const SLOT = "a[href], button:not([disabled]), [tabindex='0']";
const GUTTER = 8;

export function ChatPopup({
  id, label, anchor, align = "start", width, onClose, children,
}: {
  id: string;
  label: string;
  anchor: RefObject<HTMLButtonElement | null>;
  align?: "start" | "end";
  width: number;
  onClose: (restoreFocus: boolean) => void;
  children: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const panel = popup.current;
    const trigger = anchor.current;
    if (!panel || !trigger) return;
    const viewport = window.visualViewport;
    const scrollbox = trigger.closest(".overflow-y-auto");
    let frame = 0;
    const position = () => {
      if (!trigger.getClientRects().length) {
        // Layout is absent in jsdom. On a real page, remove a popup whose
        // anchor has been hidden by a mobile pane transition.
        if (trigger.offsetWidth === 0 && document.documentElement.offsetWidth !== 0) onClose(false);
        return;
      }
      const rect = trigger.getBoundingClientRect();
      const visibleLeft = viewport?.offsetLeft ?? 0;
      const visibleTop = viewport?.offsetTop ?? 0;
      const visibleRight = visibleLeft + (viewport?.width ?? document.documentElement.clientWidth);
      const visibleBottom = visibleTop + (viewport?.height ?? document.documentElement.clientHeight);
      const boundary = scrollbox?.getBoundingClientRect();
      if (rect.bottom <= Math.max(visibleTop, boundary?.top ?? visibleTop)
        || rect.top >= Math.min(visibleBottom, boundary?.bottom ?? visibleBottom)) {
        onClose(false);
        return;
      }
      const panelWidth = Math.max(0, Math.min(width, visibleRight - visibleLeft - 2 * GUTTER));
      panel.style.width = `${panelWidth}px`;
      const left = align === "end" ? rect.right - panelWidth : rect.left;
      const lower = Math.max(0, visibleBottom - rect.bottom - 2 * GUTTER);
      const upper = Math.max(0, rect.top - visibleTop - 2 * GUTTER);
      const fullHeight = panel.scrollHeight;
      const above = lower < fullHeight && upper > lower;
      panel.style.maxHeight = `${above ? upper : lower}px`;
      panel.style.left = `${Math.max(visibleLeft + GUTTER, Math.min(left, visibleRight - GUTTER - panelWidth))}px`;
      panel.style.top = `${above ? Math.max(visibleTop + GUTTER, rect.top - GUTTER - panel.offsetHeight) : rect.bottom + GUTTER}px`;
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(position);
    };
    const outside = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && !panel.contains(target) && !trigger.contains(target)) onClose(false);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose(true);
      }
      if (event.key !== "Tab" || !panel.contains(document.activeElement)) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(SLOT));
      if ((event.shiftKey && document.activeElement === items[0])
        || (!event.shiftKey && document.activeElement === items.at(-1))
        || items.length === 0) {
        event.preventDefault();
        onClose(true);
      }
    };
    position();
    (panel.querySelector<HTMLElement>(SLOT) ?? panel).focus({ preventScroll: true });
    // The confirmation can replace the initial action list while the same
    // popup is open. Keep the overlay tied to its trigger when it resizes.
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    observer?.observe(panel);
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    viewport?.addEventListener("scroll", schedule);
    viewport?.addEventListener("resize", schedule);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", keyboard, true);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      viewport?.removeEventListener("scroll", schedule);
      viewport?.removeEventListener("resize", schedule);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", keyboard, true);
    };
  }, [align, anchor, onClose, width]);

  return createPortal(
    <div ref={popup} id={id} role="dialog" aria-label={label} tabIndex={-1} data-chat-popover
      className="fixed z-[80] overflow-y-auto overscroll-contain rounded-xl bg-[var(--surface)] p-1.5 text-[var(--ink)] shadow-[0_0_0_1px_var(--line),0_12px_32px_-10px_#172a5050]"
      style={{ width }}>
      {children}
    </div>,
    document.body,
  );
}
