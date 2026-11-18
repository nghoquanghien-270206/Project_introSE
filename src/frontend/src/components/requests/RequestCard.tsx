"use client";

import React from "react";
import { MapPin, Clock, Users, Send } from "lucide-react";

export interface TuitionRequestItem {
  id: string;
  title: string;
  subject: string;
  grade: string;
  budget: number;
  learningMode: "offline" | "online";
  district: string;
  address?: string;
  sessionsPerWeek: number;
  studentNotes: string;
  slots: string[];
  status: "open" | "in_trial" | "assigned";
  applicantsCount: number;
  createdAt: string;
}

interface RequestCardProps {
  item: TuitionRequestItem;
  onApply?: (item: TuitionRequestItem) => void;
}

const SLOT_MAP: Record<string, string> = {
  "mon_mor": "Sáng T2", "mon_aft": "Chiều T2", "mon_eve": "Tối T2",
  "tue_mor": "Sáng T3", "tue_aft": "Chiều T3", "tue_eve": "Tối T3",
  "wed_mor": "Sáng T4", "wed_aft": "Chiều T4", "wed_eve": "Tối T4",
  "thu_mor": "Sáng T5", "thu_aft": "Chiều T5", "thu_eve": "Tối T5",
  "fri_mor": "Sáng T6", "fri_aft": "Chiều T6", "fri_eve": "Tối T6",
  "sat_mor": "Sáng T7", "sat_aft": "Chiều T7", "sat_eve": "Tối T7",
  "sun_mor": "Sáng CN", "sun_aft": "Chiều CN", "sun_eve": "Tối CN",
};

export const RequestCard: React.FC<RequestCardProps> = ({ item, onApply }) => {
  const formatVND = (val: number) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(val);

  return (
    <div className="bg-white border border-gold-line rounded-2xl p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between gap-4">
      <div className="space-y-3">
        {/* Header Tags */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="bg-accent text-white px-2.5 py-0.5 rounded-full font-extrabold text-xs">
              {item.subject}
            </span>
            <span className="bg-[#fbf4e8] text-ink border border-gold-line px-2 py-0.5 rounded-full font-bold text-xs">
              {item.grade}
            </span>
            <span className="text-xs text-muted">
              {item.sessionsPerWeek} buổi/tuần
            </span>
          </div>

          {item.status === "open" ? (
            <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0">
              Đang tuyển gia sư
            </span>
          ) : (
            <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0">
              Đang học thử (Bảo lưu hàng chờ)
            </span>
          )}
        </div>

        {/* Title */}
        <h3 className="font-extrabold text-ink text-base hover:text-accent transition-colors leading-snug">
          {item.title}
        </h3>

        {/* Location & Budget */}
        <div className="flex flex-wrap items-center justify-between py-2 px-3 rounded-xl bg-[#fbf8f2] border border-gold-line/40 text-xs gap-2">
          <div className="flex items-center gap-1.5 text-muted">
            <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
            <span>
              {item.district} {item.address ? `(${item.address})` : ""}
            </span>
          </div>
          <div className="font-extrabold text-accent text-sm">
            {formatVND(item.budget)}
          </div>
        </div>

        {/* Availability Slots */}
        <div className="space-y-1 text-xs">
          <div className="text-muted font-bold flex items-center gap-1">
            <Clock className="w-3 h-3 text-accent" />
            Lịch rảnh phụ huynh đăng ký:
          </div>
          <div className="flex flex-wrap gap-1">
            {item.slots.map((s, idx) => (
              <span
                key={idx}
                className="bg-sage text-accent px-2 py-0.5 rounded text-[11px] font-medium"
              >
                {SLOT_MAP[s] || s}
              </span>
            ))}
          </div>
        </div>

        {/* Student Notes */}
        {item.studentNotes && (
          <p className="text-xs text-muted line-clamp-2 italic bg-gray-50/70 p-2.5 rounded-xl border border-gray-100">
            "{item.studentNotes}"
          </p>
        )}
      </div>

      {/* Footer */}
      <div className="pt-3 border-t border-gold-line/40 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-1.5 text-muted">
          <Users className="w-3.5 h-3.5 text-accent" />
          <span>
            <strong>{item.applicantsCount}</strong> gia sư đã nộp đơn
          </span>
        </div>

        {onApply && (
          <button
            type="button"
            onClick={() => onApply(item)}
            className="py-2 px-4 rounded-xl bg-accent text-white font-bold hover:bg-accent-hover transition-colors shadow-xs flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ứng tuyển nhận lớp</span>
          </button>
        )}
      </div>
    </div>
  );
};
