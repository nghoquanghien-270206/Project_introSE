"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { updateMessagePreference } from "@/lib/messages/api";
import type { ClassMessageItem, MessagePreferenceAction, MessageThreadSummary, MessagePreferenceResponse } from "@/lib/messages/types";

const INBOX_CHANGED = "tutorbridge-chat-inbox-changed";
const REFRESH_INTERVAL = 8000;
const pendingReceipts = new Map<string, Promise<void>>();

export async function waitForChatReceipt(engagementId: string) {
  await pendingReceipts.get(engagementId);
}

type Toggle = "pin" | "unpin" | "mute" | "unmute";

export function isInboxToggle(action: MessagePreferenceAction): action is Toggle {
  return action === "pin" || action === "unpin" || action === "mute" || action === "unmute";
}

// Match the server's order when a class moves between pinned and regular rows.
function applyToggle(items: MessageThreadSummary[], id: string, field: "is_pinned" | "is_muted", value: boolean) {
  const previous = items.find(item => item.engagement_id === id);
  if (!previous) return items;
  const updated = { ...previous, [field]: value };
  const next = items.map(item => item === previous ? updated : item);
  if (Boolean(previous.is_pinned) !== Boolean(updated.is_pinned)) {
    next.sort((a, b) => Number(!!b.is_pinned) - Number(!!a.is_pinned)
      || Date.parse(b.updated_at) - Date.parse(a.updated_at)
      || b.engagement_id.localeCompare(a.engagement_id));
  }
  return next;
}

export function useThreadList(viewer: string) {
  const [confirmed, setThreads] = useState<MessageThreadSummary[]>([]);
  const [pending, setPending] = useState<{ viewer: string; id: string; field: "is_pinned" | "is_muted"; value: boolean } | null>(null);
  // Overlay only the pending field so refreshes and incoming messages survive rollback.
  const threads = useMemo(() => {
    if (!pending || pending.viewer !== viewer) return confirmed;
    return applyToggle(confirmed, pending.id, pending.field, pending.value);
  }, [confirmed, pending, viewer]);

  const saveToggle = async (id: string, action: Toggle, viewerRef: RefObject<string>) => {
    const field = action === "pin" || action === "unpin" ? "is_pinned" : "is_muted";
    setPending({ viewer, id, field, value: action === "pin" || action === "mute" });
    try {
      await waitForChatReceipt(id);
      if (viewerRef.current !== viewer) return false;
      const { thread } = await updateMessagePreference(id, action);
      if (viewerRef.current !== viewer) return false;
      if (!thread) throw new Error("Cuộc trò chuyện không còn khả dụng.");
      setThreads(items => applyToggle(items, id, field, Boolean(thread[field])));
      return true;
    } finally {
      setPending(null);
    }
  };
  return { threads, setThreads, saveToggle };
}

type LoadInbox = (silent?: boolean) => Promise<void>;

export function announceInboxChange(source?: LoadInbox) {
  window.dispatchEvent(new CustomEvent(INBOX_CHANGED, { detail: source }));
}

export function useInboxRefresh(enabled: boolean, load: LoadInbox) {
  useEffect(() => {
    if (!enabled) return;
    const run = (event?: Event) => {
      if (event instanceof CustomEvent && event.detail === load) return;
      if (document.visibilityState !== "hidden") void load(true);
    };
    const timer = window.setInterval(run, REFRESH_INTERVAL);
    window.addEventListener(INBOX_CHANGED, run);
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(INBOX_CHANGED, run);
      window.removeEventListener("focus", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [enabled, load]);
}

export function useVisibleThreadReceipt({
  visible, summary, messages, end, hold, onReceipt,
}: {
  visible: boolean;
  summary: MessageThreadSummary | null;
  messages: ClassMessageItem[];
  end: RefObject<HTMLDivElement | null>;
  hold: RefObject<string | null>;
  onReceipt: (receipt: MessagePreferenceResponse) => void;
}) {
  const newest = messages.at(-1);
  const settled = useRef<string | null>(null);
  const threadId = summary?.engagement_id;
  const unread = summary?.unread_count ?? 0;
  const messageId = newest?.conversation_id === summary?.conversation_id ? newest?.id : undefined;

  useEffect(() => {
    if (!unread || hold.current === threadId) settled.current = null;
    if (!visible || !threadId || !unread || !messageId || !end.current) return;
    const node = end.current;
    const receiptKey = `${threadId}/${messageId}`;
    let seeingEnd = false;
    const ack = () => {
      if (hold.current === threadId) {
        settled.current = null;
        return;
      }
      if (!seeingEnd || document.visibilityState === "hidden"
        || settled.current === receiptKey || pendingReceipts.has(threadId)) return;
      const pending = updateMessagePreference(threadId, "mark_read", messageId).then((receipt) => {
        // A concurrent user action marks it unread on purpose. Leave its UI alone.
        if (hold.current === threadId) return;
        settled.current = receiptKey;
        onReceipt(receipt);
        announceInboxChange();
      }).catch(() => {
        // A later visible refresh retries; an unrecorded read must never hide a badge.
      }).finally(() => {
        if (pendingReceipts.get(threadId) === pending) pendingReceipts.delete(threadId);
      });
      pendingReceipts.set(threadId, pending);
    };

    if (typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => {
      seeingEnd = Boolean(entry?.isIntersecting);
      ack();
    }, { threshold: 1 });
    observer.observe(node);
    window.addEventListener("focus", ack);
    document.addEventListener("visibilitychange", ack);
    const retry = window.setInterval(ack, REFRESH_INTERVAL);
    return () => {
      window.clearInterval(retry);
      observer.disconnect();
      window.removeEventListener("focus", ack);
      document.removeEventListener("visibilitychange", ack);
    };
  }, [end, hold, messageId, onReceipt, threadId, unread, visible]);
}
