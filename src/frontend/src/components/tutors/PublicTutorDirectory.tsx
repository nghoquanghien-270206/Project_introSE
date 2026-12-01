"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { listPublicTutors } from "@/lib/tutors/api";
import { createLatestRequestController, isAbortError } from "@/lib/tutors/requestRace";
import {
  APPLICANT_GROUP_LABELS,
  COMMON_SUBJECT_OPTIONS,
  GRADE_LEVEL_LABELS,
  GRADE_LEVEL_OPTIONS,
  TEACHING_FORMAT_LABELS,
  formatGenderLabel,
  type PublicTutorSummary,
} from "@/lib/tutors/types";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { MapPin, Search, ShieldCheck } from "lucide-react";
import { TutorSkeleton } from "./StatusBadge";
import "./tutor-motion.css";

const PUBLIC_TUTORS_PAGE_SIZE = 20;

export function PublicTutorDirectory() {
  const searchParams = useSearchParams();
  const initialSubject = searchParams.get("subject")?.trim() || "";
  const rawGradeLevel = searchParams.get("grade_level")?.trim() || "";
  const validGradeLevel = GRADE_LEVEL_OPTIONS.some((opt) => opt.value === rawGradeLevel)
    ? rawGradeLevel
    : "";

  const [items, setItems] = useState<PublicTutorSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState(initialSubject);
  const [gradeLevel, setGradeLevel] = useState(validGradeLevel);
  const [gender, setGender] = useState<"" | "male" | "female" | "other">("");
  const [format, setFormat] = useState("");
  const requestCtrlRef = useRef(createLatestRequestController());

  const subjectOptions = useMemo(() => {
    if (!subject || COMMON_SUBJECT_OPTIONS.includes(subject)) {
      return COMMON_SUBJECT_OPTIONS;
    }
    return [subject, ...COMMON_SUBJECT_OPTIONS];
  }, [subject]);

  const load = async (targetPage = page) => {
    const { requestId, signal } = requestCtrlRef.current.begin();
    setLoading(true);
    setError("");
    try {
      const res = await listPublicTutors(
        {
          q: q.trim() || undefined,
          subject: subject || undefined,
          grade_level: gradeLevel || undefined,
          gender: gender || undefined,
          teaching_format: format || undefined,
          limit: PUBLIC_TUTORS_PAGE_SIZE,
          offset: targetPage * PUBLIC_TUTORS_PAGE_SIZE,
        },
        { signal }
      );
      if (!requestCtrlRef.current.isCurrent(requestId)) return;
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      if (isAbortError(err) || !requestCtrlRef.current.isCurrent(requestId)) return;
      setError(err instanceof Error ? err.message : "Chưa tải được danh sách gia sư.");
    } finally {
      if (requestCtrlRef.current.isCurrent(requestId)) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    void load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, gradeLevel, gender, format, page]);

  useEffect(() => {
    const ctrl = requestCtrlRef.current;
    return () => ctrl.abort();
  }, []);

  const totalPages = Math.max(1, Math.ceil(total / PUBLIC_TUTORS_PAGE_SIZE));

  return (
    <div className="space-y-6 tutor-view-fade">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">
            Danh sách gia sư đã xác minh
          </h1>
          <p className="text-[14px] text-[var(--muted)] mt-1">
            Toàn bộ gia sư hiển thị đều đã được kiểm tra giấy tờ định danh và học vấn.
          </p>
        </div>
        <Link href="/tutors/register" className="shared-button tutor-btn-press">
          Trở thành gia sư
        </Link>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (page !== 0) {
            setPage(0);
          } else {
            void load(0);
          }
        }}
        className="grid gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:grid-cols-12"
      >
        <div className="sm:col-span-2 flex items-center gap-2 rounded-[10px] border border-[var(--line)] px-3">
          <Search size={18} className="text-[var(--muted)] shrink-0" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm theo tên, trường học hoặc mô tả…"
            className="w-full min-h-[44px] bg-transparent text-[16px] outline-none"
          />
        </div>

        <select
          aria-label="Lọc theo môn học"
          value={subject}
          onChange={(e) => {
            setPage(0);
            setSubject(e.target.value);
          }}
          className="sm:col-span-2 min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
        >
          <option value="">Tất cả môn học</option>
          {subjectOptions.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo khối lớp"
          value={gradeLevel}
          onChange={(e) => {
            setPage(0);
            setGradeLevel(e.target.value);
          }}
          className="sm:col-span-2 min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
        >
          <option value="">Tất cả khối lớp</option>
          {GRADE_LEVEL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Lọc theo giới tính"
          value={gender}
          onChange={(e) => {
            setPage(0);
            setGender(e.target.value as "" | "male" | "female" | "other");
          }}
          className="sm:col-span-2 min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
        >
          <option value="">Tất cả giới tính</option>
          <option value="male">Nam</option>
          <option value="female">Nữ</option>
          <option value="other">Khác</option>
        </select>

        <select
          aria-label="Lọc theo hình thức dạy"
          value={format}
          onChange={(e) => {
            setPage(0);
            setFormat(e.target.value);
          }}
          className="sm:col-span-2 min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
        >
          <option value="">Mọi hình thức</option>
          <option value="online">Online</option>
          <option value="in_person">Trực tiếp</option>
        </select>

        <button type="submit" className="sm:col-span-2 shared-button tutor-btn-press">
          Tìm kiếm
        </button>
      </form>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Đang tải danh sách gia sư">
          <TutorSkeleton className="h-64 w-full" />
          <TutorSkeleton className="h-64 w-full" />
          <TutorSkeleton className="h-64 w-full" />
        </div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-3">
          <p className="text-[16px] text-[var(--error)]">{error}</p>
          <button type="button" onClick={() => void load(page)} className="shared-button tutor-btn-press">
            Thử lại
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center space-y-3 text-[16px] text-[var(--muted)]">
          <p>Chưa tìm thấy gia sư phù hợp với bộ lọc hiện tại.</p>
          {page > 0 && (
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="shared-button secondary tutor-btn-press"
            >
              Trang trước
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((tutor) => (
              <article
                key={tutor.profile_id}
                className="tutor-card-interactive flex flex-col justify-between gap-4 rounded-2xl border border-[var(--line)] border-t-4 border-t-[var(--accent)] bg-[var(--surface)] p-5 shadow-sm"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-[var(--line)] bg-[var(--soft)] grid place-items-center font-bold text-[var(--accent)]">
                      <AvatarImage
                        src={tutor.avatar_url}
                        alt=""
                        fallback={(tutor.display_name || "GS").slice(0, 2).toUpperCase()}
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-[18px] font-bold text-[var(--ink)]">
                        {tutor.display_name}
                      </h2>
                      <p className="truncate text-[12px] text-[var(--muted)]">
                        {tutor.approved_institution}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[12px] font-bold text-[var(--success)]">
                    <ShieldCheck size={15} aria-hidden="true" />
                    <span>{APPLICANT_GROUP_LABELS[tutor.approved_applicant_group]}</span>
                    <span className="text-[var(--muted)] font-normal">
                      · Giới tính: {formatGenderLabel(tutor.approved_gender)}
                    </span>
                  </div>

                  <p className="text-[14px] font-bold text-[var(--ink)]">
                    {tutor.approved_subjects.join(" · ")}
                  </p>
                  <p className="text-[12px] text-[var(--muted)]">
                    {tutor.approved_grade_levels.map((g) => GRADE_LEVEL_LABELS[g]).join(", ")}
                  </p>

                  <p className="line-clamp-3 text-[14px] text-[var(--muted)]">{tutor.approved_bio}</p>

                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--muted)]">
                    <span>{tutor.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(" · ")}</span>
                    {tutor.teaching_areas.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} aria-hidden="true" />
                        {tutor.teaching_areas.join(", ")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-[var(--line)] pt-3">
                  <Link
                    href={`/tutors/${tutor.profile_id}`}
                    className="shared-button secondary tutor-btn-press"
                  >
                    Xem hồ sơ
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {(page > 0 || total > PUBLIC_TUTORS_PAGE_SIZE) && (
            <nav
              aria-label="Phân trang danh sách gia sư"
              className="flex flex-wrap items-center justify-between gap-3 pt-2"
            >
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="shared-button secondary tutor-btn-press"
              >
                Trang trước
              </button>
              <span className="text-[14px] text-[var(--muted)]">
                Trang {page + 1} / {totalPages} ({total} gia sư)
              </span>
              <button
                type="button"
                disabled={(page + 1) * PUBLIC_TUTORS_PAGE_SIZE >= total}
                onClick={() => setPage((p) => p + 1)}
                className="shared-button secondary tutor-btn-press"
              >
                Trang sau
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
