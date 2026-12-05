"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type TimePicker24hProps = {
  id: string;
  value: string;
  disabled?: boolean;
  onChange: (nextValue: string) => void;
  className?: string;
};

const HOURS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, "0"));
const BASE_MINUTES = Array.from({ length: 12 }, (_, idx) => String(idx * 5).padStart(2, "0"));

function parseTime(value: string): { hour: string; minute: string } {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) {
    return { hour: "18", minute: "00" };
  }
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  return {
    hour: String(h).padStart(2, "0"),
    minute: String(m).padStart(2, "0"),
  };
}

export function TimePicker24h({
  id,
  value,
  disabled = false,
  onChange,
  className = "",
}: TimePicker24hProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minuteListRef = useRef<HTMLDivElement>(null);

  const { hour, minute } = useMemo(() => parseTime(value), [value]);

  const minuteOptions = useMemo(() => {
    if (BASE_MINUTES.includes(minute)) return BASE_MINUTES;
    return [...BASE_MINUTES, minute].sort();
  }, [minute]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const scrollSelected = (listEl: HTMLDivElement | null, attrVal: string) => {
      if (!listEl) return;
      const target = listEl.querySelector<HTMLButtonElement>(`[data-time-opt="${attrVal}"]`);
      if (target) {
        listEl.scrollTop = Math.max(0, target.offsetTop - listEl.clientHeight / 2 + target.clientHeight / 2);
      }
    };

    scrollSelected(hourListRef.current, hour);
    scrollSelected(minuteListRef.current, minute);
  }, [open, hour, minute]);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full min-h-[44px] px-3 rounded-lg border border-line bg-surface disabled:bg-soft disabled:text-muted text-sm font-medium text-ink flex items-center justify-between gap-2 transition-colors focus:outline-none focus:ring-2 focus:ring-[#214aa5]/30 ${className}`}
      >
        <span className="tabular-nums">{`${hour}:${minute}`}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className="w-4 h-4 text-muted shrink-0"
        >
          <circle cx="10" cy="10" r="7.25" stroke="currentColor" strokeWidth="1.6" />
          <path
            d="M10 6v4.2l2.8 1.7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && !disabled && (
        <div
          role="dialog"
          aria-label="Chọn giờ 24h"
          className="absolute left-0 mt-1.5 z-30 w-56 rounded-2xl border border-line bg-surface shadow-xl p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between border-b border-line pb-2">
            <span className="text-xs font-bold text-muted uppercase tracking-wider">Giờ 24h</span>
            <span className="text-sm font-bold text-[#214aa5] tabular-nums">{`${hour}:${minute}`}</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-[11px] font-bold text-muted text-center mb-1">Giờ</p>
              <div
                ref={hourListRef}
                className="h-44 overflow-y-auto rounded-xl border border-line/70 bg-paper p-1 space-y-1 snap-y"
              >
                {HOURS.map((h) => {
                  const active = h === hour;
                  return (
                    <button
                      key={h}
                      type="button"
                      data-time-opt={h}
                      aria-label={`Chọn giờ ${h}`}
                      onClick={() => onChange(`${h}:${minute}`)}
                      className={`w-full py-1.5 rounded-lg text-sm tabular-nums snap-center transition-colors ${
                        active
                          ? "bg-[#214aa5] text-white font-bold shadow-sm"
                          : "text-ink hover:bg-soft font-medium"
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold text-muted text-center mb-1">Phút</p>
              <div
                ref={minuteListRef}
                className="h-44 overflow-y-auto rounded-xl border border-line/70 bg-paper p-1 space-y-1 snap-y"
              >
                {minuteOptions.map((m) => {
                  const active = m === minute;
                  return (
                    <button
                      key={m}
                      type="button"
                      data-time-opt={m}
                      aria-label={`Chọn phút ${m}`}
                      onClick={() => onChange(`${hour}:${m}`)}
                      className={`w-full py-1.5 rounded-lg text-sm tabular-nums snap-center transition-colors ${
                        active
                          ? "bg-[#214aa5] text-white font-bold shadow-sm"
                          : "text-ink hover:bg-soft font-medium"
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3.5 py-1.5 rounded-lg bg-[#214aa5] text-white text-xs font-bold hover:opacity-95"
            >
              Xong
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
