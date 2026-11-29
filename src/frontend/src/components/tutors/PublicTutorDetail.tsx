"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { getPublicTutorDetail } from "@/lib/tutors/api";
import {
  APPLICANT_GROUP_LABELS,
  GRADE_LEVEL_LABELS,
  TEACHING_FORMAT_LABELS,
  formatCurrencyVnd,
  formatGenderLabel,
  type PublicTutorSummary,
} from "@/lib/tutors/types";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import "./tutor-motion.css";

export function PublicTutorDetail({ profileId }: { profileId: string }) {
  const [tutor, setTutor] = useState<PublicTutorSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getPublicTutorDetail(profileId)
      .then((res) => {
        if (!cancelled) {
          setTutor(res);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Không tìm thấy hồ sơ gia sư.");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[820px] space-y-4">
        <TutorSkeleton className="h-10 w-48" />
        <TutorSkeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !tutor) {
    return (
      <div className="mx-auto max-w-[720px] rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-4">
        <p className="text-[16px] text-[var(--error)]">{error || "Không tìm thấy hồ sơ gia sư."}</p>
        <Link href="/tutors" className="shared-button secondary">
          Quay lại danh sách gia sư
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[820px] space-y-6 tutor-view-fade">
      <Link href="/tutors" className="inline-flex items-center gap-2 text-[14px] font-bold text-[var(--accent)]">
        <ArrowLeft size={16} aria-hidden="true" />
        Danh sách gia sư
      </Link>

      <section className="rounded-2xl border border-[var(--line)] border-t-4 border-t-[var(--accent)] bg-[var(--surface)] p-6 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-[var(--line)] bg-[var(--soft)] grid place-items-center text-[18px] font-bold text-[var(--accent)]">
              <AvatarImage
                src={tutor.avatar_url}
                alt=""
                fallback={(tutor.display_name || "GS").slice(0, 2).toUpperCase()}
              />
            </div>
            <div>
              <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">
                {tutor.display_name}
              </h1>
              <p className="text-[14px] text-[var(--muted)]">{tutor.approved_institution}</p>
            </div>
          </div>
          <StatusBadge tone="approved" label="Đã xác minh" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4">
          <div className="flex flex-wrap items-center gap-3 text-[14px]">
            <span className="inline-flex items-center gap-2 font-bold text-[var(--success)]">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>{APPLICANT_GROUP_LABELS[tutor.approved_applicant_group]}</span>
            </span>
            <span className="text-[var(--muted)]">
              · Giới tính: <strong className="text-[var(--ink)]">{formatGenderLabel(tutor.approved_gender)}</strong>
            </span>
          </div>
          <span className="text-[20px] font-bold text-[var(--accent)]">
            {formatCurrencyVnd(tutor.hourly_rate_vnd)}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-[14px]">
          <p><strong>Môn dạy:</strong> {tutor.approved_subjects.join(", ")}</p>
          <p>
            <strong>Khối lớp:</strong>{" "}
            {tutor.approved_grade_levels.map((g) => GRADE_LEVEL_LABELS[g]).join(", ")}
          </p>
          <p>
            <strong>Hình thức:</strong>{" "}
            {tutor.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
          </p>
          <p>
            <strong>Khu vực:</strong>{" "}
            {tutor.teaching_formats.includes("in_person")
              ? tutor.teaching_areas.join(", ")
              : "Không áp dụng (chỉ dạy trực tuyến)"}
          </p>
        </div>

        <div className="space-y-3 border-t border-[var(--line)] pt-4 text-[16px]">
          <div>
            <h2 className="text-[16px] font-bold text-[var(--ink)]">Học vấn / Chuyên môn</h2>
            <p className="text-[14px] text-[var(--muted)] mt-1">{tutor.approved_academic_details}</p>
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-[var(--ink)]">Giới thiệu bản thân</h2>
            <p className="text-[14px] text-[var(--muted)] mt-1">{tutor.approved_bio}</p>
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-[var(--ink)]">Phương pháp giảng dạy</h2>
            <p className="text-[14px] text-[var(--muted)] mt-1">{tutor.approved_teaching_methods}</p>
          </div>
          {tutor.approved_strengths && (
            <div>
              <h2 className="text-[16px] font-bold text-[var(--ink)]">Điểm mạnh</h2>
              <p className="text-[14px] text-[var(--muted)] mt-1">{tutor.approved_strengths}</p>
            </div>
          )}
          <div>
            <h2 className="text-[16px] font-bold text-[var(--ink)]">Kinh nghiệm giảng dạy</h2>
            <p className="text-[14px] text-[var(--muted)] mt-1">
              {tutor.approved_has_experience
                ? `${tutor.approved_experience_workplace} (${tutor.approved_experience_period})${
                    tutor.approved_experience_summary ? ` — ${tutor.approved_experience_summary}` : ""
                  }`
                : "Chưa kê khai kinh nghiệm giảng dạy"}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
