"use client";

import { useEffect, useRef, type RefObject } from "react";
import { updateMessagePreference } from "@/lib/messages/api";
import type { ClassMessageItem, MessageThreadSummary, MessagePreferenceResponse } from "@/lib/messages/types";

const INBOX_CHANGED = "tutorbridge-chat-inbox-changed";
const REFRESH_INTERVAL = 8000;
const pendingReceipts = new Map<string, Promise<void>>();

export async function waitForChatReceipt(engagementId: string) {
  await pendingReceipts.get(engagementId);
}

export function announceInboxChange() {
  window.dispatchEvent(new Event(INBOX_CHANGED));
}

export function useInboxRefresh(enabled: boolean, load: (silent?: boolean) => Promise<void>) {
  useEffect(() => {
    if (!enabled) return;
    const run = () => {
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
