"use client";

import React, { useCallback, useEffect, useState } from "react";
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

  const clear = useCallback(() => {
    setItems([]);
    setUnreadCount(0);
    setLoading(false);
    setBusyReadAll(false);
    setError("");
  }, []);

  const refresh = useCallback(async () => {
    if (!enabled || !userId) return;
    setLoading(true);
    setError("");
    try {
      const data = await fetchMyNotifications(20);
      setItems(Array.isArray(data.items) ? data.items : []);
      setUnreadCount(typeof data.unread_count === "number" ? data.unread_count : 0);
    } catch {
      setError("Không thể tải thông báo lúc này.");
    } finally {
      setLoading(false);
    }
  }, [enabled, userId]);

  useEffect(() => {
    if (!enabled || !userId) {
      return;
    }

    let cancelled = false;
    const load = async () => {
      try {
        const data = await fetchMyNotifications(20);
        if (cancelled) return;
        setItems(Array.isArray(data.items) ? data.items : []);
        setUnreadCount(typeof data.unread_count === "number" ? data.unread_count : 0);
        setError("");
      } catch {
        if (!cancelled) {
          setError("Không thể tải thông báo lúc này.");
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
      const target = items.find((item) => item.id === id);
      if (target && target.read_at === null) {
        const nowIso = new Date().toISOString();
        setItems((prev) => prev.map((item) => (item.id === id ? { ...item, read_at: nowIso } : item)));
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
      if (!enabled || !userId) return;
      try {
        const res = await markNotificationRead(id);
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
    setBusyReadAll(true);
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((item) => (item.read_at === null ? { ...item, read_at: nowIso } : item)));
    setUnreadCount(0);
    try {
      const res = await markAllNotificationsRead();
      if (typeof res.unread_count === "number") {
        setUnreadCount(res.unread_count);
      }
      setError("");
    } catch {
      setError("Chưa đánh dấu đã đọc được. Vui lòng thử lại.");
    } finally {
      setBusyReadAll(false);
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
        <p className="notification-panel-empty" role="status">
          Đang tải thông báo…
        </p>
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
                  <span className="notification-item-time">{formatNotificationTime(item.created_at)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
