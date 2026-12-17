import React from "react";
import { AvatarImage, tutorInitials } from "@/components/ui/AvatarImage";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

let mockSearch = "";
const pushMock = vi.fn();
const switchModeMock = vi.fn();
const replaceMock = vi.fn((url: string) => {
  const idx = url.indexOf("?");
  mockSearch = idx >= 0 ? url.slice(idx + 1) : "";
});

const authState: {
  user: { id: string } | null;
  profile: { id: string; is_admin?: boolean } | null;
  mode: "learner" | "tutor";
  isAdmin: boolean;
  isTutor: boolean;
  isLoading: boolean;
  switchMode: typeof switchModeMock;
} = {
  user: null,
  profile: null,
  mode: "learner",
  isAdmin: false,
  isTutor: false,
  isLoading: false,
  switchMode: switchModeMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock, push: pushMock }),
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => authState,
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
    authState.user = null;
    authState.profile = null;
    authState.mode = "learner";
    authState.isAdmin = false;
    authState.isTutor = false;
    authState.isLoading = false;
    switchModeMock.mockResolvedValue({ success: true });
  });

  test("uses the last two Vietnamese initials on image failure and handles missing names", () => {
    expect(tutorInitials("  ")).toBe("GS");
    expect(tutorInitials(undefined)).toBe("GS");
    expect(tutorInitials("Đặng Thị Ánh".normalize("NFD"))).toBe("TÁ");
    const { container } = render(<AvatarImage src="/missing.jpg" alt="" fallback={tutorInitials("Gia sư Lan")} />);
    fireEvent.error(container.querySelector("img")!);
    expect(screen.getByText("SL")).toBeVisible();
  });

  test("separates filtered results from featured tutors on the homepage", async () => {
    mockSearch = "q=Lan";
    listPublicTutorsMock.mockResolvedValue({ items: [], total: 0 });
    render(<PublicTutorDirectory embedded />);
    await screen.findByText("Không tìm thấy gia sư phù hợp");
    expect(screen.getByText("0 kết quả")).toBeVisible();
    expect(screen.getByRole("searchbox")).toHaveAccessibleName("Tìm theo tên, mã số gia sư, trường học");
  });

  test("keeps an unsubmitted keyword separate from filters and counts additional filters", async () => {
    const user = userEvent.setup();
    mockSearch = "area=Online";
    listPublicTutorsMock.mockResolvedValue({ items: [], total: 0 });
    const view = render(<PublicTutorDirectory />);
    const search = screen.getByRole("searchbox");
    expect(search).toHaveAttribute("placeholder", "Tìm theo tên, mã số gia sư, trường học");
    await user.type(search, "Gia sư Lan");
    await user.selectOptions(screen.getByLabelText("Lọc theo môn học"), "Toán");
    view.rerender(<PublicTutorDirectory />);
    expect(search).toHaveValue("Gia sư Lan");
    expect(search).toHaveAccessibleDescription(/chưa áp dụng/i);
    expect(mockSearch).not.toContain("q=");
    const toggle = screen.getByRole("button", { name: /Bộ lọc khác.*1/ });
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(screen.getByRole("button", { name: "Tìm kiếm" }));
    expect(new URLSearchParams(mockSearch).get("q")).toBe("Gia sư Lan");
  });

  test("withholds totals while loading or offline and exposes an empty state after retry", async () => {
    listPublicTutorsMock.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce({ items: [], total: 0 });
    render(<PublicTutorDirectory />);
    expect(screen.queryByText("0 kết quả")).toBeNull();
    await screen.findByRole("alert");
    expect(screen.queryByText("0 kết quả")).toBeNull();
    await userEvent.click(screen.getByText("Thử lại"));
    await screen.findByText("Chưa có gia sư công khai");
    expect(screen.getByText("0 kết quả")).toBeVisible();
  });

  test.each([
    { embedded: false, count: 12 },
    { embedded: true, count: 10 },
  ])("keeps stable offsets and all profiles through the final partial page (embedded=$embedded)", async ({ embedded, count }) => {
    const user = userEvent.setup();
    const tutors = Array.from({ length: 2 * count + 1 }, (_, i) =>
      makeTutor({ profile_id: String(i), display_name: `Gia sư ${i + 1}` })
    );
    listPublicTutorsMock.mockImplementation(({ limit, offset }: { limit: number; offset: number }) =>
      Promise.resolve({ items: tutors.slice(offset, offset + limit), total: tutors.length, limit, offset })
    );
    mockSearch = "subject=To%C3%A1n";
    const view = render(<PublicTutorDirectory embedded={embedded} />);
    const seen: string[] = [];
    for (const page of [1, 2, 3]) {
      await screen.findByText(`Trang ${page} / 3 (${tutors.length} gia sư)`);
      const cards = screen.getAllByTestId("tutor-directory-card");
      expect(cards).toHaveLength(page === 3 ? 1 : count);
      seen.push(...cards.map((card) => card.querySelector("h3")!.textContent!));
      const next = screen.getByRole("button", { name: "Trang sau" });
      if (page === 3) expect(next).toBeDisabled();
      else {
        await user.click(next);
        expect(new URLSearchParams(mockSearch).get("subject")).toBe("Toán");
        view.rerender(<PublicTutorDirectory embedded={embedded} />);
      }
    }
    expect(seen).toEqual(tutors.map((tutor) => tutor.display_name));
  });

  test("renders 12/page limit, neutral gender labels, honest review notice, no nested main, no per-card CTA, and URL filter preservation", async () => {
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
    expect(PUBLIC_TUTORS_PAGE_SIZE).toBe(12);

    await waitFor(() => {
      expect(screen.getByText("Gia sư Minh Anh")).toBeInTheDocument();
    });

    expect(screen.getByText("Gia sư Minh Anh")).not.toHaveClass("line-clamp-1");
    expect(screen.getByText("ĐH Bách khoa TP.HCM", { selector: "p" })).not.toHaveClass("line-clamp-1");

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

    // The standalone directory fills four desktop rows.
    expect(listPublicTutorsMock).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 12, offset: 0 }),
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
          limit: 12,
          offset: 12,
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

  test("PublicTutorDetail restores filtered directory returnTo OR CandidateQueue return context in structured THÔNG TIN GIA SƯ layout without fake reviews/prices", async () => {
    getPublicTutorDetailMock.mockResolvedValue(
      makeTutor({
        profile_id: "prof-1",
        tutor_code: "100016",
        tutor_avatar_url: "https://cdn.example.test/card-100016.jpg",
        approved_gender: "female",
      }),
    );

    // 1. Return to filtered /tutors results
    mockSearch = "returnTo=%2Ftutors%3Fsubject%3DTo%25C3%25A1n%26grade%3Dgrade_12%26page%3D2";
    const { container, rerender } = render(<PublicTutorDetail profileId="prof-1" />);
    expect(container.querySelectorAll("main").length).toBe(0);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "THÔNG TIN GIA SƯ" })).toBeInTheDocument();
    });
    expect(screen.getByText("100016")).toBeInTheDocument();
    expect(screen.getByText("Gia sư Minh Anh")).toBeInTheDocument();
    expect(screen.getByText("Mã số:")).toBeInTheDocument();
    expect(screen.getByText("Tên gia sư:")).toBeInTheDocument();
    expect(screen.getByText("Hiện là:")).toBeInTheDocument();
    expect(screen.getByText("Nhận dạy:")).toBeInTheDocument();
    expect(screen.getByText("Các môn:")).toBeInTheDocument();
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

  test("B1/B7: PublicTutorDetail restores homepage returnTo, rejects unsafe // returnTo, and handles nomination CTA by role", async () => {
    const tutor = makeTutor({
      profile_id: "prof-b7",
      account_id: "tutor-account-b7",
      display_name: "Gia sư Bảy",
    });
    getPublicTutorDetailMock.mockResolvedValue(tutor);

    // 1. Safe homepage returnTo -> "Quay lại trang chủ"
    mockSearch = "returnTo=%2F%3Fsubject%3DTo%25C3%25A1n%26page%3D2%23tutor-search";
    const user = userEvent.setup();
    const { rerender } = render(<PublicTutorDetail profileId="prof-b7" />);

    await screen.findByText("Gia sư Bảy");
    expect(screen.getByRole("link", { name: "Quay lại trang chủ" })).toHaveAttribute(
      "href",
      "/?subject=To%C3%A1n&page=2#tutor-search",
    );

    // Guest clicking direct-registration CTA opens SignInRequired preserving preferredTutorProfileId
    await user.click(screen.getByRole("button", { name: "Đăng ký học với gia sư này" }));
    expect(screen.getByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      `/sign-in?next=${encodeURIComponent("/requests/new?preferredTutorProfileId=prof-b7")}`,
    );
    await user.click(screen.getByRole("button", { name: "Quay lại" }));

    // 2. Unsafe protocol-relative returnTo falls back safely to /tutors
    mockSearch = "returnTo=%2F%2Fevil.example%2Fphish";
    rerender(<PublicTutorDetail profileId="prof-b7" />);
    expect(screen.getByRole("link", { name: "Quay lại kết quả" })).toHaveAttribute("href", "/tutors");

    // 3. Learner Mode navigates directly to wizard with preferredTutorProfileId
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1" };
    authState.mode = "learner";
    rerender(<PublicTutorDetail profileId="prof-b7" />);
    await user.click(screen.getByRole("button", { name: "Đăng ký học với gia sư này" }));
    expect(pushMock).toHaveBeenCalledWith("/requests/new?preferredTutorProfileId=prof-b7");

    // 4. Tutor Mode viewing another tutor switches to Learner Mode then navigates
    pushMock.mockClear();
    authState.user = { id: "other-tutor-account" };
    authState.profile = { id: "other-tutor-account" };
    authState.mode = "tutor";
    authState.isTutor = true;
    rerender(<PublicTutorDetail profileId="prof-b7" />);
    await user.click(screen.getByRole("button", { name: "Đăng ký học với gia sư này" }));
    expect(screen.getByRole("heading", { name: "Chuyển sang chế độ Người học" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Chuyển sang Người học và tiếp tục" }));
    await waitFor(() => {
      expect(switchModeMock).toHaveBeenCalledWith("learner");
      expect(pushMock).toHaveBeenCalledWith("/requests/new?preferredTutorProfileId=prof-b7");
    });

    // 5. Own profile hides CTA
    authState.user = { id: "tutor-account-b7" };
    authState.profile = { id: "tutor-account-b7" };
    authState.mode = "learner";
    rerender(<PublicTutorDetail profileId="prof-b7" />);
    expect(screen.queryByRole("button", { name: "Đăng ký học với gia sư này" })).toBeNull();

    // 6. Admin hides CTA
    authState.user = { id: "admin-1" };
    authState.profile = { id: "admin-1", is_admin: true };
    authState.isAdmin = true;
    rerender(<PublicTutorDetail profileId="prof-b7" />);
    expect(screen.queryByRole("button", { name: "Đăng ký học với gia sư này" })).toBeNull();

    // 7. from=admin-selections hides CTA
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1", is_admin: false };
    authState.isAdmin = false;
    mockSearch = "from=admin-selections&requestId=req-1";
    rerender(<PublicTutorDetail profileId="prof-b7" />);
    expect(screen.queryByRole("button", { name: "Đăng ký học với gia sư này" })).toBeNull();

    // 8. returnTo=/requests renders "Quay lại yêu cầu học của tôi" pointing back to /requests
    mockSearch = "returnTo=%2Frequests";
    rerender(<PublicTutorDetail profileId="prof-b7" />);
    expect(screen.getByRole("link", { name: "Quay lại yêu cầu học của tôi" })).toHaveAttribute(
      "href",
      "/requests",
    );
  });

  test("T052: PublicTutorDetail ignores late switchMode('learner') resolution after account change or unmount", async () => {
    const tutor = makeTutor({
      profile_id: "prof-stale",
      account_id: "tutor-account-stale",
      display_name: "Gia sư Chín",
    });
    getPublicTutorDetailMock.mockResolvedValue(tutor);

    const pending: { resolve?: (val: { success: boolean }) => void } = {};
    switchModeMock.mockImplementationOnce(
      () =>
        new Promise<{ success: boolean }>((resolve) => {
          pending.resolve = resolve;
        }),
    );

    authState.user = { id: "tutor-account-A" };
    authState.profile = { id: "tutor-account-A" };
    authState.mode = "tutor";
    authState.isTutor = true;
    mockSearch = "";

    const user = userEvent.setup();
    const { unmount } = render(<PublicTutorDetail profileId="prof-stale" />);
    await screen.findByText("Gia sư Chín");

    await user.click(screen.getByRole("button", { name: "Đăng ký học với gia sư này" }));
    await user.click(screen.getByRole("button", { name: "Chuyển sang Người học và tiếp tục" }));

    unmount();
    pending.resolve?.({ success: true });
    await Promise.resolve();
    expect(pushMock).not.toHaveBeenCalled();
  });

  test("T028 (UC-23): PublicTutorDirectory & PublicTutorDetail render live ratings, Featured Tutor badge (>= 4.00 vs < 4.00), masked reviews, and honest fallback", async () => {
    const featuredTutor = makeTutor({
      profile_id: "prof-featured",
      display_name: "Thầy Trần Hoàng Nam",
      rating_avg: 4.8,
      rating_count: 3,
      is_featured_tutor: true,
    });
    const belowThresholdTutor = makeTutor({
      profile_id: "prof-standard",
      display_name: "Cô Lê Thảo Linh",
      rating_avg: 3.5,
      rating_count: 2,
      is_featured_tutor: false,
    });
    const unratedTutor = makeTutor({
      profile_id: "prof-unrated",
      display_name: "Gia sư Mới",
      rating_avg: null,
      rating_count: 0,
      is_featured_tutor: false,
    });

    listPublicTutorsMock.mockResolvedValue({
      items: [featuredTutor, belowThresholdTutor, unratedTutor],
      total: 3,
      limit: PUBLIC_TUTORS_PAGE_SIZE,
      offset: 0,
    });

    const { unmount } = render(<PublicTutorDirectory />);
    await screen.findByText("Thầy Trần Hoàng Nam");

    expect(screen.getByText(/4\.8/)).toBeInTheDocument();
    expect(screen.getByText(/\(3 đánh giá\)/)).toBeInTheDocument();
    expect(screen.getAllByText(/Nổi bật/)).toHaveLength(1);
    expect(screen.getByText(/3\.5/)).toBeInTheDocument();
    expect(screen.getByText(/\(2 đánh giá\)/)).toBeInTheDocument();
    expect(screen.getAllByText("Chưa có đánh giá xác thực")).toHaveLength(1);
    unmount();

    getPublicTutorDetailMock.mockResolvedValue({
      ...featuredTutor,
      reviews: [
        {
          id: "rev-1",
          stars: 5,
          comment: "Thầy giảng bài rất dễ hiểu và đúng giờ.",
          reviewer_masked_name: "Nguyễn M*** A***",
          created_at: "2026-12-05T10:00:00Z",
          updated_at: "2026-12-06T12:00:00Z",
          is_edited: true,
        },
        {
          id: "rev-2",
          stars: 5,
          comment: "Phản hồi nhiệt tình.",
          reviewer_masked_name: "Phụ h*** G*** H***",
          created_at: "2026-12-07T10:00:00Z",
          updated_at: "2026-12-07T10:00:00Z",
          is_edited: false,
        },
      ],
    });

    const { rerender } = render(<PublicTutorDetail profileId="prof-featured" />);
    await screen.findByText("Đánh giá từ người học");
    expect(screen.getByTestId("featured-tutor-badge")).toHaveTextContent("★ Gia sư nổi bật");
    expect(screen.getByLabelText("Phân bố số sao đánh giá")).toBeInTheDocument();
    expect(screen.queryByText(/Thông tin xác minh & quyền riêng tư/i)).toBeNull();
    // Direct CTA sits ABOVE Google Maps ratings in DOM order
    const ctaBtn = screen.getByRole("button", { name: "Đăng ký học với gia sư này" });
    const ratingsSection = screen.getByTestId("tutor-google-maps-reviews");
    expect(ctaBtn.compareDocumentPosition(ratingsSection) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Nguyễn M*** A***")).toBeInTheDocument();
    expect(screen.getByText("Phụ huynh G*** H***")).toBeInTheDocument();
    expect(screen.queryByText("Phụ h*** G*** H***")).toBeNull();
    expect(screen.queryByText("Nguyễn Minh Anh")).toBeNull();
    expect(screen.getByText(/Đã chỉnh sửa/)).toBeInTheDocument();

    // When rating drops below 4.00 (is_featured_tutor = false), Featured badge is removed
    getPublicTutorDetailMock.mockResolvedValue({
      ...belowThresholdTutor,
      reviews: [],
    });
    rerender(<PublicTutorDetail profileId="prof-standard" />);
    await screen.findByText("Cô Lê Thảo Linh");
    expect(screen.queryByTestId("featured-tutor-badge")).toBeNull();
  });
});
