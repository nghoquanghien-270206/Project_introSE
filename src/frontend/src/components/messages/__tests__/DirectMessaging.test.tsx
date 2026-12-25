import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DirectMessagingWorkspace } from "../DirectMessagingWorkspace";
import { ApiClientError } from "@/lib/apiClient";
import type { MessageThreadSummary } from "@/lib/messages/types";

const mockAuth = { isAdmin: false, mode: "learner" as "learner" | "tutor" };
const mockReplace = vi.fn();
const mockSearchParams = new URLSearchParams();

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => mockAuth,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock("@/lib/supabase", () => ({
  supabase: null,
}));

const listThreadsMock = vi.fn();
const getThreadMock = vi.fn();
const sendMsgMock = vi.fn();
const preferenceMock = vi.fn();

vi.mock("@/lib/messages/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/messages/api")>("@/lib/messages/api");
  return {
    ...actual,
    listMessageThreads: (...args: unknown[]) => listThreadsMock(...args),
    getMessageThread: (...args: unknown[]) => getThreadMock(...args),
    sendClassMessage: (...args: unknown[]) => sendMsgMock(...args),
    updateMessagePreference: (...args: unknown[]) => preferenceMock(...args),
  };
});

const ACTIVE_THREAD: MessageThreadSummary = {
  engagement_id: "eng-active",
  conversation_id: "conv-1",
  class_code: "REQ-4F667D",
  class_title: "Toán lớp 9 · Ôn thi tuyển sinh",
  subject: "Toán",
  engagement_status: "assigned",
  chat_state: "active",
  status_label: "Đã giao lớp · Đang mở chat",
  counterpart_name: "Trần Hoàng Nam",
  counterpart_role_label: "Gia sư đã xác minh",
  last_message_preview: "Chào bạn nhé.",
  last_message_at: "2026-12-11T10:00:00Z",
  updated_at: "2026-12-11T10:00:00Z",
};

const LOCKED_THREAD: MessageThreadSummary = {
  ...ACTIVE_THREAD,
  engagement_id: "eng-locked",
  conversation_id: null,
  class_code: "REQ-LOCK01",
  class_title: "Tiếng Anh lớp 7",
  engagement_status: "awaiting_payment",
  chat_state: "locked_before_fee",
  status_label: "Chờ hoàn tất đóng phí giao lớp",
  last_message_preview: null,
};

const CANCELLED_THREAD: MessageThreadSummary = {
  ...ACTIVE_THREAD,
  engagement_id: "eng-cancelled",
  conversation_id: null,
  class_code: "REQ-CANC01",
  class_title: "Vật lý lớp 11",
  engagement_status: "cancelled",
  chat_state: "cancelled_deleted",
  status_label: "Lớp đã hủy · Đã xóa chat",
  last_message_preview: null,
};

const DISPUTED_THREAD: MessageThreadSummary = {
  ...ACTIVE_THREAD,
  engagement_id: "eng-disputed",
  conversation_id: "conv-disputed",
  class_code: "REQ-DISP01",
  class_title: "Hóa học lớp 10",
  engagement_status: "disputed",
  chat_state: "locked_disputed",
  status_label: "Đang xử lý tranh chấp · Chỉ đọc",
  counterpart_name: "Lê Minh Quân",
  last_message_preview: "Lịch sử tin nhắn trước tranh chấp",
};

describe("DirectMessagingWorkspace (UC-20)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.isAdmin = false;
    mockAuth.mode = "learner";
    mockSearchParams.delete("view");
    mockSearchParams.delete("thread");
  });

  it.each(["learner", "tutor"] as const)("dismiss a cancelled row in /messages as %s", async (mode) => {
    const user = userEvent.setup();
    mockAuth.mode = mode;
    listThreadsMock.mockResolvedValue({ role: mode, items: [CANCELLED_THREAD] });
    getThreadMock.mockResolvedValue({ thread: CANCELLED_THREAD, messages: [] });
    preferenceMock.mockResolvedValueOnce({ thread: null, total_unread_count: 0 });
    render(<DirectMessagingWorkspace />);
    const list = within(await screen.findByTestId("messages-thread-list"));
    await user.click(list.getByRole("button", { name: /Tùy chọn cuộc trò chuyện/ }));
    expect(within(screen.getByRole("dialog")).getAllByRole("button")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Xóa cuộc trò chuyện" }));
    expect(screen.getByText(/chỉ ẩn lớp đã hủy/)).toBeInTheDocument();
    listThreadsMock.mockResolvedValue({ role: mode, items: [] });
    await user.click(screen.getByRole("button", { name: "Xóa khỏi hộp thư" }));
    expect(preferenceMock).toHaveBeenCalledWith("eng-cancelled", "hide");
    await waitFor(() => expect(screen.queryByText(/REQ-CANC01/)).toBeNull());
  });

  it("moves a pinned row immediately and rolls back only the preference on failure", async () => {
    const user = userEvent.setup();
    const newer = { ...ACTIVE_THREAD, engagement_id: "newer", counterpart_name: "Trang", updated_at: "2026-12-12T10:00:00Z" };
    listThreadsMock.mockResolvedValue({ role: "learner", items: [newer, ACTIVE_THREAD] });
    let rejectSave!: (error: Error) => void;
    preferenceMock.mockReturnValueOnce(new Promise((_, reject) => { rejectSave = reject; }));
    render(<DirectMessagingWorkspace />);
    const list = within(await screen.findByTestId("messages-thread-list"));
    await user.click(list.getByLabelText("Tùy chọn cuộc trò chuyện với Trần Hoàng Nam"));
    await user.click(screen.getByRole("button", { name: "Ghim" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(list.getAllByRole("listitem")[0]).toHaveTextContent("Trần Hoàng Nam");
    expect(list.getByLabelText("Đã ghim")).toBeInTheDocument();
    listThreadsMock.mockResolvedValue({ role: "learner", items: [newer, { ...ACTIVE_THREAD, last_message_preview: "Tin mới" }] });
    window.dispatchEvent(new Event("focus"));
    await list.findByText(/Tin mới/);
    expect(list.getByLabelText("Đã ghim")).toBeInTheDocument();
    rejectSave(new Error("Không thể ghim"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Không thể ghim");
    expect(list.queryByLabelText("Đã ghim")).toBeNull();
    expect(list.getAllByRole("listitem")[1]).toHaveTextContent("Tin mới");
  });

  it("shows mute immediately and keeps newer messages when the save returns an old preview", async () => {
    const user = userEvent.setup();
    listThreadsMock.mockResolvedValue({ role: "learner", items: [ACTIVE_THREAD] });
    let confirm!: (result: { thread: MessageThreadSummary; total_unread_count: number }) => void;
    preferenceMock.mockReturnValueOnce(new Promise(resolve => { confirm = resolve; }));
    render(<DirectMessagingWorkspace />);
    const list = within(await screen.findByTestId("messages-thread-list"));
    const menu = list.getByLabelText("Tùy chọn cuộc trò chuyện với Trần Hoàng Nam");
    await user.click(menu);
    await user.click(screen.getByRole("button", { name: "Tắt thông báo" }));
    expect(list.getByLabelText("Đã tắt thông báo")).toBeInTheDocument();
    listThreadsMock.mockResolvedValue({ role: "learner", items: [{ ...ACTIVE_THREAD, last_message_preview: "Tin mới", unread_count: 2 }] });
    window.dispatchEvent(new Event("focus"));
    await list.findByText(/Tin mới/);
    await user.click(menu);
    const unmute = screen.getByRole("button", { name: "Bật thông báo" });
    expect(unmute).toBeDisabled();
    confirm({ thread: { ...ACTIVE_THREAD, is_muted: true }, total_unread_count: 0 });
    await waitFor(() => expect(unmute).toBeEnabled());
    expect(list.getByText(/Tin mới/)).toBeInTheDocument();
    expect(list.getByText("2 tin nhắn chưa đọc")).toBeInTheDocument();
    expect(listThreadsMock).toHaveBeenCalledTimes(2);
  });

  it("blocks Admin with NFR-11 privacy notice and fires zero API calls", () => {
    mockAuth.isAdmin = true;
    render(<DirectMessagingWorkspace />);
    expect(screen.getByText(/Không có quyền truy cập tin nhắn riêng tư/i)).toBeInTheDocument();
    expect(listThreadsMock).not.toHaveBeenCalled();
  });

  it("keeps an authorized hidden deep link open with an empty inbox until a new message restores it", async () => {
    const user = userEvent.setup();
    mockSearchParams.set("thread", ACTIVE_THREAD.engagement_id);
    listThreadsMock.mockResolvedValue({ role: "learner", items: [] });
    getThreadMock.mockResolvedValue({ thread: ACTIVE_THREAD, messages: [] });
    render(<DirectMessagingWorkspace />);
    const input = await screen.findByLabelText("Nhập tin nhắn văn bản");
    await user.type(input, "Tin mới");
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(listThreadsMock).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText("Nhập tin nhắn văn bản")).toHaveValue("Tin mới");
    expect(screen.queryByRole("listitem")).toBeNull();
    sendMsgMock.mockImplementationOnce(async () => {
      listThreadsMock.mockResolvedValue({ role: "learner", items: [{ ...ACTIVE_THREAD, last_message_preview: "Tin mới" }] });
      return { message: { id: "new", conversation_id: "conv-1", body: "Tin mới", is_mine: true, created_at: ACTIVE_THREAD.updated_at } };
    });
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
    expect(await screen.findByRole("listitem")).toHaveTextContent("Tin mới");
    expect(screen.getByTestId("messages-chat-log")).toHaveTextContent("Tin mới");
  });

  it("clears a missing deep link on 404", async () => {
    mockSearchParams.set("thread", ACTIVE_THREAD.engagement_id);
    listThreadsMock.mockResolvedValue({ role: "learner", items: [] });
    getThreadMock.mockRejectedValueOnce(new ApiClientError("server", 404, "Không tìm thấy"));
    render(<DirectMessagingWorkspace />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/messages", { scroll: false }));
    expect(screen.getByTestId("messages-empty-state")).toBeInTheDocument();
  });

  it("renders empty state when participant has zero engagements", async () => {
    listThreadsMock.mockResolvedValue({ role: "learner", items: [] });
    render(<DirectMessagingWorkspace />);
    expect(await screen.findByTestId("messages-empty-state")).toBeInTheDocument();
    expect(screen.getByText(/Bạn chưa có cuộc trò chuyện nào/i)).toBeInTheDocument();
  });

  it("only shows permitted minimal identity in the separate profile view", async () => {
    mockSearchParams.set("thread", "eng-active");
    mockSearchParams.set("view", "profile");
    listThreadsMock.mockResolvedValue({ role: "learner", items: [ACTIVE_THREAD] });
    const { rerender } = render(<DirectMessagingWorkspace />);
    expect(await screen.findByRole("heading", { name: "Trần Hoàng Nam" })).toBeInTheDocument();
    expect(getThreadMock).not.toHaveBeenCalled();
    expect(screen.queryByTestId("messages-chat-log")).toBeNull();

    mockSearchParams.set("thread", "not-a-participant");
    rerender(<DirectMessagingWorkspace />);
    expect(await screen.findByText("Không có hồ sơ trong cuộc trò chuyện này.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Trần Hoàng Nam" })).toBeNull();
    expect(getThreadMock).not.toHaveBeenCalled();
  });

  it("renders active chat, validates blank text, omits file inputs, and sends message", async () => {
    const user = userEvent.setup();
    listThreadsMock.mockResolvedValue({
      role: "learner",
      items: [ACTIVE_THREAD, LOCKED_THREAD, CANCELLED_THREAD],
    });
    getThreadMock.mockImplementation(async (id: string) => {
      if (id === "eng-locked") return { thread: LOCKED_THREAD, messages: [] };
      if (id === "eng-cancelled") return { thread: CANCELLED_THREAD, messages: [] };
      return {
        thread: ACTIVE_THREAD,
        messages: [
          {
            id: "m-1",
            conversation_id: "conv-1",
            sender_id: "tutor-1",
            is_mine: false,
            sender_name: "Trần Hoàng Nam",
            body: "Chào bạn nhé.",
            client_message_id: "cm-1",
            created_at: "2026-12-11T10:00:00Z",
          },
        ],
      };
    });
    sendMsgMock.mockResolvedValue({
      message: {
        id: "m-2",
        conversation_id: "conv-1",
        sender_id: "learner-1",
        is_mine: true,
        sender_name: "Bạn",
        body: "Tối thứ 4 học lúc 19:00 ạ.",
        client_message_id: "cm-2",
        created_at: "2026-12-11T10:05:00Z",
      },
      idempotent_replay: false,
    });

    const { container } = render(<DirectMessagingWorkspace />);
    expect(await screen.findByText("Chọn một cuộc trò chuyện")).toBeInTheDocument();
    expect(getThreadMock).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /REQ-4F667D/ }));
    expect(await screen.findByTestId("messages-chat-log")).toBeInTheDocument();
    expect(container.querySelector('input[type="file"]')).toBeNull();

    // Blank submission triggers text-only validation error
    await user.click(screen.getByRole("button", { name: /Gửi tin nhắn/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/1 đến 2\.000 ký tự/i);

    // Valid send appends message and clears input
    await user.type(screen.getByLabelText(/Nhập tin nhắn văn bản/i), "Tối thứ 4 học lúc 19:00 ạ.");
    await user.click(screen.getByRole("button", { name: /Gửi tin nhắn/i }));
    await waitFor(() => {
      expect(
        within(screen.getByTestId("messages-chat-log")).getByText("Tối thứ 4 học lúc 19:00 ạ."),
      ).toBeInTheDocument();
    });

    // Switch to locked thread -> locked panel, no composer
    await user.click(screen.getByText(/Tiếng Anh lớp 7/i));
    expect(await screen.findByTestId("messages-locked-panel")).toBeInTheDocument();
    expect(screen.queryByTestId("messages-composer")).toBeNull();

    // Switch to cancelled thread -> cancelled deleted panel, no composer
    await user.click(screen.getByText(/Vật lý lớp 11/i));
    expect(await screen.findByTestId("messages-cancelled-panel")).toBeInTheDocument();
    expect(screen.getByText(/Cuộc trò chuyện đã bị hủy/i)).toBeInTheDocument();
  });

  it("renders compact ThreadStatusBadge pills with tooltips and preserves locked_disputed historical preview", async () => {
    listThreadsMock.mockResolvedValue({
      role: "learner",
      items: [ACTIVE_THREAD, LOCKED_THREAD, DISPUTED_THREAD, CANCELLED_THREAD],
    });

    const { container } = render(<DirectMessagingWorkspace />);
    const list = within(await screen.findByTestId("messages-thread-list"));

    expect(container.querySelectorAll("button div, button p")).toHaveLength(0);

    const activeBtn = list.getByRole("button", { name: /REQ-4F667D/ });
    const lockedBtn = list.getByRole("button", { name: /REQ-LOCK01/ });
    const disputedBtn = list.getByRole("button", { name: /REQ-DISP01/ });
    const cancelledBtn = list.getByRole("button", { name: /REQ-CANC01/ });

    // Active thread omits badge
    expect(within(activeBtn).queryByText(ACTIVE_THREAD.status_label)).toBeNull();
    expect(activeBtn.querySelector("[title]")).toBeNull();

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

    assertCompactBadge(lockedBtn, "Chờ đóng phí", LOCKED_THREAD.status_label, [
      "border-[var(--warning-line)]",
      "bg-[var(--warning-bg)]",
      "text-[var(--warning)]",
    ]);
    expect(within(lockedBtn).getByText("REQ-LOCK01 · Tiếng Anh lớp 7")).toBeInTheDocument();

    assertCompactBadge(disputedBtn, "Đang tranh chấp", DISPUTED_THREAD.status_label, [
      "border-[var(--warning-line)]",
      "bg-[var(--warning-bg)]",
      "text-[var(--warning)]",
    ]);
    expect(
      within(disputedBtn).getByText("REQ-DISP01 · Lịch sử tin nhắn trước tranh chấp"),
    ).toBeInTheDocument();

    assertCompactBadge(cancelledBtn, "Lớp đã hủy", CANCELLED_THREAD.status_label, [
      "border-[var(--error-line)]",
      "bg-[var(--error-bg)]",
      "text-[var(--error)]",
    ]);
    expect(within(cancelledBtn).getByText("REQ-CANC01 · Vật lý lớp 11")).toBeInTheDocument();
  });
});
