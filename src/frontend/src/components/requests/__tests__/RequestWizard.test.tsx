import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const pushMock = vi.fn();
const refreshMock = vi.fn();
const switchModeMock = vi.fn();
const traversalMock = vi.fn(() => ({ finished: Promise.resolve() }));
const historyGoMock = vi.fn();
let navigationMock: EventTarget;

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
    authState.profile.id = "11111111-1234-4123-8123-111111111111";
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/requests/new");
    navigationMock = Object.assign(new EventTarget(), {
      currentEntry: { key: "wizard", index: 1, url: window.location.href },
      entries: () => [{ key: "before", index: 0 }, { key: "wizard", index: 1 }, { key: "after", index: 2 }],
      traverseTo: traversalMock,
    });
    Object.defineProperty(window, "navigation", { configurable: true, value: navigationMock });
    vi.spyOn(window.history, "go").mockImplementation(historyGoMock);
  });

  test.each(["/tutors", "/", "/account/settings", "/classes", "/requests"])(
    "dirty external-to-wizard link %s waits for confirmation and cancel preserves URL/input",
    async (href) => {
      const user = userEvent.setup();
      render(<><a href={href} onClick={(e) => { e.preventDefault(); pushMock(href); }}>Header destination</a><TuitionRequestWizard /></>);
      const field = screen.getByLabelText(/Tiêu đề yêu cầu học/i);
      await user.type(field, "Giữ nguyên nháp này");
      const url = window.location.href;
      await user.click(screen.getByRole("link", { name: "Header destination" }));
      expect(screen.getByRole("heading", { name: "Bỏ thay đổi đang nhập?" })).toBeInTheDocument();
      expect(pushMock).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Tiếp tục chỉnh sửa" }));
      expect(window.location.href).toBe(url);
      expect(field).toHaveValue("Giữ nguyên nháp này");
      await user.click(screen.getByRole("link", { name: "Header destination" }));
      await user.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
      expect(pushMock).toHaveBeenCalledExactlyOnceWith(href);
    },
  );

  test("pristine exits and modified/new-tab/hash links do not show a discard dialog", async () => {
    const user = userEvent.setup();
    render(<><a href="/tutors" onClick={(e) => { e.preventDefault(); pushMock("/tutors"); }}>Pristine exit</a><a href="/classes" target="_blank">New tab</a><a href="#details">Same-page anchor</a><TuitionRequestWizard /></>);
    await user.click(screen.getByText("Pristine exit"));
    expect(pushMock).toHaveBeenCalledExactlyOnceWith("/tutors");
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Changed");
    fireEvent.click(screen.getByText("New tab"), { ctrlKey: true });
    fireEvent.click(screen.getByText("Same-page anchor"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("browser traversal is canceled before URL change; cancel keeps draft and confirm traverses once", async () => {
    const user = userEvent.setup();
    render(<TuitionRequestWizard />);
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "History draft");
    const event = Object.assign(new Event("navigate", { cancelable: true }), {
      navigationType: "traverse",
      destination: { key: "before", index: 0, sameDocument: true, url: new URL("/tutors", location.href).href },
    });
    act(() => { navigationMock.dispatchEvent(event); });
    expect(event.defaultPrevented).toBe(true);
    await user.click(screen.getByRole("button", { name: "Tiếp tục chỉnh sửa" }));
    expect(screen.getByLabelText(/Tiêu đề yêu cầu học/i)).toHaveValue("History draft");
    expect(traversalMock).not.toHaveBeenCalled();
    act(() => { navigationMock.dispatchEvent(event); });
    await user.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    expect(traversalMock).toHaveBeenCalledExactlyOnceWith("before");
  });

  test("Escape preserves draft/focus and account replacement revokes a pending leave", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TuitionRequestWizard />);
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Private draft");
    const cancel = screen.getByRole("button", { name: "Hủy" });
    await user.click(cancel);
    fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
    await waitFor(() => expect(cancel).toHaveFocus());
    expect(screen.getByLabelText(/Tiêu đề yêu cầu học/i)).toHaveValue("Private draft");
    await user.click(cancel);
    authState.profile.id = "replacement-account";
    rerender(<TuitionRequestWizard />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByLabelText(/Tiêu đề yêu cầu học/i)).toHaveValue("");
    expect(pushMock).not.toHaveBeenCalled();
  });

  test("unsupported history capability degrades gracefully with status notice while keeping form editable and protecting internal exits", async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, "navigation", { configurable: true, value: undefined });
    render(<TuitionRequestWizard />);
    expect(screen.getByRole("status")).toHaveTextContent(/chưa hỗ trợ chặn nút Quay lại\/Tiến tới/i);
    const titleInput = screen.getByLabelText(/Tiêu đề yêu cầu học/i);
    await user.type(titleInput, "Nháp trên Firefox hoặc Safari");
    await user.click(screen.getByRole("button", { name: "Hủy" }));
    expect(screen.getByRole("heading", { name: "Bỏ thay đổi đang nhập?" })).toBeInTheDocument();
  });

  test("loss of Learner mode clears draft and pending dialog without blocking authorization", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TuitionRequestWizard />);
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Learner-only draft");
    await user.click(screen.getByRole("button", { name: "Hủy" }));
    authState.mode = "tutor";
    rerender(<TuitionRequestWizard />);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByLabelText(/Tiêu đề yêu cầu học/i)).toBeNull();
    authState.mode = "learner";
    rerender(<TuitionRequestWizard />);
    expect(screen.getByLabelText(/Tiêu đề yêu cầu học/i)).toHaveValue("");
    expect(pushMock).not.toHaveBeenCalled();
  });

  test("failed noncancelable restoration neither discards the draft nor authorizes navigation", async () => {
    const user = userEvent.setup();
    render(<TuitionRequestWizard />);
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Keep on recovery failure");
    const event = Object.assign(new Event("navigate"), {
      navigationType: "traverse",
      destination: { key: "before", index: 0, sameDocument: true, url: new URL("/tutors", location.href).href },
    });
    historyGoMock.mockImplementationOnce(() => { throw new Error("entry unavailable"); });
    act(() => {
      navigationMock.dispatchEvent(event);
      Object.assign(navigationMock, { currentEntry: { key: "before", index: 0 } });
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Chưa khôi phục được trang đang nhập"));
    await user.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Tiêu đề yêu cầu học/i)).toHaveValue("Keep on recovery failure");
    expect(historyGoMock).toHaveBeenCalledTimes(1);
  });

  test("confirmed exit during publish ignores a late success instead of redirecting back", async () => {
    const user = userEvent.setup();
    let complete!: (value: { id: string }) => void;
    publishTuitionRequestMock.mockReturnValueOnce(new Promise((resolve) => { complete = resolve; }));
    render(<><a href="/tutors" onClick={(e) => { e.preventDefault(); pushMock("/tutors"); }}>Header destination</a><TuitionRequestWizard /></>);
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Pending publication");
    await user.type(screen.getByLabelText(/Môn học chính/i), "Toán");
    await user.selectOptions(screen.getByLabelText(/Trình độ \/ Lớp/i), "grade_12");
    await user.selectOptions(screen.getByLabelText(/Hình thức học/i), "online");
    await user.type(screen.getByLabelText(/Học phí\/buổi/i), "250000");
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    await user.click(screen.getByRole("checkbox", { name: "Thứ 3" }));
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    await user.click(screen.getByRole("button", { name: "Đăng lên bảng tin" }));
    await user.click(screen.getByRole("link", { name: "Header destination" }));
    await user.click(screen.getByRole("button", { name: "Bỏ thay đổi" }));
    await act(async () => { complete({ id: "late-success" }); });
    expect(pushMock).toHaveBeenCalledExactlyOnceWith("/tutors");
    expect(publishTuitionRequestMock).toHaveBeenCalledTimes(1);
  });

  test("preserves 3-step in-memory draft across Next/Back, supports independent per-lesson fixed durations (60, 90), renders Học phí/buổi + Thời lượng + disclaimer, resets on unmount and discards via Dialog", async () => {
    const user = userEvent.setup();
    const { container, unmount } = render(<TuitionRequestWizard />);

    // Single-<main> parity: RootLayout owns <main>, inner component must not render nested <main>
    expect(container.querySelectorAll("main").length).toBe(0);

    // Must not render trial availability / trial slot inputs
    expect(screen.queryByText(/Đặt học thử/i)).toBeNull();

    // Fill Step 1 (no forced common session_minutes field)
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Tìm gia sư Toán 12 luyện thi");
    await user.type(screen.getByLabelText(/Môn học chính/i), "Toán");
    await user.selectOptions(screen.getByLabelText(/Trình độ \/ Lớp/i), "grade_12");
    await user.type(screen.getByLabelText(/Học phí\/buổi/i), "250000");
    await user.type(screen.getByLabelText(/Tên đường \(công khai\)/i), "Nguyễn Văn Cừ");
    await user.type(screen.getByLabelText(/Quận \/ Huyện \(công khai\)/i), "Quận 5");
    await user.type(screen.getByLabelText(/Địa chỉ học riêng tư/i), "123/4 Nguyễn Văn Cừ bí mật");

    // Draft remains purely in React memory (no storage leaks)
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));

    // Step 2: check 2 days with independent durations (60m + 90m)
    expect(screen.getByRole("heading", { name: "Lịch học chính thức" })).toBeInTheDocument();
    const tuesdayCheckbox = screen.getByRole("checkbox", { name: "Thứ 3" });
    const thursdayCheckbox = screen.getByRole("checkbox", { name: "Thứ 5" });
    await user.click(tuesdayCheckbox);
    await user.click(thursdayCheckbox);

    // Set Tuesday 18:30–19:30 (60m) and Thursday 19:00–20:30 (90m) independently
    const endTue = screen.getByLabelText(/Kết thúc · Thứ 3/i) as HTMLInputElement;
    await user.clear(endTue);
    await user.type(endTue, "19:30");

    const startThu = screen.getByLabelText("Bắt đầu · Thứ 5") as HTMLInputElement;
    const endThu = screen.getByLabelText(/Kết thúc · Thứ 5/i) as HTMLInputElement;
    await user.clear(startThu);
    await user.type(startThu, "19:00");
    await user.clear(endThu);
    await user.type(endThu, "20:30");

    // Verify simultaneous Học phí/buổi + per-lesson "60, 90 phút" + 4-week count-based estimate disclaimer
    expect(screen.getAllByText(/250\.000 ₫\/buổi/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/60, 90 phút/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Ước tính 4 tuần \(không phải hóa đơn tháng thực tế\)/)).toBeInTheDocument();
    expect(screen.getByText(/2\.000\.000 ₫/)).toBeInTheDocument();

    // Advance to Step 3 cleanly with variable 60/90 fixed durations
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(screen.getByRole("heading", { name: "Kiểm tra yêu cầu trước khi đăng" })).toBeInTheDocument();
    expect(screen.getAllByText(/60, 90 phút/).length).toBeGreaterThanOrEqual(1);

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

  test("flexible Step 2 rejects 90+90 into separated 120+60 and accepts exact subset packing 90,75,45,30,30,30 into 150+150", async () => {
    const user = userEvent.setup();
    render(<TuitionRequestWizard />);

    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Tìm gia sư Lý 10 linh hoạt");
    await user.type(screen.getByLabelText(/Môn học chính/i), "Vật lý");
    await user.selectOptions(screen.getByLabelText(/Trình độ \/ Lớp/i), "grade_10");
    await user.selectOptions(screen.getByLabelText(/Hình thức học/i), "online");
    await user.type(screen.getByLabelText(/Học phí\/buổi/i), "200000");
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));

    await user.click(screen.getByRole("button", { name: "Giờ rảnh linh hoạt" }));
    // Enter 2 lessons: 90 and 90; windows Monday 18:00-20:00 (120m) + Wednesday 18:00-19:00 (60m)
    await user.type(screen.getByLabelText("Buổi 1 (phút)"), "90");
    await user.type(screen.getByLabelText("Buổi 2 (phút)"), "90");
    await user.click(screen.getByRole("checkbox", { name: "Thứ 2" }));
    await user.click(screen.getByRole("checkbox", { name: "Thứ 4" }));
    const monEnd = document.getElementById("flex-end-monday") as HTMLInputElement;
    const wedEnd = document.getElementById("flex-end-wednesday") as HTMLInputElement;
    await user.clear(monEnd);
    await user.type(monEnd, "20:00");
    await user.clear(wedEnd);
    await user.type(wedEnd, "19:00");

    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(screen.getAllByText(/không thể xếp đủ toàn bộ các buổi học/i).length).toBeGreaterThanOrEqual(1);

    // Switch to 6 lessons [90,75,45,30,30,30] into 150+150 (18:00-20:30 each) -> succeeds!
    const sessionsInput = screen.getByLabelText(/Số buổi học mỗi tuần/i);
    await user.clear(sessionsInput);
    await user.type(sessionsInput, "6");
    const targets = ["90", "75", "45", "30", "30", "30"];
    for (let i = 0; i < targets.length; i++) {
      const inp = screen.getByLabelText(`Buổi ${i + 1} (phút)`);
      await user.clear(inp);
      await user.type(inp, targets[i]);
    }
    await user.clear(monEnd);
    await user.type(monEnd, "20:30");
    await user.clear(wedEnd);
    await user.type(wedEnd, "20:30");

    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(screen.getByRole("heading", { name: "Kiểm tra yêu cầu trước khi đăng" })).toBeInTheDocument();
    expect(screen.getAllByText(/90, 75, 45, 30, 30, 30 phút/).length).toBeGreaterThanOrEqual(1);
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
