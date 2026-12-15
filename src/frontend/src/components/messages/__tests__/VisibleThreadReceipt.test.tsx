import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useVisibleThreadReceipt, waitForChatReceipt } from "../useChatInbox";
import type { ClassMessageItem, MessagePreferenceResponse, MessageThreadSummary } from "@/lib/messages/types";

const update = vi.hoisted(() => vi.fn());
vi.mock("@/lib/messages/api", () => ({ updateMessagePreference: update }));
afterEach(() => vi.unstubAllGlobals());

test("only one visible read is in flight when another message arrives or another pane observes the same class", async () => {
  vi.stubGlobal("IntersectionObserver", class {
    private callback: (entries: Array<{ isIntersecting: boolean }>) => void;
    constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) { this.callback = callback; }
    observe() { this.callback([{ isIntersecting: true }]); }
    disconnect() {}
  });
  const summary = { engagement_id: "receipt-test", conversation_id: "conversation", unread_count: 1 } as MessageThreadSummary;
  const end = { current: document.createElement("div") };
  const hold = { current: null as string | null };
  const onReceipt = vi.fn();
  let resolveReceipt!: (value: MessagePreferenceResponse) => void;
  update.mockReturnValueOnce(new Promise<MessagePreferenceResponse>((resolve) => { resolveReceipt = resolve; }));
  const message = (id: string) => ({ id, conversation_id: "conversation" }) as ClassMessageItem;
  const useReceiptFixture = (id: string) => useVisibleThreadReceipt({
    visible: true, summary, messages: [message(id)], end, hold, onReceipt,
  });
  const first = renderHook(useReceiptFixture, { initialProps: "m1" });
  const second = renderHook(useReceiptFixture, { initialProps: "m2" });
  first.rerender("m2");
  expect(update).toHaveBeenCalledTimes(1);
  expect(update).toHaveBeenCalledWith("receipt-test", "mark_read", "m1");
  hold.current = "receipt-test";
  const waiting = vi.fn();
  const idle = waitForChatReceipt("receipt-test").then(waiting);
  expect(waiting).not.toHaveBeenCalled();
  await act(async () => {
    resolveReceipt({ thread: { ...summary, unread_count: 0 }, total_unread_count: 0 });
    await idle;
  });
  await waitFor(() => expect(waiting).toHaveBeenCalledOnce());
  expect(onReceipt).not.toHaveBeenCalled();
  second.unmount();
  first.unmount();
});
