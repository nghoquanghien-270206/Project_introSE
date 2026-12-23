import { apiFetch } from "@/lib/apiClient";
import type {
  EngagementReviewContextResponse,
  TutorReviewMutationResponse,
} from "./types";

export async function getEngagementReviewContext(
  engagementId: string,
): Promise<EngagementReviewContextResponse> {
  return apiFetch<EngagementReviewContextResponse>(
    `/api/reviews/engagements/${encodeURIComponent(engagementId)}`,
  );
}

export async function submitTutorReview(
  engagementId: string,
  payload: { stars: number; comment: string | null },
): Promise<TutorReviewMutationResponse> {
  return apiFetch<TutorReviewMutationResponse>(
    `/api/reviews/engagements/${encodeURIComponent(engagementId)}`,
    {
      method: "POST",
      body: payload,
    },
  );
}

export async function updateTutorReview(
  reviewId: string,
  payload: { stars: number; comment: string | null },
): Promise<TutorReviewMutationResponse> {
  return apiFetch<TutorReviewMutationResponse>(
    `/api/reviews/${encodeURIComponent(reviewId)}`,
    {
      method: "PATCH",
      body: payload,
    },
  );
}

export function formatVnDateShort(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(dt);
  } catch {
    return dt.toISOString().slice(0, 10);
  }
}
