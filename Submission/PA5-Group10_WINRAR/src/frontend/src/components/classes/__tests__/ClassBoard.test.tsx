import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const switchModeMock = vi.fn();
const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockClassSearch = "";
let mockClassPathname = "/classes";

const authState = {
  user: null as { id: string; email: string } | null,
  profile: null as {
    id: string;
    email: string;
    display_name: string;
    is_tutor: boolean;
    active_role: "learner" | "tutor";
  } | null,
  mode: "learner" as "learner" | "tutor",
  isTutor: false,
  isAdmin: false,
  isLoading: false,
  switchMode: switchModeMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => mockClassPathname,
  useSearchParams: () => new URLSearchParams(mockClassSearch),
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

const fetchPublicClassesMock = vi.fn();
const fetchPublicClassDetailMock = vi.fn();
const fetchClassViewerStateMock = vi.fn();
const applyToClassMock = vi.fn();
const acceptDirectClassMock = vi.fn();
const declineDirectClassMock = vi.fn();

vi.mock("@/lib/tuition/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tuition/api")>("@/lib/tuition/api");
  return {
    ...actual,
    fetchPublicClasses: (...args: unknown[]) => fetchPublicClassesMock(...args),
    fetchPublicClassDetail: (...args: unknown[]) => fetchPublicClassDetailMock(...args),
    fetchClassViewerState: (...args: unknown[]) => fetchClassViewerStateMock(...args),
    applyToClass: (...args: unknown[]) => applyToClassMock(...args),
    acceptDirectClass: (...args: unknown[]) => acceptDirectClassMock(...args),
    declineDirectClass: (...args: unknown[]) => declineDirectClassMock(...args),
  };
});

import { TuitionApiError, TuitionOutcomeUnknownError } from "@/lib/tuition/api";
import { PublicClassBoard } from "../PublicClassBoard";
import { PublicClassDetail } from "../PublicClassDetail";
import type { PublicClassDetail as PublicClassDetailType } from "@/lib/tuition/constants";

describe("T020: PublicClassBoard & PublicClassDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockClassSearch = "";
    mockClassPathname = "/classes";
    window.sessionStorage.clear();
    authState.user = null;
    authState.profile = null;
    authState.mode = "learner";
    authState.isTutor = false;
  });

  test("publishes a class count only after a successful response", async () => {
    fetchPublicClassesMock.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce({ items: [], total: 0 });
    render(<PublicClassBoard />);
    expect(screen.queryByText("0 lớp học đang tuyển")).toBeNull();
    await screen.findByText("Không tải được bảng tin lớp");
    expect(screen.queryByText("0 lớp học đang tuyển")).toBeNull();
    screen.getByRole("button", { name: "Thử lại" }).click();
    await screen.findByText("0 lớp học đang tuyển");
    const user = userEvent.setup();
    expect(screen.getByRole("heading", { name: "Chưa có lớp học nào" })).toBeVisible();
    expect(screen.getAllByRole("button", { name: "Đặt lại bộ lọc" })).toHaveLength(1);
    const toggle = screen.getByRole("button", { name: "Bộ lọc khác" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    const fee = screen.getByLabelText("Học phí/buổi") as HTMLSelectElement;
    await user.selectOptions(fee, fee.options[1]);
    await user.click(toggle);
    expect(toggle).toHaveAccessibleName("Bộ lọc khác (1)");
    expect(screen.getByRole("button", { name: /Dưới 200.000 ₫\/buổi/ })).toBeVisible();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  test("PublicClassBoard omits private PII, shows simultaneous Học phí/buổi + Thời lượng/buổi + legacy ₫/giờ un-converted, and renders empty state", async () => {
    fetchPublicClassesMock
      .mockResolvedValueOnce({
        items: [
          {
            id: "cls-session",
            title: "Toán 12 tại Thủ Đức",
            subject: "Toán",
            additional_subjects: ["Vật lý"],
            grade: "grade_12",
            learning_mode: "in_person",
            public_street: "Võ Văn Ngân",
            district: "TP. Thủ Đức",
            public_area: "TP. Thủ Đức",
            schedule_type: "fixed",
            sessions_per_week: 2,
            session_minutes: 90,
            budget: 260000,
            price_unit: "session",
            four_week_estimate_vnd: 2080000,
            status: "available",
            created_at: "2026-11-30T08:00:00Z",
            student_information: "Học sinh cần củng cố hình học.",
            tutor_requirements: "Có kinh nghiệm luyện thi THPT.",
            student_notes: "Mục tiêu đạt 8 điểm.",
            schedule_slots: [{ day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" }],
          },
          {
            id: "cls-hour",
            title: "Tiếng Anh cũ theo giờ",
            subject: "Tiếng Anh",
            additional_subjects: [],
            grade: "other",
            learning_mode: "online",
            public_street: "",
            district: "",
            public_area: "Online",
            schedule_type: "flexible",
            sessions_per_week: 2,
            session_minutes: 60,
            budget: 200000,
            price_unit: "hour",
            four_week_estimate_vnd: 1600000,
            status: "available",
            created_at: "2026-11-29T08:00:00Z",
            student_information: "",
            tutor_requirements: "",
            student_notes: "",
            schedule_slots: [{ day_of_week: "monday", start_time: "19:00", end_time: "21:00" }],
          },
        ],
        total: 2,
        page: 1,
        page_size: 12,
      })
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        page: 1,
        page_size: 12,
      });

    const user = userEvent.setup();
    const { container } = render(<PublicClassBoard />);
    expect(container.querySelectorAll("main").length).toBe(0);

    await waitFor(() => {
      expect(screen.getByText("Toán 12 tại Thủ Đức")).toBeInTheDocument();
    });

    expect(screen.getByText(/260\.000 ₫\/buổi/)).toBeInTheDocument();
    expect(screen.getByText(/90 phút\/buổi/)).toBeInTheDocument();
    expect(screen.getByText(/200\.000 ₫\/giờ/)).toBeInTheDocument();
    expect(screen.queryByText(/full_address/i)).toBeNull();
    // D4: Compact scannable cards show populated requirements and omit empty placeholder filler lines
    expect(screen.getByText("Có kinh nghiệm luyện thi THPT.")).toBeInTheDocument();
    expect(screen.getByText(/18:30.*20:00/)).not.toHaveClass("line-clamp-1");
    expect(screen.getByText("Có kinh nghiệm luyện thi THPT.")).not.toHaveClass("line-clamp-1");
    expect(screen.getByText(/19:00.*21:00/)).toBeInTheDocument();
    expect(screen.queryByText("Chưa cung cấp.")).toBeNull();
    expect(screen.queryByText("Chưa có yêu cầu bổ sung.")).toBeNull();
    expect(screen.queryByText("Chưa có ghi chú bổ sung.")).toBeNull();

    // A filter with no matches must not suggest the whole board is empty.
    await user.selectOptions(screen.getByLabelText("Môn học"), "Tin học");
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Không có lớp phù hợp với bộ lọc" })).toBeInTheDocument();
    });
  });

  test("PublicClassDetail renders full public context, guards Guest and unverified/Learner roles, and locks unit to class price_unit on apply", async () => {
    const classDetail: PublicClassDetailType = {
      id: "cls-session",
      title: "Lớp Toán 12 chuyên đề",
      subject: "Toán",
      additional_subjects: ["Vật lý"],
      grade: "grade_12",
      learning_mode: "in_person",
      public_street: "Nguyễn Văn Cừ",
      district: "Quận 5",
      public_area: "TP.HCM",
      schedule_type: "fixed",
      sessions_per_week: 2,
      session_minutes: 90,
      budget: 250000,
      price_unit: "session",
      four_week_estimate_vnd: 2000000,
      status: "available",
      created_at: "2026-11-30T08:00:00Z",
      student_information: "Học sinh chăm học.",
      tutor_requirements: "Gia sư vững kiến thức.",
      student_notes: "Ôn thi đại học.",
      schedule_slots: [{ day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" }],
    };

    fetchPublicClassDetailMock.mockResolvedValue(classDetail);

    // 1. Guest view: sees full public context & SignIn link/dialog on Apply
    const user = userEvent.setup();
    const { rerender } = render(<PublicClassDetail classId="cls-session" />);
    await waitFor(() => {
      expect(screen.getByText("Học sinh chăm học.")).toBeInTheDocument();
    });
    expect(screen.getByText("Gia sư vững kiến thức.")).toBeInTheDocument();
    expect(screen.getByText("Ôn thi đại học.")).toBeInTheDocument();

    const signInLink = screen.getByRole("link", { name: "Đăng nhập để ứng tuyển" });
    expect(signInLink.getAttribute("href")).toBe("/sign-in?next=%2Fclasses%2Fcls-session");

    // 1b. Clicking "Ứng tuyển nhận lớp" as Guest opens shared SignInRequired modal with return path
    await user.click(screen.getByRole("button", { name: "Ứng tuyển nhận lớp" }));
    expect(screen.getByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeInTheDocument();
    expect(screen.getByText("Bạn cần đăng nhập để ứng tuyển lớp học.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      "/sign-in?next=%2Fclasses%2Fcls-session",
    );
    expect(screen.getByRole("link", { name: "Tạo tài khoản" })).toHaveAttribute(
      "href",
      "/register?next=%2Fclasses%2Fcls-session",
    );
    await user.click(screen.getByRole("button", { name: "Quay lại" }));
    expect(screen.queryByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeNull();

    // 2. Signed-in Learner view -> role guard blocks Apply & shows mode prompt
    authState.user = { id: "learner-1", email: "learner@test.local" };
    authState.profile = {
      id: "learner-1",
      email: "learner@test.local",
      display_name: "Người học Minh",
      is_tutor: false,
      active_role: "learner",
    };
    authState.mode = "learner";
    authState.isTutor = false;
    fetchClassViewerStateMock.mockResolvedValue({
      can_apply: false,
      reason: "not_tutor_role",
      message: "Cần ở chế độ Gia sư",
      existing_application: null,
    });
    rerender(<PublicClassDetail classId="cls-session" />);
    await waitFor(() => {
      expect(screen.getByText("Cần ở chế độ Gia sư để ứng tuyển")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: "Ứng tuyển nhận lớp" })).toBeNull();

    // 3. Verified Tutor view -> opens apply dialog locked to 'session' (₫/buổi) and submits cleanly
    authState.user = { id: "tutor-1", email: "tutor@test.local" };
    authState.profile = {
      id: "tutor-1",
      email: "tutor@test.local",
      display_name: "Gia sư Lan",
      is_tutor: true,
      active_role: "tutor",
    };
    authState.mode = "tutor";
    authState.isTutor = true;
    fetchClassViewerStateMock.mockResolvedValue({
      can_apply: true,
      reason: "ok",
      message: "Đủ điều kiện",
      existing_application: null,
    });
    applyToClassMock.mockResolvedValue({
      id: "app-1",
      request_id: "cls-session",
      tutor_id: "tutor-1",
      tutor_profile_id: "tp-1",
      tutor_display_name: "Gia sư Lan",
      note: "Kinh nghiệm 4 năm",
      proposed_rate: 245000,
      proposed_rate_unit: "session",
      status: "pending",
      applied_at: "2026-11-30T10:00:00Z",
      updated_at: "2026-11-30T10:00:00Z",
      selected_at: null,
    });

    rerender(<PublicClassDetail classId="cls-session" />);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Ứng tuyển nhận lớp" })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Ứng tuyển nhận lớp" }));
    expect(screen.queryByLabelText(/Học phí đề xuất/i)).toBeNull();
    const noteField = screen.getByLabelText(/Lời nhắn gửi người học/i) as HTMLTextAreaElement;
    expect(noteField.value).toBe("Hân hạnh được kết nối học tập với bạn!");
    await user.clear(noteField);
    await user.type(noteField, "Kinh nghiệm 4 năm");
    await user.click(screen.getByRole("button", { name: "Xác nhận ứng tuyển" }));

    await waitFor(() => {
      expect(applyToClassMock).toHaveBeenCalledWith("cls-session", {
        note: "Kinh nghiệm 4 năm",
        proposed_rate: null,
        proposed_rate_unit: "session",
      });
    });
    expect(screen.getByText("Đã gửi đơn ứng tuyển")).toBeInTheDocument();

    // 4. Paused recruitment view -> blocks apply button and displays paused notice
    fetchPublicClassDetailMock.mockResolvedValueOnce({
      ...classDetail,
      id: "cls-paused",
      recruitment_paused: true,
    });
    fetchClassViewerStateMock.mockResolvedValue({
      can_apply: false,
      reason: "recruitment_paused",
      message: "Lớp học hiện đang tạm dừng.",
      existing_application: null,
    });
    rerender(<PublicClassDetail classId="cls-paused" />);
    await waitFor(() => {
      expect(screen.getByText("Đang tạm dừng tuyển")).toBeInTheDocument();
    });
    expect(
      screen.getByText("Lớp học này hiện đang tạm dừng tuyển gia sư nên chưa nhận đơn ứng tuyển mới."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ứng tuyển nhận lớp" })).toBeNull();
  });
  test.each([
    ["pending", "Đang chờ"],
    ["selected", "Đã được chọn"],
    ["trial_scheduled", "Đang học thử"],
    ["assigned", "Đã nhận lớp"],
    ["withdrawn", "Đã rút đơn"],
    ["closed_unselected", "Đã đóng"],
  ] as const)("existing %s application displays its actual status", async (status, label) => {
    const classDetail: PublicClassDetailType = {
      id: "cls-session",
      title: "Lớp Toán 12 chuyên đề",
      subject: "Toán",
      additional_subjects: ["Vật lý"],
      grade: "grade_12",
      learning_mode: "in_person",
      public_street: "Nguyễn Văn Cừ",
      district: "Quận 5",
      public_area: "TP.HCM",
      schedule_type: "fixed",
      sessions_per_week: 2,
      session_minutes: 90,
      budget: 250000,
      price_unit: "session",
      four_week_estimate_vnd: 2000000,
      status: "available",
      created_at: "2026-11-30T08:00:00Z",
      student_information: "Học sinh chăm học.",
      tutor_requirements: "Gia sư vững kiến thức.",
      student_notes: "Ôn thi đại học.",
      schedule_slots: [{ day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" }],
    };
    authState.user = { id: "tutor-1", email: "tutor@test.local" };
    authState.profile = { id: "tutor-1", email: "tutor@test.local", display_name: "Gia sư Lan", is_tutor: true, active_role: "tutor" };
    authState.mode = "tutor";
    authState.isTutor = true;
    fetchPublicClassDetailMock.mockResolvedValue(classDetail);
    fetchClassViewerStateMock.mockResolvedValue({
      can_apply: false, reason: "already_applied", message: "Đã có đơn ứng tuyển.",
      existing_application: {
        id: "existing-app", request_id: classDetail.id, tutor_id: "tutor-1",
        tutor_profile_id: null, tutor_display_name: "Gia sư Lan", note: "",
        proposed_rate: null, proposed_rate_unit: null, status,
        applied_at: "2026-12-01T08:00:00Z", updated_at: "2026-12-01T09:00:00Z",
        selected_at: null, closed_by_assignment_id: null,
      },
    });
    render(<PublicClassDetail classId={classDetail.id} />);
    const notice = await screen.findByText(/Đơn của bạn đang ở trạng thái/);
    expect(notice).toHaveTextContent(label);
    if (status !== "pending") expect(notice).not.toHaveTextContent("Đang chờ");
    expect(screen.queryByRole("button", { name: "Ứng tuyển nhận lớp" })).toBeNull();
    expect(applyToClassMock).not.toHaveBeenCalled();
  });

  test("B3 + R7: PublicClassBoard omits 'Đăng yêu cầu học', calculates monthly income for fixed session/legacy hourly and 4-week equivalent for flexible schedules, and avoids duplicate duration text", async () => {
    fetchPublicClassesMock.mockResolvedValueOnce({
      items: [
        {
          id: "cls-fixed-session",
          title: "Toán 12 cố định theo buổi",
          subject: "Toán",
          additional_subjects: [],
          grade: "grade_12",
          learning_mode: "online",
          public_street: "",
          district: "",
          public_area: "Online",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 250000,
          price_unit: "session",
          four_week_estimate_vnd: 2000000,
          status: "available",
          created_at: "2026-12-01T08:00:00Z",
          student_information: "",
          tutor_requirements: "",
          student_notes: "",
          schedule_slots: [
            { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
            { day_of_week: "friday", start_time: "18:30", end_time: "20:00" },
          ],
        },
        {
          id: "cls-fixed-hour",
          title: "Lý 11 lớp cũ theo giờ",
          subject: "Vật lý",
          additional_subjects: [],
          grade: "grade_11",
          learning_mode: "online",
          public_street: "",
          district: "",
          public_area: "Online",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 200000,
          price_unit: "hour",
          four_week_estimate_vnd: null,
          status: "available",
          created_at: "2026-12-01T08:00:00Z",
          student_information: "",
          tutor_requirements: "",
          student_notes: "",
          schedule_slots: [
            { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
            { day_of_week: "friday", start_time: "18:30", end_time: "20:00" },
          ],
        },
        {
          id: "cls-flex",
          title: "Anh văn linh hoạt",
          subject: "Tiếng Anh",
          additional_subjects: [],
          grade: "other",
          learning_mode: "online",
          public_street: "",
          district: "",
          public_area: "Online",
          schedule_type: "flexible",
          sessions_per_week: 2,
          session_minutes: 60,
          budget: 220000,
          price_unit: "session",
          four_week_estimate_vnd: 1760000,
          status: "available",
          created_at: "2026-12-01T08:00:00Z",
          student_information: "",
          tutor_requirements: "",
          student_notes: "",
          schedule_slots: [{ day_of_week: "monday", start_time: "18:00", end_time: "21:00" }],
        },
      ],
      total: 3,
      page: 1,
      page_size: 12,
    });

    render(<PublicClassBoard showMonthlyIncome />);
    await screen.findByText("Toán 12 cố định theo buổi");

    expect(screen.queryByRole("link", { name: /Đăng yêu cầu học/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Đăng yêu cầu học/i })).toBeNull();
    expect(screen.queryByText(/phút\/buổi \/ buổi/i)).toBeNull();

    expect(screen.getAllByText(/ước tính cho 4 tuần/i).length).toBeGreaterThan(0);
    // F1 & F2: Month picker & board disclaimer removed; uniform 4-week Học phí: X ₫/tháng (Y ₫/buổi|giờ) on every card
    expect(screen.queryByLabelText("Tháng dự kiến")).toBeNull();
    expect(screen.queryByTestId("class-board-income-disclaimer")).toBeNull();
    expect(screen.queryByText(/Lương tháng \d{2}\/\d{4}/)).toBeNull();
    expect(screen.getAllByText(/Học phí:/)).toHaveLength(3);
    // Fixed per-session: 250,000 × 2 × 4 = 2.000.000 ₫/tháng
    expect(screen.getByText(/2\.000\.000 ₫\/tháng/)).toBeInTheDocument();
    // Fixed legacy hourly (90 min = 1.5h): 200,000 × 1.5 × 2 × 4 = 2.400.000 ₫/tháng
    expect(screen.getByText(/2\.400\.000 ₫\/tháng/)).toBeInTheDocument();
    // Flexible per-session: 220,000 × 2 × 4 = 1.760.000 ₫/tháng
    expect(screen.getByText(/1\.760\.000 ₫\/tháng/)).toBeInTheDocument();

    // F3: Fixed stays "Lịch cố định", flexible renders "Lịch sắp xếp"
    const cards = screen.getAllByTestId("class-board-card");
    expect(cards[0]).toHaveTextContent("Đang tuyển · Lịch cố định");
    expect(cards[1]).toHaveTextContent("Đang tuyển · Lịch cố định");
    expect(cards[2]).toHaveTextContent("Đang tuyển · Lịch sắp xếp");
  });

  test("B5 & B7: PublicClassDetail removes duplicate schedule line, uses Fixed vs Flexible headings, routes Tutor back link to /classes, and isolates preferred tutor invitation banner", async () => {
    const fixedDetail: PublicClassDetailType = {
      id: "cls-b5-fixed",
      title: "Lớp Toán B5 cố định",
      subject: "Toán",
      additional_subjects: [],
      grade: "grade_12",
      learning_mode: "online",
      public_street: "",
      district: "",
      public_area: "Online",
      schedule_type: "fixed",
      sessions_per_week: 2,
      session_minutes: 90,
      budget: 250000,
      price_unit: "session",
      four_week_estimate_vnd: 2000000,
      status: "available",
      created_at: "2026-12-01T08:00:00Z",
      student_information: "",
      tutor_requirements: "",
      student_notes: "",
      schedule_slots: [
        { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
        { day_of_week: "thursday", start_time: "19:00", end_time: "20:30" },
      ],
    };

    // 1. Guest sees Fixed heading, /classes back link, zero duplicated summary string, zero B7 banner
    fetchPublicClassDetailMock.mockResolvedValueOnce(fixedDetail);
    const { rerender } = render(<PublicClassDetail classId="cls-b5-fixed" />);
    await screen.findByText("Lớp Toán B5 cố định");
    expect(screen.getByRole("heading", { name: "Lịch học cố định" })).toBeInTheDocument();
    expect(screen.queryByText("Thứ 3 18:30–20:00 · Thứ 5 19:00–20:30")).toBeNull();
    expect(screen.getByRole("link", { name: "Bảng tin lớp" })).toHaveAttribute("href", "/classes");
    expect(screen.queryByTestId("preferred-tutor-invite-banner")).toBeNull();

    // 2. Nominated Tutor sees Flexible heading on flexible class, /classes back link, and private B7 banner
    authState.user = { id: "tutor-preferred", email: "pref@test.local" };
    authState.profile = {
      id: "tutor-preferred",
      email: "pref@test.local",
      display_name: "Gia sư được mời",
      is_tutor: true,
      active_role: "tutor",
    };
    authState.mode = "tutor";
    authState.isTutor = true;
    fetchPublicClassDetailMock.mockResolvedValueOnce({
      ...fixedDetail,
      id: "cls-b5-flex",
      schedule_type: "flexible",
    });
    fetchClassViewerStateMock.mockResolvedValue({
      can_apply: true,
      reason: "ok",
      message: "Đủ điều kiện",
      existing_application: null,
      is_preferred_tutor: true,
    });

    rerender(<PublicClassDetail classId="cls-b5-flex" />);
    await screen.findByRole("heading", { name: "Giờ rảnh của người học" });
    expect(screen.getByRole("link", { name: "Bảng tin lớp" })).toHaveAttribute("href", "/classes");
    expect(await screen.findByTestId("preferred-tutor-invite-banner")).toHaveTextContent(
      "Bạn được người học đề xuất cho lớp này",
    );

    // 3. Another non-preferred Tutor does NOT see the B7 banner
    fetchPublicClassDetailMock.mockResolvedValueOnce({
      ...fixedDetail,
      id: "cls-b5-other",
    });
    fetchClassViewerStateMock.mockResolvedValue({
      can_apply: true,
      reason: "ok",
      message: "Đủ điều kiện",
      existing_application: null,
      is_preferred_tutor: false,
    });
    rerender(<PublicClassDetail classId="cls-b5-other" />);
    await screen.findByRole("heading", { name: "Lịch học cố định" });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Ứng tuyển nhận lớp" })).toBeInTheDocument();
    });
    expect(screen.queryByTestId("preferred-tutor-invite-banner")).toBeNull();

    // 4. Nominated verified Tutor currently in Learner Mode sees BOTH private B7 banner AND switch-to-Tutor CTA
    authState.mode = "learner";
    authState.isTutor = true;
    authState.profile = {
      id: "tutor-preferred",
      email: "pref@test.local",
      display_name: "Gia sư được mời",
      is_tutor: true,
      active_role: "learner",
    };
    fetchPublicClassDetailMock.mockResolvedValueOnce({
      ...fixedDetail,
      id: "cls-b5-learner-mode-pref",
    });
    fetchClassViewerStateMock.mockResolvedValue({
      can_apply: false,
      reason: "not_tutor_role",
      message: "Chỉ tài khoản ở chế độ Gia sư đã được xác minh mới có thể ứng tuyển lớp học.",
      existing_application: null,
      is_preferred_tutor: true,
    });
    rerender(<PublicClassDetail classId="cls-b5-learner-mode-pref" />);
    expect(await screen.findByTestId("preferred-tutor-invite-banner")).toHaveTextContent(
      "Bạn được người học đề xuất cho lớp này",
    );
    expect(await screen.findByRole("button", { name: "Chuyển sang chế độ Gia sư" })).toBeInTheDocument();
  });

  test("Wave 008 Direct Registration: pinned ClassBoard badge & PublicClassDetail Xác nhận dạy -> /transactions/[id]/plans & Từ chối dạy", async () => {
    const user = userEvent.setup();
    authState.user = { id: "tutor-direct", email: "direct@test.local" };
    authState.profile = {
      id: "tutor-direct",
      email: "direct@test.local",
      display_name: "Thầy Nam",
      is_tutor: true,
      active_role: "tutor",
    };
    authState.mode = "tutor";
    authState.isTutor = true;

    fetchPublicClassesMock.mockResolvedValue({
      items: [
        {
          id: "cls-direct-1",
          title: "Đăng ký trực tiếp Toán 9",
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
          budget: 300000,
          price_unit: "session",
          four_week_estimate_vnd: 2400000,
          status: "available",
          created_at: "2026-12-11T10:00:00Z",
          student_information: "",
          tutor_requirements: "",
          student_notes: "",
          is_direct_booking: true,
          is_targeted_for_viewer: true,
          direct_booking_expires_at: new Date(Date.now() + 5 * 86_400_000).toISOString(),
          schedule_slots: [{ day_of_week: "monday", start_time: "18:30", end_time: "20:00" }],
        },
      ],
      total: 1,
      page: 1,
      page_size: 12,
    });

    const { unmount } = render(<PublicClassBoard />);
    expect(await screen.findByTestId("class-board-direct-card")).toBeInTheDocument();
    expect(screen.getByText(/Dành riêng cho bạn · Ghim đầu trang/)).toBeInTheDocument();
    unmount();

    // Detail view shows Xác nhận dạy & Từ chối dạy instead of Ứng tuyển nhận lớp
    fetchPublicClassDetailMock.mockResolvedValue({
      id: "cls-direct-1",
      title: "Đăng ký trực tiếp Toán 9",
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
      budget: 300000,
      price_unit: "session",
      four_week_estimate_vnd: 2400000,
      status: "available",
      created_at: "2026-12-11T10:00:00Z",
      student_information: "",
      tutor_requirements: "",
      student_notes: "",
      is_direct_booking: true,
      is_targeted_for_viewer: true,
      direct_booking_expires_at: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      schedule_slots: [{ day_of_week: "monday", start_time: "18:30", end_time: "20:00" }],
    });
    fetchClassViewerStateMock.mockResolvedValue({
      can_apply: false,
      reason: "ok",
      message: "Lời mời riêng",
      existing_application: null,
      is_preferred_tutor: true,
      is_direct_booking: true,
      can_accept_direct: true,
      can_decline_direct: true,
      direct_engagement_id: null,
    });
    acceptDirectClassMock.mockResolvedValue({
      engagement_id: "eng-direct-99",
      request_id: "cls-direct-1",
      redirect_path: "/transactions/eng-direct-99/plans",
    });

    const { unmount: unmountDetail } = render(<PublicClassDetail classId="cls-direct-1" />);
    expect(await screen.findByTestId("direct-booking-invite-banner")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ứng tuyển nhận lớp" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Xác nhận dạy" }));
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/transactions/eng-direct-99/plans");
    });

    // Decline flow opens confirmation modal & transitions UI cleanly
    declineDirectClassMock.mockResolvedValue({
      request_id: "cls-direct-1",
      status: "cancelled",
      closure_reason: "Gia sư đã từ chối lời mời dạy trực tiếp: Bận lịch",
    });
    unmountDetail();
    render(<PublicClassDetail classId="cls-direct-1" />);
    await user.click(await screen.findByRole("button", { name: "Từ chối dạy" }));
    expect(screen.getByRole("heading", { name: "Xác nhận từ chối lời mời dạy?" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Lý do từ chối (tùy chọn)"), "Bận lịch");
    await user.click(screen.getByRole("button", { name: "Xác nhận từ chối" }));
    expect(await screen.findByTestId("direct-booking-declined-panel")).toBeInTheDocument();
  });

  test("OBS-01 + RV-01: Reapply flow for withdrawn applications, uncertain network recovery, and 409 state sync", async () => {
    const user = userEvent.setup();
    authState.user = { id: "tutor-1", email: "tutor@test.local" };
    authState.profile = {
      id: "tutor-1",
      email: "tutor@test.local",
      display_name: "Gia sư Lan",
      is_tutor: true,
      active_role: "tutor",
    };
    authState.mode = "tutor";
    authState.isTutor = true;

    const classDetail: PublicClassDetailType = {
      id: "cls-reapply",
      title: "Lớp Hóa 11 mở lại ứng tuyển",
      subject: "Hóa học",
      additional_subjects: [],
      grade: "grade_11",
      learning_mode: "online",
      public_street: "",
      district: "",
      public_area: "",
      schedule_type: "fixed",
      sessions_per_week: 2,
      session_minutes: 90,
      budget: 240000,
      price_unit: "session",
      four_week_estimate_vnd: 1920000,
      status: "available",
      created_at: "2026-12-01T08:00:00Z",
      student_information: "Học sinh lớp 11.",
      tutor_requirements: "Gia sư kiên nhẫn.",
      student_notes: "",
      schedule_slots: [{ day_of_week: "monday", start_time: "19:00", end_time: "20:30" }],
    };

    const withdrawnApp = {
      id: "app-withdrawn-1",
      request_id: "cls-reapply",
      tutor_id: "tutor-1",
      tutor_profile_id: "tp-1",
      tutor_display_name: "Gia sư Lan",
      note: "Ghi chú cũ",
      proposed_rate: 240000,
      proposed_rate_unit: "session" as const,
      status: "withdrawn" as const,
      applied_at: "2026-12-01T08:00:00Z",
      updated_at: "2026-12-02T08:00:00Z",
      selected_at: null,
    };

    fetchPublicClassDetailMock.mockResolvedValue(classDetail);
    fetchClassViewerStateMock
      .mockResolvedValueOnce({
        can_apply: true,
        can_reapply: true,
        reason: "can_reapply",
        message: "Có thể ứng tuyển lại",
        existing_application: withdrawnApp,
      })
      .mockResolvedValueOnce({
        can_apply: false,
        can_reapply: false,
        reason: "already_applied",
        message: "Đã gửi",
        existing_application: { ...withdrawnApp, status: "pending", note: "Sắp xếp lại được lịch" },
      });

    applyToClassMock.mockRejectedValueOnce(
      new TuitionOutcomeUnknownError(
        "cls-reapply",
        "Không nhận được phản hồi từ máy chủ sau khi gửi đơn.",
      ),
    );

    mockClassSearch = `returnTo=${encodeURIComponent("/classes?subject=H%C3%B3a+h%E1%BB%8Dc")}`;
    render(<PublicClassDetail classId="cls-reapply" />);

    expect(await screen.findByRole("link", { name: "Bảng tin lớp" })).toHaveAttribute(
      "href",
      "/classes?subject=H%C3%B3a+h%E1%BB%8Dc",
    );

    await user.click(await screen.findByRole("button", { name: "Ứng tuyển lại" }));
    expect(screen.getByRole("heading", { name: "Xác nhận ứng tuyển lại?" })).toBeInTheDocument();

    const noteField = screen.getByLabelText(/Lời nhắn gửi người học/i) as HTMLTextAreaElement;
    expect(noteField.value).toBe("Ghi chú cũ");
    await user.clear(noteField);
    await user.type(noteField, "Sắp xếp lại được lịch");
    await user.click(screen.getByRole("button", { name: "Xác nhận ứng tuyển lại" }));

    // RV-01 uncertain outcome retains draft, locks blind resubmit, exposes Kiểm tra trạng thái đơn
    expect(
      await screen.findByText(/Không nhận được phản hồi từ máy chủ sau khi gửi đơn/i),
    ).toBeInTheDocument();
    expect(noteField.value).toBe("Sắp xếp lại được lịch");
    expect(screen.getByRole("button", { name: "Xác nhận ứng tuyển lại" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Mở Ứng tuyển của tôi" })).toHaveAttribute(
      "href",
      "/applications",
    );

    // Click Kiểm tra trạng thái đơn -> confirms pending application exists -> closes modal and renders pending notice
    await user.click(screen.getByRole("button", { name: "Kiểm tra trạng thái đơn" }));
    await waitFor(() => {
      expect(screen.queryByRole("heading", { name: "Xác nhận ứng tuyển lại?" })).toBeNull();
    });
    expect(screen.getByText("Đã gửi đơn ứng tuyển")).toBeInTheDocument();

    // Verify 409 deterministic conflict triggers automatic viewer & detail resync
    fetchClassViewerStateMock.mockReset();
    fetchPublicClassDetailMock.mockReset();
    fetchPublicClassDetailMock.mockResolvedValue(classDetail);
    fetchClassViewerStateMock
      .mockResolvedValueOnce({
        can_apply: true,
        reason: "ok",
        message: "Đủ điều kiện",
        existing_application: null,
      })
      .mockResolvedValue({
        can_apply: false,
        reason: "recruitment_paused",
        message: "Lớp tạm dừng",
        existing_application: null,
      });
    applyToClassMock.mockRejectedValueOnce(new TuitionApiError(409, "Lớp học hiện đang tạm dừng."));

    render(<PublicClassDetail classId="cls-conflict-409" />);
    await user.click(await screen.findByRole("button", { name: "Ứng tuyển nhận lớp" }));
    await user.click(screen.getByRole("button", { name: "Xác nhận ứng tuyển" }));
    await waitFor(() => {
      expect(fetchClassViewerStateMock).toHaveBeenCalledTimes(2);
    });
  });

  test("RV-02 + RV-03: PublicClassBoard aborts stale overlapping responses, syncs URL query filters, and passes safe returnTo + saves scrollY", async () => {
    const user = userEvent.setup();
    let resolveSlowFirst!: (val: unknown) => void;
    const slowFirstPromise = new Promise((res) => {
      resolveSlowFirst = res;
    });

    const sampleCard = {
      id: "cls-rv-2",
      title: "Vật lý 12 kết quả mới",
      subject: "Vật lý",
      additional_subjects: [],
      grade: "grade_12" as const,
      learning_mode: "online" as const,
      public_street: "",
      district: "",
      public_area: "",
      schedule_type: "fixed" as const,
      sessions_per_week: 2,
      session_minutes: 90,
      budget: 250000,
      price_unit: "session" as const,
      four_week_estimate_vnd: 2000000,
      status: "available" as const,
      created_at: "2026-12-01T08:00:00Z",
      student_information: "Lớp 12",
      tutor_requirements: "Gia sư Vật lý",
      student_notes: "",
      schedule_slots: [{ day_of_week: "monday" as const, start_time: "18:30", end_time: "20:00" }],
    };

    fetchPublicClassesMock
      .mockImplementationOnce(() => slowFirstPromise)
      .mockResolvedValueOnce({ items: [sampleCard], total: 1, page: 1, page_size: 12 });

    render(<PublicClassBoard />);
    await user.selectOptions(screen.getByLabelText("Môn học"), "Vật lý");

    expect(await screen.findByText("Vật lý 12 kết quả mới")).toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith("/classes?subject=V%E1%BA%ADt+l%C3%BD", { scroll: false });

    // Resolve the outdated first response -> MUST NOT overwrite newer Vật lý results!
    resolveSlowFirst({
      items: [{ ...sampleCard, id: "cls-stale-first", title: "Toán kết quả cũ bị trễ" }],
      total: 1,
      page: 1,
      page_size: 12,
    });
    await waitFor(() => {
      expect(screen.getByText("Vật lý 12 kết quả mới")).toBeInTheDocument();
    });
    expect(screen.queryByText("Toán kết quả cũ bị trễ")).toBeNull();

    const detailLink = screen.getByRole("link", { name: "Xem chi tiết" });
    expect(detailLink).toHaveAttribute(
      "href",
      "/classes/cls-rv-2?returnTo=%2Fclasses%3Fsubject%3DV%25E1%25BA%25ADt%2Bl%25C3%25BD",
    );
    await user.click(detailLink);
    expect(window.sessionStorage.getItem("tb:class-board-scroll:classes")).not.toBeNull();
  });
});
