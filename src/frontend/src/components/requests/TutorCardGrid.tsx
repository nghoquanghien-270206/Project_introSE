"use client";

import React from "react";
import {
  ShieldCheck,
  Star,
  GraduationCap,
  MapPin,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowRight,
  User,
} from "lucide-react";

export interface TutorProfileItem {
  id: string;
  name: string;
  avatar_url?: string;
  initials: string;
  university: string;
  major: string;
  gpa: string;
  verified: boolean;
  subjects: string[];
  grades: string[];
  districts: string[];
  rate: number;
  rating: number;
  reviewCount: number;
  experience: string;
  bio: string;
  availableSlots: string[];
}

interface TutorCardGridProps {
  tutors: TutorProfileItem[];
  onSelectTutor: (tutor: TutorProfileItem) => void;
  onBookTrial: (tutor: TutorProfileItem) => void;
}

export function TutorCardGrid({
  tutors,
  onSelectTutor,
  onBookTrial,
}: TutorCardGridProps) {
  const formatVND = (val: number) => {
    return new Intl.NumberFormat("vi-VN").format(val) + " ₫/buổi";
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {tutors.map((tutor) => (
        <div
          key={tutor.id}
          className="bg-white border border-gold-line rounded-2xl p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group"
        >
          {/* Header with Avatar & Basic Info */}
          <div>
            <div className="flex items-start gap-3.5 mb-3.5">
              <div className="relative shrink-0">
                {tutor.avatar_url ? (
                  <img
                    src={tutor.avatar_url}
                    alt={tutor.name}
                    className="w-14 h-14 rounded-full object-cover border-2 border-gold-line"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-accent/10 border-2 border-gold-line flex items-center justify-center text-accent font-extrabold text-lg">
                    {tutor.initials}
                  </div>
                )}
                {tutor.verified && (
                  <span
                    className="absolute -bottom-1 -right-1 bg-amber-500 text-white rounded-full p-0.5 shadow-xs"
                    title="Đã xác minh thẻ SV & bảng điểm"
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-extrabold text-ink text-base truncate group-hover:text-accent transition-colors">
                    {tutor.name}
                  </h3>
                  {tutor.verified && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                      Verified
                    </span>
                  )}
                </div>

                <div className="text-xs text-muted flex items-center gap-1 mt-0.5 truncate">
                  <GraduationCap className="w-3.5 h-3.5 shrink-0 text-accent" />
                  <span className="truncate">{tutor.university}</span>
                </div>

                <div className="text-[11px] text-muted/80 truncate">
                  {tutor.major} {tutor.gpa ? `· GPA ${tutor.gpa}` : ""}
                </div>
              </div>
            </div>

            {/* Rating & Rate Header Badge */}
            <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-[#fbf8f2] border border-gold-line/40 text-xs mb-3">
              <div className="flex items-center gap-1 text-amber-600 font-bold">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                <span>{tutor.rating.toFixed(1)}</span>
                <span className="text-muted font-normal text-[11px]">
                  ({tutor.reviewCount} đánh giá)
                </span>
              </div>
              <div className="font-extrabold text-accent text-sm">
                {formatVND(tutor.rate)}
              </div>
            </div>

            {/* Teaching Subjects */}
            <div className="space-y-2 mb-3.5 text-xs">
              <div className="flex items-start gap-1.5 text-muted">
                <BookOpen className="w-3.5 h-3.5 shrink-0 text-accent mt-0.5" />
                <div className="flex flex-wrap gap-1">
                  {tutor.subjects.map((sub, i) => (
                    <span
                      key={i}
                      className="bg-sage text-accent px-2 py-0.5 rounded-md font-semibold text-[11px]"
                    >
                      {sub}
                    </span>
                  ))}
                  {tutor.grades.slice(0, 2).map((gr, i) => (
                    <span
                      key={i}
                      className="bg-gray-100 text-ink px-1.5 py-0.5 rounded text-[11px]"
                    >
                      {gr}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-muted text-[11px]">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-accent" />
                <span className="truncate">{tutor.districts.join(", ")}</span>
              </div>
            </div>

            {/* Short Bio snippet */}
            <p className="text-xs text-muted line-clamp-2 italic mb-4">
              "{tutor.bio}"
            </p>
          </div>

          {/* Action buttons */}
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-gold-line/40">
            <button
              type="button"
              onClick={() => onSelectTutor(tutor)}
              className="w-full py-2 px-3 rounded-xl border border-gold-line text-ink font-bold text-xs hover:bg-[#fbf8f2] transition-colors text-center"
            >
              Xem hồ sơ
            </button>
            <button
              type="button"
              onClick={() => onBookTrial(tutor)}
              className="w-full py-2 px-3 rounded-xl bg-accent text-white font-bold text-xs hover:bg-accent-hover transition-colors shadow-xs text-center flex items-center justify-center gap-1"
            >
              <span>Học thử</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
