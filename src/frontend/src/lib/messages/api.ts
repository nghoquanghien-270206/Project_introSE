import { apiFetch } from "@/lib/apiClient";
import type {
  MessageThreadDetailResponse,
  MessageThreadListResponse,
  MessagePreferenceAction,
  MessagePreferenceResponse,
  SendClassMessageResponse,
} from "./types";

export async function listMessageThreads(): Promise<MessageThreadListResponse> {
  return apiFetch<MessageThreadListResponse>("/api/messages/threads");
}

export async function getMessageThread(
  engagementId: string,
): Promise<MessageThreadDetailResponse> {
  return apiFetch<MessageThreadDetailResponse>(
    `/api/messages/threads/${encodeURIComponent(engagementId)}`,
  );
}

export async function sendClassMessage(
  engagementId: string,
  body: string,
  clientMessageId: string,
): Promise<SendClassMessageResponse> {
  return apiFetch<SendClassMessageResponse>(
    `/api/messages/threads/${encodeURIComponent(engagementId)}`,
    {
      method: "POST",
      body: {
        body,
        client_message_id: clientMessageId,
      },
    },
  );
}

export async function updateMessagePreference(
  engagementId: string,
  action: MessagePreferenceAction,
  lastReadMessageId?: string,
): Promise<MessagePreferenceResponse> {
  return apiFetch<MessagePreferenceResponse>(`/api/messages/threads/${encodeURIComponent(engagementId)}/preferences`, {
    method: "PATCH",
    body: { action, last_read_message_id: lastReadMessageId },
  });
}

export async function hideOwnMessage(engagementId: string, messageId: string): Promise<void> {
  await apiFetch<void>(`/api/messages/threads/${encodeURIComponent(engagementId)}/messages/${encodeURIComponent(messageId)}`, { method: "DELETE" });
}

export function formatMessageClock24h(iso: string | null | undefined): string {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(dt);
  } catch {
    const hh = String(dt.getHours()).padStart(2, "0");
    const mm = String(dt.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }
}

export function generateClientMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
