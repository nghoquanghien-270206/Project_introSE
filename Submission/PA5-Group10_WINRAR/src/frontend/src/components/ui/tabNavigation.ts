import type { KeyboardEvent } from "react";

// Server-backed tabs load on Enter or Space, never while exploring with arrows.
export function moveTabFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:enabled'));
  const index = tabs.findIndex((tab) => tab === event.target);
  if (index < 0) return;
  let next: number;
  switch (event.key) {
    case "Home": next = 0; break;
    case "End": next = tabs.length - 1; break;
    case "ArrowLeft": next = (index + tabs.length - 1) % tabs.length; break;
    case "ArrowRight": next = (index + 1) % tabs.length; break;
    default: return;
  }
  event.preventDefault();
  tabs[next].focus();
}
