"use client";

import { useLayoutEffect, useRef, type FormEvent, type RefObject } from "react";
import { LoaderCircle, Send } from "lucide-react";
import { submitMessageOnEnter } from "./messageComposer";

const MAX_TEXTAREA_HEIGHT = 110;

type ChatComposerProps = {
  id: string;
  label: string;
  sendLabel: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  sending?: boolean;
  maxLength?: number;
  invalid?: boolean;
  describedBy?: string;
};

export function ChatComposer({
  id, label, sendLabel, value, onChange, onSubmit, inputRef, sending = false, maxLength, invalid, describedBy,
}: ChatComposerProps) {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const field = inputRef ?? internalRef;

  useLayoutEffect(() => {
    const input = field.current;
    if (!input) return;
    const resize = () => {
      input.style.height = "auto";
      const needed = input.scrollHeight + (input.offsetHeight - input.clientHeight);
      input.style.height = `${Math.min(MAX_TEXTAREA_HEIGHT, Math.max(44, needed))}px`;
      input.style.overflowY = needed > MAX_TEXTAREA_HEIGHT ? "auto" : "hidden";
    };
    resize();
    if (typeof ResizeObserver === "undefined" || !input.form) return;
    let width = input.clientWidth;
    let fontSize = getComputedStyle(input).fontSize;
    const observer = new ResizeObserver(() => {
      const nextFontSize = getComputedStyle(input).fontSize;
      if (input.clientWidth === width && nextFontSize === fontSize) return;
      resize();
      width = input.clientWidth;
      fontSize = nextFontSize;
    });
    observer.observe(input.form);
    return () => observer.disconnect();
  }, [field, value]);

  return (
    <form data-chat-composer onSubmit={onSubmit} noValidate aria-busy={sending} className="flex min-w-0 items-end gap-2">
      <label htmlFor={id} className="sr-only">{label}</label>
      <textarea
        id={id}
        ref={field}
        rows={1}
        maxLength={maxLength}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={submitMessageOnEnter}
        enterKeyHint="send"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        placeholder="Nhắn…"
        className="min-w-0 min-h-[max(44px,calc(1.375em+22px))] flex-1 resize-none overflow-hidden rounded-[14px] border border-[var(--line)] bg-[var(--paper)] px-3.5 py-[10px] text-base leading-[1.375] text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:text-sm"
      />
      <button
        type="submit"
        disabled={sending}
        aria-label={sending ? "Đang gửi tin nhắn" : sendLabel}
        title={sending ? "Đang gửi tin nhắn" : sendLabel}
        className="tb-tab-btn inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-wait disabled:opacity-60"
      >
        {sending ? <LoaderCircle size={18} aria-hidden="true" className="motion-safe:animate-spin" /> : <Send size={18} aria-hidden="true" />}
      </button>
    </form>
  );
}
