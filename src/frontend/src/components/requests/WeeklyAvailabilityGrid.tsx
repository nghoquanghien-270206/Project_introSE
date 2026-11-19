"use client";

import React from "react";
import { Clock, Check, AlertCircle, Sparkles } from "lucide-react";

export interface SlotKey {
  day: number; // 0: Chủ Nhật, 1: Thứ 2, 2: Thứ 3, ..., 6: Thứ 7
  shift: "morning" | "afternoon" | "evening";
}

export const DAYS_OF_WEEK = [
  { id: 1, label: "Thứ 2", short: "T2" },
  { id: 2, label: "Thứ 3", short: "T3" },
  { id: 3, label: "Thứ 4", short: "T4" },
  { id: 4, label: "Thứ 5", short: "T5" },
  { id: 5, label: "Thứ 6", short: "T6" },
  { id: 6, label: "Thứ 7", short: "T7" },
  { id: 0, label: "Chủ Nhật", short: "CN" },
];

export const SHIFTS = [
  { id: "morning" as const, label: "Sáng", time: "08:00 – 11:30" },
  { id: "afternoon" as const, label: "Chiều", time: "14:00 – 17:30" },
  { id: "evening" as const, label: "Tối", time: "18:30 – 21:00" },
];

interface WeeklyAvailabilityGridProps {
  selectedSlots: string[]; // Format: "day-shift", e.g. "1-evening"
  onChange: (slots: string[]) => void;
  minSlots?: number;
  readOnly?: boolean;
}

export function WeeklyAvailabilityGrid({
  selectedSlots,
  onChange,
  minSlots = 2,
  readOnly = false,
}: WeeklyAvailabilityGridProps) {
  const isSelected = (day: number, shift: "morning" | "afternoon" | "evening") => {
    return selectedSlots.includes(`${day}-${shift}`);
  };

  const toggleSlot = (day: number, shift: "morning" | "afternoon" | "evening") => {
    if (readOnly) return;
    const key = `${day}-${shift}`;
    if (selectedSlots.includes(key)) {
      onChange(selectedSlots.filter((s) => s !== key));
    } else {
      onChange([...selectedSlots, key]);
    }
  };

  // Quick preset helpers
  const selectEvenings = () => {
    if (readOnly) return;
    const eveningSlots = DAYS_OF_WEEK.map((d) => `${d.id}-evening`);
    const merged = Array.from(new Set([...selectedSlots, ...eveningSlots]));
    onChange(merged);
  };

  const selectWeekends = () => {
    if (readOnly) return;
    const weekendSlots = [
      "6-morning", "6-afternoon", "6-evening",
      "0-morning", "0-afternoon", "0-evening",
    ];
    const merged = Array.from(new Set([...selectedSlots, ...weekendSlots]));
    onChange(merged);
  };

  const clearAll = () => {
    if (readOnly) return;
    onChange([]);
  };

  const count = selectedSlots.length;
  const distinctDays = new Set(selectedSlots.map((s) => s.split("-")[0]));
  const distinctDaysCount = distinctDays.size;
  const isSatisfied = distinctDaysCount >= 2;

  return (
    <div className="space-y-3">
      {/* Header controls & status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-accent" />
          <span className="text-sm font-semibold text-ink">
            Lịch học rảnh trong tuần:
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
              isSatisfied
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {isSatisfied ? <Check className="w-3 h-3" /> : null}
            {isSatisfied
              ? `Đã chọn: ${distinctDaysCount} ngày (${count} ca) · Đạt yêu cầu (≥ 2 ngày)`
              : `Đã chọn: ${distinctDaysCount} ngày (${count} ca) · Cần chọn tối thiểu 2 ngày`}
          </span>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={selectEvenings}
              className="text-accent hover:underline font-medium"
            >
              Chọn các buổi tối
            </button>
            <span className="text-gold-line">•</span>
            <button
              type="button"
              onClick={selectWeekends}
              className="text-accent hover:underline font-medium"
            >
              Chọn cuối tuần
            </button>
            {count > 0 && (
              <>
                <span className="text-gold-line">•</span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-muted hover:text-error transition-colors"
                >
                  Xóa tất cả
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Grid Table */}
      <div className="border border-gold-line rounded-xl overflow-hidden bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#fbf8f2] border-b border-gold-line text-ink">
                <th className="py-2.5 px-2 font-bold text-left pl-3 text-muted w-24">
                  Ca học
                </th>
                {DAYS_OF_WEEK.map((day) => (
                  <th key={day.id} className="py-2.5 px-2 font-semibold">
                    <span className="hidden sm:inline">{day.label}</span>
                    <span className="sm:hidden">{day.short}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SHIFTS.map((shift, idx) => (
                <tr
                  key={shift.id}
                  className={`border-b border-gold-line/40 last:border-0 ${
                    idx % 2 === 0 ? "bg-white" : "bg-[#fcfbf9]"
                  }`}
                >
                  <td className="py-3 px-2 text-left pl-3 border-r border-gold-line/40">
                    <div className="font-bold text-ink">{shift.label}</div>
                    <div className="text-[11px] text-muted">{shift.time}</div>
                  </td>
                  {DAYS_OF_WEEK.map((day) => {
                    const active = isSelected(day.id, shift.id);
                    return (
                      <td key={day.id} className="p-1 sm:p-1.5">
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => toggleSlot(day.id, shift.id)}
                          className={`w-full py-2 sm:py-2.5 px-1 rounded-lg transition-all font-medium text-xs flex flex-col items-center justify-center gap-0.5 ${
                            active
                              ? "bg-accent text-white shadow-xs font-bold scale-[0.98]"
                              : readOnly
                              ? "bg-transparent text-gray-300 cursor-default"
                              : "bg-white hover:bg-[#f6ebd1] text-ink border border-dashed border-gray-200"
                          }`}
                          aria-label={`${day.label} ${shift.label} (${shift.time})`}
                          title={`${day.label} ${shift.label} (${shift.time})`}
                        >
                          {active ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span className="text-[10px] hidden sm:inline">Rảnh</span>
                            </>
                          ) : (
                            <span className="text-gray-300 text-xs">—</span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Validation warning: Minimum 2 Distinct Days Schedule Rule (P2) */}
      {!readOnly && !isSatisfied && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/90 text-amber-800 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            Quy định hệ thống (P2): Yêu cầu tìm gia sư phải có lịch rảnh ở <strong>tối thiểu 2 ngày khác nhau trong tuần</strong> (hiện mới chọn {distinctDaysCount} ngày). Vui lòng chọn thêm ít nhất 1 ca ở một ngày khác.
          </span>
        </div>
      )}
    </div>
  );
}
