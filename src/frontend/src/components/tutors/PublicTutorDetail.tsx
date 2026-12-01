"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getPublicTutorDetail } from "@/lib/tutors/api";
import {
  APPLICANT_GROUP_LABELS,
  GRADE_LEVEL_LABELS,
  TEACHING_FORMAT_LABELS,
  formatGenderLabel,
  type PublicTutorSummary,
} from "@/lib/tutors/types";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import "./tutor-motion.css";

const SAFE_ID_PATTERN = /^[a-zA-Z0-9-]+$/;

function resolveBackTarget(sp: Readonly<URLSearchParams>): { href: string; label: string } {
  const from = sp.get("from");
  const requestId = (sp.get("requestId") || "").trim();
  if (from === "applications" && SAFE_ID_PATTERN.test(requestId)) {
    return {
      href: `/requests/${encodeURIComponent(requestId)}/applications`,
      label: "Quay lại hàng đợi ứng viên",
    };
  }

  const returnTo = (sp.get("returnTo") || "").trim();
  if (returnTo.startsWith("/tutors") && !returnTo.startsWith("//")) {
    return {
      href: returnTo,
      label: "Quay lại kết quả",
    };
  }

  return {
    href: "/tutors",
    label: "Quay lại kết quả",
  };
}

export function PublicTutorDetail({ profileId }: { profileId: string }) {
  const searchParams = useSearchParams();
  const rawQuery = searchParams.toString();
  const backTarget = useMemo(
    () => resolveBackTarget(new URLSearchParams(rawQuery)),
    [rawQuery]
  );

  const [tutor, setTutor] = useState<PublicTutorSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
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
        <h1 className="text-[24px] font-bold text-[var(--ink)]">Không tìm thấy hồ sơ</h1>
        <p className="text-[16px] text-[var(--error)]">
          {error || "Hồ sơ này không còn công khai hoặc đã được tạm ẩn."}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href={backTarget.href} className="shared-button secondary min-h-[44px]">
            <ArrowLeft size={16} aria-hidden="true" />
            {backTarget.label}
          </Link>
          <Link href="/requests/new" className="shared-button min-h-[44px]">
            Đăng yêu cầu học
          </Link>
        </div>
      </div>
    );
  }

  const areaLabel =
    tutor.teaching_areas.length > 0
      ? tutor.teaching_areas.join(", ")
      : tutor.teaching_formats.includes("online")
      ? "Học trực tuyến (Online)"
      : "Chưa cập nhật";

  return (
    <div className="mx-auto max-w-[820px] space-y-6 tutor-view-fade">
      <div>
        <Link
          href={backTarget.href}
          className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-bold text-[var(--accent)]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {backTarget.label}
        </Link>
      </div>

      <section className="rounded-2xl border border-[var(--line)] border-t-4 border-t-[var(--accent)] bg-[var(--surface)] p-5 sm:p-6 space-y-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border border-[var(--line)] bg-[var(--soft)] grid place-items-center text-[18px] font-bold text-[var(--accent)]">
              <AvatarImage
                src={tutor.avatar_url}
                alt=""
                fallback={(tutor.display_name || "GS").slice(0, 2).toUpperCase()}
              />
            </div>
            <div className="min-w-0 space-y-1">
              <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">
                {tutor.display_name}
              </h1>
              <p className="text-[14px] text-[var(--muted)]">{tutor.approved_institution}</p>
              <StatusBadge tone="approved" label="Hồ sơ đã xác minh" />
            </div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-2">
            <p className="text-[14px] text-[var(--muted)]">Chưa có đánh giá xác thực</p>
            <Link href="/requests/new" className="shared-button tutor-btn-press min-h-[44px]">
              Đăng yêu cầu học
            </Link>
          </div>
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
          <span className="text-[12px] text-[var(--muted)]">
            Học phí/buổi đang chờ đồng bộ giữa các phân hệ
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-[14px]">
          <p>
            <strong>Môn dạy:</strong> {tutor.approved_subjects.join(", ")}
          </p>
          <p>
            <strong>Khối lớp:</strong>{" "}
            {tutor.approved_grade_levels.map((g) => GRADE_LEVEL_LABELS[g] || g).join(", ")}
          </p>
          <p>
            <strong>Hình thức:</strong>{" "}
            {tutor.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
          </p>
          <p>
            <strong>Khu vực:</strong> {areaLabel}
          </p>
        </div>

        <div className="space-y-4 border-t border-[var(--line)] pt-5 text-[16px]">
          <div>
            <h2 className="text-[20px] font-bold text-[var(--ink)]">Học vấn / Chuyên môn</h2>
            <p className="text-[14px] text-[var(--muted)] mt-1">{tutor.approved_academic_details}</p>
          </div>
          <div>
            <h2 className="text-[20px] font-bold text-[var(--ink)]">Giới thiệu bản thân</h2>
            <p className="text-[14px] text-[var(--muted)] mt-1">{tutor.approved_bio}</p>
          </div>
          <div>
            <h2 className="text-[20px] font-bold text-[var(--ink)]">Phương pháp giảng dạy</h2>
            <p className="text-[14px] text-[var(--muted)] mt-1">{tutor.approved_teaching_methods}</p>
          </div>
          {tutor.approved_strengths && (
            <div>
              <h2 className="text-[20px] font-bold text-[var(--ink)]">Điểm mạnh</h2>
              <p className="text-[14px] text-[var(--muted)] mt-1">{tutor.approved_strengths}</p>
            </div>
          )}
          <div>
            <h2 className="text-[20px] font-bold text-[var(--ink)]">Kinh nghiệm giảng dạy</h2>
            <p className="text-[14px] text-[var(--muted)] mt-1">
              {tutor.approved_has_experience
                ? `${tutor.approved_experience_workplace} (${tutor.approved_experience_period})${
                    tutor.approved_experience_summary ? ` — ${tutor.approved_experience_summary}` : ""
                  }`
                : "Chưa kê khai kinh nghiệm giảng dạy"}
            </p>
          </div>
        </div>

        <div className="grid gap-4 border-t border-[var(--line)] pt-5 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">Đánh giá từ người học</h2>
            <p className="text-[14px] text-[var(--muted)]">
              Chưa có đánh giá xác thực cho hồ sơ này. Đánh giá chỉ hiển thị sau khi có buổi học hoàn tất được ghi nhận.
            </p>
          </div>

          <aside className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">Thông tin xác minh &amp; quyền riêng tư</h2>
            <p className="text-[14px] text-[var(--muted)]">
              Hồ sơ học tập và chứng chỉ đã được đối chiếu. Bản chụp giấy tờ, số điện thoại và địa chỉ riêng không được công khai.
            </p>
          </aside>
        </div>
      </section>
    </div>
  );
}
