import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { clearPublicClassCache } from "./publicClassCache";
import { invalidatePrivateListCache } from "./privateListCache";
import type {
  AcceptDirectClassResponse,
  AdminTuitionQueueItem,
  AdminTuitionQueueListResponse,
  ApplyClassPayload,
  CandidateQueueResponse,
  CandidateSelectionResult,
  ClassApplicationSummary,
  ClassViewerState,
  CreateTuitionRequestPayload,
  DeclineDirectClassResponse,
  GradeLevel,
  OwnedTuitionRequest,
  PriceUnit,
  PublicClassDetail,
  PublicClassListResponse,
  ScheduleType,
  TuitionStatus,
  TutorApplicationItem,
} from "./constants";

export class TuitionApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "TuitionApiError";
    this.status = status;
  }
}

export class TuitionOutcomeUnknownError extends Error {
  publicationKey: string;

  constructor(publicationKey: string, message: string) {
    super(message);
    this.name = "TuitionOutcomeUnknownError";
    this.publicationKey = publicationKey;
  }
}

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
}

async function getAccessTokenOrThrow(): Promise<string> {
  if (!isSupabaseConfigured) {
    throw new TuitionApiError(
      503,
      "Môi trường web chưa cấu hình kết nối Supabase thật nên chưa thể lưu/đọc dữ liệu yêu cầu từ máy chủ.",
    );
  }
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  if (error || !session?.access_token) {
    throw new TuitionApiError(401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
  }
  return session.access_token;
}

async function getOptionalAuthHeaders(): Promise<Record<string, string>> {
  if (!isSupabaseConfigured) {
    return {};
  }
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      return { Authorization: `Bearer ${session.access_token}` };
    }
  } catch {
    // Public browsing continues cleanly without auth header
  }
  return {};
}

async function extractDetail(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body?.detail === "string" && body.detail.trim()) {
      return body.detail.trim();
    }
  } catch {
    // Ignore non-JSON body
  }
  return fallback;
}

export async function publishTuitionRequest(
  payload: CreateTuitionRequestPayload,
): Promise<OwnedTuitionRequest> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/requests`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new TuitionOutcomeUnknownError(
      payload.publication_key,
      "Mất kết nối hoặc chưa nhận được phản hồi sau khi gửi yêu cầu.",
    );
  }

  if (response.status >= 500) {
    throw new TuitionOutcomeUnknownError(
      payload.publication_key,
      await extractDetail(response, "Máy chủ chưa trả về xác nhận lưu thành công."),
    );
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không đăng được yêu cầu học. Vui lòng kiểm tra lại thông tin."),
    );
  }

  const created = (await response.json()) as OwnedTuitionRequest;
  clearPublicClassCache();
  invalidatePrivateListCache("requests");
  return created;
}

export async function reconcileRequestByPublicationKey(
  publicationKey: string,
): Promise<OwnedTuitionRequest | null> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/requests/by-publication/${encodeURIComponent(publicationKey)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );
  } catch {
    throw new TuitionApiError(
      503,
      "Vẫn chưa kiểm tra được trạng thái ghi nhận trên máy chủ. Nội dung vẫn được giữ an toàn.",
    );
  }

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Chưa kiểm tra được trạng thái yêu cầu."),
    );
  }
  const existing = (await response.json()) as OwnedTuitionRequest;
  clearPublicClassCache();
  invalidatePrivateListCache("requests");
  return existing;
}

export async function fetchMyTuitionRequests(
  status?: TuitionStatus,
): Promise<OwnedTuitionRequest[]> {
  const token = await getAccessTokenOrThrow();
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/requests/mine${query}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
  } catch {
    throw new TuitionApiError(503, "Không kết nối được tới API danh sách yêu cầu học.");
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không tải được danh sách yêu cầu học của bạn."),
    );
  }

  const payload = (await response.json()) as { items?: OwnedTuitionRequest[] };
  return payload.items || [];
}

export async function closeTuitionRequest(
  requestId: string,
  closureReason: string,
): Promise<OwnedTuitionRequest> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/requests/${encodeURIComponent(requestId)}/close`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ closure_reason: closureReason }),
    });
  } catch {
    throw new TuitionApiError(503, "Không kết nối được tới máy chủ khi đóng yêu cầu.");
  }

  if (!response.ok) {
    if (response.status === 409) {
      clearPublicClassCache();
      invalidatePrivateListCache("requests");
      invalidatePrivateListCache("applications");
    }
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không thể đóng yêu cầu học này."),
    );
  }

  const closed = (await response.json()) as OwnedTuitionRequest;
  clearPublicClassCache();
  invalidatePrivateListCache("requests");
  invalidatePrivateListCache("applications");
  return closed;
}

export interface PublicClassFilters {
  subject?: string;
  grade?: GradeLevel | "";
  area?: string;
  schedule_type?: ScheduleType | "";
  price_unit?: PriceUnit | "";
  min_budget_vnd?: number;
  max_budget_vnd?: number;
  page?: number;
  page_size?: number;
}

export async function fetchPublicClasses(
  filters: PublicClassFilters = {},
  options: { signal?: AbortSignal } = {},
): Promise<PublicClassListResponse> {
  const params = new URLSearchParams();
  if (filters.subject) params.set("subject", filters.subject);
  if (filters.grade) params.set("grade", filters.grade);
  if (filters.area) params.set("area", filters.area);
  if (filters.schedule_type) params.set("schedule_type", filters.schedule_type);
  if (filters.price_unit) params.set("price_unit", filters.price_unit);
  if (typeof filters.min_budget_vnd === "number" && Number.isFinite(filters.min_budget_vnd)) {
    params.set("min_budget_vnd", String(filters.min_budget_vnd));
  }
  if (typeof filters.max_budget_vnd === "number" && Number.isFinite(filters.max_budget_vnd)) {
    params.set("max_budget_vnd", String(filters.max_budget_vnd));
  }
  params.set("page", String(filters.page || 1));
  params.set("page_size", String(filters.page_size || 12));

  let response: Response;
  try {
    const headers = await getOptionalAuthHeaders();
    response = await fetch(`${getApiBaseUrl()}/api/classes?${params.toString()}`, {
      headers,
      cache: "no-store",
      signal: options.signal,
    });
  } catch (err) {
    if ((err instanceof DOMException && err.name === "AbortError") || options.signal?.aborted) {
      throw err;
    }
    throw new TuitionApiError(
      503,
      "Không kết nối được tới máy chủ bảng tin lớp học. Vui lòng thử lại sau.",
    );
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không tải được danh sách lớp học."),
    );
  }

  return (await response.json()) as PublicClassListResponse;
}

export async function fetchPublicClassDetail(requestId: string): Promise<PublicClassDetail> {
  let response: Response;
  try {
    const headers = await getOptionalAuthHeaders();
    response = await fetch(`${getApiBaseUrl()}/api/classes/${encodeURIComponent(requestId)}`, {
      headers,
      cache: "no-store",
    });
  } catch {
    throw new TuitionApiError(
      503,
      "Không kết nối được tới máy chủ chi tiết lớp học. Vui lòng thử lại sau.",
    );
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không tải được chi tiết lớp học."),
    );
  }

  return (await response.json()) as PublicClassDetail;
}

export async function fetchClassViewerState(requestId: string): Promise<ClassViewerState> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/classes/${encodeURIComponent(requestId)}/viewer-state`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );
  } catch {
    throw new TuitionApiError(503, "Không kiểm tra được quyền ứng tuyển hiện tại.");
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không kiểm tra được trạng thái ứng tuyển."),
    );
  }

  return (await response.json()) as ClassViewerState;
}

export async function applyToClass(
  requestId: string,
  payload: ApplyClassPayload,
): Promise<ClassApplicationSummary> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/classes/${encodeURIComponent(requestId)}/apply`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
    );
  } catch {
    throw new TuitionOutcomeUnknownError(
      requestId,
      "Không nhận được phản hồi từ máy chủ sau khi gửi đơn. Vui lòng kiểm tra trạng thái đơn trước khi gửi lại.",
    );
  }

  if (response.status >= 500) {
    throw new TuitionOutcomeUnknownError(
      requestId,
      await extractDetail(
        response,
        "Máy chủ chưa trả về xác nhận gửi đơn. Vui lòng kiểm tra trạng thái đơn trước khi gửi lại.",
      ),
    );
  }

  if (!response.ok) {
    if (response.status === 409) {
      clearPublicClassCache();
      invalidatePrivateListCache("applications");
    }
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không gửi được đơn ứng tuyển cho lớp học này."),
    );
  }

  const applied = (await response.json()) as ClassApplicationSummary;
  clearPublicClassCache();
  invalidatePrivateListCache("applications");
  return applied;
}

export async function acceptDirectClass(requestId: string): Promise<AcceptDirectClassResponse> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/classes/${encodeURIComponent(requestId)}/direct-accept`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
  } catch {
    throw new TuitionApiError(503, "Mất kết nối khi xác nhận dạy lớp. Vui lòng thử lại.");
  }

  if (!response.ok) {
    if (response.status === 409) {
      clearPublicClassCache();
      invalidatePrivateListCache("requests");
      invalidatePrivateListCache("applications");
    }
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không xác nhận dạy lớp được lúc này."),
    );
  }

  const accepted = (await response.json()) as AcceptDirectClassResponse;
  clearPublicClassCache();
  invalidatePrivateListCache("requests");
  invalidatePrivateListCache("applications");
  return accepted;
}

export async function declineDirectClass(
  requestId: string,
  reason = "",
): Promise<DeclineDirectClassResponse> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/classes/${encodeURIComponent(requestId)}/direct-decline`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ reason }),
      },
    );
  } catch {
    throw new TuitionApiError(503, "Mất kết nối khi từ chối lời mời dạy. Vui lòng thử lại.");
  }

  if (!response.ok) {
    if (response.status === 409) {
      clearPublicClassCache();
      invalidatePrivateListCache("requests");
      invalidatePrivateListCache("applications");
    }
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không thể từ chối lời mời dạy lúc này."),
    );
  }

  const declined = (await response.json()) as DeclineDirectClassResponse;
  clearPublicClassCache();
  invalidatePrivateListCache("requests");
  invalidatePrivateListCache("applications");
  return declined;
}

export async function fetchMyApplications(): Promise<TutorApplicationItem[]> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}/api/applications/mine`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });
  } catch {
    throw new TuitionApiError(503, "Không kết nối được tới danh sách đơn ứng tuyển của bạn.");
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không tải được danh sách đơn ứng tuyển."),
    );
  }

  const payload = (await response.json()) as { items?: TutorApplicationItem[] };
  return payload.items || [];
}

export async function withdrawApplication(
  applicationId: string,
): Promise<{ application_id: string; status: "withdrawn" }> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/applications/${encodeURIComponent(applicationId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
  } catch {
    throw new TuitionApiError(
      503,
      "Chưa xác định được kết quả rút đơn do mất kết nối. Vui lòng tải lại danh sách để kiểm tra trạng thái thực tế.",
    );
  }

  if (response.status >= 500) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(
        response,
        "Chưa xác định được kết quả rút đơn từ máy chủ. Vui lòng tải lại danh sách để kiểm tra.",
      ),
    );
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không thể rút đơn ứng tuyển này."),
    );
  }

  const withdrawn = (await response.json()) as { application_id: string; status: "withdrawn" };
  clearPublicClassCache();
  invalidatePrivateListCache("applications");
  return withdrawn;
}

export async function fetchAdminTuitionQueue(
  status?: TuitionStatus,
): Promise<AdminTuitionQueueItem[]> {
  const token = await getAccessTokenOrThrow();
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  const qs = params.toString();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/requests/admin/queue${qs ? `?${qs}` : ""}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );
  } catch {
    throw new TuitionApiError(503, "Không kết nối được tới hàng đợi lớp học của quản trị viên.");
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không tải được danh sách lớp cần chọn gia sư."),
    );
  }

  const data = (await response.json()) as AdminTuitionQueueListResponse;
  return data.items || [];
}

export async function fetchCandidateQueue(
  requestId: string,
): Promise<CandidateQueueResponse> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/requests/${encodeURIComponent(requestId)}/applications`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );
  } catch {
    throw new TuitionApiError(503, "Không kết nối được tới hàng đợi ứng viên.");
  }

  if (!response.ok) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không tải được hàng đợi ứng viên của lớp học."),
    );
  }

  return (await response.json()) as CandidateQueueResponse;
}

export async function selectCandidate(
  requestId: string,
  applicationId: string,
): Promise<CandidateSelectionResult> {
  const token = await getAccessTokenOrThrow();
  let response: Response;
  try {
    response = await fetch(
      `${getApiBaseUrl()}/api/requests/${encodeURIComponent(requestId)}/select`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ application_id: applicationId }),
      },
    );
  } catch {
    throw new TuitionApiError(
      503,
      "Chưa xác định được kết quả chọn ứng viên do mất kết nối. Vui lòng tải lại hàng đợi để kiểm tra trước khi thử lại.",
    );
  }

  if (response.status >= 500) {
    throw new TuitionApiError(
      response.status,
      await extractDetail(
        response,
        "Chưa xác định được kết quả chọn ứng viên từ máy chủ. Vui lòng tải lại hàng đợi để kiểm tra.",
      ),
    );
  }

  if (!response.ok) {
    if (response.status === 409) {
      clearPublicClassCache();
      invalidatePrivateListCache("requests");
      invalidatePrivateListCache("applications");
    }
    throw new TuitionApiError(
      response.status,
      await extractDetail(response, "Không thể chọn ứng viên ở trạng thái hiện tại."),
    );
  }

  const selected = (await response.json()) as CandidateSelectionResult;
  clearPublicClassCache();
  invalidatePrivateListCache("requests");
  invalidatePrivateListCache("applications");
  return selected;
}
