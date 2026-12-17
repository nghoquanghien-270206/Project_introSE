import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { AssistantChatResponse } from "@/lib/ai/types";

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

const sendAssistantMessageMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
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

vi.mock("@/lib/ai/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/ai/api")>("@/lib/ai/api");
  return {
    ...actual,
    sendAssistantMessage: (...args: unknown[]) => sendAssistantMessageMock(...args),
  };
});

import { AssistantApiError } from "@/lib/ai/api";
import { clearAssistantSession } from "@/lib/ai/session";
import {
  resetAssistantSessionForTests,
  TutorAssistantConversationPane,
} from "../TutorSearchAssistantWidget";

describe("TutorAssistantConversationPane", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAssistantSessionForTests();
    authState.user = null;
    authState.profile = null;
    authState.mode = "learner";
    authState.isAdmin = false;
    authState.isLoading = false;
  });

  test("preserves transcript and criteria in tab memory across Dùng bộ lọc and remount", async () => {
    const firstCriteria = {
      subject: "Toán",
      grade: "Lớp 9",
      grade_level: "grade_9" as const,
      applicant_groups: ["student" as const],
      teaching_area: "Quận 1",
    };
    const firstResponse: AssistantChatResponse = {
      intent: "tutor_search",
      status: "ok",
      reply: "Mình đã tìm được gia sư Toán lớp 9 ở Quận 1 cho bạn.",
      criteria: firstCriteria,
      displayed_count: 0,
      tutors: [],
      handoff: {
        filter_url: "/tutors?subject=To%C3%A1n&grade=grade_9&area=Qu%E1%BA%ADn+1",
        support_url: null,
      },
      tools_invoked: ["search_public_tutors"],
    };
    const secondResponse: AssistantChatResponse = {
      intent: "tutor_search",
      status: "ok",
      reply: "Mình đã lọc lại ở Quận 3 cho bạn.",
      criteria: { ...firstCriteria, teaching_area: "Quận 3" },
      displayed_count: 0,
      tutors: [],
      handoff: { filter_url: "/tutors", support_url: null },
      tools_invoked: ["search_public_tutors"],
    };
    sendAssistantMessageMock
      .mockResolvedValueOnce(firstResponse)
      .mockResolvedValueOnce(secondResponse);

    const user = userEvent.setup();
    const onNavigateAway = vi.fn();
    const { unmount } = render(
      <TutorAssistantConversationPane embedded onNavigateAway={onNavigateAway} />,
    );

    await user.type(
      screen.getByLabelText("Nhắn cho trợ lý"),
      "Tìm gia sư sinh viên dạy Toán lớp 9 ở Quận 1",
    );
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));

    expect(
      await screen.findByText("Mình đã tìm được gia sư Toán lớp 9 ở Quận 1 cho bạn."),
    ).toBeInTheDocument();

    const filterLink = screen.getByRole("link", { name: "Dùng bộ lọc" });
    expect(filterLink).toHaveAttribute(
      "href",
      "/tutors?subject=To%C3%A1n&grade=grade_9&area=Qu%E1%BA%ADn+1",
    );
    await user.click(filterLink);
    expect(onNavigateAway).toHaveBeenCalledTimes(1);

    unmount();
    render(<TutorAssistantConversationPane embedded />);

    expect(
      screen.getByText("Mình đã tìm được gia sư Toán lớp 9 ở Quận 1 cho bạn."),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Chỉ ở Quận 3 thôi");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));

    await waitFor(() => expect(sendAssistantMessageMock).toHaveBeenCalledTimes(2));
    expect(sendAssistantMessageMock.mock.calls[1][0]).toEqual({
      message: "Chỉ ở Quận 3 thôi",
      context: firstCriteria,
    });
  });

  test("clears saved session snapshot when clicking Bắt đầu lại before remount", async () => {
    sendAssistantMessageMock.mockResolvedValueOnce({
      intent: "tutor_search",
      status: "ok",
      reply: "Kết quả tìm gia sư Lý lớp 10.",
      criteria: { subject: "Lý", grade_level: "grade_10", applicant_groups: ["student"] },
      displayed_count: 0,
      tutors: [],
      handoff: { filter_url: "/tutors", support_url: null },
      tools_invoked: [],
    } satisfies AssistantChatResponse);

    const user = userEvent.setup();
    const { unmount } = render(<TutorAssistantConversationPane embedded />);

    await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Tìm gia sư Lý lớp 10");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    expect(await screen.findByText("Kết quả tìm gia sư Lý lớp 10.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Bắt đầu lại" }));
    expect(screen.queryByText("Kết quả tìm gia sư Lý lớp 10.")).not.toBeInTheDocument();

    unmount();
    render(<TutorAssistantConversationPane embedded />);

    expect(screen.queryByText("Kết quả tìm gia sư Lý lớp 10.")).not.toBeInTheDocument();
    expect(
      screen.getByText(/Chào bạn! Bạn muốn gia sư là sinh viên, giáo viên hay cả hai\?/),
    ).toBeInTheDocument();
  });

  test("starts a fresh transcript when user.id changes", async () => {
    authState.user = { id: "user-1" };
    authState.profile = { id: "user-1" };
    sendAssistantMessageMock.mockResolvedValueOnce({
      intent: "policy_answer",
      status: "ok",
      reply: "Phản hồi riêng cho tài khoản user-1.",
      criteria: {},
      displayed_count: 0,
      tutors: [],
      handoff: { support_url: null },
      tools_invoked: [],
    } satisfies AssistantChatResponse);

    const user = userEvent.setup();
    const { rerender } = render(<TutorAssistantConversationPane embedded />);

    await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Phí môi giới áp dụng thế nào?");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    expect(await screen.findByText("Phản hồi riêng cho tài khoản user-1.")).toBeInTheDocument();

    authState.user = { id: "user-2" };
    authState.profile = { id: "user-2" };
    rerender(<TutorAssistantConversationPane embedded />);

    expect(screen.queryByText("Phản hồi riêng cho tài khoản user-1.")).not.toBeInTheDocument();
    expect(
      screen.getByText(/Chào bạn! Bạn muốn gia sư là sinh viên, giáo viên hay cả hai\?/),
    ).toBeInTheDocument();
  });

  test("starts a fresh transcript when clearAssistantSession runs before remounting with same user.id", async () => {
    authState.user = { id: "user-1" };
    authState.profile = { id: "user-1" };
    sendAssistantMessageMock.mockResolvedValueOnce({
      intent: "policy_answer",
      status: "ok",
      reply: "Lịch sử trước khi đăng xuất.",
      criteria: {},
      displayed_count: 0,
      tutors: [],
      handoff: { support_url: null },
      tools_invoked: [],
    } satisfies AssistantChatResponse);

    const user = userEvent.setup();
    const { unmount } = render(<TutorAssistantConversationPane embedded />);

    await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Phí môi giới áp dụng thế nào?");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    expect(await screen.findByText("Lịch sử trước khi đăng xuất.")).toBeInTheDocument();

    unmount();
    clearAssistantSession();
    render(<TutorAssistantConversationPane embedded />);

    expect(screen.queryByText("Lịch sử trước khi đăng xuất.")).not.toBeInTheDocument();
    expect(
      screen.getByText(/Chào bạn! Bạn muốn gia sư là sinh viên, giáo viên hay cả hai\?/),
    ).toBeInTheDocument();
  });

  test("does not leave an orphan user bubble when unmounted mid-request", async () => {
    sendAssistantMessageMock.mockImplementationOnce(() => new Promise(() => {}));

    const user = userEvent.setup();
    const { unmount } = render(<TutorAssistantConversationPane embedded />);

    await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Câu hỏi đang gửi dở");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    expect(screen.getByText("Câu hỏi đang gửi dở")).toBeInTheDocument();

    unmount();
    render(<TutorAssistantConversationPane embedded />);

    expect(screen.queryByText("Câu hỏi đang gửi dở")).not.toBeInTheDocument();
  });

  test("restores error banner and Thử lại action after API error and remount", async () => {
    sendAssistantMessageMock.mockRejectedValueOnce(
      new AssistantApiError("Máy chủ AI tạm thời quá tải.", {
        status: 504,
        code: "AI_TIMEOUT",
        criteria: { subject: "Toán" },
      }),
    );

    const user = userEvent.setup();
    const { unmount } = render(<TutorAssistantConversationPane embedded />);

    await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Chỉ ở Quận 1 thôi");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    expect(await screen.findByText("Máy chủ AI tạm thời quá tải.")).toBeInTheDocument();

    unmount();
    render(<TutorAssistantConversationPane embedded />);

    expect(screen.getByText("Máy chủ AI tạm thời quá tải.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nhắn cho trợ lý")).toHaveValue("Chỉ ở Quận 1 thôi");
  });

  test("renders Mở kênh Hỗ trợ as direct link for signed-in users and prompts sign-in cleanly for guests", async () => {
    authState.user = { id: "learner-1" };
    authState.profile = { id: "learner-1" };
    sendAssistantMessageMock.mockResolvedValue({
      intent: "policy_answer",
      status: "ok",
      reply: "Mình chưa thể tự tính số tiền hoàn cho từng lớp học cụ thể được.",
      criteria: {},
      displayed_count: 0,
      tutors: [],
      handoff: { support_url: "/support/new" },
      tools_invoked: ["search_policy_catalogue"],
    } satisfies AssistantChatResponse);

    const user = userEvent.setup();
    const onNavigateAway = vi.fn();
    const { unmount } = render(
      <TutorAssistantConversationPane embedded onNavigateAway={onNavigateAway} />,
    );

    await user.type(
      screen.getByLabelText("Nhắn cho trợ lý"),
      "Tính giúp mình số tiền hoàn bảo hiểm nếu lớp học đã dạy 3 buổi rồi hủy?",
    );
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));

    const supportLink = await screen.findByRole("link", { name: "Mở kênh Hỗ trợ" });
    expect(supportLink).toHaveAttribute("href", "/support/new");
    await user.click(supportLink);
    expect(onNavigateAway).toHaveBeenCalledTimes(1);

    unmount();
    resetAssistantSessionForTests();
    authState.user = null;
    authState.profile = null;
    onNavigateAway.mockClear();

    const onRequireSignIn = vi.fn();
    const { unmount: unmountGuestWithProp } = render(
      <TutorAssistantConversationPane
        embedded
        onNavigateAway={onNavigateAway}
        onRequireSignIn={onRequireSignIn}
      />,
    );

    await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Tính hoàn tiền lớp");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    await user.click(await screen.findByRole("button", { name: "Mở kênh Hỗ trợ" }));

    expect(onRequireSignIn).toHaveBeenCalledWith("/support/new");
    expect(onNavigateAway).not.toHaveBeenCalled();

    unmountGuestWithProp();
    render(<TutorAssistantConversationPane embedded={false} />);
    await user.click(screen.getByRole("button", { name: "Mở kênh Hỗ trợ" }));
    expect(screen.getByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeInTheDocument();
  });

  test("rejects non-internal support_url handoff and falls back to /support/new", async () => {
    const user = userEvent.setup();
    for (const unsafeUrl of [
      "https://evil.example/phish",
      "/support/../admin",
      "//evil.example/support/x",
      "javascript:alert(1)",
    ]) {
      authState.user = { id: "learner-1" };
      authState.profile = { id: "learner-1" };
      sendAssistantMessageMock.mockResolvedValueOnce({
        intent: "policy_answer",
        status: "ok",
        reply: "Bạn gửi hỗ trợ nhé.",
        criteria: {},
        displayed_count: 0,
        tutors: [],
        handoff: { support_url: unsafeUrl },
        tools_invoked: [],
      } satisfies AssistantChatResponse);

      const { unmount } = render(<TutorAssistantConversationPane embedded />);
      await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Hỏi chính sách");
      await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));

      expect(await screen.findByRole("link", { name: "Mở kênh Hỗ trợ" })).toHaveAttribute(
        "href",
        "/support/new",
      );

      unmount();
      resetAssistantSessionForTests();
    }

    authState.user = null;
    authState.profile = null;
    const onRequireSignIn = vi.fn();
    sendAssistantMessageMock.mockResolvedValueOnce({
      intent: "policy_answer",
      status: "ok",
      reply: "Bạn gửi hỗ trợ nhé.",
      criteria: {},
      displayed_count: 0,
      tutors: [],
      handoff: { support_url: "/support/../admin" },
      tools_invoked: [],
    } satisfies AssistantChatResponse);

    render(<TutorAssistantConversationPane embedded onRequireSignIn={onRequireSignIn} />);
    await user.type(screen.getByLabelText("Nhắn cho trợ lý"), "Hỏi chính sách khách");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn trợ lý" }));
    await user.click(await screen.findByRole("button", { name: "Mở kênh Hỗ trợ" }));

    expect(onRequireSignIn).toHaveBeenCalledWith("/support/new");
  });
});
