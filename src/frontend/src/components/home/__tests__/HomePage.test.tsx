import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const push = vi.fn();
const replace = vi.fn();
let query = "";
const auth: { user: { id: string } | null; profile: { id: string } | null; isLoading: boolean; mode: string } = {
  user: null, profile: null, isLoading: false, mode: "learner",
};
const tutors = vi.fn();
const classes = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }), useSearchParams: () => new URLSearchParams(query) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a> }));
vi.mock("@/context/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/lib/tutors/api", () => ({ listPublicTutors: (...args: unknown[]) => tutors(...args) }));
vi.mock("@/lib/tuition/api", () => ({ fetchPublicClasses: (...args: unknown[]) => classes(...args) }));
import HomePage from "@/app/page";

const tutor = (id: number) => ({ profile_id: `profile-${id}`, account_id: `account-${id}`, display_name: `Public Tutor ${id}`,
  approved_subjects: ["Toán"], approved_grade_levels: ["grade_9"], teaching_formats: ["online"], teaching_areas: [],
  approved_institution: "Trường công khai", approved_bio: "Nội dung đã duyệt", avatar_url: "", approved_gender: null });
const cls = (id: number, price_unit = "session") => ({ id: `request-${id}`, title: `Public Class ${id}`, subject: "Toán",
  additional_subjects: [], grade: "grade_9", learning_mode: "online", public_street: "", district: "", public_area: "",
  schedule_type: "fixed", sessions_per_week: 2, session_minutes: 90, budget: 200000, price_unit, four_week_estimate_vnd: 1600000,
  status: "available", created_at: "2026-12-01", student_information: "", tutor_requirements: "", student_notes: "", schedule_slots: [] });

describe("PA4 real homepage", () => {
  beforeEach(() => {
    vi.clearAllMocks(); query = ""; auth.user = null; auth.profile = null; auth.isLoading = false; auth.mode = "learner";
    tutors.mockResolvedValue({ items: [], total: 0 }); classes.mockResolvedValue({ items: [], total: 0 });
  });

  test("Hero quick search routes selected filters directly into real /tutors directory without textbox inputs", async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    expect(screen.queryByRole("textbox")).toBeNull();
    await user.selectOptions(screen.getByLabelText("Môn học"), "Toán");
    await user.selectOptions(screen.getByLabelText("Cấp học"), "grade_9");
    await user.selectOptions(screen.getByLabelText("Khu vực"), "Quận 5");
    await user.selectOptions(screen.getByLabelText("Hình thức"), "online");
    await user.click(screen.getByRole("button", { name: "Tìm kiếm" }));
    expect(push).toHaveBeenCalledWith("/tutors?subject=To%C3%A1n&grade=grade_9&area=Qu%E1%BA%ADn+5&format=online");
    expect(replace).not.toHaveBeenCalled();
  });

  test("public previews load during auth resolution, remain bounded, support 2-tab switching and route using public IDs", async () => {
    const user = userEvent.setup();
    auth.isLoading = true;
    tutors.mockResolvedValue({ items: [1, 2, 3, 4, 5, 6, 7].map(tutor) });
    classes.mockResolvedValue({ items: [cls(1), cls(2, "hour"), cls(3), cls(4), cls(5), cls(6), cls(7)] });
    const { container } = render(<HomePage />);
    await screen.findByText("Public Tutor 1");
    expect(tutors).toHaveBeenCalledWith({ limit: 6, offset: 0 });
    expect(classes).toHaveBeenCalledWith({ page: 1, page_size: 6 });
    expect(screen.queryByText("Public Tutor 7")).toBeNull();
    expect(screen.getByRole("link", { name: "Public Tutor 1" })).toHaveAttribute("href", "/tutors/profile-1");
    expect(screen.getByRole("link", { name: "Tìm gia sư" })).toHaveAttribute("href", "/tutors");
    expect(screen.getByRole("button", { name: "Đăng yêu cầu học" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Trở thành gia sư" })).toBeDisabled();

    const tutorSection = screen.getByRole("region", { name: "Gia sư đã xác minh" });
    expect(tutorSection.textContent).not.toMatch(/₫|đánh giá:|4[.,]9|Đặt học thử/);
    expect(within(tutorSection).getAllByText("Chưa có đánh giá xác thực")).toHaveLength(6);
    expect(screen.queryByRole("button", { name: /Ứng tuyển|học thử/ })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(container.querySelectorAll("main")).toHaveLength(0);

    // Switch to Classes tab and verify real class cards & legacy hour rate
    await user.click(screen.getByRole("button", { name: /Lớp học đang tuyển \(6\)/ }));
    await screen.findByText("Public Class 1");
    expect(screen.queryByText("Public Class 7")).toBeNull();
    expect(screen.getByRole("link", { name: "Public Class 1" })).toHaveAttribute("href", "/classes/request-1");
    expect(screen.getByRole("link", { name: "Bảng tin lớp" })).toHaveAttribute("href", "/classes");
    expect(screen.getByText("200.000 ₫/giờ")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ứng tuyển|học thử/ })).toBeNull();
    expect(push).not.toHaveBeenCalled();
  });

  test("explicit loading and empty states contain no fallback people", async () => {
    const user = userEvent.setup();
    let resolve!: (value: unknown) => void;
    tutors.mockReturnValue(new Promise((done) => { resolve = done; }));
    render(<HomePage />);
    expect(screen.getByText("Đang tải gia sư...")).toBeInTheDocument();
    await act(async () => resolve({ items: [] }));
    await screen.findByText("Chưa có gia sư công khai.");
    await user.click(screen.getByRole("button", { name: /Lớp học đang tuyển/ }));
    await screen.findByText("Chưa có lớp học công khai.");
    expect(screen.queryByText(/Nguyễn Minh Anh|Trần Bảo Ngọc|Public Tutor/)).toBeNull();
  });

  test("independent API failure is recoverable and never falls back to fixtures", async () => {
    const user = userEvent.setup();
    tutors.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ items: [tutor(1)] });
    classes.mockResolvedValue({ items: [cls(1)] });
    render(<HomePage />);
    const section = screen.getByRole("region", { name: "Gia sư đã xác minh" });
    expect(await within(section).findByRole("alert")).toHaveTextContent("Không tải được gia sư.");
    await user.click(within(section).getByRole("button", { name: "Thử lại" }));
    await screen.findByText("Public Tutor 1");
    expect(classes).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: /Lớp học đang tuyển \(1\)/ }));
    await screen.findByText("Public Class 1");
  });

  test.each([["Đăng yêu cầu học", "/requests/new"], ["Trở thành gia sư", "/tutor/profile"]])("Guest %s uses shared SignInRequired and preserves destination", async (name, destination) => {
    const user = userEvent.setup(); render(<HomePage />);
    const button = screen.getByRole("button", { name }); await user.click(button);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", `/sign-in?next=${encodeURIComponent(destination)}`);
    expect(screen.getByRole("link", { name: "Tạo tài khoản" })).toHaveAttribute("href", `/register?next=${encodeURIComponent(destination)}`);
    // jsdom does not translate Escape into the native dialog cancel event.
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    expect(screen.queryByRole("dialog")).toBeNull(); expect(button).toHaveFocus(); expect(push).not.toHaveBeenCalled();
  });

  test("authenticated CTAs defer authorization to their real destinations", async () => {
    auth.user = { id: "signed-in" }; render(<HomePage />); const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Trở thành gia sư" })); expect(push).toHaveBeenLastCalledWith("/tutor/profile");
    await user.click(screen.getByRole("button", { name: "Đăng yêu cầu học" })); expect(push).toHaveBeenLastCalledWith("/requests/new");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText(/Đăng ký thành công|Duyệt hồ sơ|Giá mỗi giờ/)).toBeNull();
  });

  test.each([["view=tutors", "/tutors"], ["view=classes", "/classes"], ["view=classes&action=apply-class&classId=class-1", "/classes"], ["action=apply-class&classId=untrusted", "/classes"]])("safe legacy browse URL %s", async (search, destination) => {
    query = search; auth.isLoading = true; render(<HomePage />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith(destination));
    expect(push).not.toHaveBeenCalled(); expect(screen.queryByRole("dialog")).toBeNull();
  });

  test.each([["post-class", "/requests/new"], ["tutor-onboard", "/tutor/profile"]])("legacy protected %s waits for auth without auto-submission", async (action, destination) => {
    query = `action=${action}`; auth.isLoading = true;
    const { rerender } = render(<HomePage />);
    expect(screen.queryByRole("dialog")).toBeNull(); expect(replace).not.toHaveBeenCalled();
    auth.isLoading = false; rerender(<HomePage />);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", `/sign-in?next=${encodeURIComponent(destination)}`);
    expect(push).not.toHaveBeenCalled();
  });

  test("class error/retry remains separate from tutors", async () => {
    const user = userEvent.setup();
    classes.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ items: [] });
    tutors.mockResolvedValue({ items: [tutor(1)] }); render(<HomePage />);
    await screen.findByText("Public Tutor 1");
    await user.click(screen.getByRole("button", { name: /Lớp học đang tuyển/ }));
    const section = screen.getByRole("region", { name: "Lớp học đang tuyển" });
    expect(await within(section).findByRole("alert")).toHaveTextContent("Không tải được lớp học.");
    await user.click(within(section).getByRole("button", { name: "Thử lại" }));
    await screen.findByText("Chưa có lớp học công khai."); expect(tutors).toHaveBeenCalledTimes(1);
  });

  test("renders 4 PA4 Trust Bar commitments below the Hero without adding textbox inputs", () => {
    render(<HomePage />);
    expect(screen.queryByRole("textbox")).toBeNull();
    const trustBar = screen.getByRole("region", { name: "Cam kết nền tảng TutorBridge" });
    expect(within(trustBar).getByText("Xác minh hồ sơ học thuật")).toBeInTheDocument();
    expect(within(trustBar).getByText("Kết nối miễn phí cho người học")).toBeInTheDocument();
    expect(within(trustBar).getByText("Bảo hiểm phí nhận lớp 30 ngày")).toBeInTheDocument();
    expect(within(trustBar).getByText("Báo cáo tiến độ 30 ngày đầu")).toBeInTheDocument();
  });
});
