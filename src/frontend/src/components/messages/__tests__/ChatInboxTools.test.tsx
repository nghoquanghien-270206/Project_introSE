import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { ChatMarkdown } from "../ChatMarkdown";
import { CounterpartMenu, OwnMessageAction, ThreadActions, UnreadBadge } from "../ConversationTools";
import { submitMessageOnEnter } from "../messageComposer";
import type { MessageThreadSummary } from "@/lib/messages/types";

const thread: MessageThreadSummary = {
  engagement_id: "eng-1", conversation_id: "thread-1", class_title: "Toán", class_code: "L1",
  subject: "Toán", engagement_status: "assigned", chat_state: "active", status_label: "Đang mở",
  counterpart_name: "Trang", counterpart_role_label: "Gia sư",
  counterpart_public_tutor_profile_id: "tutor-profile-id", last_message_preview: null,
  last_message_at: null, updated_at: "2026-12-15T00:00:00Z",
};

describe("Chat inbox controls", () => {
  test("only numerically positive, authoritative unread counts produce badges", () => {
    const { rerender } = render(<UnreadBadge count={1} />);
    expect(screen.getByText("1 tin nhắn chưa đọc")).toBeInTheDocument();
    rerender(<UnreadBadge count={13} launcher />);
    expect(screen.getByText("13 tin nhắn chưa đọc").parentElement).toHaveClass("-top-1.5", "-end-1.5");
    rerender(<UnreadBadge count={0} launcher />);
    expect(screen.queryByText(/tin nhắn chưa đọc/)).toBeNull();
  });

  test("exposes separate unread, pin, mute and self-only removal actions", async () => {
    const user = userEvent.setup();
    const action = vi.fn(async () => true);
    render(<ThreadActions thread={{ ...thread, is_pinned: true, is_muted: true }} busy={false} onAction={action} />);
    const summary = screen.getByLabelText("Tùy chọn cuộc trò chuyện với Trang");
    await user.click(summary);
    await user.click(screen.getByRole("button", { name: "Bật thông báo" }));
    expect(action).toHaveBeenCalledWith("unmute");
    expect(summary).toHaveFocus();
    await user.click(summary);
    await user.click(screen.getByRole("button", { name: "Bỏ ghim" }));
    expect(action).toHaveBeenCalledWith("unpin");
    await user.click(summary);
    await user.click(screen.getByRole("button", { name: "Đánh dấu chưa đọc" }));
    expect(action).toHaveBeenCalledWith("mark_unread");
    await user.click(summary);
    await user.click(screen.getByRole("button", { name: "Xóa cuộc trò chuyện" }));
    expect(action).not.toHaveBeenCalledWith("hide");
    expect(screen.getByRole("button", { name: "Giữ lại" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Xóa khỏi hộp thư" }));
    expect(action).toHaveBeenLastCalledWith("hide");
  });

  test("header menu keeps identity separate and switches mute without leaving the conversation", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn(async () => true);
    const { rerender } = render(<CounterpartMenu thread={thread} busy={false} onAction={onAction} />);
    expect(screen.queryByRole("link")).toBeNull();
    const trigger = screen.getByRole("button", { name: "Tùy chọn với Trang" });
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Xem hồ sơ" })).toHaveAttribute("href", "/tutors/tutor-profile-id");
    const mute = screen.getByRole("switch", { name: "Tắt thông báo" });
    expect(mute).toHaveFocus();
    expect(mute).toHaveAttribute("aria-checked", "false");
    await user.keyboard(" ");
    expect(onAction).toHaveBeenCalledWith("mute");
    rerender(<CounterpartMenu thread={{ ...thread, is_muted: true }} busy={false} onAction={onAction} />);
    expect(mute).toHaveAttribute("aria-checked", "true");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();

    rerender(<CounterpartMenu thread={{ ...thread, engagement_id: "other", counterpart_role_label: "Người học", counterpart_public_tutor_profile_id: null }} busy={false} onAction={onAction} />);
    await user.click(trigger);
    expect(screen.getByRole("link", { name: "Xem hồ sơ" })).toHaveAttribute("href", "/messages?thread=other&view=profile");
    expect(screen.queryByText("Người học")).toBeNull();
    await user.click(document.body);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  test("individual hide explicitly applies only locally and waits for confirmation", async () => {
    const hide = vi.fn(async () => true);
    const user = userEvent.setup();
    render(<OwnMessageAction onHide={hide} busy={false} />);
    await user.click(screen.getByRole("button", { name: "Xóa tin nhắn ở phía bạn" }));
    expect(hide).not.toHaveBeenCalled();
    expect(screen.getByText("Chỉ xóa ở phía bạn.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xóa tin", exact: true }));
    expect(hide).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.getByRole("button", { name: "Xóa tin nhắn ở phía bạn" })).toBeInTheDocument());
  });

  test("composer Enter submits once; Shift+Enter, IME and repeat do not", async () => {
    const send = vi.fn();
    const user = userEvent.setup();
    const view = render(<form onSubmit={(event) => { event.preventDefault(); send(); }}>
      <textarea aria-label="Tin nhắn" onKeyDown={submitMessageOnEnter} />
    </form>);
    const field = view.getByRole("textbox");
    await user.type(field, "Xin chào");
    fireEvent.keyDown(field, { key: "Enter", isComposing: true, cancelable: true });
    fireEvent.keyDown(field, { key: "Enter", keyCode: 229, cancelable: true });
    fireEvent.keyDown(field, { key: "Enter", repeat: true, cancelable: true });
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    expect(field).toHaveValue("Xin chào\n");
    expect(send).not.toHaveBeenCalled();
    await user.keyboard("{Enter}");
    expect(send).toHaveBeenCalledOnce();
  });

  test("Markdown uses headings, code, breaks and lists without injecting or fetching rich HTML", () => {
    const markdown = [
      "### Ôn tập", "", "Dòng **đậm**", "Dòng *nghiêng* và `x=1`", "", "- mục 1", "- mục 2", "",
      "[Hồ sơ](/tutors/test) [Nguồn](https://example.test/guide) [Không mở](ftp://example.test/guide)", "",
      "![Không tải](https://example.test/image.png)", "", "<button>Mã HTML</button>",
    ].join("\n");
    const { container } = render(<ChatMarkdown body={markdown} />);
    expect(screen.getByText("Ôn tập")).toHaveClass("font-bold");
    expect(container.querySelector("strong")).toHaveTextContent("đậm");
    expect(container.querySelector("em")).toHaveTextContent("nghiêng");
    expect(container.querySelector("code")).toHaveTextContent("x=1");
    expect(container.querySelector("br")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Hồ sơ" })).toHaveAttribute("href", "/tutors/test");
    expect(screen.getByRole("link", { name: "Nguồn" })).toHaveAttribute("rel", "noreferrer noopener");
    expect(screen.getByText("Không mở").tagName).toBe("SPAN");
    expect(container.querySelector("img, button")).toBeNull();
  });
});
