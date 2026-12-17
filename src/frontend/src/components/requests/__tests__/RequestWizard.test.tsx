import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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

let mockSearch = "";
const getPublicTutorDetailMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
  useSearchParams: () => new URLSearchParams(mockSearch),
  usePathname: () => "/requests/new",
}));

vi.mock("@/lib/tutors/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tutors/api")>("@/lib/tutors/api");
  return {
    ...actual,
    getPublicTutorDetail: (...args: unknown[]) => getPublicTutorDetailMock(...args),
  };
});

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
    mockSearch = "";
    authState.mode = "learner";
    authState.profile.active_role = "learner";
    authState.profile.id = "11111111-1234-4123-8123-111111111111";
    authState.user.id = "11111111-1234-4123-8123-111111111111";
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

  test("blur describes only the touched field and submit links all errors", async () => {
    const { container } = render(<TuitionRequestWizard />);
    const title = await waitFor(() => {
      const input = container.querySelector<HTMLInputElement>("#req-title");
      expect(input).toBeTruthy();
      return input!;
    });
    fireEvent.blur(title);
    expect(container.querySelectorAll('[aria-invalid="true"]')).toHaveLength(1);
    expect(title).toHaveAccessibleDescription(/5 đến 200/);
    fireEvent.change(title, { target: { value: "Học Toán lớp 7" } });
    fireEvent.blur(title);
    expect(title).not.toHaveAttribute("aria-describedby");
    fireEvent.submit(title.closest("form")!);
    const invalid = container.querySelectorAll('[aria-invalid="true"]');
    expect(invalid.length).toBeGreaterThan(1);
    invalid.forEach((input) => expect(input).toHaveAccessibleDescription(/.+/));
    expect(title).toHaveValue("Học Toán lớp 7");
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

  test("keeps privacy and per-session hints visible while typing", async () => {
    render(<TuitionRequestWizard />);
    const student = screen.getByLabelText(/Thông tin người học/i);
    await userEvent.setup().type(student, "Lớp 9");
    expect(student).toHaveAccessibleDescription(/Không ghi họ tên đầy đủ hoặc số điện thoại/);
    expect(screen.getByLabelText(/Học phí\/buổi/i)).toHaveAccessibleDescription("Nhập số tiền cho một buổi học.");
    expect(screen.getByRole("heading", { name: "Người học và yêu cầu gia sư" })).toBeVisible();
  });

  test.each([true, false])("focuses publication feedback, uncertain=%s", async (unknown) => {
    const { TuitionOutcomeUnknownError } = await import("@/lib/tuition/api");
    const user = userEvent.setup();
    publishTuitionRequestMock.mockRejectedValueOnce(unknown
      ? new TuitionOutcomeUnknownError("attempt", "Timeout")
      : new Error("Failed"));
    render(<TuitionRequestWizard />);
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Pending publication");
    await user.selectOptions(screen.getByLabelText(/Môn học chính/i), "Toán");
    await user.selectOptions(screen.getByLabelText(/Trình độ \/ Lớp/i), "grade_12");
    await user.selectOptions(screen.getByLabelText(/Hình thức học/i), "online");
    await user.type(screen.getByLabelText(/Học phí\/buổi/i), "250000");
    await user.type(screen.getByLabelText(/Thông tin người học/i), "Học sinh lớp 12");
    await user.type(screen.getByLabelText(/Yêu cầu gia sư/i), "Có kinh nghiệm ôn thi");
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    await user.click(screen.getByRole("checkbox", { name: "Thứ 3" }));
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    await user.click(screen.getByRole("button", { name: "Đăng lên bảng tin" }));
    const alert = await screen.findByRole("alert");
    await waitFor(() => expect(alert).toHaveFocus());
    if (unknown) {
      expect(screen.getByRole("button", { name: "Đăng lên bảng tin" })).toBeDisabled();
      const copy = screen.getByRole("button", { name: "Sao chép mã" });
      await user.click(copy);
      expect(await navigator.clipboard.readText()).toBe("attempt");
      expect(screen.getByText("Đã sao chép mã.")).toBeVisible();
      vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("Denied"));
      await user.click(copy);
      expect(screen.getByText(/Chọn mã để sao chép thủ công/)).toBeVisible();
      vi.restoreAllMocks();
      const retry = screen.getByRole("button", { name: "Kiểm tra trạng thái" });
      expect(retry).toBeEnabled();
      reconcileRequestMock.mockRejectedValueOnce(new Error("Offline")).mockRejectedValueOnce(new Error("Offline"));
      for (let i = 0; i < 2; i++) {
        await user.click(retry);
        await screen.findByText("Offline");
        expect(alert).toHaveTextContent("Lưu mã đối chiếu");
        expect(screen.getByRole("alert")).toBe(alert);
        await waitFor(() => expect(alert).toHaveFocus());
        expect(reconcileRequestMock).toHaveBeenLastCalledWith("attempt");
        expect(screen.getByRole("button", { name: "Đăng lên bảng tin" })).toBeDisabled();
      }
      expect(publishTuitionRequestMock).toHaveBeenCalledTimes(1);
    }
  });

  test("confirmed exit during publish ignores a late success instead of redirecting back", async () => {
    const user = userEvent.setup();
    let complete!: (value: { id: string }) => void;
    publishTuitionRequestMock.mockReturnValueOnce(new Promise((resolve) => { complete = resolve; }));
    render(<><a href="/tutors" onClick={(e) => { e.preventDefault(); pushMock("/tutors"); }}>Header destination</a><TuitionRequestWizard /></>);
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Pending publication");
    await user.selectOptions(screen.getByLabelText(/Môn học chính/i), "Toán");
    await user.selectOptions(screen.getByLabelText(/Trình độ \/ Lớp/i), "grade_12");
    await user.selectOptions(screen.getByLabelText(/Hình thức học/i), "online");
    await user.type(screen.getByLabelText(/Học phí\/buổi/i), "250000");
    await user.type(screen.getByLabelText(/Thông tin người học/i), "Học sinh lớp 12");
    await user.type(screen.getByLabelText(/Yêu cầu gia sư/i), "Có kinh nghiệm ôn thi");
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

  test("preserves 3-step in-memory draft across Next/Back, locks uniform session_minutes, enforces 2A clean fields/budget step=10000, renders Học phí/buổi + Thời lượng/buổi + disclaimer, resets on unmount and discards via Dialog", async () => {
    const user = userEvent.setup();
    const { container, unmount } = render(<TuitionRequestWizard />);

    // Single-<main> parity: RootLayout owns <main>, inner component must not render nested <main>
    expect(container.querySelectorAll("main").length).toBe(0);

    // 1A + 2A + FR-040: No intro subtitle, no Khu vực field, Thành phố * present defaulting to TP. Hồ Chí Minh, no '(công khai)' suffix, budget min=0 step=10000
    expect(
      screen.queryByText(/Thông tin rõ ràng giúp gia sư hiểu đúng nhu cầu học phí theo buổi/i),
    ).toBeNull();
    expect(screen.queryByLabelText(/Khu vực/i)).toBeNull();
    expect(screen.queryByText(/\(công khai/i)).toBeNull();
    const cityInput = screen.getByLabelText(/Thành phố/i) as HTMLInputElement;
    expect(cityInput).toHaveValue("TP. Hồ Chí Minh");
    const budgetInput = screen.getByLabelText(/Học phí\/buổi/i) as HTMLInputElement;
    expect(budgetInput.getAttribute("min")).toBe("0");
    expect(budgetInput.getAttribute("step")).toBe("10000");

    // Must not render trial availability / trial slot inputs
    expect(screen.queryByText(/Đặt học thử/i)).toBeNull();

    // Verify Thông tin người học & Yêu cầu gia sư are mandatory
    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Tìm gia sư Toán 12 luyện thi");
    await user.selectOptions(screen.getByLabelText(/Môn học chính/i), "Toán");
    await user.selectOptions(screen.getByLabelText(/Trình độ \/ Lớp/i), "grade_12");
    await user.type(budgetInput, "250000");
    await user.clear(screen.getByLabelText(/Thời lượng\/buổi \(phút\)/i));
    await user.type(screen.getByLabelText(/Thời lượng\/buổi \(phút\)/i), "90");
    await user.type(screen.getByLabelText(/Tên đường/i), "Nguyễn Văn Cừ");
    await user.type(screen.getByLabelText(/Quận \/ Huyện/i), "Quận 5");
    await user.type(screen.getByLabelText(/Địa chỉ học riêng tư/i), "số 9");
    await user.clear(cityInput);

    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(screen.getAllByText("Chọn hoặc nhập Thành phố cho lớp học tại nhà.").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Vui lòng nhập thông tin người học.").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Vui lòng nhập yêu cầu gia sư.").length).toBeGreaterThanOrEqual(1);

    await user.type(cityInput, "TP. Hồ Chí Minh");
    await user.type(screen.getByLabelText(/Thông tin người học/i), "Học sinh lớp 12 chăm học");
    await user.type(screen.getByLabelText(/Yêu cầu gia sư/i), "Kinh nghiệm luyện thi THPT");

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

    const pickTime = async (trigger: HTMLElement, hour: string, minute: string) => {
      await user.click(trigger);
      const dialog = screen.getByRole("dialog", { name: "Chọn giờ 24h" });
      await user.click(within(dialog).getByRole("button", { name: `Chọn giờ ${hour}` }));
      await user.click(within(dialog).getByRole("button", { name: `Chọn phút ${minute}` }));
      await user.click(within(dialog).getByRole("button", { name: "Xong" }));
    };

    const startThu = screen.getByLabelText("Bắt đầu · Thứ 5");
    const endThu = screen.getByLabelText(/Kết thúc · Thứ 5/i);
    await pickTime(startThu, "19", "00");
    expect(endThu).toHaveTextContent("20:30");

    // Verify simultaneous Học phí/buổi + Thời lượng/buổi + 4-week estimate disclaimer
    expect(screen.getAllByText(/250\.000 ₫\/buổi/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Ước tính 4 tuần \(không phải hóa đơn tháng thực tế\)/)).toBeInTheDocument();
    expect(screen.getByText(/2\.000\.000 ₫/)).toBeInTheDocument();

    // B4: Editing end time auto-calculates start time bidirectionally (20:15 - 90m -> 18:45)
    await pickTime(endThu, "20", "15");
    expect(startThu).toHaveTextContent("18:45");
    expect(endThu).toHaveTextContent("20:15");

    // B4: 15-minute picker options (00/15/30/45) and disabled midnight-overflow choices (hour 23 disabled for 90m start)
    await user.click(startThu);
    const pickerDialog = screen.getByRole("dialog", { name: "Chọn giờ 24h" });
    expect(within(pickerDialog).getByRole("button", { name: "Chọn phút 00" })).toBeInTheDocument();
    expect(within(pickerDialog).getByRole("button", { name: "Chọn phút 15" })).toBeInTheDocument();
    expect(within(pickerDialog).getByRole("button", { name: "Chọn phút 30" })).toBeInTheDocument();
    expect(within(pickerDialog).getByRole("button", { name: "Chọn phút 45" })).toBeInTheDocument();
    expect(within(pickerDialog).queryByRole("button", { name: "Chọn phút 05" })).toBeNull();
    expect(within(pickerDialog).getByRole("button", { name: "Chọn giờ 23" })).toBeDisabled();
    await user.click(within(pickerDialog).getByRole("button", { name: "Xong" }));

    // B4: Changing duration from 90 -> 120 preserves per-day anchors:
    // Tuesday anchored on start (18:30 -> 20:30); Thursday anchored on end (20:15 -> 18:15)
    const step2Dur = screen.getByLabelText(/Thời lượng\/buổi đồng nhất/i);
    await user.clear(step2Dur);
    await user.type(step2Dur, "120");
    expect(screen.getByLabelText(/Kết thúc · Thứ 3/i)).toHaveTextContent("20:30");
    expect(startThu).toHaveTextContent("18:15");
    expect(endThu).toHaveTextContent("20:15");

    // B4: Increasing duration to 400 overflows Tuesday (18:30 + 400 > 23:59), clears derived end, blocks Step 2 without 23:59 clamping
    await user.clear(step2Dur);
    await user.type(step2Dur, "400");
    expect(screen.getByLabelText(/Kết thúc · Thứ 3/i)).toHaveTextContent("Chưa chọn");
    expect(screen.getByRole("alert")).toHaveTextContent(/vượt quá 23:59/i);
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(screen.getByRole("heading", { name: "Lịch học chính thức" })).toBeInTheDocument();

    // Restore valid 90m duration -> recalculates cleanly -> advance to Step 3
    await user.clear(step2Dur);
    await user.type(step2Dur, "90");
    expect(screen.getByLabelText(/Kết thúc · Thứ 3/i)).toHaveTextContent("20:00");
    expect(startThu).toHaveTextContent("18:45");
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    expect(screen.getByRole("heading", { name: "Kiểm tra yêu cầu trước khi đăng" })).toBeInTheDocument();
    expect(screen.getByText("số 9, Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh")).toBeInTheDocument();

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
        recruitment_paused_at: "2026-12-09T10:00:00Z",
        recruitment_pause_reason: "selection_expired",
        closure_reason: "",
        closed_at: null,
        created_at: "2026-11-30T08:00:00Z",
        student_information: "",
        tutor_requirements: "",
        student_notes: "",
        schedule_slots: [{ day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" }],
        application_count: 1,
        preferred_tutor_profile_id: "tp-pref-1",
        preferred_tutor: {
          profile_id: "tp-pref-1",
          display_name: "Gia sư Minh Châu",
          avatar_url: "",
        },
      },
      {
        id: "req-2",
        user_id: "11111111-1234-4123-8123-111111111111",
        publication_key: "pub-2",
        is_direct_booking: true,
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
      {
        id: "req-open-blue",
        user_id: "11111111-1234-4123-8123-111111111111",
        publication_key: "pub-open",
        title: "Hóa 10 mở tuyển",
        subject: "Hóa học",
        additional_subjects: [],
        grade: "grade_10",
        learning_mode: "in_person",
        public_street: "đường bình hưng hòa",
        district: "Quận 10",
        public_area: "",
        full_address: "số 9",
        schedule_type: "fixed",
        sessions_per_week: 2,
        session_minutes: 90,
        budget: 220000,
        price_unit: "session",
        four_week_estimate_vnd: 1760000,
        status: "available",
        closure_reason: "",
        closed_at: null,
        created_at: "2026-12-12T08:00:00Z",
        student_information: "Học sinh lớp 10",
        tutor_requirements: "Tận tâm",
        student_notes: "",
        schedule_slots: [{ day_of_week: "monday", start_time: "18:30", end_time: "20:00" }],
        application_count: 0,
      },
    ];
    fetchMyTuitionRequestsMock.mockResolvedValueOnce(sampleItems);
    mockSearch = "published=99999999-aaaa-4bbb-8ccc-111111111111";

    const user = userEvent.setup();
    const { container } = render(<MyRequestsList />);
    expect(container.querySelectorAll("main").length).toBe(0);

    await waitFor(() => {
      expect(screen.getByText("Toán 12 mới (available)")).toBeInTheDocument();
    });

    expect(screen.getAllByText(/Gia sư chỉ xem được địa chỉ khi đã mở khóa liên hệ/).length).toBeGreaterThan(0);
    // 3A + AV-PA5-001/002: Clean banner without UUID, zero Mã yêu cầu on cards, translated pause reason, non-wrapping badges
    expect(screen.getByRole("status")).toHaveTextContent("Yêu cầu học của bạn đã được ghi nhận.");
    expect(screen.queryByText(/99999999-aaaa/i)).toBeNull();
    expect(screen.queryByText(/Mã yêu cầu:/i)).toBeNull();
    expect(screen.getByRole("link", { name: "Xem chi tiết đăng ký" })).toHaveAttribute("href", "/classes/req-2");
    const publicRequest = screen.getByText("Toán 12 mới (available)").closest("article")!;
    expect(within(publicRequest).getByRole("link", { name: "Xem tin công khai" })).toHaveAttribute("href", "/classes/req-1");
    expect(screen.queryByText(/\bselection_expired\b/)).toBeNull();
    expect(
      screen.getByText(/Ứng viên được chọn trước đó đã quá hạn 24 giờ mở thanh toán/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Số 10 riêng tư, Nguyễn Văn Cừ, Quận 5, TP\.HCM/)).toBeInTheDocument();
    expect(
      screen.getByText(/số 9, đường bình hưng hòa, Quận 10, TP\. Hồ Chí Minh/),
    ).toBeInTheDocument();
    const lylCard = screen.getByText("Lý 11 (assigned)").closest("article")!;
    expect(within(lylCard).getByText("Đã giao lớp").className).toContain("bg-[var(--success-bg)]");
    expect(within(lylCard).getByText("Đã giao lớp").className).toContain("shrink-0");
    expect(within(lylCard).getByText("Đã giao lớp").className).toContain("whitespace-nowrap");

    // Verify unpaused 'Đang tuyển' request uses blue info badge distinct from green 'Đã giao lớp'
    const openReqCard = screen.getByText("Hóa 10 mở tuyển").closest("article")!;
    const openBadge = within(openReqCard).getByText("Đang tuyển");
    expect(openBadge.className).toContain("bg-[var(--info-bg)]");
    expect(openBadge.className).toContain("text-[var(--info)]");

    // B6: Exactly 4 filter tabs (no 'Đang học thử'), legacy 'in_trial' shown under 'Tất cả' with neutral/warning label
    const filterGroup = screen.getByRole("group", { name: "Lọc theo trạng thái" });
    expect(within(filterGroup).getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Tất cả",
      "Đang tuyển",
      "Đã giao lớp",
      "Đã đóng",
    ]);
    expect(screen.queryByRole("button", { name: "Đang học thử" })).toBeNull();
    expect(screen.getByText("Văn 9 cũ (in_trial)")).toBeInTheDocument();
    expect(screen.getByText("Chờ cập nhật trạng thái")).toBeInTheDocument();
    expect(screen.getByText(/250\.000 ₫\/buổi/)).toBeInTheDocument();
    expect(screen.getByText(/190\.000 ₫\/giờ/)).toBeInTheDocument();

    // B7: Nominated tutor link renders on request card with /requests returnTo round-trip
    expect(screen.getByRole("link", { name: "Gia sư Minh Châu" })).toHaveAttribute(
      "href",
      "/tutors/tp-pref-1?returnTo=%2Frequests",
    );

    // Open close modal -> mandatory closure reason check
    await user.click(within(openReqCard).getByRole("button", { name: "Đóng yêu cầu" }));
    await user.click(screen.getByRole("button", { name: "Xác nhận đóng" }));
    expect(screen.getByText("Vui lòng nhập lý do đóng yêu cầu học.")).toBeInTheDocument();
    expect(closeTuitionRequestMock).not.toHaveBeenCalled();
  });

  test("B7 + 1A: TuitionRequestWizard dynamically titles direct registration without yellow card, prefills untouched fields, guards self/unavailable, and submits preferred_tutor_profile_id with public_area empty", async () => {
    const validTutor = {
      profile_id: "prof-b7-1",
      account_id: "tutor-account-other",
      display_name: "Gia sư Hoàng Nam",
      avatar_url: "",
      approved_applicant_group: "student" as const,
      approved_gender: "male" as const,
      approved_institution: "ĐH Bách khoa TP.HCM",
      approved_academic_details: "Sinh viên năm 4",
      teaching_formats: ["online"] as Array<"online" | "in_person">,
      teaching_areas: [],
      approved_subjects: ["Vật lý"],
      approved_grade_levels: ["grade_11"] as Array<"grade_11">,
      approved_bio: "Tận tâm",
      approved_teaching_methods: "Trực quan",
      approved_strengths: "",
      approved_has_experience: false,
      approved_experience_workplace: "",
      approved_experience_period: "",
      approved_experience_summary: "",
    };

    // 1. Valid preferred tutor updates <h1> dynamically, omits yellow banner/Bỏ đề xuất, prefills subject/grade/online, shows Step 3 tutor row, submits ID cleanly
    mockSearch = "preferredTutorProfileId=prof-b7-1";
    getPublicTutorDetailMock.mockResolvedValueOnce(validTutor);
    publishTuitionRequestMock.mockResolvedValueOnce({ id: "req-new-b7" });

    const user = userEvent.setup();
    const { unmount } = render(<TuitionRequestWizard />);

    expect(
      await screen.findByRole("heading", { name: "Đăng ký học với gia sư Gia sư Hoàng Nam" }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("preferred-tutor-summary-card")).toBeNull();
    expect(screen.queryByRole("button", { name: "Bỏ đề xuất" })).toBeNull();
    expect(screen.getByLabelText(/Môn học chính/i)).toHaveValue("Vật lý");
    expect(screen.getByLabelText(/Trình độ \/ Lớp/i)).toHaveValue("grade_11");
    expect(screen.getByLabelText(/Hình thức học/i)).toHaveValue("online");

    await user.type(screen.getByLabelText(/Tiêu đề yêu cầu học/i), "Tìm gia sư Lý 11 online");
    await user.type(screen.getByLabelText(/Học phí\/buổi/i), "260000");
    await user.type(screen.getByLabelText(/Thông tin người học/i), "Học sinh lớp 11");
    await user.type(screen.getByLabelText(/Yêu cầu gia sư/i), "Vững cơ học");
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));
    await user.click(screen.getByRole("checkbox", { name: "Thứ 4" }));
    await user.click(screen.getByRole("button", { name: "Tiếp tục" }));

    expect(screen.getByText("Gia sư đăng ký trực tiếp")).toBeInTheDocument();
    expect(screen.getByText(/chỉ gửi đến gia sư đã chọn/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Đăng lên bảng tin" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Gửi đăng ký trực tiếp" }));

    await waitFor(() => {
      expect(publishTuitionRequestMock).toHaveBeenCalledTimes(1);
    });
    const payload = publishTuitionRequestMock.mock.calls[0][0];
    expect(payload.preferred_tutor_profile_id).toBe("prof-b7-1");
    expect(payload.public_area).toBe("");
    // Ensure local anchor state never leaks into API schedule_slots payload
    expect(Object.keys(payload.schedule_slots[0]).sort()).toEqual(["day_of_week", "end_time", "start_time"]);
    unmount();

    // 2. Self-nomination shows clear warning and keeps default title
    mockSearch = "preferredTutorProfileId=prof-self";
    getPublicTutorDetailMock.mockResolvedValueOnce({
      ...validTutor,
      profile_id: "prof-self",
      account_id: authState.profile.id,
    });
    const selfRender = render(<TuitionRequestWizard />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/không thể đề xuất hồ sơ gia sư của chính mình/i);
    expect(screen.getByRole("heading", { name: "Đăng yêu cầu học" })).toBeInTheDocument();
    selfRender.unmount();

    // 3. Unavailable/404 tutor shows warning and lets learner continue as normal request
    mockSearch = "preferredTutorProfileId=prof-404";
    getPublicTutorDetailMock.mockRejectedValueOnce(new Error("Not found"));
    const missingRender = render(<TuitionRequestWizard />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/không khả dụng hoặc không còn công khai/i);
    missingRender.unmount();
  });

  test("main subject is select-only (including IELTS) while additional subjects remain free-text input", async () => {
    const user = userEvent.setup();
    render(<TuitionRequestWizard />);

    const mainSubject = screen.getByLabelText(/Môn học chính/i);
    expect(mainSubject.tagName).toBe("SELECT");
    expect(within(mainSubject).getByRole("option", { name: "Chọn môn học chính" })).toBeInTheDocument();
    expect(within(mainSubject).getByRole("option", { name: "Toán" })).toBeInTheDocument();
    expect(within(mainSubject).getByRole("option", { name: "IELTS" })).toBeInTheDocument();

    await user.selectOptions(mainSubject, "IELTS");
    expect(mainSubject).toHaveValue("IELTS");

    const additionalSubjects = screen.getByLabelText(/Môn học bổ sung/i);
    expect(additionalSubjects.tagName).toBe("INPUT");
    expect(additionalSubjects).toHaveAttribute("type", "text");
    await user.type(additionalSubjects, "Tiếng Anh giao tiếp, Luyện đề");
    expect(additionalSubjects).toHaveValue("Tiếng Anh giao tiếp, Luyện đề");
  });
});
