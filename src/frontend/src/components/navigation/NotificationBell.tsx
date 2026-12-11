"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import {
  fetchMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type InAppNotificationItem,
} from "@/lib/notifications/api";

const POLL_INTERVAL_MS = 60_000;

export interface InAppNotificationsState {
  items: InAppNotificationItem[];
  unreadCount: number;
  loading: boolean;
  busyReadAll: boolean;
  error: string;
  refresh: () => Promise<void>;
  markOneRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
  clear: () => void;
}

export function useInAppNotifications({
  enabled,
  userId,
}: {
  enabled: boolean;
  userId: string | null | undefined;
}): InAppNotificationsState {
  const [items, setItems] = useState<InAppNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyReadAll, setBusyReadAll] = useState(false);
  const [error, setError] = useState("");
  const requestSeqRef = useRef(0);
  const activeUserIdRef = useRef<string | null>(enabled && userId ? userId : null);

  const clear = useCallback(() => {
    requestSeqRef.current += 1;
    activeUserIdRef.current = null;
    setItems([]);
    setUnreadCount(0);
    setLoading(false);
    setBusyReadAll(false);
    setError("");
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled || !userId) return;
    const seq = requestSeqRef.current;
    const scopedUserId = userId;
    setLoading(true);
    setError("");
    try {
      const data = await fetchMyNotifications(20);
      if (requestSeqRef.current !== seq || activeUserIdRef.current !== scopedUserId) return;
      setItems(Array.isArray(data.items) ? data.items : []);
      setUnreadCount(typeof data.unread_count === "number" ? data.unread_count : 0);
    } catch {
      if (requestSeqRef.current !== seq || activeUserIdRef.current !== scopedUserId) return;
      setError("Không thể tải thông báo lúc này.");
    } finally {
      if (requestSeqRef.current === seq && activeUserIdRef.current === scopedUserId) {
        setLoading(false);
      }
    }
  }, [enabled, userId]);

  useEffect(() => {
    requestSeqRef.current += 1;
    const effectSeq = requestSeqRef.current;
    const scopedUserId = enabled && userId ? userId : null;
    activeUserIdRef.current = scopedUserId;

    // Immediately isolate state across sign-out and A -> B account switches
    setItems([]);
    setUnreadCount(0);
    setLoading(false);
    setBusyReadAll(false);
    setError("");

    if (!scopedUserId) {
      return;
    }

    let cancelled = false;
    const isStale = () =>
      cancelled || requestSeqRef.current !== effectSeq || activeUserIdRef.current !== scopedUserId;

    const load = async () => {
      setLoading(true);
      try {
        const data = await fetchMyNotifications(20);
        if (isStale()) return;
        setItems(Array.isArray(data.items) ? data.items : []);
        setUnreadCount(typeof data.unread_count === "number" ? data.unread_count : 0);
        setError("");
      } catch {
        if (isStale()) return;
        setError("Không thể tải thông báo lúc này.");
      } finally {
        if (!isStale()) {
          setLoading(false);
        }
      }
    };

    void load();

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load();
      }
    }, POLL_INTERVAL_MS);

    const handleFocus = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [enabled, userId]);

  const markOneRead = useCallback(
    async (id: string) => {
      const seq = requestSeqRef.current;
      const scopedUserId = userId;
      const target = items.find((item) => item.id === id);
      if (target && target.read_at === null) {
        const nowIso = new Date().toISOString();
        setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read_at: nowIso } : item)));
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      if (!enabled || !scopedUserId) return;
      try {
        const res = await markNotificationRead(id);
        if (requestSeqRef.current !== seq || activeUserIdRef.current !== scopedUserId) return;
        if (typeof res.unread_count === "number") {
          setUnreadCount(res.unread_count);
        }
      } catch {
        // Non-blocking: navigation still proceeds cleanly
      }
    },
    [enabled, items, userId],
  );

  const markAllRead = useCallback(async () => {
    if (!enabled || !userId || busyReadAll) return;
    const seq = requestSeqRef.current;
    const scopedUserId = userId;
    setBusyReadAll(true);
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((item) => (item.read_at === null ? { ...item, read_at: nowIso } : item)));
    setUnreadCount(0);
    try {
      const res = await markAllNotificationsRead();
      if (requestSeqRef.current !== seq || activeUserIdRef.current !== scopedUserId) return;
      if (typeof res.unread_count === "number") {
        setUnreadCount(res.unread_count);
      }
      setError("");
    } catch {
      if (requestSeqRef.current !== seq || activeUserIdRef.current !== scopedUserId) return;
      setError("Chưa đánh dấu đã đọc được. Vui lòng thử lại.");
    } finally {
      if (requestSeqRef.current === seq && activeUserIdRef.current === scopedUserId) {
        setBusyReadAll(false);
      }
    }
  }, [busyReadAll, enabled, userId]);

  return {
    items: enabled && userId ? items : [],
    unreadCount: enabled && userId ? unreadCount : 0,
    loading,
    busyReadAll,
    error: enabled && userId ? error : "",
    refresh,
    markOneRead,
    markAllRead,
    clear,
  };
}

function formatNotificationTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 1) return "Vừa xong";
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  return date.toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export const NotificationBellTrigger = React.forwardRef<
  HTMLButtonElement,
  {
    unreadCount: number;
    open: boolean;
    controlsId: string;
    onClick: () => void;
    className?: string;
    hiddenFromA11y?: boolean;
  }
>(function NotificationBellTrigger({ unreadCount, open, controlsId, onClick, className, hiddenFromA11y = false }, ref) {
  const label = unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : "Thông báo";
  return (
    <button
      ref={ref}
      type="button"
      className={className ? `notification-trigger shared-icon-button ${className}` : "notification-trigger shared-icon-button"}
      aria-label={label}
      aria-expanded={open}
      aria-controls={controlsId}
      aria-hidden={hiddenFromA11y || undefined}
      tabIndex={hiddenFromA11y ? -1 : undefined}
      onClick={onClick}
    >
      <Bell size={20} aria-hidden="true" />
      {unreadCount > 0 && (
        <span className="notification-badge" aria-hidden="true">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      )}
    </button>
  );
});

export function NotificationBellPanel({
  id,
  items,
  unreadCount,
  loading,
  busyReadAll,
  error,
  onMarkAllRead,
  onSelectItem,
  panelRef,
  className = "notification-dropdown",
}: {
  id: string;
  items: InAppNotificationItem[];
  unreadCount: number;
  loading: boolean;
  busyReadAll: boolean;
  error: string;
  onMarkAllRead: () => void;
  onSelectItem: (item: InAppNotificationItem) => void;
  panelRef?: React.RefObject<HTMLDivElement | null>;
  className?: string;
}) {
  return (
    <div id={id} ref={panelRef} className={className} role="region" aria-label="Danh sách thông báo">
      <div className="notification-panel-header">
        <strong>Thông báo</strong>
        <button
          type="button"
          className="notification-read-all"
          disabled={unreadCount === 0 || busyReadAll}
          onClick={onMarkAllRead}
        >
          <CheckCheck size={16} aria-hidden="true" />
          <span>Đánh dấu đã đọc tất cả</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="notification-panel-error">
          {error}
        </p>
      )}

      {loading && items.length === 0 ? (
        <div className="space-y-2 py-2">
          <p className="notification-panel-empty my-0 py-1" role="status">
            Đang tải thông báo…
          </p>
          <div className="space-y-2 px-1" aria-hidden="true">
            <div className="tb-skeleton h-12 w-full rounded-[var(--radius-control)]" />
            <div className="tb-skeleton h-12 w-full rounded-[var(--radius-control)]" />
          </div>
        </div>
      ) : items.length === 0 ? (
        <p className="notification-panel-empty">Chưa có thông báo mới.</p>
      ) : (
        <ul className="notification-panel-list">
          {items.map((item) => {
            const unread = item.read_at === null;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={unread ? "notification-item unread" : "notification-item"}
                  onClick={() => onSelectItem(item)}
                >
                  <span className="notification-item-top">
                    <span className="notification-item-title">{item.title}</span>
                    {unread && <span className="notification-item-pill">Mới</span>}
                  </span>
                  <span className="notification-item-body">{item.body}</span>
                  <span className="notification-item-time tb-tabular">{formatNotificationTime(item.created_at)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
