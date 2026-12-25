import React from "react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

let mockPathname = "/";
const authState: {
  user: { id: string } | null;
  profile: { id: string; is_admin?: boolean } | null;
  mode: "learner" | "tutor";
  isAdmin: boolean;
  isLoading: boolean;
} = {
  user: null,
  profile: null,
  mode: "learner",
  isAdmin: false,
  isLoading: false,
};

const listMessageThreadsMock = vi.fn();
const getMessageThreadMock = vi.fn();
const sendClassMessageMock = vi.fn();
const updatePreferenceMock = vi.fn();
const sendAssistantMessageMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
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
  supabase: null,
}));

vi.mock("@/lib/messages/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/messages/api")>("@/lib/messages/api");
  return {
    ...actual,
    listMessageThreads: (...args: unknown[]) => listMessageThreadsMock(...args),
    getMessageThread: (...args: unknown[]) => getMessageThreadMock(...args),
    updateMessagePreference: (...args: unknown[]) => updatePreferenceMock(...args),
    sendClassMessage: (...args: unknown[]) => sendClassMessageMock(...args),
  };
});

vi.mock("@/lib/ai/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/api")>("@/lib/ai/api");
  return {
    ...actual,
    sendAssistantMessage: (...args: unknown[]) => sendAssistantMessageMock(...args),
  };
});

import { FloatingChatDock } from "../FloatingChatDock";
import { resetAssistantSessionForTests } from "@/components/ai/TutorSearchAssistantWidget";
import { ApiClientError } from "@/lib/apiClient";
import { openFloatingChatDock } from "@/lib/chat/dockBus";

const ACTIVE_THREAD = {
  engagement_id: "eng-dock-1",
  conversation_id: "conv-dock-1",
  class_code: "REQ-DOCK01",
  class_title: "Toán lớp 9 · Ôn thi tuyển sinh",
  subject: "Toán",
  engagement_status: "assigned" as const,
  chat_state: "active" as const,
  status_label: "Đã giao lớp · Đang mở chat",
  counterpart_name: "Trần Hoàng Nam",
  counterpart_role_label: "Gia sư đã xác minh",
  last_message_preview: "Chào bạn ạ",
  last_message_at: "2026-12-10T10:00:00Z",
  updated_at: "2026-12-10T10:00:00Z",
};

describe("FloatingChatDock (Shopee-style bottom-right unified chat)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAssistantSessionForTests();
    mockPathname = "/";
    authState.user = null;
    authState.profile = null;
    authState.mode = "learner";
    authState.isAdmin = false;
    authState.isLoading = false;
    listMessageThreadsMock.mockResolvedValue({ role: "learner", items: [ACTIVE_THREAD] });
    getMessageThreadMock.mockResolvedValue({
      thread: ACTIVE_THREAD,
      messages: [
        {
          id: "m-1",
          conversation_id: "conv-dock-1",
          sender_id: "tutor-1",
          is_mine: false,
          sender_name: "Trần Hoàng Nam",
          body: "Chào bạn ạ",
          client_message_id: "c-1",
          created_at: "2026-12-10T10:00:00Z",
        },
      ],
    });
  });

  test.each(["learner", "tutor"] as const)("dismiss a cancelled class in the dock as %s", async (mode) => {
    const user = userEvent.setup();
    authState.user = authState.profile = { id: mode + "-1" };
    authState.mode = mode;
    const cancelled = {
      ...ACTIVE_THREAD, engagement_id: "cancel", conversation_id: null, engagement_status: "cancelled",
      chat_state: "cancelled_deleted", status_label: "Lớp đã hủy · Đã xóa chat", last_message_preview: null,
    };
    listMessageThreadsMock.mockResolvedValue({ role: mode, items: [ACTIVE_THREAD, cancelled] });
    updatePreferenceMock.mockResolvedValue({ thread: null, total_unread_count: 0 });
    render(<FloatingChatDock />);
    await user.click(screen.getByTestId("floating-chat-launcher"));
    const row = await screen.findByTestId("dock-thread-item-cancel");
    await user.click(within(row.closest("li")!).getByRole("button", { name: /Tùy chọn cuộc trò chuyện/ }));
    expect(screen.queryByRole("button", { name: "Ghim" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Xóa cuộc trò chuyện" }));
    expect(updatePreferenceMock).not.toHaveBeenCalled();
    listMessageThreadsMock.mockResolvedValue({ role: mode, items: [ACTIVE_THREAD] });
    await user.click(screen.getByRole("button", { name: "Xóa khỏi hộp thư" }));
    expect(updatePreferenceMock).toHaveBeenCalledWith("cancel", "hide");
    await waitFor(() => expect(row).not.toBeInTheDocument());
    expect(screen.getByTestId("dock-thread-item-eng-dock-1")).toBeInTheDocument();
  });

  test.each(["/bookings", "/transactions", "/transactions/123/insurance", "/support/new", "/tutor/ai-cv"])(
    "hide chat behind the guest sign-in gate on %s and restore it after sign-in", async (path) => {
      mockPathname = path;
      const { rerender } = render(<>
        <SignInRequired action="tiếp tục" next={path} onClose={() => {}} />
        <FloatingChatDock />
      </>);
      expect(await screen.findByText("Yêu cầu đăng nhập")).toBeInTheDocument();
      expect(screen.queryByTestId("floating-chat-launcher")).toBeNull();
      authState.user = authState.profile = { id: "learner-1" };
      rerender(<FloatingChatDock />);
      expect(screen.getByTestId("floating-chat-launcher")).toBeInTheDocument();
    },
  );

  test.each(["/sign-in", "/messages"])("keep the launcher hidden on %s", (path) => {
    mockPathname = path;
    render(<FloatingChatDock />);
    expect(screen.queryByTestId("floating-chat-launcher")).toBeNull();
  });

  test.each(["/", "/tutors", "/tutors/123"])("keep guest chat on %s", (path) => {
    mockPathname = path;
    render(<FloatingChatDock />);
    expect(screen.getByTestId("floating-chat-launcher")).toBeInTheDocument();
  });

  test("reveals a focused control under the launcher without smooth motion", async () => {
    render(<><main><select aria-label="Lớp" /></main><FloatingChatDock /></>);
    const control = screen.getByRole("combobox");
    const launcher = screen.getByTestId("floating-chat-launcher");
    expect(launcher).toHaveClass("fixed");
    expect(launcher.closest(".tb-chat-rail")).toBeNull();
    vi.spyOn(control, "getBoundingClientRect").mockReturnValue(new DOMRect(222, 700, 120, 44));
    vi.spyOn(launcher, "getBoundingClientRect").mockReturnValue(new DOMRect(280, 712, 90, 44));
    const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    try {
      control.focus();
      await waitFor(() => expect(scroll).toHaveBeenCalledWith({ top: 40, behavior: "instant" }));
    } finally {
      scroll.mockRestore();
    }
  });

  test("leaves controls beside the floating chat button in place", async () => {
    render(<><main><input /></main><FloatingChatDock /></>);
    const input = screen.getByRole("textbox");
    const launcher = screen.getByTestId("floating-chat-launcher");
    vi.spyOn(input, "getBoundingClientRect").mockReturnValue(new DOMRect(16, 700, 120, 44));
    vi.spyOn(launcher, "getBoundingClientRect").mockReturnValue(new DOMRect(280, 712, 90, 44));
    const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    try {
      input.focus();
      await waitFor(() => expect(launcher.getBoundingClientRect).toHaveBeenCalled());
      expect(scroll).not.toHaveBeenCalled();
    } finally {
      scroll.mockRestore();
    }
  });

  test("keeps the button and focused input above the software keyboard", async () => {
    const viewport = Object.assign(new EventTarget(), { offsetTop: 0, height: 768, scale: 1 });
    vi.stubGlobal("visualViewport", viewport);
    const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    try {
      render(<><main><input /></main><FloatingChatDock /></>);
      const input = screen.getByRole("textbox");
      const launcher = screen.getByTestId("floating-chat-launcher");
      vi.spyOn(input, "getBoundingClientRect").mockReturnValue(new DOMRect(16, 266, 350, 44));
      vi.spyOn(launcher, "getBoundingClientRect").mockReturnValue(new DOMRect(280, 209, 90, 44));
      input.focus();
      viewport.height = 265;
      viewport.dispatchEvent(new Event("resize"));
      await waitFor(() => expect(scroll).toHaveBeenCalledWith({ top: 109, behavior: "instant" }));
      expect(launcher.style.getPropertyValue("--chat-keyboard")).toBe(String(window.innerHeight - 265) + "px");
    } finally {
      scroll.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  test("fits the open panel above a simulated software keyboard", async () => {
    const viewport = Object.assign(new EventTarget(), { offsetTop: 0, height: 720, scale: 1 });
    vi.stubGlobal("visualViewport", viewport);
    try {
      const user = userEvent.setup();
      render(<FloatingChatDock />);
      await user.click(screen.getByTestId("floating-chat-launcher"));
      const panel = screen.getByTestId("floating-chat-dock");
      expect(panel.style.getPropertyValue("--chat-available-height")).toBe("720px");

      viewport.offsetTop = 12;
      viewport.height = 310;
      viewport.dispatchEvent(new Event("resize"));
      expect(panel.style.getPropertyValue("--chat-available-height")).toBe("310px");
      expect(panel.style.getPropertyValue("--chat-keyboard")).toBe(Math.max(0, window.innerHeight - 322) + "px");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("keyboard open and Escape return focus to the standalone launcher", async () => {
    const user = userEvent.setup();
    render(<FloatingChatDock />);
    screen.getByTestId("floating-chat-launcher").focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Thu gọn khung chat" })).toHaveFocus();
    expect(screen.queryByTestId("floating-chat-launcher")).toBeNull();
    await user.keyboard("{Escape}");
    expect(screen.getByTestId("floating-chat-launcher")).toHaveFocus();
    expect(screen.queryByTestId("floating-chat-dock")).toBeNull();
  });

  test("Admin sees no FloatingChatDock launcher and fires 0 API calls (NFR-11)", () => {
    authState.user = { id: "admin-1" };
    authState.profile = { id: "admin-1", is_admin: true };
    authState.isAdmin = true;

    render(<FloatingChatDock />);
    expect(screen.queryByTestId("floating-chat-launcher")).toBeNull();
    expect(listMessageThreadsMock).not.toHaveBeenCalled();
  });

  test("Learner sees pinned AI Chatbot first, UC-20 threads below, Admin support link, and valid HTML buttons", async () => {
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1" };
    authState.mode = "learner";

    const user = userEvent.setup();
    render(<FloatingChatDock />);

    const launcher = screen.getByTestId("floating-chat-launcher");
    await user.click(launcher);

    const dock = await screen.findByTestId("floating-chat-dock");
    expect(dock.querySelectorAll("button div, button p")).toHaveLength(0);

    const sidebar = within(dock).getByTestId("floating-chat-sidebar");
    expect(within(sidebar).getByTestId("dock-pinned-ai-item")).toHaveTextContent(
      /Trợ lý AI TutorBridge/,
    );
    await waitFor(() => {
      expect(within(sidebar).getByText("Trần Hoàng Nam")).toBeInTheDocument();
    });
    expect(
      within(sidebar).getByRole("link", { name: /Hỗ trợ từ Quản trị viên/i }),
    ).toHaveAttribute("href", "/support/new");

    expect(screen.getByText("Chọn một cuộc trò chuyện")).toBeInTheDocument();
    expect(getMessageThreadMock).not.toHaveBeenCalled();
    // Clicking class thread switches to text-only UC-20 conversation
    await user.click(within(sidebar).getByTestId("dock-thread-item-eng-dock-1"));
    expect(await within(await screen.findByTestId("dock-messages-log")).findByText("Chào bạn ạ")).toBeInTheDocument();
    expect(dock.querySelectorAll('input[type="file"]')).toHaveLength(0);
  });

  test("Tutor Mode excludes Learner AI Assistant and shows UC-20 class chats + Admin support link", async () => {
    authState.user = { id: "tutor-1" };
    authState.profile = { id: "tutor-1" };
    authState.mode = "tutor";
    const tutorThread = { ...ACTIVE_THREAD, counterpart_name: "Phụ huynh Lan Anh" };
    listMessageThreadsMock.mockResolvedValue({
      role: "tutor",
      items: [tutorThread],
    });
    getMessageThreadMock.mockResolvedValue({
      thread: tutorThread,
      messages: [],
    });

    const user = userEvent.setup();
    render(<FloatingChatDock />);
    await user.click(screen.getByTestId("floating-chat-launcher"));

    const sidebar = await screen.findByTestId("floating-chat-sidebar");
    expect(within(sidebar).queryByTestId("dock-pinned-ai-item")).toBeNull();
    await waitFor(() => {
      expect(within(sidebar).getByText("Phụ huynh Lan Anh")).toBeInTheDocument();
    });
    expect(
      within(sidebar).getByRole("link", { name: /Hỗ trợ từ Quản trị viên/i }),
    ).toHaveAttribute("href", "/support/new");
  });

  test("a hidden class stays open across inbox refresh and reappears after sending", async () => {
    const user = userEvent.setup();
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1" };
    listMessageThreadsMock.mockResolvedValue({ role: "learner", items: [] });
    getMessageThreadMock.mockResolvedValue({ thread: ACTIVE_THREAD, messages: [] });
    render(<FloatingChatDock />);
    openFloatingChatDock({ selection: { kind: "thread", threadId: ACTIVE_THREAD.engagement_id } });
    const input = await screen.findByLabelText("Nhập tin nhắn văn bản");
    await user.type(input, "Tin mới");
    const calls = listMessageThreadsMock.mock.calls.length;
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(listMessageThreadsMock.mock.calls.length).toBeGreaterThan(calls));
    expect(input).toHaveValue("Tin mới");
    expect(screen.queryByTestId("dock-thread-item-eng-dock-1")).toBeNull();
    sendClassMessageMock.mockImplementationOnce(async () => {
      listMessageThreadsMock.mockResolvedValue({ role: "learner", items: [{ ...ACTIVE_THREAD, last_message_preview: "Tin mới" }] });
      return { message: { id: "new", conversation_id: "conv-dock-1", body: "Tin mới", is_mine: true, created_at: ACTIVE_THREAD.updated_at } };
    });
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
    expect(await screen.findByTestId("dock-thread-item-eng-dock-1")).toHaveTextContent("Tin mới");
    expect(screen.getByTestId("dock-messages-log")).toHaveTextContent("Tin mới");
  });

  test("a forbidden detail clears the dock selection even when the list still contains it", async () => {
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1" };
    getMessageThreadMock.mockRejectedValue(new ApiClientError("forbidden", 403, "Không có quyền"));
    render(<FloatingChatDock />);
    openFloatingChatDock({ selection: { kind: "thread", threadId: ACTIVE_THREAD.engagement_id } });
    expect(await screen.findByText("Chọn một cuộc trò chuyện")).toBeInTheDocument();
    expect(screen.queryByLabelText("Nhập tin nhắn văn bản")).toBeNull();
  });

  test("openFloatingChatDock event deep-opens dock directly to specified engagement thread", async () => {
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1" };
    authState.mode = "learner";

    render(<FloatingChatDock />);
    expect(screen.queryByTestId("floating-chat-dock")).toBeNull();

    openFloatingChatDock({ selection: { kind: "thread", threadId: "eng-dock-1" } });
    expect(await screen.findByTestId("floating-chat-dock")).toBeInTheDocument();
    expect(await within(await screen.findByTestId("dock-messages-log")).findByText("Chào bạn ạ")).toBeInTheDocument();
  });

  test("pinned AI row keeps name on one line without subtitle and matches conversation pin style", async () => {
    const user = userEvent.setup();
    render(<FloatingChatDock />);

    await user.click(screen.getByTestId("floating-chat-launcher"));
    const item = await screen.findByTestId("dock-pinned-ai-item");

    const title = within(item).getByText("Trợ lý AI TutorBridge");
    expect(title).toHaveClass("truncate", "whitespace-nowrap");
    expect(item.querySelector("span.h-8.w-8")).not.toBeNull();
    expect(within(item).queryByText(/Tìm gia sư & giải đáp chính sách/)).toBeNull();
    const pin = within(item).getByRole("img", { name: "Đã ghim" });
    expect(pin).toHaveClass("rotate-45", "text-[var(--muted)]");
  });

  test("guest clicking Mở kênh Hỗ trợ inside dock closes dock and shows Yêu cầu đăng nhập with next=/support/new", async () => {
    sendAssistantMessageMock.mockResolvedValueOnce({
      intent: "policy_answer",
      status: "ok",
      reply: "Mình chưa thể tự tính số tiền hoàn cho từng lớp học cụ thể được.",
      criteria: {},
      displayed_count: 0,
      tutors: [],
      handoff: { support_url: "/support/new" },
      tools_invoked: ["search_policy_catalogue"],
    });

    const user = userEvent.setup();
    render(<FloatingChatDock />);

    await user.click(screen.getByTestId("floating-chat-launcher"));
    await user.type(
      await screen.findByLabelText("Nhắn cho trợ lý"),
      "Tính giúp mình số tiền hoàn bảo hiểm nếu lớp học đã dạy 3 buổi rồi hủy?",
    );
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));

    await user.click(await screen.findByRole("button", { name: "Mở kênh Hỗ trợ" }));

    expect(screen.queryByTestId("floating-chat-dock")).toBeNull();
    expect(screen.getByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      expect.stringContaining("next=%2Fsupport%2Fnew"),
    );
  });

  test("navigating to /sign-in and returning to / does not reopen dock SignInRequired modal", async () => {
    sendAssistantMessageMock.mockResolvedValueOnce({
      intent: "policy_answer",
      status: "ok",
      reply: "Mình chưa thể tự tính số tiền hoàn.",
      criteria: {},
      displayed_count: 0,
      tutors: [],
      handoff: { support_url: "/support/new" },
      tools_invoked: ["search_policy_catalogue"],
    });

    const user = userEvent.setup();
    const { rerender } = render(<FloatingChatDock />);

    await user.click(screen.getByTestId("floating-chat-launcher"));
    await user.type(await screen.findByLabelText("Nhắn cho trợ lý"), "Hoàn tiền giúp mình");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    await user.click(await screen.findByRole("button", { name: "Mở kênh Hỗ trợ" }));

    expect(screen.getByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeInTheDocument();

    mockPathname = "/sign-in";
    rerender(<FloatingChatDock />);
    expect(screen.queryByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeNull();

    mockPathname = "/";
    rerender(<FloatingChatDock />);
    expect(screen.queryByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeNull();
    expect(screen.getByTestId("floating-chat-launcher")).toBeInTheDocument();
  });

  test("closing dock SignInRequired with Quay lại restores focus to floating-chat-launcher", async () => {
    sendAssistantMessageMock.mockResolvedValueOnce({
      intent: "policy_answer",
      status: "ok",
      reply: "Mình chưa thể tự tính số tiền hoàn.",
      criteria: {},
      displayed_count: 0,
      tutors: [],
      handoff: { support_url: "/support/new" },
      tools_invoked: ["search_policy_catalogue"],
    });

    const user = userEvent.setup();
    render(<FloatingChatDock />);

    await user.click(screen.getByTestId("floating-chat-launcher"));
    await user.type(await screen.findByLabelText("Nhắn cho trợ lý"), "Hoàn tiền giúp mình");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    await user.click(await screen.findByRole("button", { name: "Mở kênh Hỗ trợ" }));

    await user.click(screen.getByRole("button", { name: "Quay lại" }));

    await waitFor(() => {
      expect(screen.getByTestId("floating-chat-launcher")).toHaveFocus();
    });
    expect(screen.queryByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeNull();
  });

  test("renders compact ThreadStatusBadge pills with semantic tokens, tooltips, truncation, and valid button markup", async () => {
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1" };
    authState.mode = "learner";

    const lockedThread = {
      ...ACTIVE_THREAD,
      engagement_id: "eng-dock-locked",
      conversation_id: null,
      class_code: "REQ-LOCK01",
      class_title: "Tiếng Anh lớp 7",
      engagement_status: "awaiting_payment" as const,
      chat_state: "locked_before_fee" as const,
      status_label: "Chờ hoàn tất đóng phí giao lớp",
      counterpart_name: "Nguyễn Thị Mai",
      last_message_preview: null,
    };
    const disputedThread = {
      ...ACTIVE_THREAD,
      engagement_id: "eng-dock-disputed",
      conversation_id: "conv-dock-disputed",
      class_code: "REQ-DISP01",
      class_title: "Hóa học lớp 10",
      engagement_status: "disputed" as const,
      chat_state: "locked_disputed" as const,
      status_label: "Đang xử lý tranh chấp · Chỉ đọc",
      counterpart_name: "Lê Minh Quân",
      last_message_preview: "Lịch sử tin nhắn trước tranh chấp",
    };
    const cancelledThread = {
      ...ACTIVE_THREAD,
      engagement_id: "eng-dock-cancelled",
      conversation_id: null,
      class_code: "REQ-CANC01",
      class_title: "Vật lý lớp 11",
      engagement_status: "cancelled" as const,
      chat_state: "cancelled_deleted" as const,
      status_label: "Lớp đã hủy · Đã xóa chat",
      counterpart_name: "Phạm Thu Hà",
      last_message_preview: null,
    };

    listMessageThreadsMock.mockResolvedValue({
      role: "learner",
      items: [ACTIVE_THREAD, lockedThread, disputedThread, cancelledThread],
    });

    const user = userEvent.setup();
    render(<FloatingChatDock />);

    await user.click(screen.getByTestId("floating-chat-launcher"));
    const dock = await screen.findByTestId("floating-chat-dock");
    const activeRow = await screen.findByTestId("dock-thread-item-eng-dock-1");
    const lockedRow = screen.getByTestId("dock-thread-item-eng-dock-locked");
    const disputedRow = screen.getByTestId("dock-thread-item-eng-dock-disputed");
    const cancelledRow = screen.getByTestId("dock-thread-item-eng-dock-cancelled");

    expect(dock.querySelectorAll("button div, button p")).toHaveLength(0);

    // Active thread omits ThreadStatusBadge
    expect(within(activeRow).queryByText(ACTIVE_THREAD.status_label)).toBeNull();
    expect(activeRow.querySelector("[title]")).toBeNull();

    const assertCompactBadge = (
      row: HTMLElement,
      compactLabel: string,
      fullStatusLabel: string,
      toneClasses: string[],
    ) => {
      const inner = within(row).getByText(compactLabel);
      expect(inner.tagName).toBe("SPAN");
      expect(inner).toHaveClass("truncate");

      const outer = inner.parentElement as HTMLElement;
      expect(outer.tagName).toBe("SPAN");
      expect(outer.closest("button")).toBe(row);
      expect(outer).toHaveAttribute("title", fullStatusLabel);
      expect(outer).toHaveClass(
        "inline-flex",
        "max-w-full",
        "items-center",
        "overflow-hidden",
        "rounded-[var(--radius-pill)]",
        "border",
        "px-2.5",
        "py-0.5",
        "text-sm",
        "font-bold",
        "leading-5",
        ...toneClasses,
      );
      expect(within(row).queryByText(fullStatusLabel)).toBeNull();
    };

    assertCompactBadge(lockedRow, "Chờ đóng phí", lockedThread.status_label, [
      "border-[var(--warning-line)]",
      "bg-[var(--warning-bg)]",
      "text-[var(--warning)]",
    ]);
    assertCompactBadge(disputedRow, "Đang tranh chấp", disputedThread.status_label, [
      "border-[var(--warning-line)]",
      "bg-[var(--warning-bg)]",
      "text-[var(--warning)]",
    ]);
    expect(
      within(disputedRow).getByText("REQ-DISP01 · Lịch sử tin nhắn trước tranh chấp"),
    ).toBeInTheDocument();

    assertCompactBadge(cancelledRow, "Lớp đã hủy", cancelledThread.status_label, [
      "border-[var(--error-line)]",
      "bg-[var(--error-bg)]",
      "text-[var(--error)]",
    ]);
  });
});
