"use client";

import React, { useState } from "react";
import {
  X,
  Calendar,
  Clock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Phone,
  Send,
  Loader2,
} from "lucide-react";
import { TutorProfileItem } from "./TutorCardGrid";
import { WeeklyAvailabilityGrid, DAYS_OF_WEEK, SHIFTS } from "./WeeklyAvailabilityGrid";

interface TrialBookingModalProps {
  tutor: TutorProfileItem | null;
  onClose: () => void;
  onSuccess: (bookingDetails: any) => void;
}

export function TrialBookingModal({
  tutor,
  onClose,
  onSuccess,
}: TrialBookingModalProps) {
  const [selectedSlots, setSelectedSlots] = useState<string[]>(["1-evening", "3-evening"]);
  const [phone, setPhone] = useState<string>("0901234567");
  const [notes, setNotes] = useState<string>("");
  const [subject, setSubject] = useState<string>(tutor?.subjects[0] || "Toán học");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!tutor) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const distinctDays = new Set(selectedSlots.map((s) => s.split("-")[0]));
    if (distinctDays.size < 2) {
      setErrorMsg("Vui lòng chọn tối thiểu 2 ngày rảnh khác nhau trong tuần để gia sư tiện sắp xếp.");
      return;
    }
    if (!phone || phone.trim().length < 8) {
      setErrorMsg("Vui lòng nhập số điện thoại liên hệ hợp lệ.");
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    // Simulate API trial booking submission
    setTimeout(() => {
      setIsSubmitting(false);
      onSuccess({
        tutorId: tutor.id,
        tutorName: tutor.name,
        subject,
        selectedSlots,
        phone,
        notes,
      });
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-gold-line rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl relative my-8 animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-muted hover:text-ink hover:bg-gray-100 transition-colors"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 pb-4 border-b border-gold-line/50">
          <div className="w-12 h-12 rounded-full bg-accent/10 border border-gold-line flex items-center justify-center text-accent font-extrabold text-lg">
            {tutor.initials}
          </div>
          <div>
            <h3 className="text-xl font-extrabold text-ink">
              Đặt lịch học thử miễn phí
            </h3>
            <p className="text-xs text-muted">
              Gia sư: <strong className="text-ink">{tutor.name}</strong> · {tutor.university}
            </p>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="py-4 space-y-4 text-xs sm:text-sm">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-error/10 border border-error/20 text-error flex items-center gap-2 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Subject selection */}
          <div className="space-y-1">
            <label className="font-bold text-ink flex items-center gap-1.5 text-xs">
              Môn học cần kèm:
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full py-2 px-3 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
            >
              {tutor.subjects.map((sub, i) => (
                <option key={i} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </div>

          {/* Availability grid selection */}
          <div className="space-y-1.5">
            <label className="font-bold text-ink block text-xs">
              Chọn các ca rảnh của bạn trong tuần (Gia sư sẽ chọn 1 ca để học thử):
            </label>
            <WeeklyAvailabilityGrid
              selectedSlots={selectedSlots}
              onChange={setSelectedSlots}
              minSlots={2}
            />
          </div>

          {/* Contact Phone */}
          <div className="space-y-1">
            <label className="font-bold text-ink flex items-center gap-1.5 text-xs">
              <Phone className="w-3.5 h-3.5 text-accent" />
              Số điện thoại liên hệ nhận thông báo:
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0901234567"
              className="w-full py-2 px-3 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
            />
          </div>

          {/* Student Notes */}
          <div className="space-y-1">
            <label className="font-bold text-ink block text-xs">
              Ghi chú thêm về học lực hoặc mong muốn:
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ví dụ: Em đang yếu phần Hình học không gian lớp 12, cần kèm kỹ bài tập..."
              className="w-full p-2.5 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30 resize-none"
            />
          </div>

          {/* 30-day insurance & Postpaid policy highlight */}
          <div className="p-3 rounded-xl bg-amber-50/70 border border-gold-line/60 flex items-start gap-2.5 text-[11px] text-ink/80">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-ink">Bảo chứng an tâm & Học thử 01 buổi miễn phí: </span>
              Buổi học thử hoàn toàn miễn phí. Sau buổi học đầu tiên, gia sư có 24 giờ để xác nhận tiếp tục hợp tác và thanh toán 35% phí kết nối (nền tảng hoàn trả 100.000 ₫ tiền cọc giữ lớp). Mọi buổi học chính thức sau đó đều được bảo hiểm hoàn phí trong 30 ngày.
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-3 border-t border-gold-line/50 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl border border-gold-line text-ink font-bold text-xs hover:bg-gray-50 transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="py-2.5 px-6 rounded-xl bg-accent text-white font-bold text-xs hover:bg-accent-hover transition-colors shadow-xs flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang gửi yêu cầu...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Gửi yêu cầu học thử</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
