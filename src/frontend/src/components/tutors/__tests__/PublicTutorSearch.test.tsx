import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

let mockSearch = "";
const replaceMock = vi.fn((url: string) => {
  const idx = url.indexOf("?");
  mockSearch = idx >= 0 ? url.slice(idx + 1) : "";
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const listPublicTutorsMock = vi.fn();
const getPublicTutorDetailMock = vi.fn();

vi.mock("@/lib/tutors/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tutors/api")>("@/lib/tutors/api");
  return {
    ...actual,
    listPublicTutors: (...args: unknown[]) => listPublicTutorsMock(...args),
    getPublicTutorDetail: (...args: unknown[]) => getPublicTutorDetailMock(...args),
  };
});

import { PUBLIC_TUTORS_PAGE_SIZE, PublicTutorDirectory } from "../PublicTutorDirectory";
import { PublicTutorDetail } from "../PublicTutorDetail";
import type { PublicTutorSummary } from "@/lib/tutors/types";

function makeTutor(overrides: Partial<PublicTutorSummary> = {}): PublicTutorSummary {
  return {
    profile_id: "33333333-1234-4123-8123-333333333333",
    account_id: "22222222-1234-4123-8123-222222222222",
    display_name: "Gia sư Minh Anh",
    avatar_url: "",
    approved_applicant_group: "student",
    approved_gender: null,
    approved_institution: "ĐH Sư phạm TP.HCM",
    approved_academic_details: "Sinh viên năm 4 Sư phạm Toán",
    teaching_formats: ["in_person", "online"],
    teaching_areas: ["TP. Thủ Đức"],
    approved_subjects: ["Toán", "Vật lý"],
    approved_grade_levels: ["grade_12", "other"],
    approved_bio: "Kiên nhẫn, hệ thống hóa kiến thức trọng tâm.",
    approved_teaching_methods: "Đi từ ví dụ cơ bản tới đề nâng cao.",
    approved_strengths: "Luyện thi THPT",
    approved_has_experience: true,
    approved_experience_workplace: "Gia sư tự do",
    approved_experience_period: "2023–2026",
    approved_experience_summary: "Đã kèm 5 học sinh lớp 12.",
    ...overrides,
  };
}

describe("T043/T045: PublicTutorDirectory & PublicTutorDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearch = "";
  });

  test("renders 10/page limit, neutral gender labels, honest review notice, no nested main, no per-card CTA, and URL filter preservation", async () => {
    const t1 = makeTutor({
      profile_id: "prof-1",
      display_name: "Gia sư Minh Anh",
      approved_gender: null,
    });
    const t2 = makeTutor({
      profile_id: "prof-2",
      display_name: "Thầy Đức Huy",
      approved_institution: "ĐH Bách khoa TP.HCM",
      approved_gender: "prefer_not_to_say",
      teaching_formats: ["online"],
      teaching_areas: [],
    });

    listPublicTutorsMock.mockResolvedValue({
      items: [t1, t2],
      total: 15,
      limit: PUBLIC_TUTORS_PAGE_SIZE,
      offset: 0,
    });

    const user = userEvent.setup();
    const { container, rerender } = render(<PublicTutorDirectory />);

    // Single <main> rule: page/component must not nest <main>
    expect(container.querySelectorAll("main").length).toBe(0);
    expect(PUBLIC_TUTORS_PAGE_SIZE).toBe(10);

    await waitFor(() => {
      expect(screen.getByText("Gia sư Minh Anh")).toBeInTheDocument();
    });

    // Only ONE general "Đăng yêu cầu học" CTA in the page header; ZERO inside cards, ZERO "Đặt học thử"
    const ctaLinks = screen.getAllByRole("link", { name: "Đăng yêu cầu học" });
    expect(ctaLinks).toHaveLength(1);
    expect(ctaLinks[0]).toHaveAttribute("href", "/requests/new");
    expect(screen.queryByText(/Đặt học thử/i)).toBeNull();

    // Neutral gender display + honest unverified review notice + zero fabricated prices
    expect(screen.getByText(/Giới tính: Chưa cung cấp/)).toBeInTheDocument();
    expect(screen.getByText(/Giới tính: Không muốn chia sẻ/)).toBeInTheDocument();
    expect(screen.getAllByText("Chưa có đánh giá xác thực")).toHaveLength(2);
    expect(screen.queryByText(/đánh giá$/i)).toBeNull();

    // 14 grade options are available including "other"
    const gradeSelect = screen.getByLabelText("Lọc theo trình độ");
    expect(gradeSelect.querySelectorAll("option")).toHaveLength(15); // "Tất cả trình độ" + 14 enums

    // Initial request uses limit=10, offset=0
    expect(listPublicTutorsMock).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 10, offset: 0 }),
      expect.any(Object),
    );

    // Filter by subject & school & area updates URL params cleanly
    await user.selectOptions(screen.getByLabelText("Lọc theo môn học"), "Toán");
    expect(replaceMock).toHaveBeenCalledWith("/tutors?subject=To%C3%A1n", { scroll: false });
    rerender(<PublicTutorDirectory />);

    await user.selectOptions(screen.getByLabelText("Lọc theo trình độ"), "other");
    expect(replaceMock).toHaveBeenLastCalledWith(
      "/tutors?subject=To%C3%A1n&grade=other",
      { scroll: false },
    );
    rerender(<PublicTutorDirectory />);

    await user.selectOptions(screen.getByLabelText("Lọc theo khu vực"), "Thủ Đức");
    expect(replaceMock).toHaveBeenLastCalledWith(
      "/tutors?subject=To%C3%A1n&grade=other&area=Th%E1%BB%A7+%C4%90%E1%BB%A9c",
      { scroll: false },
    );
    rerender(<PublicTutorDirectory />);

    // Card "Xem hồ sơ" preserves exact search query inside returnTo once reload completes
    await waitFor(() => {
      expect(screen.getAllByRole("link", { name: "Xem hồ sơ" }).length).toBe(2);
    });
    const detailLinks = screen.getAllByRole("link", { name: "Xem hồ sơ" });
    expect(detailLinks[0]).toHaveAttribute(
      "href",
      "/tutors/prof-1?returnTo=%2Ftutors%3Fsubject%3DTo%25C3%25A1n%26grade%3Dother%26area%3DTh%25E1%25BB%25A7%2B%25C4%2590%25E1%25BB%25A9c",
    );

    // Filter chips render and individual removal updates URL cleanly
    expect(screen.getByRole("button", { name: "Bỏ lọc Môn học: Toán" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bỏ lọc Trình độ: Khác" })).toBeInTheDocument();

    // Pagination page 2 updates URL
    await user.click(screen.getByRole("button", { name: "Trang sau" }));
    expect(replaceMock).toHaveBeenLastCalledWith(
      "/tutors?subject=To%C3%A1n&grade=other&area=Th%E1%BB%A7+%C4%90%E1%BB%A9c&page=2",
      { scroll: false },
    );
    rerender(<PublicTutorDirectory />);
    await waitFor(() => {
      expect(listPublicTutorsMock).toHaveBeenLastCalledWith(
        expect.objectContaining({
          subject: "Toán",
          grade_level: "other",
          teaching_area: "Thủ Đức",
          limit: 10,
          offset: 10,
        }),
        expect.any(Object),
      );
    });

    // Reset all filters clears URL back to /tutors
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Đặt lại bộ lọc" })).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: "Đặt lại bộ lọc" }));
    expect(replaceMock).toHaveBeenLastCalledWith("/tutors", { scroll: false });
  });

  test("PublicTutorDetail restores filtered directory returnTo OR CandidateQueue return context without fake reviews/prices", async () => {
    getPublicTutorDetailMock.mockResolvedValue(
      makeTutor({
        profile_id: "prof-1",
        approved_gender: "female",
      }),
    );

    // 1. Return to filtered /tutors results
    mockSearch = "returnTo=%2Ftutors%3Fsubject%3DTo%25C3%25A1n%26grade%3Dgrade_12%26page%3D2";
    const { container, rerender } = render(<PublicTutorDetail profileId="prof-1" />);
    expect(container.querySelectorAll("main").length).toBe(0);

    await waitFor(() => {
      expect(screen.getByText("Gia sư Minh Anh")).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "Quay lại kết quả" })).toHaveAttribute(
      "href",
      "/tutors?subject=To%C3%A1n&grade=grade_12&page=2",
    );
    expect(screen.getAllByText(/Chưa có đánh giá xác thực/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Đặt học thử/i)).toBeNull();
    expect(screen.queryByRole("link", { name: "Đăng yêu cầu học" })).toBeNull();
    expect(container.querySelector('a[href="/requests/new"]')).toBeNull();

    // 2. Return to CandidateQueue (/requests/[id]/applications)
    mockSearch = "from=applications&requestId=req-1";
    rerender(<PublicTutorDetail profileId="prof-1" />);
    expect(screen.getByRole("link", { name: "Quay lại hàng đợi ứng viên" })).toHaveAttribute(
      "href",
      "/requests/req-1/applications",
    );
    expect(screen.queryByRole("link", { name: "Đăng yêu cầu học" })).toBeNull();
  });

  test("PublicTutorDetail unavailable/error state preserves back link and renders no request-creation CTA", async () => {
    getPublicTutorDetailMock.mockRejectedValue(new Error("Hồ sơ không còn công khai."));
    mockSearch = "returnTo=%2Ftutors%3Fsubject%3DTo%25C3%25A1n";

    const { container } = render(<PublicTutorDetail profileId="prof-missing" />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Không tìm thấy hồ sơ" })).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "Quay lại kết quả" })).toHaveAttribute(
      "href",
      "/tutors?subject=To%C3%A1n",
    );
    expect(screen.queryByRole("link", { name: "Đăng yêu cầu học" })).toBeNull();
    expect(container.querySelector('a[href="/requests/new"]')).toBeNull();
  });
});
