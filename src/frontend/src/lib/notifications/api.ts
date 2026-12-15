/** User-scoped In-App Notification Bell API client. */

import { apiFetch } from "@/lib/apiClient";

export type NotificationTargetArea = "learner" | "tutor" | "admin" | "account";

export interface InAppNotificationItem {
  id: string;
  target_area: NotificationTargetArea;
  source_event_type: string;
  source_event_id: string;
  template_key: string;
  title: string;
  body: string;
  action_href: string;
  read_at: string | null;
  created_at: string;
}

export interface NotificationsListResponse {
  items: InAppNotificationItem[];
  unread_count: number;
}

export interface MarkNotificationsReadResponse {
  updated_count: number;
  unread_count: number;
}

export function fetchMyNotifications(limit = 20): Promise<NotificationsListResponse> {
  const safeLimit = Math.min(50, Math.max(1, Math.trunc(limit)));
  return apiFetch<NotificationsListResponse>(`/api/notifications?limit=${safeLimit}`);
}

export function markNotificationRead(notificationId: string): Promise<MarkNotificationsReadResponse> {
  return apiFetch<MarkNotificationsReadResponse>(
    `/api/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: "POST" },
  );
}

export function markAllNotificationsRead(): Promise<MarkNotificationsReadResponse> {
  return apiFetch<MarkNotificationsReadResponse>("/api/notifications/read-all", {
    method: "POST",
  });
}
