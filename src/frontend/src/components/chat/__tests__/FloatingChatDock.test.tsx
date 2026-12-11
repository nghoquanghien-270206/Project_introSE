import React from "react";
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

    // Clicking class thread switches to text-only UC-20 conversation
    await user.click(within(sidebar).getByTestId("dock-thread-item-eng-dock-1"));
    await screen.findByText("Chào bạn ạ");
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

  test("openFloatingChatDock event deep-opens dock directly to specified engagement thread", async () => {
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1" };
    authState.mode = "learner";

    render(<FloatingChatDock />);
    expect(screen.queryByTestId("floating-chat-dock")).toBeNull();

    openFloatingChatDock({ selection: { kind: "thread", threadId: "eng-dock-1" } });
    expect(await screen.findByTestId("floating-chat-dock")).toBeInTheDocument();
    await screen.findByText("Chào bạn ạ");
  });
});
