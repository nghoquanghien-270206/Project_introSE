"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  Send,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { PublicClassBoard } from "@/components/classes/PublicClassBoard";
import { PublicTutorDirectory } from "@/components/tutors/PublicTutorDirectory";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { useAuth } from "@/context/AuthContext";
import { listPublicTutors } from "@/lib/tutors/api";
import type { PublicTutorSummary } from "@/lib/tutors/types";

const FEATURED_LIMIT = 6;
const HANDOFFS = {
  "post-class": { next: "/requests/new", action: "đăng yêu cầu học" },
  "tutor-onboard": { next: "/tutor/profile", action: "đăng ký làm gia sư" },
};
type ProtectedEntry = (typeof HANDOFFS)[keyof typeof HANDOFFS];
type DiscoveryTab = "tutors" | "classes";

function getInitials(name: string): string {
  const words = (name.trim().match(/\p{L}+/gu) || []).filter(Boolean);
  if (words.length === 0) return "GS";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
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

function FeaturedTutorAvatarCard({
  tutor,
  returnTo,
}: {
  tutor: PublicTutorSummary;
  returnTo: string;
}) {
  const displayName = tutor.display_name.trim() || "Gia sư đã xác minh";
  const profileHref = `/tutors/${encodeURIComponent(tutor.profile_id)}?returnTo=${encodeURIComponent(returnTo)}`;
  const portraitSrc = tutor.tutor_avatar_url || tutor.avatar_url;
  const accessibleLabel = tutor.tutor_code
    ? `Xem hồ sơ gia sư ${displayName} (Mã số ${tutor.tutor_code})`
    : `Xem hồ sơ gia sư ${displayName}`;

  return (
    <Link
      href={profileHref}
      aria-label={accessibleLabel}
      title={displayName}
      className="group block min-h-[44px] min-w-[44px] overflow-hidden rounded-2xl border-2 border-line bg-surface shadow-xs transition-all hover:-translate-y-0.5 hover:border-accent hover:shadow-md focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <span className="grid aspect-[3/4] w-full place-items-center overflow-hidden bg-sage text-xl font-bold text-accent">
        <AvatarImage src={portraitSrc} alt="" fallback={getInitials(displayName)} />
      </span>
    </Link>
  );
}

export function HomeMarketplace() {
  const { user, profile, mode, isAdmin, isLoading } = useAuth();
  const router = useRouter();
  const query = useSearchParams();
  const rawQuery = query.toString();
  const action = query.get("action");
  const view = query.get("view");
  const tabParam = query.get("tab");

  const [prompt, setPrompt] = useState<ProtectedEntry | null>(null);
  const [activeTab, setActiveTab] = useState<DiscoveryTab>(
    tabParam === "classes" ? "classes" : "tutors"
  );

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
    if (tabParam === "classes") {
      setActiveTab("classes");
    } else if (tabParam === "tutors") {
      setActiveTab("tutors");
    }
  }, [tabParam]);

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
      <div className="w-full space-y-6 pb-12 pt-3">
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
      <div className="w-full space-y-8 pb-12 pt-3">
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
      <div className="w-full space-y-8 pb-12 pt-3">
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

        <section id="market" aria-label="Bảng tin lớp học đang tuyển" className="w-full pt-1">
          <PublicClassBoard embedded showMonthlyIncome />
        </section>
      </div>
    );
  }

  const featuredReturnTo = rawQuery ? `/?${rawQuery}#market` : "/#market";

  return (
    <div className="w-full space-y-8 pb-12 pt-3">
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

      {/* 3. Avatar-Only Featured Tutors Strip (R3) */}
      <section
        aria-label="Danh sách gia sư tiêu biểu"
        data-testid="home-featured-tutors-strip"
        className="w-full space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-[20px] sm:text-[24px] font-bold text-ink">
              Gia sư tiêu biểu
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              Nhấn vào ảnh thẻ để xem hồ sơ chi tiết của gia sư đã xác minh.
            </p>
          </div>
          <span className="shrink-0 text-sm font-bold text-muted">
            {featuredTutors.length}/{FEATURED_LIMIT}
          </span>
        </div>

        {featuredLoading ? (
          <p role="status" className="rounded-xl border border-line bg-paper p-4 text-sm text-muted">
            Đang tải gia sư tiêu biểu…
          </p>
        ) : featuredError ? (
          <div
            role="alert"
            className="space-y-3 rounded-xl border border-line bg-paper p-4 text-sm text-ink"
          >
            <p>Không tải được danh sách gia sư tiêu biểu.</p>
            <button
              type="button"
              className="shared-button secondary min-h-[44px]"
              onClick={() => setFeaturedAttempt((value) => value + 1)}
            >
              Thử lại
            </button>
          </div>
        ) : featuredTutors.length === 0 ? (
          <p role="status" className="rounded-xl border border-line bg-paper p-4 text-sm text-muted">
            Chưa có gia sư công khai.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 sm:gap-4 lg:max-w-[960px]">
            {featuredTutors.map((tutor) => (
              <FeaturedTutorAvatarCard
                key={tutor.profile_id}
                tutor={tutor}
                returnTo={featuredReturnTo}
              />
            ))}
          </div>
        )}
      </section>

      {/* 4. Full-Width Page-Scrolling Discovery Workspace with Tutor & Class Board Tabs (R1, R2, R8) */}
      <section
        id="market"
        aria-label="Khám phá gia sư và bảng tin lớp"
        className="w-full space-y-5 pt-1"
      >
        <div
          role="tablist"
          aria-label="Chuyển mục khám phá"
          className="inline-flex flex-wrap items-center gap-2 rounded-full border border-line bg-surface p-1.5 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            id="home-tab-tutors"
            aria-selected={activeTab === "tutors"}
            aria-controls="home-panel-tutors"
            onClick={() => setActiveTab("tutors")}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-colors ${
              activeTab === "tutors"
                ? "bg-accent text-white shadow-xs"
                : "text-muted hover:bg-soft hover:text-ink"
            }`}
          >
            <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
            Tìm gia sư
          </button>
          <button
            type="button"
            role="tab"
            id="home-tab-classes"
            aria-selected={activeTab === "classes"}
            aria-controls="home-panel-classes"
            onClick={() => setActiveTab("classes")}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 py-2 text-sm font-bold transition-colors ${
              activeTab === "classes"
                ? "bg-accent text-white shadow-xs"
                : "text-muted hover:bg-soft hover:text-ink"
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            Bảng tin lớp
          </button>
        </div>

        {activeTab === "tutors" ? (
          <div id="home-panel-tutors" role="tabpanel" aria-labelledby="home-tab-tutors" className="w-full">
            <PublicTutorDirectory embedded />
          </div>
        ) : (
          <div id="home-panel-classes" role="tabpanel" aria-labelledby="home-tab-classes" className="w-full">
            <PublicClassBoard embedded showMonthlyIncome />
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
