"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  CalendarCheck,
  GraduationCap,
  MapPin,
  Send,
  ShieldCheck,
  UserCheck,
  Wallet,
} from "lucide-react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { PublicClassBoard } from "@/components/classes/PublicClassBoard";
import { PublicTutorDirectory } from "@/components/tutors/PublicTutorDirectory";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { useAuth } from "@/context/AuthContext";
import { listPublicTutors } from "@/lib/tutors/api";
import type { PublicTutorSummary } from "@/lib/tutors/types";
import { GRADE_LABEL_BY_VALUE } from "@/lib/tuition/constants";

const FEATURED_LIMIT = 6;
const HANDOFFS = {
  "post-class": { next: "/requests/new", action: "đăng yêu cầu học" },
  "tutor-onboard": { next: "/tutor/profile", action: "đăng ký làm gia sư" },
};
type ProtectedEntry = (typeof HANDOFFS)[keyof typeof HANDOFFS];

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
    detail: "Theo dõi lịch dạy cố định và tiến độ lớp học trong tháng đầu nhận lớp",
  },
] as const;

function FeaturedTutorCard({
  tutor,
  returnTo,
}: {
  tutor: PublicTutorSummary;
  returnTo: string;
}) {
  const displayName = tutor.display_name.trim() || "Gia sư đã xác minh";
  const subjectsText = formatCompactSubjects(tutor.approved_subjects);
  const gradesText = formatCompactGrades(tutor.approved_grade_levels);
  const locationText = formatCompactLocation(tutor.teaching_formats, tutor.teaching_areas);
  const profileHref = `/tutors/${encodeURIComponent(tutor.profile_id)}?returnTo=${encodeURIComponent(returnTo)}`;

  return (
    <article className="flex flex-col justify-between gap-3 rounded-2xl border border-line border-t-4 border-t-accent bg-surface p-4 shadow-sm transition-shadow hover:shadow-md break-words">
      <div className="space-y-2.5">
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
            <h3 className="truncate text-base font-bold leading-snug text-ink">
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

      <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className="text-sm text-muted">Chưa có đánh giá xác thực</span>
        <Link
          href={profileHref}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-accent bg-surface px-3.5 py-1.5 text-sm font-bold text-accent transition-colors hover:bg-soft"
        >
          Xem hồ sơ
        </Link>
      </div>
    </article>
  );
}

export function HomeMarketplace() {
  const { user, profile, mode, isAdmin, isLoading } = useAuth();
  const router = useRouter();
  const query = useSearchParams();
  const rawQuery = query.toString();
  const action = query.get("action");
  const view = query.get("view");

  const [prompt, setPrompt] = useState<ProtectedEntry | null>(null);

  const [featuredTutors, setFeaturedTutors] = useState<PublicTutorSummary[]>([]);
  const [featuredLoading, setFeaturedLoading] = useState(false);
  const [featuredError, setFeaturedError] = useState(false);
  const [featuredAttempt, setFeaturedAttempt] = useState(0);

  const handledLegacy = useRef<string | null>(null);
  const signedIn = Boolean(user || profile);
  const homeAudience: "loading" | "admin" | "tutor" | "discovery" = isLoading
    ? "loading"
    : isAdmin
    ? "admin"
    : mode === "tutor"
    ? "tutor"
    : "discovery";

  useEffect(() => {
    if (homeAudience !== "discovery") {
      return;
    }
    let active = true;
    setFeaturedLoading(true);
    setFeaturedError(false);
    listPublicTutors({ limit: FEATURED_LIMIT, offset: 0 })
      .then((result) => {
        if (active) setFeaturedTutors(result.items.slice(0, FEATURED_LIMIT));
      })
      .catch(() => {
        if (active) setFeaturedError(true);
      })
      .finally(() => {
        if (active) setFeaturedLoading(false);
      });
    return () => {
      active = false;
    };
  }, [homeAudience, featuredAttempt]);

  const openProtected = (entry: ProtectedEntry) => {
    if (isLoading) return;
    if (signedIn) router.push(entry.next);
    else setPrompt(entry);
  };

  useEffect(() => {
    const key = `${action || ""}:${view || ""}`;
    if (handledLegacy.current === key) return;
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

  useEffect(() => {
    if (signedIn || isLoading) setPrompt(null);
  }, [signedIn, isLoading]);

  if (homeAudience === "loading") {
    return (
      <div className="space-y-6 pb-12 pt-3">
        <section
          aria-label="Đang tải trang chủ"
          className="relative overflow-hidden rounded-[24px] sm:rounded-[32px] border border-gold-line bg-warm px-4 py-12 sm:px-8 text-center shadow-[0_10px_30px_rgba(48,32,24,0.06)]"
        >
          <div role="status" aria-live="polite" className="mx-auto max-w-xl space-y-3">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-accent">
              TutorBridge · TP. Hồ Chí Minh
            </p>
            <p className="text-base font-bold text-ink">
              Đang kiểm tra phiên đăng nhập và chuẩn bị giao diện phù hợp…
            </p>
          </div>
        </section>
      </div>
    );
  }

  if (homeAudience === "admin") {
    return (
      <div className="space-y-8 pb-12 pt-3">
        <section
          aria-labelledby="admin-hero-title"
          className="relative overflow-hidden rounded-[24px] sm:rounded-[32px] border border-gold-line bg-warm px-4 py-10 sm:px-8 sm:py-14 text-center shadow-[0_10px_30px_rgba(48,32,24,0.06)]"
        >
          <div className="orbit-ring -top-[125px] -right-[85px] hidden sm:block" aria-hidden="true" />
          <div className="orbit-ring top-[60px] -left-[170px] hidden sm:block" aria-hidden="true" />

          <div className="relative z-10 mx-auto max-w-2xl space-y-4">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-accent">
              Quản trị nền tảng · TutorBridge
            </p>
            <h1
              id="admin-hero-title"
              className="break-words text-3xl sm:text-5xl font-bold leading-[1.1] tracking-tight text-ink"
            >
              Chào mừng Quản trị viên
              <br />
              <span className="text-accent">TutorBridge</span>
            </h1>
            <p className="text-base text-muted">
              Sử dụng thanh điều hướng phía trên để xử lý xác minh gia sư, chọn gia sư cho lớp, theo dõi giao dịch và giải quyết tranh chấp.
            </p>
          </div>
        </section>
      </div>
    );
  }

  if (homeAudience === "tutor") {
    return (
      <div className="space-y-8 pb-12 pt-3">
        <section
          aria-labelledby="tutor-hero-title"
          className="relative overflow-hidden rounded-[24px] sm:rounded-[32px] border border-gold-line bg-warm px-4 py-8 sm:px-8 sm:py-10 text-center shadow-[0_10px_30px_rgba(48,32,24,0.06)]"
        >
          <div className="orbit-ring -top-[125px] -right-[85px] hidden sm:block" aria-hidden="true" />
          <div className="orbit-ring top-[60px] -left-[170px] hidden sm:block" aria-hidden="true" />

          <div className="relative z-10 mx-auto max-w-2xl space-y-3 sm:space-y-4">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-accent">
              Chế độ Gia sư · TP. Hồ Chí Minh
            </p>
            <h1
              id="tutor-hero-title"
              className="break-words text-3xl sm:text-5xl lg:text-[56px] font-bold leading-[1.08] tracking-tight text-ink"
            >
              Tìm lớp phù hợp
              <br />
              <span className="text-accent">Đồng hành cùng người học</span>
            </h1>
            <p className="text-base text-muted">
              Khám phá bảng tin lớp đang tuyển, ước tính thu nhập theo tháng và gửi đơn ứng tuyển trực tiếp.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href="#market"
                className="shared-button px-6 py-2.5 text-sm sm:text-base shadow-sm"
              >
                <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0" />
                Xem bảng tin lớp
              </a>
              <Link
                href="/tutor/profile"
                className="shared-button secondary border-gold-line px-6 py-2.5 text-sm sm:text-base"
              >
                <GraduationCap aria-hidden="true" className="h-5 w-5 shrink-0 text-accent" />
                Hồ sơ gia sư
              </Link>
            </div>
          </div>
        </section>

        <section id="market" aria-label="Bảng tin lớp học đang tuyển" className="pt-1">
          <PublicClassBoard embedded showMonthlyIncome />
        </section>
      </div>
    );
  }

  const featuredReturnTo = rawQuery ? `/?${rawQuery}#market` : "/#market";

  return (
    <div className="space-y-8 pb-12 pt-3">
      {/* 1. Guest / Learner Hero Banner (without inline search form) */}
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden rounded-[24px] sm:rounded-[32px] border border-gold-line bg-warm px-4 py-8 sm:px-8 sm:py-10 text-center shadow-[0_10px_30px_rgba(48,32,24,0.06)]"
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
              onClick={() => openProtected(HANDOFFS["post-class"])}
              className="shared-button px-6 py-2.5 text-sm sm:text-base shadow-sm"
            >
              <Send aria-hidden="true" className="h-4 w-4 shrink-0" />
              Đăng yêu cầu học
            </button>

            <button
              type="button"
              onClick={() => openProtected(HANDOFFS["tutor-onboard"])}
              className="shared-button secondary border-gold-line px-6 py-2.5 text-sm sm:text-base"
            >
              <GraduationCap aria-hidden="true" className="h-5 w-5 shrink-0 text-accent" />
              Trở thành gia sư
            </button>
          </div>
        </div>
      </section>

      {/* 2. Platform Commitments Trust Bar */}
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

      {/* 3. Simultaneous 30/70 Dual-Column Discovery Grid */}
      <section
        id="market"
        aria-label="Khám phá gia sư"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start pt-1"
      >
        {/* Left 30% Column: Featured Tutors (up to 6, independent of right-column filters) */}
        <aside className="min-w-0 space-y-4 lg:col-span-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-[22px] sm:text-[26px] font-bold text-ink">
                Gia sư tiêu biểu
              </h2>
              <p className="mt-1 text-sm text-muted">
                Hồ sơ đã xác minh nổi bật trên TutorBridge.
              </p>
            </div>
            <span className="shrink-0 text-sm font-bold text-muted">
              {featuredTutors.length}/{FEATURED_LIMIT}
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Danh sách gia sư tiêu biểu"
            data-testid="home-featured-tutors-scroll"
            className="space-y-4 rounded-2xl lg:max-h-[calc(100vh-10rem)] lg:overflow-y-auto lg:pr-2 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            {featuredLoading ? (
              <p role="status" className="rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
                Đang tải gia sư tiêu biểu…
              </p>
            ) : featuredError ? (
              <div
                role="alert"
                className="space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm text-ink"
              >
                <p>Không tải được danh sách gia sư tiêu biểu.</p>
                <button
                  type="button"
                  className="shared-button secondary"
                  onClick={() => setFeaturedAttempt((value) => value + 1)}
                >
                  Thử lại
                </button>
              </div>
            ) : featuredTutors.length === 0 ? (
              <p role="status" className="rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
                Chưa có gia sư công khai.
              </p>
            ) : (
              featuredTutors.map((tutor) => (
                <FeaturedTutorCard
                  key={tutor.profile_id}
                  tutor={tutor}
                  returnTo={featuredReturnTo}
                />
              ))
            )}
          </div>
        </aside>

        {/* Right 70% Column: Full Embedded Public Tutor Directory */}
        <div className="min-w-0 lg:col-span-8">
          <PublicTutorDirectory embedded />
        </div>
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
