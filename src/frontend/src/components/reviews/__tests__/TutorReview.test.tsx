import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TutorReviewWorkspace } from "../TutorReviewWorkspace";
import type { EngagementReviewContextResponse } from "@/lib/reviews/types";

const getContextMock = vi.fn();
const submitMock = vi.fn();
const updateMock = vi.fn();

vi.mock("@/lib/reviews/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/reviews/api")>("@/lib/reviews/api");
  return {
    ...actual,
    getEngagementReviewContext: (...args: unknown[]) => getContextMock(...args),
    submitTutorReview: (...args: unknown[]) => submitMock(...args),
    updateTutorReview: (...args: unknown[]) => updateMock(...args),
  };
});

const BASE_CTX: EngagementReviewContextResponse = {
  engagement_id: "eng-1",
  class_code: "REQ-4F667D",
  class_title: "Toán lớp 9",
  subject: "Toán",
  grade: "grade_9",
  engagement_status: "assigned",
  tutor_name: "Trần Hoàng Nam",
  tutor_profile_id: "prof-1",
  assigned_at: "2026-12-01T09:00:00Z",
  review_deadline_at: "2026-12-31T09:00:00Z",
  masked_preview_name: "Nguyễn M*** A***",
  review_state: "eligible",
  review: null,
};

describe("TutorReviewWorkspace (UC-23)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates missing star, retains comment draft, submits and transitions to editable 7-day state", async () => {
    const user = userEvent.setup();
    getContextMock.mockResolvedValue(BASE_CTX);
    submitMock.mockResolvedValue({
      review: {
        id: "rev-1",
        engagement_id: "eng-1",
        tutor_profile_id: "prof-1",
        stars: 5,
        comment: "Thầy dạy rất dễ hiểu.",
        created_at: "2026-12-11T10:00:00Z",
        updated_at: "2026-12-11T10:00:00Z",
        edit_deadline_at: "2026-12-18T10:00:00Z",
        is_edited: false,
        is_revoked: false,
        revoked_at: null,
      },
      rating_avg: 5,
      rating_count: 1,
      is_featured_tutor: true,
    });

    render(<TutorReviewWorkspace engagementId="eng-1" />);
    expect(await screen.findByText(/Nguyễn M\*\*\* A\*\*\*/)).toBeInTheDocument();

    const textarea = screen.getByLabelText(/Nhận xét về gia sư/i);
    await user.type(textarea, "Thầy dạy rất dễ hiểu.");
    await user.click(screen.getByRole("button", { name: "Gửi đánh giá" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/Vui lòng chọn số sao đánh giá/i);
    expect(textarea).toHaveValue("Thầy dạy rất dễ hiểu.");

    await user.click(screen.getByRole("button", { name: /5 sao/i }));
    await user.click(screen.getByRole("button", { name: "Gửi đánh giá" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Chỉnh sửa đánh giá/i })).toBeInTheDocument();
    });
  });

  it("renders locked 7-day, revoked cancelled, and expired 30-day states", async () => {
    getContextMock.mockResolvedValueOnce({
      ...BASE_CTX,
      review_state: "locked_7d",
      review: {
        id: "rev-1",
        engagement_id: "eng-1",
        tutor_profile_id: "prof-1",
        stars: 4,
        comment: "Tốt.",
        created_at: "2026-12-01T09:00:00Z",
        updated_at: "2026-12-01T09:00:00Z",
        edit_deadline_at: "2026-12-08T09:00:00Z",
        is_edited: false,
        is_revoked: false,
        revoked_at: null,
      },
    });
    const { rerender } = render(<TutorReviewWorkspace engagementId="eng-1" />);
    expect(await screen.findByText(/Đã hết thời hạn 7 ngày chỉnh sửa/i)).toBeInTheDocument();

    getContextMock.mockResolvedValueOnce({
      ...BASE_CTX,
      engagement_status: "cancelled",
      review_state: "revoked",
    });
    rerender(<TutorReviewWorkspace engagementId="eng-2" />);
    expect(await screen.findByText(/Không thể đánh giá lớp học đã hủy/i)).toBeInTheDocument();

    getContextMock.mockResolvedValueOnce({
      ...BASE_CTX,
      review_state: "expired_30d",
    });
    rerender(<TutorReviewWorkspace engagementId="eng-3" />);
    expect(await screen.findByText(/Đã quá thời hạn 30 ngày/i)).toBeInTheDocument();
  });
});
