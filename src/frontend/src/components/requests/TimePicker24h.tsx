"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type TimePicker24hProps = {
  id: string;
  value: string;
  disabled?: boolean;
  minMinutes?: number;
  maxMinutes?: number;
  placeholder?: string;
  onChange: (nextValue: string) => void;
  className?: string;
};

const HOURS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, "0"));
const BASE_MINUTES = ["00", "15", "30", "45"] as const;

function parseTimeStrict(value: string): { hour: string; minute: string } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!match) return null;
  return { hour: match[1], minute: match[2] };
}

export function TimePicker24h({
  id,
  value,
  disabled = false,
  minMinutes,
  maxMinutes,
  placeholder = "Chưa chọn",
  onChange,
  className = "",
}: TimePicker24hProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minuteListRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => parseTimeStrict(value), [value]);

  const minuteOptions = useMemo<string[]>(() => {
    const base: string[] = [...BASE_MINUTES];
    if (parsed && !base.includes(parsed.minute)) {
      return [...base, parsed.minute].sort();
    }
    return base;
  }, [parsed]);

  const isMinutesInRange = useMemo(() => {
    return (totalMinutes: number): boolean => {
      if (minMinutes !== undefined && totalMinutes < minMinutes) return false;
      if (maxMinutes !== undefined && totalMinutes > maxMinutes) return false;
      return true;
    };
  }, [minMinutes, maxMinutes]);

  const validMinutesByHour = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const h of HOURS) {
      const hNum = Number(h);
      const valid = minuteOptions.filter((m) => isMinutesInRange(hNum * 60 + Number(m)));
      map.set(h, valid);
    }
    return map;
  }, [isMinutesInRange, minuteOptions]);

  const firstEnabledHour = useMemo(
    () => HOURS.find((h) => (validMinutesByHour.get(h)?.length ?? 0) > 0) ?? null,
    [validMinutesByHour],
  );

  const activeHour = parsed?.hour ?? null;
  const activeMinute = parsed?.minute ?? null;
  const effectiveHourForMinutes =
    activeHour && (validMinutesByHour.get(activeHour)?.length ?? 0) > 0
      ? activeHour
      : firstEnabledHour;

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

    const scrollSelected = (listEl: HTMLDivElement | null, attrVal: string | null) => {
      if (!listEl || !attrVal) return;
      const target = listEl.querySelector<HTMLButtonElement>(`[data-time-opt="${attrVal}"]`);
      if (target) {
        listEl.scrollTop = Math.max(0, target.offsetTop - listEl.clientHeight / 2 + target.clientHeight / 2);
      }
    };

    scrollSelected(hourListRef.current, activeHour ?? effectiveHourForMinutes);
    scrollSelected(minuteListRef.current, activeMinute);
  }, [open, activeHour, activeMinute, effectiveHourForMinutes]);

  useEffect(() => {
    if (disabled && open) {
      setOpen(false);
    }
  }, [disabled, open]);

  const handleSelectHour = (h: string) => {
    const validMinutes = validMinutesByHour.get(h) ?? [];
    if (validMinutes.length === 0) return;
    const nextMinute =
      activeMinute && validMinutes.includes(activeMinute) ? activeMinute : validMinutes[0];
    onChange(`${h}:${nextMinute}`);
  };

  const handleSelectMinute = (m: string) => {
    if (!effectiveHourForMinutes) return;
    const total = Number(effectiveHourForMinutes) * 60 + Number(m);
    if (!isMinutesInRange(total)) return;
    onChange(`${effectiveHourForMinutes}:${m}`);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full min-h-[44px] px-3 rounded-lg border border-line bg-surface disabled:bg-soft disabled:text-muted text-base md:text-sm font-medium flex items-center justify-between gap-2 transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
          parsed ? "text-ink" : "text-muted"
        } ${className}`}
      >
        <span className="tabular-nums">
          {parsed ? `${parsed.hour}:${parsed.minute}` : placeholder}
        </span>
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
          className="absolute left-0 mt-1.5 z-30 w-60 rounded-2xl border border-line bg-surface shadow-xl p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between border-b border-line pb-2">
            <span className="text-sm font-bold text-muted uppercase tracking-wider">Giờ 24h</span>
            <span className="text-sm font-bold text-[#214aa5] tabular-nums">
              {parsed ? `${parsed.hour}:${parsed.minute}` : placeholder}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <p className="text-sm font-bold text-muted text-center mb-1">Giờ</p>
              <div
                ref={hourListRef}
                className="h-44 overflow-y-auto rounded-xl border border-line/70 bg-paper p-1 space-y-1 snap-y"
              >
                {HOURS.map((h) => {
                  const active = h === activeHour;
                  const hourDisabled = (validMinutesByHour.get(h)?.length ?? 0) === 0;
                  return (
                    <button
                      key={h}
                      type="button"
                      disabled={hourDisabled}
                      data-time-opt={h}
                      aria-label={`Chọn giờ ${h}`}
                      onClick={() => handleSelectHour(h)}
                      className={`w-full min-h-[44px] py-2 rounded-lg text-sm tabular-nums snap-center transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] ${
                        active
                          ? "bg-[#214aa5] text-white font-bold shadow-sm"
                          : hourDisabled
                            ? "text-muted/45 cursor-not-allowed line-through"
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
              <p className="text-sm font-bold text-muted text-center mb-1">Phút</p>
              <div
                ref={minuteListRef}
                className="h-44 overflow-y-auto rounded-xl border border-line/70 bg-paper p-1 space-y-1 snap-y"
              >
                {minuteOptions.map((m) => {
                  const active = m === activeMinute;
                  const minuteDisabled =
                    !effectiveHourForMinutes ||
                    !isMinutesInRange(Number(effectiveHourForMinutes) * 60 + Number(m));
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={minuteDisabled}
                      data-time-opt={m}
                      aria-label={`Chọn phút ${m}`}
                      onClick={() => handleSelectMinute(m)}
                      className={`w-full min-h-[44px] py-2 rounded-lg text-sm tabular-nums snap-center transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] ${
                        active
                          ? "bg-[#214aa5] text-white font-bold shadow-sm"
                          : minuteDisabled
                            ? "text-muted/45 cursor-not-allowed line-through"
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
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[#214aa5] text-white text-sm font-bold hover:opacity-95 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              Xong
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
