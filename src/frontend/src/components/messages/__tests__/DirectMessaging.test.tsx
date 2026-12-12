import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DirectMessagingWorkspace } from "../DirectMessagingWorkspace";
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

vi.mock("@/lib/messages/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/messages/api")>("@/lib/messages/api");
  return {
    ...actual,
    listMessageThreads: (...args: unknown[]) => listThreadsMock(...args),
    getMessageThread: (...args: unknown[]) => getThreadMock(...args),
    sendClassMessage: (...args: unknown[]) => sendMsgMock(...args),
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

describe("DirectMessagingWorkspace (UC-20)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.isAdmin = false;
    mockAuth.mode = "learner";
  });

  it("blocks Admin with NFR-11 privacy notice and fires zero API calls", () => {
    mockAuth.isAdmin = true;
    render(<DirectMessagingWorkspace />);
    expect(screen.getByText(/Không có quyền truy cập tin nhắn riêng tư/i)).toBeInTheDocument();
    expect(listThreadsMock).not.toHaveBeenCalled();
  });

  it("renders empty state when participant has zero engagements", async () => {
    listThreadsMock.mockResolvedValue({ role: "learner", items: [] });
    render(<DirectMessagingWorkspace />);
    expect(await screen.findByTestId("messages-empty-state")).toBeInTheDocument();
    expect(screen.getByText(/Bạn chưa có cuộc trò chuyện nào/i)).toBeInTheDocument();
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
});
