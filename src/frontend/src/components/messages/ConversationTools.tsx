"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { BellOff, ChevronDown, Ellipsis, Mail, Pin, Trash2, UserRound } from "lucide-react";
import type { MessagePreferenceAction, MessageThreadSummary } from "@/lib/messages/types";

const outline = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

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

export function ThreadActions({ thread, onAction, busy }: { thread: MessageThreadSummary; onAction: (action: MessagePreferenceAction) => Promise<boolean>; busy: boolean }) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  const [confirmHide, setConfirmHide] = useState(false);
  const id = useId();
  const confirmation = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!confirmHide) return;
    confirmation.current?.focus();
  }, [confirmHide]);

  const close = () => {
    if (disclosure.current) disclosure.current.open = false;
    setConfirmHide(false);
    trigger.current?.focus();
  };
  const apply = async (action: MessagePreferenceAction) => {
    const complete = await onAction(action);
    if (complete) close();
  };
  const actions = [
    { Icon: Mail, label: "Đánh dấu chưa đọc", action: "mark_unread" },
    { Icon: Pin, label: thread.is_pinned ? "Bỏ ghim" : "Ghim", action: thread.is_pinned ? "unpin" : "pin" },
    { Icon: BellOff, label: thread.is_muted ? "Bật thông báo" : "Tắt thông báo", action: thread.is_muted ? "unmute" : "mute" },
    { Icon: Trash2, label: "Xóa cuộc trò chuyện", action: "hide" },
  ] as const;
  return (
    <details ref={disclosure} onToggle={(event) => { if (!event.currentTarget.open) setConfirmHide(false); }}
      onKeyDown={(event) => { if (event.key === "Escape" && disclosure.current?.open) { event.preventDefault(); event.stopPropagation(); close(); } }}
      className="group/thread-tools col-start-2 row-start-1 text-[var(--ink)]">
      <summary ref={trigger} aria-label={`Tùy chọn cuộc trò chuyện với ${thread.counterpart_name}`} aria-controls={id}
        className={`inline-grid min-h-11 min-w-11 cursor-pointer list-none place-content-center rounded-lg text-[var(--muted)] hover:bg-[var(--soft)] [&::-webkit-details-marker]:hidden ${outline}`}>
        <Ellipsis aria-hidden="true" size={19} />
      </summary>
      <div id={id} className="absolute inset-x-2 top-full z-30 mt-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-lg">
        {confirmHide ? (
          <div className="space-y-2 p-1 text-sm">
            <p className="font-bold">Xóa cuộc trò chuyện khỏi hộp thư của bạn?</p>
            <p className="text-[var(--muted)]">Người kia vẫn giữ lịch sử. Cuộc trò chuyện sẽ xuất hiện lại nếu có tin nhắn mới.</p>
            <div className="flex flex-wrap gap-1">
              <button type="button" onClick={close} className="shared-button secondary" ref={confirmation}>Giữ lại</button>
              <button type="button" disabled={busy} onClick={() => void apply("hide")} className={`min-h-11 rounded-lg px-2 font-semibold text-[var(--error)] hover:bg-[var(--error-bg)] ${outline}`}>Xóa khỏi hộp thư</button>
            </div>
          </div>
        ) : (
          <ul>
            {actions.map(({ Icon, label, action }) => (
              <li key={action}>
                <button type="button" disabled={busy} onClick={() => action === "hide" ? setConfirmHide(true) : void apply(action)}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm font-semibold hover:bg-[var(--soft)] disabled:opacity-60 ${outline} ${action === "hide" ? "text-[var(--error)]" : ""}`}>
                  <Icon aria-hidden="true" size={16} className="shrink-0" />{label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  );
}

export function CounterpartProfile({ thread, onNavigate }: { thread: MessageThreadSummary; onNavigate?: () => void }) {
  const details = useRef<HTMLDetailsElement>(null);
  const name = useRef<HTMLElement>(null);
  return (
    <details key={thread.engagement_id} ref={details} className="min-w-0"
      onKeyDown={(event) => {
        if (event.key === "Escape" && details.current?.open) {
          event.stopPropagation(); details.current.open = false; name.current?.focus();
        }
      }}>
      <summary ref={name} aria-label={`Xem thông tin ${thread.counterpart_name}`}
        className={`flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md font-bold text-[var(--ink)] hover:text-[var(--accent)] [&::-webkit-details-marker]:hidden ${outline}`}>
        <span className="truncate">{thread.counterpart_name}</span><ChevronDown aria-hidden="true" size={15} className="shrink-0" />
      </summary>
      <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5 text-sm">
        <p className="break-words font-bold">{thread.counterpart_name}</p>
        <p className="text-[var(--muted)]"><UserRound size={14} aria-hidden="true" className="inline" /> {thread.counterpart_role_label}</p>
        {thread.counterpart_public_tutor_profile_id ? (
          <Link href={`/tutors/${encodeURIComponent(thread.counterpart_public_tutor_profile_id)}`} onClick={onNavigate}
            className={`inline-flex min-h-11 items-center rounded-sm font-semibold text-[var(--accent)] underline underline-offset-2 ${outline}`}>Xem hồ sơ gia sư</Link>
        ) : null}
      </div>
    </details>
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
