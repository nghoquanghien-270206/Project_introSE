import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";

const routerPush = vi.fn();
const routerRefresh = vi.fn();
const switchModeMock = vi.fn();
const signOutMock = vi.fn();
let currentPathname = "/";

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
  user: { id: "user-bell-1", email: "tutor@example.com" },
  profile: {
    id: "user-bell-1",
    display_name: "Gia sư Minh Anh",
    avatar_url: "",
    is_tutor: true,
    is_admin: false,
    active_role: "learner",
  },
  mode: "learner",
  isTutor: true,
  isAdmin: false,
  isLoading: false,
  switchMode: switchModeMock,
  signOut: signOutMock,
};

const fetchMyNotificationsMock = vi.fn();
const markNotificationReadMock = vi.fn();
const markAllNotificationsReadMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => currentPathname,
  useRouter: () => ({ push: routerPush, refresh: routerRefresh }),
  useSearchParams: () => new URLSearchParams(),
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
  getVerificationStatus: vi.fn().mockResolvedValue({}),
}));

vi.mock("@/lib/notifications/api", () => ({
  fetchMyNotifications: (...args: unknown[]) => fetchMyNotificationsMock(...args),
  markNotificationRead: (...args: unknown[]) => markNotificationReadMock(...args),
  markAllNotificationsRead: (...args: unknown[]) => markAllNotificationsReadMock(...args),
}));

import { Header } from "../Header";

describe("In-App Notification Bell in Header", () => {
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
    currentPathname = "/";
    switchModeMock.mockResolvedValue({ ok: true });
    authState.user = { id: "user-bell-1", email: "tutor@example.com" };
    authState.isTutor = true;
    authState.mode = "learner";
    authState.profile = {
      id: "user-bell-1",
      display_name: "Gia sư Minh Anh",
      avatar_url: "",
      is_tutor: true,
      is_admin: false,
      active_role: "learner",
    };
    authState.mode = "learner";
    authState.isTutor = true;
    authState.isAdmin = false;
    authState.isLoading = false;

    switchModeMock.mockResolvedValue({ success: true });
    signOutMock.mockResolvedValue(undefined);
    markNotificationReadMock.mockResolvedValue({ updated_count: 1, unread_count: 1 });
    markAllNotificationsReadMock.mockResolvedValue({ updated_count: 2, unread_count: 0 });
    fetchMyNotificationsMock.mockResolvedValue({
      unread_count: 2,
      items: [
        {
          id: "notif-tutor-1",
          target_area: "tutor",
          source_event_type: "candidate_selected",
          source_event_id: "req-1",
          template_key: "candidate_selected",
          title: "Bạn được chọn nhận lớp",
          body: "Quản trị viên đã chọn hồ sơ của bạn cho một lớp học.",
          action_href: "/applications",
          read_at: null,
          created_at: new Date().toISOString(),
        },
        {
          id: "notif-account-2",
          target_area: "account",
          source_event_type: "ticket_submitted",
          source_event_id: "tkt-2",
          template_key: "ticket_submitted",
          title: "Đã tiếp nhận yêu cầu hỗ trợ",
          body: "TutorBridge đã tiếp nhận yêu cầu hỗ trợ của bạn.",
          action_href: "/support/tickets/tkt-2",
          read_at: null,
          created_at: new Date().toISOString(),
        },
      ],
    });
  });

  test("shows unread badge, marks all read, auto-switches role on Tutor notification click, and clears on sign-out", async () => {
    window.innerWidth = 1280;
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 1280,
    });

    const user = userEvent.setup();
    const { rerender } = render(<Header />);

    const bellBtn = await screen.findByRole("button", { name: "Thông báo (2 chưa đọc)" });
    expect(bellBtn).toBeInTheDocument();

    await user.click(bellBtn);
    await screen.findByText("Bạn được chọn nhận lớp");
    expect(screen.getByText("Đã tiếp nhận yêu cầu hỗ trợ")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Bạn được chọn nhận lớp/i }));

    await waitFor(() => {
      expect(markNotificationReadMock).toHaveBeenCalledWith("notif-tutor-1");
      expect(switchModeMock).toHaveBeenCalledWith("tutor");
      expect(routerPush).toHaveBeenCalledWith("/applications");
    });

    // Re-open bell and mark all remaining notifications read
    const bellAfterOne = screen.getByRole("button", { name: "Thông báo (1 chưa đọc)" });
    await user.click(bellAfterOne);
    await user.click(screen.getByRole("button", { name: /Đánh dấu đã đọc tất cả/i }));

    await waitFor(() => {
      expect(markAllNotificationsReadMock).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("button", { name: "Thông báo" })).toBeInTheDocument();
    });

    // Sign out clears bell state and hides bell when signed out
    await user.click(screen.getByRole("button", { name: /Tài khoản/i }));
    await user.click(screen.getByRole("button", { name: "Đăng xuất" }));
    expect(signOutMock).toHaveBeenCalledTimes(1);

    authState.user = null;
    authState.profile = null;
    rerender(<Header />);
    expect(screen.queryByRole("button", { name: /Thông báo/i })).toBeNull();
  });

  test("renders compact mobile notification drawer outside overflow-clipped .header-row", async () => {
    window.innerWidth = 390;
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 390,
    });

    const user = userEvent.setup();
    const { container } = render(<Header />);

    const compactBellBtn = await screen.findByRole("button", { name: "Thông báo (2 chưa đọc)" });
    expect(compactBellBtn).toHaveAttribute("aria-controls", "compact-notifications");
    await user.click(compactBellBtn);

    const drawer = container.querySelector("#compact-notifications");
    expect(drawer).not.toBeNull();
    expect(drawer?.closest(".header-row")).toBeNull();
    expect(screen.getByText("Bạn được chọn nhận lớp")).toBeInTheDocument();
  });

  test("lets server verify tutor mode switch when cached isTutor is false, without opening blocking dialog", async () => {
    window.innerWidth = 1280;
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 1280,
    });
    authState.isTutor = false;
    if (authState.profile) {
      authState.profile.is_tutor = false;
    }

    const user = userEvent.setup();
    render(<Header />);

    const tutorSwitchBtn = screen.getByRole("button", { name: "Gia sư" });
    await user.click(tutorSwitchBtn);

    await waitFor(() => {
      expect(switchModeMock).toHaveBeenCalledWith("tutor");
    });
    expect(screen.queryByText(/Chưa thể chuyển sang Gia sư/i)).toBeNull();
  });

  test("redirects off tutor-exclusive route to / when switching back to learner", async () => {
    window.innerWidth = 1280;
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 1280,
    });
    currentPathname = "/transactions";
    authState.mode = "tutor";
    if (authState.profile) {
      authState.profile.active_role = "tutor";
    }

    const user = userEvent.setup();
    render(<Header />);

    const learnerSwitchBtn = screen.getByRole("button", { name: "Người học" });
    await user.click(learnerSwitchBtn);

    await waitFor(() => {
      expect(switchModeMock).toHaveBeenCalledWith("learner");
      expect(routerPush).toHaveBeenCalledWith("/");
    });
  });

  test("isolates notifications across account switch A -> B, discards stale async results, and lets approved tutor click bell without false block", async () => {
    window.innerWidth = 1280;
    Object.defineProperty(HTMLElement.prototype, "clientWidth", {
      configurable: true,
      get: () => 1280,
    });

    let resolveAccountADelayed!: (v: unknown) => void;
    fetchMyNotificationsMock
      .mockResolvedValueOnce({
        unread_count: 1,
        items: [
          {
            id: "notif-a-1",
            target_area: "learner",
            source_event_type: "ticket_submitted",
            source_event_id: "tkt-a",
            template_key: "ticket_submitted",
            title: "Thông báo riêng của tài khoản A",
            body: "Nội dung A",
            action_href: "/bookings",
            read_at: null,
            created_at: new Date().toISOString(),
          },
        ],
      })
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveAccountADelayed = resolve;
          }),
      )
      .mockRejectedValueOnce(new Error("Network error for B"));

    const user = userEvent.setup();
    const { rerender } = render(<Header />);

    const bellA = await screen.findByRole("button", { name: "Thông báo (1 chưa đọc)" });
    // Opening bell triggers notifications.refresh() -> holds pending resolveAccountADelayed promise
    await user.click(bellA);
    expect(await screen.findByText("Thông báo riêng của tài khoản A")).toBeInTheDocument();

    // Switch immediately to Account B whose fetch rejects while A's refresh is still in flight
    authState.user = { id: "user-bell-2", email: "userb@example.com" };
    authState.profile = {
      id: "user-bell-2",
      display_name: "Người dùng B",
      avatar_url: "",
      is_tutor: false,
      is_admin: false,
      active_role: "learner",
    };
    authState.isTutor = false;
    rerender(<Header />);

    // Account A unread badge & items MUST be cleared immediately and NOT replaced even if A's delayed promise resolves!
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Thông báo" })).toBeInTheDocument();
    });
    await act(async () => {
      resolveAccountADelayed({
        unread_count: 5,
        items: [
          {
            id: "notif-a-stale",
            target_area: "learner",
            source_event_type: "ticket_submitted",
            source_event_id: "tkt-a2",
            template_key: "ticket_submitted",
            title: "Dữ liệu trễ của A",
            body: "Không được đè sang B",
            action_href: "/bookings",
            read_at: null,
            created_at: new Date().toISOString(),
          },
        ],
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Thông báo" })).toBeInTheDocument();
    });
    expect(screen.queryByText("Thông báo riêng của tài khoản A")).toBeNull();
    expect(screen.queryByText("Dữ liệu trễ của A")).toBeNull();

    // Now test newly-approved Tutor notification click with stale client isTutor = false
    fetchMyNotificationsMock.mockResolvedValue({
      unread_count: 1,
      items: [
        {
          id: "notif-approved-1",
          target_area: "tutor",
          source_event_type: "tutor_application_approved",
          source_event_id: "app-1",
          template_key: "tutor_application_approved",
          title: "Hồ sơ đăng ký gia sư đã được duyệt",
          body: "Chúc mừng bạn đã được duyệt.",
          action_href: "/verification-status",
          read_at: null,
          created_at: new Date().toISOString(),
        },
      ],
    });
    authState.user = { id: "user-bell-3", email: "newtutor@example.com" };
    authState.isTutor = false;
    authState.mode = "learner";
    rerender(<Header />);

    const bellNewTutor = await screen.findByRole("button", { name: "Thông báo (1 chưa đọc)" });
    await user.click(bellNewTutor);
    await user.click(await screen.findByRole("button", { name: /Hồ sơ đăng ký gia sư đã được duyệt/i }));

    await waitFor(() => {
      expect(switchModeMock).toHaveBeenCalledWith("tutor");
      expect(routerPush).toHaveBeenCalledWith("/verification-status");
    });
    expect(screen.queryByText(/Chưa thể chuyển sang Gia sư/i)).toBeNull();
  });

  test("preserves unread items and count when a same-session poll fails transiently", async () => {
    const user = userEvent.setup();
    authState.user = { id: "user-bell-poll", email: "poll@example.com" };
    fetchMyNotificationsMock.mockResolvedValueOnce({
      unread_count: 1,
      items: [
        {
          id: "notif-keep-1",
          target_area: "learner",
          source_event_type: "booking_created",
          source_event_id: "eng-keep",
          template_key: "booking_created",
          title: "Thông báo cần giữ lại",
          body: "Không bị xóa khi mất mạng tạm thời.",
          action_href: "/transactions",
          read_at: null,
          created_at: new Date().toISOString(),
        },
      ],
    });

    render(<Header />);
    const bellBtn = await screen.findByRole("button", { name: "Thông báo (1 chưa đọc)" });

    fetchMyNotificationsMock.mockRejectedValueOnce(new Error("network blip"));
    await user.click(bellBtn);

    expect(await screen.findByText("Không thể tải thông báo lúc này.")).toBeInTheDocument();
    expect(screen.getByText("Thông báo cần giữ lại")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thông báo (1 chưa đọc)" })).toBeInTheDocument();
  });
});
