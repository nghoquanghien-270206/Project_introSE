import React from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";

const routerPush = vi.fn();
const routerRefresh = vi.fn();
const switchModeMock = vi.fn();
const signOutMock = vi.fn();
const getVerificationStatusMock = vi.fn();
const fetchMyNotificationsMock = vi.fn();
const markNotificationReadMock = vi.fn();
const markAllNotificationsReadMock = vi.fn();

let currentPathname = "/";
let currentSearch = "";

const authState: {
  user: { id: string; email?: string } | null;
  profile: {
    id: string;
    display_name: string;
    avatar_url: string;
    is_tutor: boolean;
    is_admin: boolean;
    active_role: "learner" | "tutor";
  } | null;
  mode: "learner" | "tutor";
  isTutor: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  switchMode: typeof switchModeMock;
  signOut: typeof signOutMock;
} = {
  user: null,
  profile: null,
  mode: "learner",
  isTutor: false,
  isAdmin: false,
  isLoading: false,
  switchMode: switchModeMock,
  signOut: signOutMock,
};

vi.mock("next/navigation", () => ({
  usePathname: () => currentPathname,
  useRouter: () => ({ push: routerPush, refresh: routerRefresh }),
  useSearchParams: () => new URLSearchParams(currentSearch),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } },
}));

vi.mock("@/lib/tutors/api", () => ({
  getVerificationStatus: (...args: unknown[]) => getVerificationStatusMock(...args),
}));

vi.mock("@/lib/notifications/api", () => ({
  fetchMyNotifications: (...args: unknown[]) => fetchMyNotificationsMock(...args),
  markNotificationRead: (...args: unknown[]) => markNotificationReadMock(...args),
  markAllNotificationsRead: (...args: unknown[]) => markAllNotificationsReadMock(...args),
}));

import { Header } from "../Header";

describe("B2: Header role navigation, manual mode switch -> /, and preserved NotificationBell & Tutor checks", () => {
  const origClientWidthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  const origInnerWidth = window.innerWidth;

  beforeAll(() => {
    if (typeof window.ResizeObserver === "undefined") {
      window.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
    if (!("fonts" in document)) {
      Object.defineProperty(document, "fonts", {
        value: { ready: Promise.resolve() },
        configurable: true,
      });
    }
  });

  afterEach(() => {
    if (origClientWidthDesc) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", origClientWidthDesc);
    } else {
      Reflect.deleteProperty(HTMLElement.prototype, "clientWidth");
    }
    window.innerWidth = origInnerWidth;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    window.innerWidth = 1280;
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 1280,
    });
    currentPathname = "/";
    currentSearch = "";
    authState.user = null;
    authState.profile = null;
    authState.mode = "learner";
    authState.isTutor = false;
    authState.isAdmin = false;
    authState.isLoading = false;
    switchModeMock.mockResolvedValue({ success: true });
    signOutMock.mockResolvedValue(undefined);
    getVerificationStatusMock.mockResolvedValue({});
    fetchMyNotificationsMock.mockResolvedValue({ unread_count: 0, items: [] });
    markNotificationReadMock.mockResolvedValue({ updated_count: 1, unread_count: 0 });
    markAllNotificationsReadMock.mockResolvedValue({ updated_count: 0, unread_count: 0 });
  });

  test("renders consolidated role navigation across Guest, Learner, Tutor, and Admin with /messages active for Learner/Tutor and hidden for Guest/Admin", () => {
    // 1. Guest
    const { rerender } = render(<Header />);
    const navGuest = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(within(navGuest).getAllByRole("link").map((el) => [el.textContent, el.getAttribute("href")])).toEqual([
      ["Trang chủ", "/"],
      ["Tìm gia sư", "/tutors"],
      ["Bảng tin lớp", "/classes"],
    ]);
    expect(screen.queryByRole("link", { name: /Tin nhắn/i })).toBeNull();

    // 2. Learner (5 items — Tin nhắn moved to bottom-right FloatingChatDock)
    authState.user = { id: "learner-1", email: "learner@test.local" };
    authState.profile = {
      id: "learner-1",
      display_name: "Người học An",
      avatar_url: "",
      is_tutor: false,
      is_admin: false,
      active_role: "learner",
    };
    authState.mode = "learner";
    rerender(<Header />);
    const navLearner = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(within(navLearner).getAllByRole("link").map((el) => [el.textContent, el.getAttribute("href")])).toEqual([
      ["Trang chủ", "/"],
      ["Tìm gia sư", "/tutors"],
      ["Bảng tin lớp", "/classes"],
      ["Yêu cầu học của tôi", "/requests"],
      ["Lịch học", "/bookings"],
    ]);
    expect(screen.queryByRole("link", { name: /Tin nhắn/i })).toBeNull();

    // 3. Tutor (5 items — includes Bảng tin lớp, Tin nhắn moved to bottom-right FloatingChatDock)
    authState.isTutor = true;
    authState.mode = "tutor";
    authState.profile.is_tutor = true;
    authState.profile.active_role = "tutor";
    rerender(<Header />);
    const navTutor = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(within(navTutor).getAllByRole("link").map((el) => [el.textContent, el.getAttribute("href")])).toEqual([
      ["Trang chủ", "/"],
      ["Bảng tin lớp", "/classes"],
      ["Ứng tuyển của tôi", "/applications"],
      ["Lịch dạy", "/tutors/schedule"],
      ["Giao dịch", "/transactions"],
    ]);
    expect(within(navTutor).getByRole("link", { name: "Trang chủ" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: /Tin nhắn/i })).toBeNull();

    // 4. Admin (/messages strictly hidden per NFR-11)
    authState.isAdmin = true;
    authState.profile.is_admin = true;
    rerender(<Header />);
    const navAdmin = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(within(navAdmin).getAllByRole("link").map((el) => [el.textContent, el.getAttribute("href")])).toEqual([
      ["Xác minh gia sư", "/admin?view=verification"],
      ["Chọn gia sư cho lớp", "/admin?view=selections"],
      ["Giao dịch", "/admin?view=transactions"],
      ["Tranh chấp và hoàn phí", "/admin?view=disputes"],
    ]);
    expect(screen.getByRole("link", { name: /TutorBridge/i })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: /Tin nhắn/i })).toBeNull();
  });

  test.each([
    ["learner" as const, "tutor" as const, "/requests", "Gia sư"],
    ["learner" as const, "tutor" as const, "/bookings", "Gia sư"],
    ["tutor" as const, "learner" as const, "/applications", "Người học"],
    ["tutor" as const, "learner" as const, "/classes/cls-1", "Người học"],
  ])(
    "manual mode switch from %s to %s on %s always lands on /",
    async (startMode, targetMode, path, buttonLabel) => {
      currentPathname = path;
      authState.user = { id: "u-1", email: "u@test.local" };
      authState.profile = {
        id: "u-1",
        display_name: "Người dùng",
        avatar_url: "",
        is_tutor: true,
        is_admin: false,
        active_role: startMode,
      };
      authState.mode = startMode;
      authState.isTutor = true;

      const user = userEvent.setup();
      render(<Header />);

      await user.click(screen.getByRole("button", { name: buttonLabel }));
      await waitFor(() => {
        expect(switchModeMock).toHaveBeenCalledWith(targetMode);
        expect(routerPush).toHaveBeenCalledWith("/");
      });
    },
  );

  test("locks duplicate manual clicks, stays in place on error or suspended restriction, and ignores stale response after account switch", async () => {
    currentPathname = "/requests";
    authState.user = { id: "user-a", email: "a@test.local" };
    authState.profile = {
      id: "user-a",
      display_name: "User A",
      avatar_url: "",
      is_tutor: false,
      is_admin: false,
      active_role: "learner",
    };
    authState.mode = "learner";
    authState.isTutor = false;

    let resolveSwitch!: (value: { success: boolean; restricted?: boolean; error?: string }) => void;
    switchModeMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSwitch = resolve;
        }),
    );

    const user = userEvent.setup();
    const { rerender } = render(<Header />);

    const tutorBtn = screen.getByRole("button", { name: "Gia sư" });
    await user.click(tutorBtn);
    // Duplicate click while busy is ignored
    expect(tutorBtn).toBeDisabled();
    await user.click(tutorBtn);
    expect(switchModeMock).toHaveBeenCalledTimes(1);

    // Switch account A -> B before A's request resolves -> stale response must NOT navigate!
    authState.user = { id: "user-b", email: "b@test.local" };
    authState.profile = {
      id: "user-b",
      display_name: "User B",
      avatar_url: "",
      is_tutor: false,
      is_admin: false,
      active_role: "learner",
    };
    rerender(<Header />);

    await act(async () => {
      resolveSwitch({ success: true });
      await Promise.resolve();
    });
    expect(routerPush).not.toHaveBeenCalled();

    // Suspended tutor restriction opens dialog with suspension reason and stays on current route
    switchModeMock.mockResolvedValueOnce({ success: false, restricted: true });
    getVerificationStatusMock.mockResolvedValueOnce({
      tutor_profile: { verification_status: "suspended", suspended_reason: "Vi phạm quy chế lớp" },
    });
    await user.click(screen.getByRole("button", { name: "Gia sư" }));
    expect(await screen.findByText("Hồ sơ gia sư đang tạm ngưng")).toBeInTheDocument();
    expect(await screen.findByText(/Vi phạm quy chế lớp/)).toBeInTheDocument();
    expect(routerPush).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Quay lại" }));

    // Network/API error displays Vietnamese alert and stays in place
    switchModeMock.mockResolvedValueOnce({ success: false, error: "Máy chủ tạm bận." });
    await user.click(screen.getByRole("button", { name: "Gia sư" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Máy chủ tạm bận.");
    expect(routerPush).not.toHaveBeenCalled();
  });

  test("NotificationBell cross-mode preferred_tutor_invite routes directly to /classes/{id} instead of /", async () => {
    authState.user = { id: "tutor-b7", email: "tutor@test.local" };
    authState.profile = {
      id: "tutor-b7",
      display_name: "Gia sư Minh",
      avatar_url: "",
      is_tutor: true,
      is_admin: false,
      active_role: "learner",
    };
    authState.mode = "learner";
    authState.isTutor = true;
    fetchMyNotificationsMock.mockResolvedValue({
      unread_count: 1,
      items: [
        {
          id: "notif-invite-1",
          target_area: "tutor",
          source_event_type: "preferred_tutor_invite",
          source_event_id: "cls-b7",
          template_key: "preferred_tutor_invite",
          title: "Người học đề xuất mời bạn ứng tuyển lớp mới",
          body: "Một người học vừa đăng yêu cầu học mới và đề xuất mời bạn ứng tuyển.",
          action_href: "/classes/cls-b7",
          read_at: null,
          created_at: new Date().toISOString(),
        },
      ],
    });

    const user = userEvent.setup();
    render(<Header />);

    const bellBtn = await screen.findByRole("button", { name: "Thông báo (1 chưa đọc)" });
    await user.click(bellBtn);
    await user.click(await screen.findByRole("button", { name: /Người học đề xuất mời bạn ứng tuyển lớp mới/i }));

    await waitFor(() => {
      expect(switchModeMock).toHaveBeenCalledWith("tutor");
      expect(routerPush).toHaveBeenCalledWith("/classes/cls-b7");
    });
    expect(routerPush).not.toHaveBeenCalledWith("/");
  });

  test("R4: Account dropdown hides 'Hồ sơ gia sư' in Learner Mode and shows it only in Tutor Mode", async () => {
    authState.user = { id: "dual-user", email: "dual@test.local" };
    authState.profile = {
      id: "dual-user",
      display_name: "Người dùng Kép",
      avatar_url: "",
      is_tutor: true,
      is_admin: false,
      active_role: "learner",
    };
    authState.mode = "learner";
    authState.isTutor = true;

    const user = userEvent.setup();
    const { rerender } = render(<Header />);

    await user.click(screen.getByRole("button", { name: /Tài khoản/i }));
    const learnerMenu = document.getElementById("account-menu") as HTMLElement;
    expect(learnerMenu).not.toBeNull();
    expect(within(learnerMenu).getByRole("link", { name: "Thông tin tài khoản" })).toBeInTheDocument();
    expect(within(learnerMenu).getByRole("link", { name: "Trạng thái xác minh" })).toBeInTheDocument();
    expect(within(learnerMenu).queryByRole("link", { name: "Hồ sơ gia sư" })).toBeNull();

    // Switch to Tutor Mode -> "Hồ sơ gia sư" appears
    authState.mode = "tutor";
    authState.profile.active_role = "tutor";
    rerender(<Header />);
    const tutorMenu = document.getElementById("account-menu") as HTMLElement;
    expect(within(tutorMenu).getByRole("link", { name: "Hồ sơ gia sư" })).toHaveAttribute("href", "/tutor/profile");
    expect(within(tutorMenu).getByRole("link", { name: "Trạng thái xác minh" })).toBeInTheDocument();
  });
});
