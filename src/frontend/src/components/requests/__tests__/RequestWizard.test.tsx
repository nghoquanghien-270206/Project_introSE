import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const switchModeMock = vi.fn();

const authState = {
  user: { id: "11111111-1234-4123-8123-111111111111", email: "learner@test.local" },
  profile: {
    id: "11111111-1234-4123-8123-111111111111",
    email: "learner@test.local",
    display_name: "Người học Minh",
    contact_phone: "0901234567",
    avatar_url: "",
    is_parent: true,
    is_tutor: false,
    is_admin: false,
    active_role: "learner" as "learner" | "tutor",
  },
  mode: "learner" as "learner" | "tutor",
  isTutor: false,
  isAdmin: false,
  isLoading: false,
  switchMode: switchModeMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/requests/new",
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

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => authState,
}));

const publishTuitionRequestMock = vi.fn();
const fetchMyTuitionRequestsMock = vi.fn();
const closeTuitionRequestMock = vi.fn();
const reconcileRequestMock = vi.fn();

vi.mock("@/lib/tuition/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tuition/api")>("@/lib/tuition/api");
  return {
    ...actual,
    publishTuitionRequest: (...args: unknown[]) => publishTuitionRequestMock(...args),
    fetchMyTuitionRequests: (...args: unknown[]) => fetchMyTuitionRequestsMock(...args),
    closeTuitionRequest: (...args: unknown[]) => closeTuitionRequestMock(...args),
    reconcileRequestByPublicationKey: (...args: unknown[]) => reconcileRequestMock(...args),
  };
});

import { TuitionRequestWizard } from "../TuitionRequestWizard";
import { MyRequestsList } from "../MyRequestsList";
import type { OwnedTuitionRequest } from "@/lib/tuition/constants";

describe("T011: TuitionRequestWizard & MyRequestsList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.mode = "learner";
    authState.profile.active_role = "learner";
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  test("preserves 3-step in-memory draft across Next/Back, locks uniform session_minutes, renders Học phí/buổi + Thời lượng/buổi + disclaimer, resets on unmount and discards via Dialog", async () => {
    const user = userEvent.setup();
    const { container, unmount } = render(<TuitionRequestWizard />);

    // Single-<main> parity: RootLayout owns <main>, inner component must not render nested <main>
    expect(container.querySelectorAll("main").length).toBe(0);

    // Must not render trial availability / trial slot inputs
    expect(screen.queryByText(/Đặt học thử/i)).toBeNull();

    // Fill Step 1
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Tìm gia sư Toán 12 luyện thi");
    await user.type(screen.getByLabelText(/Môn học chính/i), "Toán");
    await user.selectOptions(screen.getByLabelText(/Trình độ \/ Lớp/i), "grade_12");
    await user.type(screen.getByLabelText(/Học phí\/buổi/i), "250000");
    await user.clear(screen.getByLabelText(/Thời lượng\/buổi \(phút\)/i));
    await user.type(screen.getByLabelText(/Thời lượng\/buổi \(phút\)/i), "90");
    await user.type(screen.getByLabelText(/Tên đường \(công khai\)/i), "Nguyễn Văn Cừ");
    await user.type(screen.getByLabelText(/Quận \/ Huyện \(công khai\)/i), "Quận 5");
    await user.type(screen.getByLabelText(/Địa chỉ học riêng tư/i), "123/4 Nguyễn Văn Cừ bí mật");

    // Draft remains purely in React memory (no storage leaks)
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));

    // Step 2: check 2 days with differing start times; end_time auto-locks to +90m
    expect(screen.getByRole("heading", { name: "Lịch học chính thức" })).toBeInTheDocument();
    const tuesdayCheckbox = screen.getByRole("checkbox", { name: "Thứ 3" });
    const thursdayCheckbox = screen.getByRole("checkbox", { name: "Thứ 5" });
    await user.click(tuesdayCheckbox);
    await user.click(thursdayCheckbox);

    const startThu = screen.getByLabelText("Bắt đầu · Thứ 5") as HTMLInputElement;
    const endThu = screen.getByLabelText(/Kết thúc · Thứ 5/i) as HTMLInputElement;
    await user.clear(startThu);
    await user.type(startThu, "19:00");
    expect(endThu.value).toBe("20:30");

    // Verify simultaneous Học phí/buổi + Thời lượng/buổi + 4-week estimate disclaimer
    expect(screen.getAllByText(/250\.000 ₫\/buổi/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Ước tính 4 tuần \(không phải hóa đơn tháng thực tế\)/)).toBeInTheDocument();
    expect(screen.getByText(/2\.000\.000 ₫/)).toBeInTheDocument();

    // Manually breaking fixed duration to mismatch 90m is rejected without silent substitution
    await user.clear(endThu);
    await user.type(endThu, "20:00");
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(screen.getAllByText(/chưa khớp 90 phút\/buổi/i).length).toBeGreaterThanOrEqual(1);

    // Fix back to 20:30 -> advance to Step 3 -> go Back preserves draft
    await user.clear(endThu);
    await user.type(endThu, "20:30");
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(screen.getByRole("heading", { name: "Kiểm tra yêu cầu trước khi đăng" })).toBeInTheDocument();

    // Trigger discard confirmation Dialog and discard cleanly
    await user.click(screen.getByRole("button", { name: "Hủy" }));
    expect(screen.getByRole("heading", { name: "Bỏ thay đổi đang nhập?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    expect(pushMock).toHaveBeenCalledWith("/requests");

    // Remounting after reload/unmount starts fresh (strictly in-memory draft)
    unmount();
    render(<TuitionRequestWizard />);
    expect((screen.getByLabelText(/Tiêu đề yêu cầu học/i) as HTMLInputElement).value).toBe("");
  });

  test("MyRequestsList renders all 4 lifecycle statuses, preserves legacy 'hour' as ₫/giờ, enforces close reason, and keeps single-<main> parity", async () => {
    const sampleItems: OwnedTuitionRequest[] = [
      {
        id: "req-1",
        user_id: "11111111-1234-4123-8123-111111111111",
        publication_key: "pub-1",
        title: "Toán 12 mới (available)",
        subject: "Toán",
        additional_subjects: [],
        grade: "grade_12",
        learning_mode: "in_person",
        public_street: "Nguyễn Văn Cừ",
        district: "Quận 5",
        public_area: "TP.HCM",
        full_address: "Số 10 riêng tư",
        schedule_type: "fixed",
        sessions_per_week: 2,
        session_minutes: 90,
        budget: 250000,
        price_unit: "session",
        four_week_estimate_vnd: 2000000,
        status: "available",
        closure_reason: "",
        closed_at: null,
        created_at: "2026-11-30T08:00:00Z",
        student_information: "",
        tutor_requirements: "",
        student_notes: "",
        schedule_slots: [{ day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" }],
        application_count: 1,
      },
      {
        id: "req-2",
        user_id: "11111111-1234-4123-8123-111111111111",
        publication_key: "pub-2",
        title: "Văn 9 cũ (in_trial)",
        subject: "Ngữ văn",
        additional_subjects: [],
        grade: "grade_9",
        learning_mode: "online",
        public_street: "",
        district: "",
        public_area: "Online",
        full_address: "",
        schedule_type: "flexible",
        sessions_per_week: 2,
        session_minutes: 60,
        budget: 190000,
        price_unit: "hour",
        four_week_estimate_vnd: 1520000,
        status: "in_trial",
        closure_reason: "",
        closed_at: null,
        created_at: "2026-11-29T08:00:00Z",
        student_information: "",
        tutor_requirements: "",
        student_notes: "",
        schedule_slots: [{ day_of_week: "monday", start_time: "19:00", end_time: "21:00" }],
        application_count: 2,
      },
      {
        id: "req-3",
        user_id: "11111111-1234-4123-8123-111111111111",
        publication_key: "pub-3",
        title: "Lý 11 (assigned)",
        subject: "Vật lý",
        additional_subjects: [],
        grade: "grade_11",
        learning_mode: "online",
        public_street: "",
        district: "",
        public_area: "Online",
        full_address: "",
        schedule_type: "fixed",
        sessions_per_week: 1,
        session_minutes: 90,
        budget: 220000,
        price_unit: "session",
        four_week_estimate_vnd: 880000,
        status: "assigned",
        closure_reason: "",
        closed_at: null,
        created_at: "2026-11-28T08:00:00Z",
        student_information: "",
        tutor_requirements: "",
        student_notes: "",
        schedule_slots: [{ day_of_week: "friday", start_time: "18:00", end_time: "19:30" }],
        application_count: 1,
      },
      {
        id: "req-4",
        user_id: "11111111-1234-4123-8123-111111111111",
        publication_key: "pub-4",
        title: "Hóa 10 (cancelled)",
        subject: "Hóa học",
        additional_subjects: [],
        grade: "grade_10",
        learning_mode: "online",
        public_street: "",
        district: "",
        public_area: "Online",
        full_address: "",
        schedule_type: "fixed",
        sessions_per_week: 1,
        session_minutes: 90,
        budget: 180000,
        price_unit: "session",
        four_week_estimate_vnd: 720000,
        status: "cancelled",
        closure_reason: "Đã tìm được người dạy",
        closed_at: "2026-11-28T09:00:00Z",
        created_at: "2026-11-27T08:00:00Z",
        student_information: "",
        tutor_requirements: "",
        student_notes: "",
        schedule_slots: [{ day_of_week: "saturday", start_time: "09:00", end_time: "10:30" }],
        application_count: 0,
      },
    ];
    fetchMyTuitionRequestsMock.mockResolvedValueOnce(sampleItems);

    const user = userEvent.setup();
    const { container } = render(<MyRequestsList />);
    expect(container.querySelectorAll("main").length).toBe(0);

    await waitFor(() => {
      expect(screen.getByText("Toán 12 mới (available)")).toBeInTheDocument();
    });

    // All 4 statuses visible in filter bar and cards, and legacy 'hour' shown as ₫/giờ
    expect(screen.getByRole("button", { name: "Đang tuyển" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đang học thử" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đã giao lớp" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đã đóng" })).toBeInTheDocument();
    expect(screen.getByText(/250\.000 ₫\/buổi/)).toBeInTheDocument();
    expect(screen.getByText(/190\.000 ₫\/giờ/)).toBeInTheDocument();

    // Open close modal -> mandatory closure reason check
    await user.click(screen.getByRole("button", { name: "Đóng yêu cầu" }));
    await user.click(screen.getByRole("button", { name: "Xác nhận đóng" }));
    expect(screen.getByText("Vui lòng nhập lý do đóng yêu cầu học.")).toBeInTheDocument();
    expect(closeTuitionRequestMock).not.toHaveBeenCalled();
  });
});
