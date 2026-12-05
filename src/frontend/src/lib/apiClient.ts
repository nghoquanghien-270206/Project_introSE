/** Authenticated API client with Bearer token, session-generation abort protection, and uncertain-outcome classification. */

import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export type ApiErrorKind =
  | "unauthorized"
  | "forbidden"
  | "conflict"
  | "validation"
  | "outcome_unknown"
  | "session_changed"
  | "server";

export class ApiClientError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number;
  readonly existingId?: string;
  readonly code?: string;

  constructor(kind: ApiErrorKind, status: number, message: string, existingId?: string, code?: string) {
    super(message);
    this.kind = kind;
    this.status = status;
    this.existingId = existingId;
    this.code = code;
  }
}

function extractErrorDetail(rawDetail: unknown): { message: string; code?: string } {
  const fallback = "Đã xảy ra lỗi khi xử lý yêu cầu.";
  if (typeof rawDetail === "string" && rawDetail.trim()) {
    return { message: rawDetail.trim() };
  }
  if (rawDetail && typeof rawDetail === "object" && !Array.isArray(rawDetail)) {
    const obj = rawDetail as Record<string, unknown>;
    const code = typeof obj.code === "string" && obj.code.trim() ? obj.code.trim() : undefined;
    const msg = typeof obj.message === "string" && obj.message.trim() ? obj.message.trim() : fallback;
    return { message: msg, code };
  }
  if (Array.isArray(rawDetail)) {
    for (const item of rawDetail) {
      if (item && typeof item === "object") {
        const msg = (item as Record<string, unknown>).msg;
        if (typeof msg === "string" && msg.trim()) {
          return { message: msg.trim() };
        }
      }
    }
  }
  return { message: fallback };
}

export function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
}

export function createOperationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

let activeSessionGeneration = 0;

export function bumpApiSessionGeneration(): number {
  activeSessionGeneration += 1;
  return activeSessionGeneration;
}

export function getApiSessionGeneration(): number {
  return activeSessionGeneration;
}

export async function resolveAccessToken(): Promise<string | null> {
  if (isSupabaseConfigured) {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }
  return null;
}

export async function apiFetch<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH";
    body?: unknown;
    token?: string | null;
    expectedGeneration?: number;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const gen = options.expectedGeneration ?? activeSessionGeneration;
  const token = options.token !== undefined ? options.token : await resolveAccessToken();
  if (!token) {
    throw new ApiClientError("unauthorized", 401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`, {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err) {
    if (gen !== activeSessionGeneration) {
      throw new ApiClientError("session_changed", 0, "Phiên đăng nhập đã thay đổi.");
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError("outcome_unknown", 0, "Yêu cầu bị gián đoạn; chưa xác định được kết quả gửi.");
    }
    throw new ApiClientError("outcome_unknown", 0, "Không thể kết nối máy chủ; chưa xác định được kết quả gửi.");
  }

  if (gen !== activeSessionGeneration) {
    throw new ApiClientError("session_changed", 0, "Phiên đăng nhập đã thay đổi.");
  }

  let payload: unknown = null;
  try {
    const text = await response.text();
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (response.ok) {
    return payload as T;
  }

  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const { message: detail, code } = extractErrorDetail(record.detail);
  const existingId = typeof record.existing_id === "string" ? record.existing_id : undefined;

  if (response.status === 401) {
    throw new ApiClientError("unauthorized", 401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }
  if (response.status === 403) {
    throw new ApiClientError("forbidden", 403, detail, existingId, code);
  }
  if (response.status === 409) {
    throw new ApiClientError("conflict", 409, detail, existingId, code);
  }
  if (response.status === 400 || response.status === 422) {
    throw new ApiClientError("validation", response.status, detail, existingId, code);
  }
  if (response.status >= 500) {
    throw new ApiClientError(
      "outcome_unknown",
      response.status,
      "Chưa xác định được kết quả gửi. Vui lòng kiểm tra trạng thái trước khi thử lại.",
    );
  }
  throw new ApiClientError("server", response.status, detail, existingId, code);
}
