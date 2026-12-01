import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type {
  AssistantChatRequest,
  AssistantChatResponse,
  AssistantContext,
  AssistantErrorPayload,
} from "./types";

export class AssistantApiError extends Error {
  status: number;
  code: string;
  criteria: AssistantContext | null;

  constructor(
    message: string,
    options: { status?: number; code?: string; criteria?: AssistantContext | null } = {}
  ) {
    super(message);
    this.name = "AssistantApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "ASSISTANT_ERROR";
    this.criteria = options.criteria ?? null;
  }
}

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
}

async function getOptionalAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function sendAssistantMessage(
  payload: AssistantChatRequest,
  options?: { signal?: AbortSignal }
): Promise<AssistantChatResponse> {
  const headers = new Headers({ "Content-Type": "application/json" });
  const token = await getOptionalAccessToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/ai/assistant`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: options?.signal,
    });
  } catch (err) {
    if (options?.signal?.aborted || (err instanceof Error && err.name === "AbortError")) {
      throw err;
    }
    throw new AssistantApiError(
      "Không kết nối được với trợ lý lúc này. Bạn có thể bấm Thử lại hoặc Dùng bộ lọc.",
      { status: 0, code: "NETWORK_ERROR", criteria: payload.context ?? null }
    );
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const errBody = parsed as Partial<AssistantErrorPayload> | null;
    const msg =
      errBody?.message ||
      "Trợ lý AI tạm thời chưa xử lý được yêu cầu. Bạn có thể bấm Thử lại hoặc Dùng bộ lọc.";
    throw new AssistantApiError(msg, {
      status: response.status,
      code: errBody?.code || `HTTP_${response.status}`,
      criteria: errBody?.criteria ?? payload.context ?? null,
    });
  }

  return parsed as AssistantChatResponse;
}
