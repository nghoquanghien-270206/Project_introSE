import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { isAbortError } from "./requestRace";
import type {
  AdminQueueResponse,
  AdminRevisionDetailResponse,
  AdminSuspensionDecisionResponse,
  AdminSuspensionReferralDetailResponse,
  AdminTutorProfileSummary,
  ApplicationRecord,
  CredentialCategory,
  MonitoringFilter,
  MyTutorProfileResponse,
  OperationStatusResponse,
  PublicTutorSummary,
  StagedCredentialInput,
  TutorScheduleResponse,
  TutorSuspensionReferralItem,
  TutorSuspensionReferralStatus,
  VerificationStatusResponse,
} from "./types";

export class TutorApiError extends Error {
  status: number;
  code: string;
  fieldErrors: Record<string, string>;
  isUncertain: boolean;

  constructor(
    message: string,
    options: {
      status?: number;
      code?: string;
      fieldErrors?: Record<string, string>;
      isUncertain?: boolean;
    } = {}
  ) {
    super(message);
    this.name = "TutorApiError";
    this.status = options.status ?? 0;
    this.code = options.code ?? "UNKNOWN_ERROR";
    this.fieldErrors = options.fieldErrors ?? {};
    this.isUncertain = Boolean(options.isUncertain);
  }
}

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
}

async function getAccessToken(): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function requestJson<T>(
  path: string,
  init: RequestInit & { requireAuth?: boolean; isMutation?: boolean } = {}
): Promise<T> {
  const { requireAuth = true, isMutation = false, headers: rawHeaders, ...rest } = init;
  const headers = new Headers(rawHeaders);

  if (requireAuth) {
    const token = await getAccessToken();
    if (!token) {
      throw new TutorApiError("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.", {
        status: 401,
        code: "UNAUTHENTICATED",
      });
    }
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (rest.body && !(rest.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const method = (rest.method || "GET").toUpperCase();
  const canRetryRead = method === "GET" && !isMutation;
  const maxAttempts = canRetryRead ? 2 : 1;

  let response: Response | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      response = await fetch(`${getApiBaseUrl()}${path}`, {
        ...rest,
        headers,
        cache: "no-store",
      });
      if (canRetryRead && attempt < maxAttempts && [502, 503, 504].includes(response.status)) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (rest.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }
        continue;
      }
      break;
    } catch (err) {
      if (rest.signal?.aborted || isAbortError(err)) {
        throw err;
      }
      if (canRetryRead && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        if (rest.signal?.aborted) {
          throw new DOMException("Aborted", "AbortError");
        }
        continue;
      }
      throw new TutorApiError(
        isMutation
          ? "Chưa xác định được kết quả gửi do mất kết nối."
          : "Không thể kết nối máy chủ. Vui lòng thử lại.",
        {
          status: 0,
          code: "NETWORK_UNCERTAIN",
          isUncertain: isMutation,
        }
      );
    }
  }

  if (!response) {
    throw new TutorApiError("Không thể kết nối máy chủ. Vui lòng thử lại.", {
      status: 0,
      code: "NETWORK_UNCERTAIN",
      isUncertain: isMutation,
    });
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const detail = (parsed as { detail?: unknown } | null)?.detail;
    const detailObj = typeof detail === "object" && detail !== null ? (detail as Record<string, unknown>) : null;
    const message =
      (detailObj?.message as string) ||
      (typeof detail === "string" ? detail : "") ||
      "Thao tác chưa hoàn tất. Vui lòng thử lại.";
    const code = (detailObj?.code as string) || `HTTP_${response.status}`;
    const fieldErrors = (detailObj?.field_errors as Record<string, string>) || {};

    throw new TutorApiError(message, {
      status: response.status,
      code,
      fieldErrors,
      isUncertain: isMutation && response.status >= 500,
    });
  }

  return parsed as T;
}

export async function listPublicTutors(
  params?: {
    subject?: string;
    grade_level?: string;
    teaching_format?: string;
    teaching_area?: string;
    school?: string;
    gender?: "male" | "female" | "other";
    q?: string;
    limit?: number;
    offset?: number;
  },
  options?: { signal?: AbortSignal }
): Promise<{ items: PublicTutorSummary[]; total: number; limit: number; offset: number }> {
  const sp = new URLSearchParams();
  if (params?.subject) sp.set("subject", params.subject);
  if (params?.grade_level) sp.set("grade_level", params.grade_level);
  if (params?.teaching_format) sp.set("teaching_format", params.teaching_format);
  if (params?.teaching_area) sp.set("teaching_area", params.teaching_area);
  if (params?.school) sp.set("school", params.school);
  if (params?.gender) sp.set("gender", params.gender);
  if (params?.q) sp.set("q", params.q);
  if (params?.limit !== undefined) sp.set("limit", String(params.limit));
  if (params?.offset !== undefined) sp.set("offset", String(params.offset));
  const qs = sp.toString();
  return requestJson<{ items: PublicTutorSummary[]; total: number; limit: number; offset: number }>(
    `/api/tutors${qs ? `?${qs}` : ""}`,
    { method: "GET", requireAuth: false, signal: options?.signal }
  );
}

export async function getPublicTutorDetail(profileId: string): Promise<PublicTutorSummary> {
  return requestJson<PublicTutorSummary>(`/api/tutors/${encodeURIComponent(profileId)}`, {
    method: "GET",
    requireAuth: false,
  });
}

export async function uploadCredentialFile(params: {
  file: File;
  category: CredentialCategory;
  uploadOperationId: string;
  targetSubjects?: string[];
}): Promise<StagedCredentialInput> {
  const form = new FormData();
  form.append("file", params.file);
  form.append("category", params.category);
  form.append("upload_operation_id", params.uploadOperationId);
  if (params.targetSubjects && params.targetSubjects.length > 0) {
    form.append("target_subjects", JSON.stringify(params.targetSubjects));
  }
  return requestJson<StagedCredentialInput>("/api/tutors/credentials/upload", {
    method: "POST",
    body: form,
    isMutation: false,
  });
}

export async function createCredentialSignedUrl(credentialId: string): Promise<{
  signed_url: string;
  expires_in_seconds: number;
  file_name: string;
  mime_type: string;
}> {
  return requestJson(`/api/tutors/credentials/${encodeURIComponent(credentialId)}/signed-url`, {
    method: "POST",
  });
}

export async function deactivateCredential(credentialId: string): Promise<{
  credential_id: string;
  is_active: boolean;
}> {
  return requestJson(`/api/tutors/credentials/${encodeURIComponent(credentialId)}/deactivate`, {
    method: "PATCH",
  });
}

export async function submitTutorApplication(payload: Record<string, unknown>): Promise<{
  application_id: string;
  application_code: string;
  status: string;
  review_version: number;
}> {
  return requestJson("/api/tutors/applications", {
    method: "POST",
    body: JSON.stringify(payload),
    isMutation: true,
  });
}

export async function getVerificationStatus(): Promise<VerificationStatusResponse> {
  return requestJson<VerificationStatusResponse>("/api/tutors/verification-status", {
    method: "GET",
  });
}

export async function checkOperationStatus(operationId: string): Promise<OperationStatusResponse> {
  return requestJson<OperationStatusResponse>(
    `/api/tutors/operations/${encodeURIComponent(operationId)}`,
    { method: "GET" }
  );
}

export async function getMyTutorProfile(): Promise<MyTutorProfileResponse> {
  return requestJson<MyTutorProfileResponse>("/api/tutors/me/profile", {
    method: "GET",
  });
}

export async function saveMyTutorProfile(payload: Record<string, unknown>): Promise<{
  profile_id: string;
  immediate_applied: boolean;
  revision_id: string | null;
  review_version: number | null;
  idempotent_replay: boolean;
  message: string;
}> {
  return requestJson("/api/tutors/me/profile/save", {
    method: "POST",
    body: JSON.stringify(payload),
    isMutation: true,
  });
}

export async function supplementRevisionCredentials(payload: {
  upload_operation_id: string;
  credentials: StagedCredentialInput[];
}): Promise<{
  revision_id: string;
  review_version: number;
  added_count: number;
  idempotent_replay: boolean;
}> {
  return requestJson("/api/tutors/me/revisions/current/credentials", {
    method: "POST",
    body: JSON.stringify(payload),
    isMutation: true,
  });
}

export async function getMyTutorSchedule(params?: {
  week_start?: string;
  monitoring_filter?: MonitoringFilter;
  compare_engagement_id?: string;
}): Promise<TutorScheduleResponse> {
  const sp = new URLSearchParams();
  if (params?.week_start) sp.set("week_start", params.week_start);
  if (params?.monitoring_filter) sp.set("monitoring_filter", params.monitoring_filter);
  if (params?.compare_engagement_id) sp.set("compare_engagement_id", params.compare_engagement_id);
  const qs = sp.toString();
  return requestJson<TutorScheduleResponse>(`/api/tutors/me/schedule${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export async function getAdminQueue(params?: {
  status?: string;
  kind?: string;
  limit?: number;
  offset?: number;
}): Promise<AdminQueueResponse> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.kind) sp.set("kind", params.kind);
  if (params?.limit !== undefined) sp.set("limit", String(params.limit));
  if (params?.offset !== undefined) sp.set("offset", String(params.offset));
  const qs = sp.toString();
  return requestJson<AdminQueueResponse>(`/api/tutors/admin/queue${qs ? `?${qs}` : ""}`, {
    method: "GET",
  });
}

export async function getAdminApplicationDetail(applicationId: string): Promise<ApplicationRecord> {
  return requestJson<ApplicationRecord>(
    `/api/tutors/admin/applications/${encodeURIComponent(applicationId)}`,
    { method: "GET" }
  );
}

export async function getAdminRevisionDetail(revisionId: string): Promise<AdminRevisionDetailResponse> {
  return requestJson<AdminRevisionDetailResponse>(
    `/api/tutors/admin/revisions/${encodeURIComponent(revisionId)}`,
    { method: "GET" }
  );
}

export async function approveAdminResource(
  kind: "application" | "revision",
  id: string,
  payload: { review_version: number; decision_operation_id: string }
): Promise<{ resource_id: string; status: string; profile_id?: string | null; message: string }> {
  const path =
    kind === "application"
      ? `/api/tutors/admin/applications/${encodeURIComponent(id)}/approve`
      : `/api/tutors/admin/revisions/${encodeURIComponent(id)}/approve`;
  return requestJson(path, {
    method: "POST",
    body: JSON.stringify(payload),
    isMutation: true,
  });
}

export async function rejectAdminResource(
  kind: "application" | "revision",
  id: string,
  payload: { review_version: number; decision_operation_id: string; rejection_feedback: string }
): Promise<{ resource_id: string; status: string; message: string }> {
  const path =
    kind === "application"
      ? `/api/tutors/admin/applications/${encodeURIComponent(id)}/reject`
      : `/api/tutors/admin/revisions/${encodeURIComponent(id)}/reject`;
  return requestJson(path, {
    method: "POST",
    body: JSON.stringify(payload),
    isMutation: true,
  });
}

export async function listAdminSuspensionReferrals(params?: {
  status?: TutorSuspensionReferralStatus | "all";
  source_ticket_id?: string;
}): Promise<TutorSuspensionReferralItem[]> {
  const sp = new URLSearchParams();
  if (params?.status) sp.set("status", params.status);
  if (params?.source_ticket_id) sp.set("source_ticket_id", params.source_ticket_id);
  const qs = sp.toString();
  return requestJson<TutorSuspensionReferralItem[]>(
    `/api/tutors/admin/suspension-referrals${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
}

export async function getAdminSuspensionReferralDetail(
  referralId: string
): Promise<AdminSuspensionReferralDetailResponse> {
  return requestJson<AdminSuspensionReferralDetailResponse>(
    `/api/tutors/admin/suspension-referrals/${encodeURIComponent(referralId)}`,
    { method: "GET" }
  );
}

export async function dismissAdminSuspensionReferral(
  referralId: string,
  payload: { review_version: number; decision_operation_id: string; note?: string | null }
): Promise<TutorSuspensionReferralItem> {
  return requestJson<TutorSuspensionReferralItem>(
    `/api/tutors/admin/suspension-referrals/${encodeURIComponent(referralId)}/dismiss`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      isMutation: true,
    }
  );
}

export async function getAdminTutorProfileDetail(profileId: string): Promise<AdminTutorProfileSummary> {
  return requestJson<AdminTutorProfileSummary>(
    `/api/tutors/admin/profiles/${encodeURIComponent(profileId)}`,
    { method: "GET" }
  );
}

export async function suspendAdminTutorProfile(
  profileId: string,
  payload: {
    reason: string;
    suspension_version: number;
    decision_operation_id: string;
    referral_id?: string | null;
  }
): Promise<AdminSuspensionDecisionResponse> {
  return requestJson<AdminSuspensionDecisionResponse>(
    `/api/tutors/admin/profiles/${encodeURIComponent(profileId)}/suspend`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      isMutation: true,
    }
  );
}

export async function reinstateAdminTutorProfile(
  profileId: string,
  payload: { note?: string | null; suspension_version: number; decision_operation_id: string }
): Promise<AdminSuspensionDecisionResponse> {
  return requestJson<AdminSuspensionDecisionResponse>(
    `/api/tutors/admin/profiles/${encodeURIComponent(profileId)}/reinstate`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      isMutation: true,
    }
  );
}
