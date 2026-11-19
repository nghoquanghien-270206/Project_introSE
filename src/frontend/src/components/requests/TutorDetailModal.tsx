"use client";

import React from "react";
import {
  X,
  ShieldCheck,
  Star,
  GraduationCap,
  MapPin,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Award,
  FileCheck,
  Send,
} from "lucide-react";
import { TutorProfileItem } from "./TutorCardGrid";

interface TutorDetailModalProps {
  tutor: TutorProfileItem | null;
  onClose: () => void;
  onBookTrial: (tutor: TutorProfileItem) => void;
}

export function TutorDetailModal({
  tutor,
  onClose,
  onBookTrial,
}: TutorDetailModalProps) {
  if (!tutor) return null;

  const formatVND = (val: number) => {
    return new Intl.NumberFormat("vi-VN").format(val) + " ₫/buổi";
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-gold-line rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl relative my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-muted hover:text-ink hover:bg-gray-100 transition-colors"
          aria-label="Đóng"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Profile Header */}
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 pb-6 border-b border-gold-line/50">
          <div className="relative shrink-0">
            {tutor.avatar_url ? (
              <img
                src={tutor.avatar_url}
                alt={tutor.name}
                className="w-20 h-20 rounded-full object-cover border-3 border-gold-line shadow-sm"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-accent/10 border-3 border-gold-line flex items-center justify-center text-accent font-extrabold text-2xl shadow-sm">
                {tutor.initials}
              </div>
            )}
            {tutor.verified && (
              <span
                className="absolute -bottom-1 -right-1 bg-amber-500 text-white rounded-full p-1 shadow-sm"
                title="Đã xác minh thẻ SV & bảng điểm"
              >
                <ShieldCheck className="w-4 h-4" />
              </span>
            )}
          </div>

          <div className="text-center sm:text-left flex-1">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h2 className="text-2xl font-extrabold text-ink">{tutor.name}</h2>
              {tutor.verified && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Đã xác minh danh tính & học vấn
                </span>
              )}
            </div>

            <div className="text-sm text-muted flex items-center justify-center sm:justify-start gap-1.5 mt-1 font-medium">
              <GraduationCap className="w-4 h-4 text-accent" />
              <span>{tutor.university}</span>
              <span>•</span>
              <span>{tutor.major}</span>
              {tutor.gpa && (
                <span className="bg-sage text-accent px-2 py-0.2 rounded font-bold text-xs">
                  GPA {tutor.gpa}
                </span>
              )}
            </div>

            <div className="flex items-center justify-center sm:justify-start gap-4 mt-3 text-xs">
              <div className="flex items-center gap-1 text-amber-600 font-bold">
                <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                <span className="text-sm">{tutor.rating.toFixed(1)}</span>
                <span className="text-muted font-normal">
                  ({tutor.reviewCount} đánh giá)
                </span>
              </div>
              <div className="text-gold-line">•</div>
              <div className="text-ink font-semibold">
                Kinh nghiệm: <span className="font-bold">{tutor.experience}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Details Grid */}
        <div className="py-6 space-y-5 text-sm">
          {/* Bio section */}
          <div>
            <h4 className="font-bold text-ink mb-1.5 flex items-center gap-2">
              <Award className="w-4 h-4 text-accent" />
              Giới thiệu bản thân & Phương pháp giảng dạy
            </h4>
            <p className="text-muted leading-relaxed bg-[#fbf8f2] p-3.5 rounded-xl border border-gold-line/40 text-xs sm:text-sm">
              {tutor.bio}
            </p>
          </div>

          {/* Subjects & Locations */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-3.5 rounded-xl border border-gold-line/50 space-y-1.5">
              <div className="text-xs font-bold text-muted flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-accent" />
                Môn học & Khối lớp phụ trách
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {tutor.subjects.map((sub, i) => (
                  <span
                    key={i}
                    className="bg-accent/10 text-accent font-bold text-xs px-2.5 py-1 rounded-lg"
                  >
                    {sub}
                  </span>
                ))}
                {tutor.grades.map((gr, i) => (
                  <span
                    key={i}
                    className="bg-gray-100 text-ink text-xs px-2 py-1 rounded-lg"
                  >
                    {gr}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-xl border border-gold-line/50 space-y-1.5">
              <div className="text-xs font-bold text-muted flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-accent" />
                Khu vực & Hình thức dạy
              </div>
              <div className="text-xs text-ink pt-1 font-medium leading-relaxed">
                {tutor.districts.join(", ")}
              </div>
              <div className="text-[11px] text-muted pt-1">
                ✓ Sẵn sàng dạy kèm tại nhà hoặc trực tuyến qua Google Meet/Zoom.
              </div>
            </div>
          </div>

          {/* Academic Verification & Trial Policy Credentials */}
          <div className="bg-[#f0f9f4] border border-emerald-200 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-emerald-900 font-bold">
              <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Đã kiểm duyệt minh chứng học vấn & Cam kết học thử 01 buổi miễn phí</span>
            </div>
            <div className="text-[11px] text-emerald-800 leading-relaxed pl-6">
              Thẻ sinh viên / giáo viên và bảng điểm đã được TutorBridge xác thực. Phụ huynh được học thử 01 buổi miễn phí; sau buổi thử hai bên có 24 giờ để xác nhận tiếp tục (chính sách cọc 100k & phí dịch vụ 35% có hoàn tiền nếu không hài lòng).
            </div>
          </div>
        </div>

        {/* Footer with Rate and CTA */}
        <div className="pt-4 border-t border-gold-line/50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <div className="text-xs text-muted">Mức học phí đề xuất</div>
            <div className="text-2xl font-black text-accent">
              {formatVND(tutor.rate)}
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl border border-gold-line text-ink font-bold text-sm hover:bg-gray-50 transition-colors flex-1 sm:flex-initial"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onBookTrial(tutor);
              }}
              className="py-2.5 px-6 rounded-xl bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors shadow-sm flex items-center justify-center gap-2 flex-1 sm:flex-initial"
            >
              <Send className="w-4 h-4" />
              <span>Đăng ký học thử ngay</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
