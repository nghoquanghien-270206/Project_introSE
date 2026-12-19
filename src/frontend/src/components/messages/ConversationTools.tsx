"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { BellOff, ChevronDown, ChevronRight, Ellipsis, Mail, MessagesSquare, Pin, Trash2, UserRound } from "lucide-react";
import type { MessagePreferenceAction, MessageThreadSummary } from "@/lib/messages/types";
import { ChatPopup } from "./ChatPopup";
import { isInboxToggle } from "./useChatInbox";

const outline = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";
const actionRow = `flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm font-medium hover:bg-[var(--soft)] disabled:opacity-60 ${outline}`;

function useChatDisclosure() {
  const anchor = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) anchor.current?.focus({ preventScroll: true });
  }, []);
  return { anchor, id, open, setOpen, close };
}

type PreferenceProps = {
  thread: MessageThreadSummary;
  onAction: (action: MessagePreferenceAction) => Promise<boolean>;
  busy: boolean;
};

export function getInitials(name: string): string {
  const words = (name.trim().match(/\p{L}+/gu) || []).filter(Boolean);
  if (words.length === 0) return "TB";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
}

export function getCompactStatusLabel(
  state: MessageThreadSummary["chat_state"],
  fallback: string,
): string {
  switch (state) {
    case "locked_before_fee":
      return "Chờ đóng phí";
    case "locked_disputed":
      return "Đang tranh chấp";
    case "cancelled_deleted":
      return "Lớp đã hủy";
    default:
      return fallback;
  }
}

export function ThreadStatusBadge({ thread }: { thread: MessageThreadSummary }) {
  if (thread.chat_state === "active") return null;
  const toneClass =
    thread.chat_state === "cancelled_deleted"
      ? "border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]"
      : "border-[var(--warning-line)] bg-[var(--warning-bg)] text-[var(--warning)]";
  const label = getCompactStatusLabel(thread.chat_state, thread.status_label);
  return (
    <span
      title={thread.status_label}
      className={`inline-flex max-w-full items-center overflow-hidden rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-sm font-bold leading-5 ${toneClass}`}
    >
      <span className="truncate">{label}</span>
    </span>
  );
}

export function UnreadBadge({ count, launcher = false }: { count: number; launcher?: boolean }) {
  if (!Number.isSafeInteger(count) || count < 1) return null;
  return (
    <span className={launcher
      ? "absolute -top-1.5 -end-1.5 z-10 inline-grid min-h-5 min-w-5 place-content-center rounded-full border-2 border-white bg-[var(--error)] px-1 text-xs font-bold leading-none text-white [font-variant-numeric:tabular-nums]"
      : "inline-grid min-h-5 min-w-5 shrink-0 place-content-center rounded-full bg-[var(--accent)] px-1.5 text-xs font-bold leading-none text-white [font-variant-numeric:tabular-nums]"}
    >
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{count} tin nhắn chưa đọc</span>
    </span>
  );
}

export function ThreadIndicators({ thread }: { thread: MessageThreadSummary }) {
  return (
    <>
      <UnreadBadge count={thread.unread_count ?? 0} />
      {thread.is_pinned || thread.is_muted ? (
        <span className="flex shrink-0 flex-col gap-1 text-[var(--muted)]">
          {thread.is_pinned && <Pin size={15} role="img" aria-label="Đã ghim" className="rotate-45" />}
          {thread.is_muted && <BellOff size={15} role="img" aria-label="Đã tắt thông báo" />}
        </span>
      ) : null}
    </>
  );
}

export function ThreadActions({ thread, onAction, busy }: PreferenceProps) {
  const { anchor, id, open, setOpen, close } = useChatDisclosure();
  const [confirmHide, setConfirmHide] = useState(false);
  const confirmation = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirmHide && open) confirmation.current?.focus({ preventScroll: true });
  }, [confirmHide, open]);

  const apply = async (action: MessagePreferenceAction) => {
    if (isInboxToggle(action)) {
      close(true);
      void onAction(action);
      return;
    }
    if (await onAction(action)) close(true);
  };
  const actions = [
    { Icon: Mail, label: "Đánh dấu chưa đọc", action: "mark_unread" },
    { Icon: Pin, label: thread.is_pinned ? "Bỏ ghim" : "Ghim", action: thread.is_pinned ? "unpin" : "pin" },
    { Icon: BellOff, label: thread.is_muted ? "Bật thông báo" : "Tắt thông báo", action: thread.is_muted ? "unmute" : "mute" },
    { Icon: Trash2, label: "Xóa cuộc trò chuyện", action: "hide" },
  ] as const;
  const cancelled = thread.chat_state === "cancelled_deleted";
  const visibleActions = cancelled ? actions.filter(({ action }) => action === "hide") : actions;
  const label = `Tùy chọn cuộc trò chuyện với ${thread.counterpart_name}`;

  return (
    <>
      <button type="button" ref={anchor} aria-label={label} aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined}
        onClick={() => { setConfirmHide(false); setOpen(!open); }}
        className="tb-thread-options absolute end-1 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-[var(--muted)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]">
        <span className="grid size-8 place-items-center rounded-full border border-[var(--line)] bg-[var(--surface)] shadow-sm">
          <Ellipsis aria-hidden="true" size={16} strokeWidth={2.5} />
        </span>
      </button>
      {open ? (
        <ChatPopup id={id} label={label} anchor={anchor} align="end" width={218} onClose={close}>
          {confirmHide ? (
            <div className="space-y-2 px-2 py-1.5 text-sm">
              <p className="font-bold">Xóa cuộc trò chuyện khỏi hộp thư của bạn?</p>
              <p className="text-[var(--muted)]">
                {cancelled
                  ? "Thao tác này chỉ ẩn lớp đã hủy khỏi hộp thư của bạn."
                  : "Người kia vẫn giữ lịch sử. Có tin nhắn mới thì cuộc trò chuyện sẽ xuất hiện lại."}
              </p>
              <button ref={confirmation} type="button" onClick={() => close(true)} className={actionRow}>Giữ lại</button>
              <button type="button" disabled={busy} onClick={() => void apply("hide")}
                className={`${actionRow} text-[var(--error)]`}>Xóa khỏi hộp thư</button>
            </div>
          ) : visibleActions.map(({ Icon, label: actionLabel, action }) => (
            <button key={action} type="button" disabled={busy}
              onClick={() => action === "hide" ? setConfirmHide(true) : void apply(action)}
              className={`${actionRow} ${action === "hide" ? "text-[var(--error)]" : ""}`}>
              <Icon aria-hidden="true" size={16} className="shrink-0" />{actionLabel}
            </button>
          ))}
        </ChatPopup>
      ) : null}
    </>
  );
}

export function CounterpartMenu({ thread, onAction, busy, onNavigate }: PreferenceProps & { onNavigate?: () => void }) {
  const { anchor, id, open, setOpen, close } = useChatDisclosure();
  const tutorId = thread.counterpart_public_tutor_profile_id;
  const href = tutorId ? `/tutors/${encodeURIComponent(tutorId)}`
    : thread.conversation_id ? `/messages?thread=${encodeURIComponent(thread.engagement_id)}&view=profile` : null;
  if (!href && !thread.conversation_id) return <h3 className="min-w-0 break-words text-base font-bold">{thread.counterpart_name}</h3>;

  return (
    <>
      <button type="button" ref={anchor} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
        aria-label={`Tùy chọn với ${thread.counterpart_name}`} onClick={() => setOpen(!open)}
        className={`flex min-h-11 max-w-full items-center gap-1.5 rounded-lg px-1.5 text-left font-bold text-[var(--ink)] hover:bg-[var(--soft)] hover:text-[var(--accent)] aria-expanded:bg-[var(--soft)] ${outline}`}>
        <span className="min-w-0 truncate">{thread.counterpart_name}</span>
        <ChevronDown aria-hidden="true" size={15} className="shrink-0 text-[var(--muted)]" />
      </button>
      {open ? (
        <ChatPopup id={id} label={`Thông báo và hồ sơ: ${thread.counterpart_name}`} anchor={anchor} width={246} onClose={close}>
          <div className="border-b border-[var(--line)] px-2.5 pb-2 pt-1.5">
            <span className="block truncate text-sm font-bold">{thread.counterpart_name}</span>
          </div>
          {thread.conversation_id ? (
            <button type="button" role="switch" aria-label="Tắt thông báo" aria-checked={Boolean(thread.is_muted)}
              aria-disabled={busy} onClick={() => { if (!busy) void onAction(thread.is_muted ? "unmute" : "mute"); }}
              className={`${actionRow} justify-between aria-disabled:opacity-60`}>
              <span>Tắt thông báo</span>
              <span aria-hidden="true" className={`relative h-5 w-9 shrink-0 rounded-full ${thread.is_muted ? "bg-[var(--accent)]" : "bg-[var(--muted)]"}`}>
                <span className={`absolute inset-y-0.5 h-4 w-4 rounded-full bg-white ${thread.is_muted ? "end-0.5" : "start-0.5"}`} />
              </span>
            </button>
          ) : null}
          {href ? (
            <Link href={href} onClick={() => { close(false); onNavigate?.(); }} className={`${actionRow} justify-between`}>
              <span>Xem hồ sơ</span>
              <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-[var(--muted)]" />
            </Link>
          ) : null}
        </ChatPopup>
      ) : null}
    </>
  );
}

export function CounterpartIdentity({ thread }: { thread: MessageThreadSummary }) {
  return (
    <div className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5">
      <div aria-hidden="true" className="mb-3 inline-grid h-12 w-12 place-content-center rounded-full bg-[var(--soft)] text-[var(--accent)]">
        <UserRound size={22} />
      </div>
      <h2 className="break-words text-lg font-bold text-[var(--ink)]">{thread.counterpart_name}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{thread.counterpart_role_label}</p>
    </div>
  );
}

export function EmptyConversation() {
  return (
    <div className="tb-chat-log grid min-h-48 min-w-0 flex-1 place-items-center p-6 text-center">
      <div className="max-w-xs space-y-2">
        <div aria-hidden="true" className="mx-auto mb-3 inline-grid h-14 w-14 place-content-center rounded-2xl bg-[var(--soft)] text-[var(--accent)]">
          <MessagesSquare size={27} />
        </div>
        <p className="font-bold text-[var(--ink)]">Chọn một cuộc trò chuyện</p>
        <p className="text-sm text-[var(--muted)]">Mở một mục trong danh sách để xem tin nhắn.</p>
      </div>
    </div>
  );
}

export function OwnMessageAction({ onHide, busy }: { onHide: () => Promise<boolean>; busy: boolean }) {
  const [confirming, setConfirming] = useState(false);
  return confirming ? (
    <div className="flex flex-wrap items-center gap-1 text-sm">
      <span className="text-[var(--muted)]">Chỉ xóa ở phía bạn.</span>
      <button type="button" disabled={busy} className={`min-h-11 rounded-md px-2 font-semibold text-[var(--error)] hover:bg-[var(--error-bg)] ${outline}`}
        onClick={() => void onHide().then((ok) => { if (ok) setConfirming(false); })}>Xóa tin</button>
      <button type="button" className={`min-h-11 rounded-md px-2 font-semibold hover:bg-[var(--soft)] ${outline}`}
        onClick={() => setConfirming(false)}>Giữ tin</button>
    </div>
  ) : (
    <button type="button" disabled={busy} aria-label="Xóa tin nhắn ở phía bạn" title="Xóa tin nhắn ở phía bạn"
      onClick={() => setConfirming(true)}
      className={`inline-grid min-h-11 min-w-11 place-content-center rounded-md text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--error)] ${outline}`}>
      <Trash2 size={15} aria-hidden="true" />
    </button>
  );
}
