import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const push = vi.fn();
let query = "";
const replace = vi.fn((url: string) => {
  const idx = url.indexOf("?");
  query = idx >= 0 ? url.slice(idx + 1) : "";
});

const auth: {
  user: { id: string } | null;
  profile: { id: string; is_admin?: boolean } | null;
  isLoading: boolean;
  isAdmin: boolean;
  isTutor: boolean;
  mode: "learner" | "tutor";
} = {
  user: null,
  profile: null,
  isLoading: false,
  isAdmin: false,
  isTutor: false,
  mode: "learner",
};

const tutors = vi.fn();
const classes = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(query),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/lib/tutors/api", () => ({ listPublicTutors: (...args: unknown[]) => tutors(...args) }));
vi.mock("@/lib/tuition/api", () => ({ TuitionApiError: class extends Error {}, fetchPublicClasses: (...args: unknown[]) => classes(...args) }));

import HomePage from "@/app/page";

const tutor = (id: number) => ({
  profile_id: `profile-${id}`,
  account_id: `account-${id}`,
  tutor_code: `10000${id}`,
  display_name: `Public Tutor ${id}`,
  approved_applicant_group: "student",
  approved_subjects: ["Toán"],
  approved_grade_levels: ["grade_9"],
  teaching_formats: ["online"],
  teaching_areas: [],
  approved_institution: "Trường công khai",
  approved_bio: "Nội dung đã duyệt",
  avatar_url: `https://cdn.example.test/avatar-${id}.jpg`,
  tutor_avatar_url: `https://cdn.example.test/card-${id}.jpg`,
  approved_gender: null,
});

const cls = (id: number, price_unit: "session" | "hour" = "session") => ({
  id: `request-${id}`,
  title: `Public Class ${id}`,
  subject: "Toán",
  additional_subjects: [],
  grade: "grade_9",
  learning_mode: "online",
  public_street: "",
  district: "",
  public_area: "Online",
  schedule_type: "fixed",
  sessions_per_week: 2,
  session_minutes: 90,
  budget: 250000,
  price_unit,
  four_week_estimate_vnd: 2000000,
  status: "available",
  created_at: "2026-12-01",
  student_information: "",
  tutor_requirements: "",
  student_notes: "",
  schedule_slots: [
    { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
    { day_of_week: "thursday", start_time: "18:30", end_time: "20:00" },
  ],
});

describe("PA5 Wave 007 role-tailored homepage (B1 & B3)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    query = "";
    auth.user = null;
    auth.profile = null;
    auth.isLoading = false;
    auth.isAdmin = false;
    auth.isTutor = false;
    auth.mode = "learner";
    tutors.mockResolvedValue({ items: [], total: 0 });
    classes.mockResolvedValue({ items: [], total: 0 });
  });

  test("gates role-specific rendering and skips all public discovery fetches while auth is resolving", () => {
    auth.isLoading = true;
    render(<HomePage />);
    expect(screen.getByRole("status")).toHaveTextContent(/Đang kiểm tra phiên đăng nhập/i);
    expect(tutors).not.toHaveBeenCalled();
    expect(classes).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Danh sách gia sư tiêu biểu" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Tìm kiếm gia sư đầy đủ" })).toBeNull();
  });

  test("Guest/Learner homepage renders avatar-only Featured Tutors strip, full-width page-scrolling Tutor Directory & Class Board tabs, updates / URL filters, and preserves Trust Bar without 'học thử'", async () => {
    const user = userEvent.setup();
    tutors.mockImplementation((params: { limit?: number; subject?: string }) => {
      if (params?.limit === 6) {
        return Promise.resolve({ items: [1, 2, 3, 4, 5, 6, 7].map(tutor), total: 7 });
      }
      if (params?.subject === "Toán") {
        return Promise.resolve({ items: [tutor(1)], total: 1 });
      }
      if (params?.subject === "Tin học") return Promise.resolve({ items: [], total: 0 });
      return Promise.resolve({ items: [tutor(1), tutor(2)], total: 2 });
    });
    classes.mockResolvedValue({ items: [cls(1)], total: 1, page: 1, page_size: 12 });

    const { container, rerender } = render(<HomePage />);
    expect(container.querySelectorAll("main")).toHaveLength(0);

    // No hero quick search form and no redundant labels/links
    expect(screen.queryByLabelText("Cấp học")).toBeNull();
    expect(screen.queryByText(/01 \/ Khám phá TutorBridge/i)).toBeNull();
    expect(screen.queryByText(/Kết nối học tập/i)).toBeNull();
    expect(screen.queryByRole("link", { name: "Tìm gia sư" })).toBeNull();

    // E2 & E3: Trust Bar and redundant homepage [Tìm gia sư | Bảng tin lớp] tab bar are removed
    expect(screen.queryByRole("region", { name: "Cam kết nền tảng TutorBridge" })).toBeNull();
    expect(screen.queryByRole("tablist", { name: "Chuyển mục khám phá" })).toBeNull();
    expect(screen.queryByRole("tab", { name: /Bảng tin lớp/i })).toBeNull();
    expect(screen.getByTestId("home-hero-banner")).toBeInTheDocument();
    expect(screen.getByTestId("home-content-container")).toBeInTheDocument();

    // D3, R3 & F6: Featured Tutors avatar-only strip (up to 6 clickable portrait links, zero text metadata, zero "Xem tất cả" button)
    const featuredStrip = screen.getByTestId("home-featured-tutors-strip");
    await waitFor(() => {
      expect(within(featuredStrip).getAllByRole("link")).toHaveLength(6);
      expect(within(featuredStrip).getByText("6/6")).toBeInTheDocument();
      expect(within(featuredStrip).getByText("Hiển thị 6 trong tối đa 6 gia sư tiêu biểu")).toBeInTheDocument();
    });
    const featuredLinks = within(featuredStrip).getAllByRole("link");
    for (const link of featuredLinks) expect(link).toHaveClass("aspect-[3/4]");
    expect(featuredLinks[0]).toHaveAttribute("href", "/tutors/profile-1?returnTo=%2F%23market");
    expect(featuredLinks[0]).toHaveAttribute("aria-label", expect.stringContaining("Public Tutor 1"));
    expect(within(featuredStrip).queryByText("Public Tutor 1")).toBeNull();
    expect(within(featuredStrip).queryByText("Xem hồ sơ")).toBeNull();
    expect(within(featuredStrip).queryByRole("button", { name: /Xem tất cả/i })).toBeNull();

    // R2 & F5: Page-scrolling Tutor Directory (no inner max-h scroll box, omits embedded heading/subtitle/result count)
    const directoryContainer = screen.getByTestId("home-tutor-directory");
    expect(directoryContainer.className).not.toContain("overflow-y-auto");
    expect(within(directoryContainer).queryByRole("heading", { name: "Tìm kiếm gia sư đầy đủ" })).toBeNull();
    expect(within(directoryContainer).queryByText(/Lọc theo môn học, khối lớp/)).toBeNull();
    expect(within(directoryContainer).queryByText(/kết quả$/i)).toBeNull();
    await within(directoryContainer).findByText("Public Tutor 2");
    expect(within(directoryContainer).getByText("Mã số: 100001")).toBeInTheDocument();
    expect(classes).not.toHaveBeenCalled();

    // Filtering inside embedded directory keeps URL on / (never redirects to /tutors) and leaves featured strip independent
    await user.selectOptions(within(directoryContainer).getByLabelText("Lọc theo môn học"), "Toán");
    expect(replace).toHaveBeenCalledWith("/?subject=To%C3%A1n", { scroll: false });
    rerender(<HomePage />);
    await waitFor(() => {
      expect(within(directoryContainer).queryByText("Public Tutor 2")).toBeNull();
    });
    expect(within(directoryContainer).getByText("Public Tutor 1")).toBeInTheDocument();
    expect(within(directoryContainer).getByText("1 kết quả")).toBeVisible();
    expect(within(featuredStrip).getByText("6/6")).toBeVisible();
    expect(within(featuredStrip).getAllByRole("link")).toHaveLength(6);
    expect(within(directoryContainer).getByRole("link", { name: "Xem hồ sơ" })).toHaveAttribute(
      "href",
      "/tutors/profile-1?returnTo=%2F%3Fsubject%3DTo%25C3%25A1n%23tutor-search",
    );
    await user.selectOptions(within(directoryContainer).getByLabelText("Lọc theo môn học"), "Tin học");
    rerender(<HomePage />);
    expect(await within(directoryContainer).findByText("0 kết quả")).toBeVisible();
    expect(within(directoryContainer).getByText("Không tìm thấy gia sư phù hợp")).toBeVisible();
    expect(within(featuredStrip).getByText("6/6")).toBeVisible();
    const reset = screen.getByRole("button", { name: "Đặt lại bộ lọc" });
    expect(screen.getByRole("group", { name: "Bộ lọc đang áp dụng" })).toContainElement(reset);
    await user.click(reset);
    rerender(<HomePage />);
    expect(replace).toHaveBeenLastCalledWith("/", { scroll: false });
    expect(screen.getByRole("searchbox")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Đặt lại bộ lọc" })).toBeNull();
    expect(within(featuredStrip).getAllByRole("link")).toHaveLength(6);
    expect(classes).not.toHaveBeenCalled();
  });

  test("Featured strip error/retry remains independent from embedded tutor directory", async () => {
    const user = userEvent.setup();
    let featuredFailedOnce = false;
    tutors.mockImplementation((params: { limit?: number }) => {
      if (params?.limit === 6 && !featuredFailedOnce) {
        featuredFailedOnce = true;
        return Promise.reject(new Error("offline"));
      }
      return Promise.resolve({ items: [tutor(1)], total: 1 });
    });

    render(<HomePage />);
    const featuredStrip = screen.getByTestId("home-featured-tutors-strip");
    const directoryContainer = screen.getByTestId("home-tutor-directory");

    expect(await within(featuredStrip).findByRole("alert")).toHaveTextContent(
      "Không tải được danh sách gia sư tiêu biểu.",
    );
    expect(await within(directoryContainer).findByText("Public Tutor 1")).toBeInTheDocument();

    await user.click(within(featuredStrip).getByRole("button", { name: "Thử lại" }));
    await waitFor(() => {
      expect(within(featuredStrip).getAllByRole("link")).toHaveLength(1);
    expect(within(featuredStrip).getByText("1/6")).toBeVisible();
    });
  });

  test("Tutor home shows the original class cards under one search, without duplicating the board title", async () => {
    auth.user = { id: "tutor-1" };
    auth.profile = { id: "tutor-1" };
    auth.mode = "tutor";
    auth.isTutor = true;
    classes.mockResolvedValue({ items: [{ ...cls(1), is_direct_booking: true, is_targeted_for_viewer: true }, cls(2)], total: 2 });
    render(<HomePage />);

    expect(await screen.findByTestId("class-board-direct-card")).toHaveTextContent("Dành riêng cho bạn");
    expect(screen.getByRole("heading", { name: /Tìm lớp phù hợp/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ứng tuyển của tôi" })).toHaveAttribute("href", "/applications");
    expect(screen.getByRole("link", { name: "Hồ sơ gia sư" })).toHaveAttribute("href", "/tutor/profile");
    expect(screen.queryByText(/Bảng tin lớp/i)).toBeNull();
    const card = screen.getByTestId("class-board-card");
    expect(card).toHaveTextContent("Public Class 2");
    expect(card).toHaveTextContent("ước tính cho 4 tuần, chưa trừ phí nhận lớp");
    expect(within(card).getByRole("link", { name: "Xem chi tiết" })).toHaveAttribute("href", "/classes/request-2?returnTo=%2F%23market");
    expect(screen.getAllByRole("search")).toHaveLength(1);
    expect(screen.queryByText("Đăng yêu cầu học")).toBeNull();
    expect(screen.queryByTestId("home-featured-tutors-strip")).toBeNull();
    expect(tutors).not.toHaveBeenCalled();
    expect(classes).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
  });

  test("Admin homepage stays on /, renders banner only, hides discovery & Learner/Tutor CTAs, and triggers 0 public API fetches", () => {
    auth.user = { id: "admin-1" };
    auth.profile = { id: "admin-1", is_admin: true };
    auth.isAdmin = true;

    render(<HomePage />);
    expect(screen.getByRole("heading", { name: /Chào mừng Quản trị viên/i })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Cam kết nền tảng TutorBridge" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Danh sách gia sư tiêu biểu" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Tìm kiếm gia sư đầy đủ" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Đăng yêu cầu học" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Trở thành gia sư" })).toBeNull();
    expect(tutors).not.toHaveBeenCalled();
    expect(classes).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  test.each([
    ["Đăng yêu cầu học", "/requests/new"],
    ["Trở thành gia sư", "/tutor/profile"],
  ])("Guest %s uses shared SignInRequired and preserves destination", async (name, destination) => {
    const user = userEvent.setup();
    render(<HomePage />);
    const button = screen.getByRole("button", { name });
    await user.click(button);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      `/sign-in?next=${encodeURIComponent(destination)}`,
    );
    expect(screen.getByRole("link", { name: "Tạo tài khoản" })).toHaveAttribute(
      "href",
      `/register?next=${encodeURIComponent(destination)}`,
    );
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
    expect(push).not.toHaveBeenCalled();
  });

  test("authenticated CTAs defer authorization to their real destinations", async () => {
    auth.user = { id: "signed-in" };
    render(<HomePage />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Trở thành gia sư" }));
    expect(push).toHaveBeenLastCalledWith("/tutor/profile");
    await user.click(screen.getByRole("button", { name: "Đăng yêu cầu học" }));
    expect(push).toHaveBeenLastCalledWith("/requests/new");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test.each([
    ["view=tutors", "/tutors"],
    ["view=classes", "/classes"],
    ["view=classes&action=apply-class&classId=class-1", "/classes"],
    ["action=apply-class&classId=untrusted", "/classes"],
  ])("safe legacy browse URL %s", async (search, destination) => {
    query = search;
    auth.isLoading = true;
    render(<HomePage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith(destination));
    expect(push).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test.each([
    ["post-class", "/requests/new"],
    ["tutor-onboard", "/tutor/profile"],
  ])("legacy protected %s waits for auth without auto-submission", async (action, destination) => {
    query = `action=${action}`;
    auth.isLoading = true;
    const { rerender } = render(<HomePage />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(replace).not.toHaveBeenCalled();
    auth.isLoading = false;
    rerender(<HomePage />);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      `/sign-in?next=${encodeURIComponent(destination)}`,
    );
    expect(push).not.toHaveBeenCalled();
  });

  test("empty featured and directory states never render fabricated people", async () => {
    let resolveFeatured!: (value: unknown) => void;
    tutors.mockImplementation((params: { limit?: number }) => {
      if (params?.limit === 6) {
        return new Promise((done) => {
          resolveFeatured = done;
        });
      }
      return Promise.resolve({ items: [], total: 0 });
    });
    render(<HomePage />);
    expect(screen.getByText("Đang tải gia sư tiêu biểu…")).toBeInTheDocument();
    await act(async () => resolveFeatured({ items: [], total: 0 }));
    await screen.findByText("Chưa có gia sư công khai.");
    await screen.findByText("Chưa có gia sư công khai");
    expect(screen.queryByText(/Nguyễn Minh Anh|Trần Bảo Ngọc|Public Tutor/)).toBeNull();
  });

  test("T028 (UC-23): Homepage Featured Tutors strip preserves Featured-first ordering up to 6 portraits with zero Xem tất cả button", async () => {
    const featuredFirst = [
      { ...tutor(10), display_name: "Gia sư Nổi Bật 1", rating_avg: 5.0, rating_count: 4, is_featured_tutor: true },
      { ...tutor(11), display_name: "Gia sư Nổi Bật 2", rating_avg: 4.5, rating_count: 2, is_featured_tutor: true },
      { ...tutor(12), display_name: "Gia sư Xác Minh 3", rating_avg: null, rating_count: 0, is_featured_tutor: false },
      { ...tutor(13), display_name: "Gia sư Xác Minh 4", rating_avg: null, rating_count: 0, is_featured_tutor: false },
      { ...tutor(14), display_name: "Gia sư Xác Minh 5", rating_avg: null, rating_count: 0, is_featured_tutor: false },
      { ...tutor(15), display_name: "Gia sư Xác Minh 6", rating_avg: null, rating_count: 0, is_featured_tutor: false },
      { ...tutor(16), display_name: "Gia sư Thứ 7", rating_avg: null, rating_count: 0, is_featured_tutor: false },
    ];
    tutors.mockImplementation((params: { limit?: number }) => {
      if (params?.limit === 6) {
        return Promise.resolve({ items: featuredFirst, total: 7 });
      }
      return Promise.resolve({ items: featuredFirst.slice(0, 2), total: 2 });
    });

    render(<HomePage />);
    const featuredStrip = screen.getByTestId("home-featured-tutors-strip");
    await waitFor(() => {
      expect(within(featuredStrip).getAllByRole("link")).toHaveLength(6);
    });
    const links = within(featuredStrip).getAllByRole("link");
    expect(links[0]).toHaveAttribute("aria-label", expect.stringContaining("Gia sư Nổi Bật 1"));
    expect(links[1]).toHaveAttribute("aria-label", expect.stringContaining("Gia sư Nổi Bật 2"));
    expect(links[5]).toHaveAttribute("aria-label", expect.stringContaining("Gia sư Xác Minh 6"));
    expect(within(featuredStrip).queryByRole("button", { name: /Xem tất cả/i })).toBeNull();
  });

  test("Tutor home applies all five filters immediately, resets in place and preserves unrelated URL keys", async () => {
    const user = userEvent.setup();
    auth.user = { id: "tutor-1" };
    auth.profile = { id: "tutor-1" };
    auth.mode = "tutor";
    auth.isTutor = true;
    query = "q=Lan&format=online&page=5";
    classes.mockResolvedValue({ items: [cls(1), cls(2)], total: 2 });
    render(<HomePage />);
    await screen.findByText("Public Class 1");

    const search = within(screen.getByRole("search", { name: "Tìm lớp dạy" }));
    expect(search.queryByRole("button", { name: "Tìm lớp" })).toBeNull();
    const reset = search.getByRole("button", { name: "Đặt lại bộ lọc" });
    expect(reset).toBeDisabled();
    await user.selectOptions(search.getByLabelText("Môn học"), "Tiếng Anh");
    expect(classes).toHaveBeenCalledTimes(2);
    expect(reset).toBeEnabled();
    await user.selectOptions(search.getByLabelText("Trình độ / Lớp"), "grade_9");
    await user.click(search.getByRole("button", { name: "Bộ lọc khác" }));
    await user.selectOptions(search.getByLabelText("Khu vực"), "Thủ Đức");
    await user.selectOptions(search.getByLabelText("Loại lịch học"), "fixed");
    classes.mockResolvedValueOnce({ items: [], total: 0 });
    await user.selectOptions(search.getByLabelText("Học phí/buổi"), "300_400");
    await screen.findByText("Không có lớp phù hợp với bộ lọc");
    expect(classes).toHaveBeenCalledTimes(6);
    expect(push).not.toHaveBeenCalled();
    expect(classes).toHaveBeenLastCalledWith(expect.objectContaining({
      subject: "Tiếng Anh", grade: "grade_9", area: "Thủ Đức", schedule_type: "fixed",
      price_unit: "session", min_budget_vnd: 300000, max_budget_vnd: 400000, page: 1,
    }), expect.anything());
    expect(Object.fromEntries(new URLSearchParams(query))).toMatchObject({
      c_subject: "Tiếng Anh", c_grade: "grade_9", c_area: "Thủ Đức", c_schedule_type: "fixed", c_salary_range: "300_400",
    });
    await user.click(search.getByRole("button", { name: "Thu gọn bộ lọc (3)" }));
    expect(search.getByRole("button", { name: "Bộ lọc khác (3)" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getAllByRole("button", { name: "Đặt lại bộ lọc" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Đặt lại bộ lọc" }));
    await screen.findByText("Public Class 2");
    expect(search.getByLabelText("Môn học")).toHaveFocus();
    expect(search.getByLabelText("Môn học")).toHaveValue("");
    expect(search.getByLabelText("Trình độ / Lớp")).toHaveValue("");
    expect(search.getByLabelText("Khu vực")).toHaveValue("");
    expect(search.getByLabelText("Loại lịch học")).toHaveValue("");
    expect(search.getByLabelText("Học phí/buổi")).toHaveValue("");
    expect(reset).toBeDisabled();
    expect(replace).toHaveBeenLastCalledWith("/?q=Lan&format=online&page=5", { scroll: false });
  });

  test("Tutor cards recover from errors and restore filtered pagination, with a return link to the same home", async () => {
    auth.user = { id: "tutor-1" };
    auth.mode = "tutor";
    auth.isTutor = true;
    const user = userEvent.setup();
    query = "c_subject=To%C3%A1n&c_grade=grade_9&c_page=2";
    classes.mockRejectedValueOnce(new Error()).mockResolvedValue({ items: [cls(3)], total: 13 });
    render(<HomePage />);
    await user.click(await screen.findByRole("button", { name: "Thử lại" }));
    await screen.findByText("Public Class 3");
    expect(screen.getByLabelText("Môn học")).toHaveValue("Toán");
    expect(screen.getByText("Trang 2 / 2")).toBeInTheDocument();
    expect(decodeURIComponent(screen.getByRole("link", { name: "Xem chi tiết" }).getAttribute("href")!)).toContain("returnTo=/?c_subject=To%C3%A1n&c_grade=grade_9&c_page=2#market");
    await user.click(screen.getByRole("button", { name: "Trang trước" }));
    await screen.findByText("Trang 1 / 2");
    await user.click(screen.getByRole("button", { name: "Bỏ lọc Môn học: Toán" }));
    await screen.findByText("Public Class 3");
    expect(screen.getByLabelText("Môn học")).toHaveValue("");
    expect(replace).toHaveBeenLastCalledWith("/?c_grade=grade_9", { scroll: false });
  });
});
