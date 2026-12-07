"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CalendarCheck,
  Clock,
  GraduationCap,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { useAuth } from "@/context/AuthContext";
import { listPublicTutors } from "@/lib/tutors/api";
import { GRADE_LEVEL_OPTIONS, type PublicTutorSummary } from "@/lib/tutors/types";
import { fetchPublicClasses } from "@/lib/tuition/api";
import { GRADE_LABEL_BY_VALUE, type PublicClassSummary } from "@/lib/tuition/constants";
import {
  formatDurationMinutes,
  formatPublicClassLocation,
  formatTuitionRate,
  formatVnd,
  FOUR_WEEK_ESTIMATE_DISCLAIMER,
} from "@/lib/tuition/formatters";

const PREVIEW_LIMIT = 6;
const HANDOFFS = {
  "post-class": { next: "/requests/new", action: "đăng yêu cầu học" },
  "tutor-onboard": { next: "/tutor/profile", action: "đăng ký làm gia sư" },
};
type ProtectedEntry = (typeof HANDOFFS)[keyof typeof HANDOFFS];

const QUICK_SUBJECTS = ["Toán", "Ngữ văn", "Tiếng Anh", "Vật lý", "Hóa học", "Sinh học", "Tin học"];
const QUICK_AREAS = ["Quận 1", "Quận 3", "Quận 5", "Bình Thạnh", "TP. Thủ Đức"];

function getInitials(name: string): string {
  const words = (name.trim().match(/\p{L}+/gu) || []).filter(Boolean);
  if (words.length === 0) return "GS";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
}

function formatCompactSubjects(subjects: string[]): string {
  if (subjects.length === 0) return "Chưa cập nhật môn";
  if (subjects.length <= 2) return subjects.join(", ");
  return `${subjects.slice(0, 2).join(", ")} +${subjects.length - 2}`;
}

function formatCompactGrades(grades: PublicTutorSummary["approved_grade_levels"]): string {
  if (grades.length === 0) return "Chưa cập nhật lớp";
  const nums = grades
    .map((g) => {
      const m = /^grade_(\d+)$/.exec(g);
      return m ? Number(m[1]) : null;
    })
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);

  if (nums.length === grades.length && nums.length >= 2) {
    const isContiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
    if (isContiguous) return `Lớp ${nums[0]}–${nums[nums.length - 1]}`;
  }

  const labels = grades.map((g) => GRADE_LABEL_BY_VALUE[g] || g);
  if (labels.length <= 2) return labels.join(", ");
  return `${labels.slice(0, 2).join(", ")} +${labels.length - 2}`;
}

function formatCompactLocation(
  formats: PublicTutorSummary["teaching_formats"],
  areas: string[]
): string {
  const hasOnline = formats.includes("online");
  const hasInPerson = formats.includes("in_person");
  if (areas.length > 0) {
    const areaLabel = areas.length <= 2 ? areas.join(", ") : `${areas[0]} +${areas.length - 1}`;
    return hasOnline ? `${areaLabel} · Online` : areaLabel;
  }
  if (hasOnline && hasInPerson) return "Online · Tại nhà";
  if (hasOnline) return "Online";
  if (hasInPerson) return "Tại nhà";
  return "Chưa cập nhật";
}

const TRUST_COMMITMENTS = [
  {
    icon: UserCheck,
    title: "Xác minh hồ sơ học thuật",
    detail: "Kiểm duyệt CCCD, thẻ sinh viên hoặc bằng cấp trước khi công khai",
  },
  {
    icon: Wallet,
    title: "Kết nối miễn phí cho người học",
    detail: "Phụ huynh và học viên không mất phí đăng yêu cầu hay chọn gia sư",
  },
  {
    icon: ShieldCheck,
    title: "Bảo hiểm phí nhận lớp 30 ngày",
    detail: "Chính sách hoàn phí minh bạch khi lớp dừng hợp lệ trong 30 ngày đầu",
  },
  {
    icon: CalendarCheck,
    title: "Báo cáo tiến độ 30 ngày đầu",
    detail: "Theo dõi lịch dạy cố định và lịch học thử trong tháng đầu nhận lớp",
  },
] as const;

function TutorCard({ tutor }: { tutor: PublicTutorSummary }) {
  const displayName = tutor.display_name.trim() || "Gia sư đã xác minh";
  const subjectsText = formatCompactSubjects(tutor.approved_subjects);
  const gradesText = formatCompactGrades(tutor.approved_grade_levels);
  const locationText = formatCompactLocation(tutor.teaching_formats, tutor.teaching_areas);
  const profileHref = `/tutors/${encodeURIComponent(tutor.profile_id)}`;

  return (
    <article className="flex flex-col justify-between gap-3.5 rounded-2xl border border-line border-t-4 border-t-accent bg-surface p-5 shadow-sm transition-shadow hover:shadow-md break-words">
      <div className="space-y-3">
        {/* Header: Identity matching original Vercel compact card */}
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border border-accent/15 bg-sage text-sm font-bold text-accent"
          >
            <AvatarImage
              src={tutor.avatar_url}
              alt=""
              fallback={getInitials(displayName)}
            />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-sm sm:text-base font-bold leading-snug text-ink">
              <Link
                href={profileHref}
                className="text-ink underline-offset-4 hover:text-accent hover:underline"
              >
                {displayName}
              </Link>
            </h3>
            <p className="truncate text-sm text-muted">
              {tutor.approved_institution || "Chưa cung cấp cơ sở đào tạo"}
            </p>
          </div>
        </div>

        {/* Compact single-line metadata chips (matching Vercel proportions) */}
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="rounded-md bg-soft px-2 py-0.5 font-bold text-ink">
            {subjectsText} · {gradesText}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-soft px-2 py-0.5 text-muted">
            <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            <span>{locationText}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--success-bg)] px-2 py-0.5 font-bold text-success">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            Đã xác minh
          </span>
        </div>

        {tutor.approved_bio && (
          <p className="line-clamp-2 text-sm leading-relaxed text-muted">{tutor.approved_bio}</p>
        )}
      </div>

      {/* Compact Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-sm text-muted">Chưa có đánh giá xác thực</span>
        <Link
          href={profileHref}
          className="inline-flex min-h-[44px] sm:min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-accent bg-surface px-3.5 py-1.5 text-sm font-bold text-accent transition-colors hover:bg-soft"
        >
          Xem hồ sơ
        </Link>
      </div>
    </article>
  );
}

function ClassCard({ cls }: { cls: PublicClassSummary }) {
  const classHref = `/classes/${encodeURIComponent(cls.id)}`;

  return (
    <article className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm transition-shadow hover:shadow-md break-words">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold uppercase tracking-wider text-accent">
              {[cls.subject, ...cls.additional_subjects].join(", ")} · {GRADE_LABEL_BY_VALUE[cls.grade]}
            </p>
            <h3 className="mt-0.5 text-base font-bold leading-snug text-ink">
              <Link
                href={classHref}
                className="inline-flex min-h-[44px] min-w-[44px] items-center text-ink underline-offset-4 hover:text-accent hover:underline"
              >
                {cls.title}
              </Link>
            </h3>
          </div>
          <span
            className={
              cls.recruitment_paused
                ? "inline-flex shrink-0 items-center rounded-full border border-[var(--warning-line)] bg-[var(--warning-bg)] px-3 py-1 text-sm font-bold text-warning"
                : "inline-flex shrink-0 items-center rounded-full border border-[var(--success-line)] bg-[var(--success-bg)] px-3 py-1 text-sm font-bold text-success"
            }
          >
            {cls.recruitment_paused ? "Tạm dừng tuyển" : "Đang tuyển gia sư"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-soft px-2.5 py-1 text-muted">
            <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{formatPublicClassLocation(cls)}</span>
          </span>
          <span className="rounded-md bg-soft px-2.5 py-1 font-bold text-ink">
            {cls.sessions_per_week} buổi / tuần
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-soft px-2.5 py-1 text-muted">
            <Clock aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{formatDurationMinutes(cls.session_minutes)} / buổi</span>
          </span>
        </div>

        {cls.four_week_estimate_vnd !== null && (
          <p className="text-sm text-muted">
            {FOUR_WEEK_ESTIMATE_DISCLAIMER}:{" "}
            <strong className="font-bold text-ink">{formatVnd(cls.four_week_estimate_vnd)}</strong>
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div>
          <span className="text-sm text-muted">
            {cls.price_unit === "hour" ? "Học phí (lớp cũ): " : "Học phí: "}
          </span>
          <strong className="text-sm sm:text-base font-bold text-accent">
            {formatTuitionRate(cls.budget, cls.price_unit)}
          </strong>
        </div>
        <Link
          href={classHref}
          className="inline-flex min-h-[44px] sm:min-h-[38px] shrink-0 items-center justify-center rounded-lg border border-accent bg-surface px-3.5 py-1.5 text-sm font-bold text-accent transition-colors hover:bg-soft"
        >
          Xem chi tiết
        </Link>
      </div>
    </article>
  );
}

export function HomeMarketplace() {
  const { user, profile, mode, isLoading } = useAuth();
  const router = useRouter();
  const query = useSearchParams();
  const action = query.get("action");
  const view = query.get("view");

  const [activeTab, setActiveTab] = useState<"tutors" | "classes">(
    mode === "tutor" ? "classes" : "tutors"
  );
  const [prompt, setPrompt] = useState<ProtectedEntry | null>(null);

  // Real API preview states (independent so one failure never breaks the other)
  const [tutors, setTutors] = useState<PublicTutorSummary[]>([]);
  const [tutorsLoading, setTutorsLoading] = useState(true);
  const [tutorsError, setTutorsError] = useState(false);
  const [tutorsAttempt, setTutorsAttempt] = useState(0);

  const [classes, setClasses] = useState<PublicClassSummary[]>([]);
  const [classesLoading, setClassesLoading] = useState(true);
  const [classesError, setClassesError] = useState(false);
  const [classesAttempt, setClassesAttempt] = useState(0);

  // Hero quick-search filters -> route to real /tutors directory
  const [subject, setSubject] = useState("");
  const [grade, setGrade] = useState("");
  const [area, setArea] = useState("");
  const [format, setFormat] = useState("");

  const handledLegacy = useRef<string | null>(null);
  const signedIn = Boolean(user || profile);

  useEffect(() => {
    let active = true;
    setTutorsLoading(true);
    setTutorsError(false);
    setTutors([]);
    listPublicTutors({ limit: PREVIEW_LIMIT, offset: 0 })
      .then((result) => {
        if (active) setTutors(result.items.slice(0, PREVIEW_LIMIT));
      })
      .catch(() => {
        if (active) setTutorsError(true);
      })
      .finally(() => {
        if (active) setTutorsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tutorsAttempt]);

  useEffect(() => {
    let active = true;
    setClassesLoading(true);
    setClassesError(false);
    setClasses([]);
    fetchPublicClasses({ page: 1, page_size: PREVIEW_LIMIT })
      .then((result) => {
        if (active) setClasses(result.items.slice(0, PREVIEW_LIMIT));
      })
      .catch(() => {
        if (active) setClassesError(true);
      })
      .finally(() => {
        if (active) setClassesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [classesAttempt]);

  const openProtected = (entry: ProtectedEntry) => {
    if (isLoading) return;
    if (signedIn) router.push(entry.next);
    else setPrompt(entry);
  };

  const handleQuickSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (subject) params.set("subject", subject);
    if (grade) params.set("grade", grade);
    if (area) params.set("area", area);
    if (format) params.set("format", format);
    const qs = params.toString();
    router.push(qs ? `/tutors?${qs}` : "/tutors");
  };

  useEffect(() => {
    const key = `${action || ""}:${view || ""}`;
    if (handledLegacy.current === key) return;
    // Old demo IDs must never become application submissions or real record IDs.
    if (action === "apply-class") {
      handledLegacy.current = key;
      router.replace("/classes");
      return;
    }
    const entry = action === "post-class" || action === "tutor-onboard" ? HANDOFFS[action] : null;
    if (entry) {
      if (isLoading) return;
      handledLegacy.current = key;
      if (signedIn) router.replace(entry.next);
      else setPrompt(entry);
      return;
    }
    if (view === "tutors" || view === "classes") {
      handledLegacy.current = key;
      router.replace(`/${view}`);
    }
  }, [action, view, isLoading, signedIn, router]);

  // Session transitions close any obsolete guest prompt without submitting anything.
  useEffect(() => {
    if (signedIn || isLoading) setPrompt(null);
  }, [signedIn, isLoading]);

  const currentCount = activeTab === "tutors" ? tutors.length : classes.length;

  return (
    <div className="space-y-8 pb-12 pt-3">
      {/* 1. Hero Section + Integrated Search Stage (Original Vercel Proportions) */}
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden rounded-[24px] sm:rounded-[32px] border border-gold-line bg-warm px-4 pt-8 pb-6 sm:px-8 sm:pt-10 sm:pb-8 text-center shadow-[0_10px_30px_rgba(48,32,24,0.06)]"
      >
        <div className="orbit-ring -top-[125px] -right-[85px] hidden sm:block" aria-hidden="true" />
        <div className="orbit-ring top-[60px] -left-[170px] hidden sm:block" aria-hidden="true" />

        <div className="relative z-10 mx-auto max-w-2xl space-y-3 sm:space-y-4">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-accent">
            Học 1 kèm 1 · TP. Hồ Chí Minh
          </p>

          <h1
            id="hero-title"
            className="break-words text-3xl sm:text-5xl lg:text-[56px] font-bold leading-[1.08] tracking-tight text-ink"
          >
            Đúng gia sư
            <br />
            <span className="text-accent">Vững từng bước</span>
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => openProtected(HANDOFFS["post-class"])}
              className="shared-button px-6 py-2.5 text-sm sm:text-base shadow-sm"
            >
              <Send aria-hidden="true" className="h-4 w-4 shrink-0" />
              Đăng yêu cầu học
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => openProtected(HANDOFFS["tutor-onboard"])}
              className="shared-button secondary border-gold-line px-6 py-2.5 text-sm sm:text-base"
            >
              <GraduationCap aria-hidden="true" className="h-5 w-5 shrink-0 text-accent" />
              Trở thành gia sư
            </button>
          </div>

          {isLoading && (
            <p role="status" className="text-sm text-ink">
              Đang kiểm tra phiên đăng nhập. Bạn vẫn có thể xem gia sư và lớp học.
            </p>
          )}
        </div>

        {/* Integrated Search Stage Box (.search-stage) */}
        <form
          onSubmit={handleQuickSearch}
          aria-label="Tìm nhanh gia sư"
          className="relative z-10 mx-auto mt-6 sm:mt-8 max-w-4xl rounded-2xl border border-gold-line bg-surface p-3.5 sm:p-4 text-left shadow-[0_10px_26px_rgba(34,34,34,0.08)]"
        >
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="min-w-0">
              <label htmlFor="home-subject" className="mb-1 block text-sm font-bold text-muted">
                Môn học
              </label>
              <select
                id="home-subject"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                className="h-[44px] w-full max-w-full rounded-xl border border-gold-line bg-surface px-3 py-2 text-base sm:text-sm font-bold text-ink focus:border-accent focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="">Tất cả môn</option>
                {QUICK_SUBJECTS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="home-grade" className="mb-1 block text-sm font-bold text-muted">
                Cấp học
              </label>
              <select
                id="home-grade"
                value={grade}
                onChange={(event) => setGrade(event.target.value)}
                className="h-[44px] w-full max-w-full rounded-xl border border-gold-line bg-surface px-3 py-2 text-base sm:text-sm font-bold text-ink focus:border-accent focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="">Tất cả lớp</option>
                {GRADE_LEVEL_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="home-area" className="mb-1 block text-sm font-bold text-muted">
                Khu vực
              </label>
              <select
                id="home-area"
                value={area}
                onChange={(event) => setArea(event.target.value)}
                className="h-[44px] w-full max-w-full rounded-xl border border-gold-line bg-surface px-3 py-2 text-base sm:text-sm font-bold text-ink focus:border-accent focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="">Toàn TP.HCM</option>
                {QUICK_AREAS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label htmlFor="home-format" className="mb-1 block text-sm font-bold text-muted">
                Hình thức
              </label>
              <select
                id="home-format"
                value={format}
                onChange={(event) => setFormat(event.target.value)}
                className="h-[44px] w-full max-w-full rounded-xl border border-gold-line bg-surface px-3 py-2 text-base sm:text-sm font-bold text-ink focus:border-accent focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              >
                <option value="">Tất cả</option>
                <option value="in_person">Dạy trực tiếp</option>
                <option value="online">Dạy trực tuyến</option>
              </select>
            </div>

            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <button
                type="submit"
                className="inline-flex min-h-[44px] min-w-[44px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-accent-hover"
              >
                <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
                Tìm kiếm
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 1.5. Landing Trust Bar (4 PA4 Commitments) */}
      <section
        aria-label="Cam kết nền tảng TutorBridge"
        className="grid grid-cols-1 gap-3 rounded-2xl border border-gold-line bg-surface p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
      >
        {TRUST_COMMITMENTS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="flex items-start gap-3 rounded-xl bg-soft/60 p-3">
              <span
                aria-hidden="true"
                className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-sage text-accent"
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-ink">{item.title}</h2>
                <p className="mt-0.5 text-sm leading-snug text-muted">{item.detail}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* 2. Sàn xem trước gia sư & lớp học (Original 2-Tab Editorial Layout + Real API Data) */}
      <section
        id="market"
        aria-label={activeTab === "tutors" ? "Gia sư đã xác minh" : "Lớp học đang tuyển"}
        className="space-y-6 pt-2"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-line pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-accent">
              01 / Khám phá TutorBridge
            </p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              {activeTab === "tutors" ? "Gia sư nổi bật" : "Bảng tin lớp học đang mở"}
            </h2>
          </div>

          {/* 2-Tab Selector matching original Vercel homepage */}
          <div
            role="group"
            aria-label="Chọn danh sách khám phá"
            className="inline-flex flex-wrap gap-1 self-start rounded-xl border border-line bg-soft p-1 sm:self-auto"
          >
            <button
              type="button"
              aria-pressed={activeTab === "tutors"}
              onClick={() => setActiveTab("tutors")}
              className={`min-h-[44px] sm:min-h-[36px] rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                activeTab === "tutors"
                  ? "bg-accent text-white shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              Gia sư tiêu biểu ({tutors.length})
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "classes"}
              onClick={() => setActiveTab("classes")}
              className={`min-h-[44px] sm:min-h-[36px] rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                activeTab === "classes"
                  ? "bg-accent text-white shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              Lớp học đang tuyển ({classes.length})
            </button>
          </div>
        </div>

        {/* Result Summary & Full-Page Directory Link */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="font-bold text-ink">
            Đang hiển thị {currentCount} kết quả
          </span>
          <Link
            href={activeTab === "tutors" ? "/tutors" : "/classes"}
            className="inline-flex min-h-[44px] min-w-[44px] items-center gap-1.5 font-bold text-accent hover:underline"
          >
            {activeTab === "tutors" ? "Tìm gia sư" : "Bảng tin lớp"}
            <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
          </Link>
        </div>

        {/* Active Tab Content (Real Data Only, Independent Error/Retry States) */}
        {activeTab === "tutors" ? (
          tutorsLoading ? (
            <p role="status" className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
              Đang tải gia sư...
            </p>
          ) : tutorsError ? (
            <div
              role="alert"
              className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm text-ink"
            >
              <p>Không tải được gia sư.</p>
              <button
                type="button"
                className="shared-button secondary"
                onClick={() => setTutorsAttempt((value) => value + 1)}
              >
                Thử lại
              </button>
            </div>
          ) : tutors.length === 0 ? (
            <p role="status" className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
              Chưa có gia sư công khai.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {tutors.map((tutor) => (
                <TutorCard key={tutor.profile_id} tutor={tutor} />
              ))}
            </div>
          )
        ) : classesLoading ? (
          <p role="status" className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            Đang tải lớp học...
          </p>
        ) : classesError ? (
          <div
            role="alert"
            className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm text-ink"
          >
            <p>Không tải được lớp học.</p>
            <button
              type="button"
              className="shared-button secondary"
              onClick={() => setClassesAttempt((value) => value + 1)}
            >
              Thử lại
            </button>
          </div>
        ) : classes.length === 0 ? (
          <p role="status" className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
            Chưa có lớp học công khai.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {classes.map((cls) => (
              <ClassCard key={cls.id} cls={cls} />
            ))}
          </div>
        )}
      </section>

      {prompt && (
        <SignInRequired
          action={prompt.action}
          next={prompt.next}
          onClose={() => setPrompt(null)}
        />
      )}
    </div>
  );
}
