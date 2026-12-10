"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  Send,
  ShieldCheck,
  Star,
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
      title={tutor.tutor_code ? `${displayName} · #${tutor.tutor_code}` : displayName}
      className="group block min-h-[44px] min-w-[44px] overflow-hidden rounded-lg border border-line bg-surface shadow-xs transition-all hover:-translate-y-0.5 hover:border-accent hover:shadow-md focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <span className="grid aspect-[3/4] w-full place-items-center overflow-hidden bg-sage text-lg font-bold text-accent">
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
      <div className="w-full space-y-4 pb-8 pt-3">
        <section
          aria-label="Đang tải trang chủ"
          className="relative overflow-hidden rounded-2xl border border-gold-line bg-warm px-4 py-8 sm:px-6 text-center shadow-[0_6px_20px_rgba(48,32,24,0.06)]"
        >
          <div role="status" aria-live="polite" className="w-full space-y-2">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-accent">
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
      <div className="w-full space-y-5 pb-8 pt-3">
        <section
          aria-labelledby="admin-hero-title"
          className="relative overflow-hidden rounded-2xl border border-gold-line bg-warm px-4 py-7 sm:px-8 sm:py-9 text-center shadow-[0_6px_20px_rgba(48,32,24,0.06)]"
        >
          <div className="orbit-ring -top-[140px] -right-[95px] hidden sm:block" aria-hidden="true" />
          <div className="orbit-ring top-[50px] -left-[180px] hidden sm:block" aria-hidden="true" />

          <div className="relative z-10 w-full space-y-2.5">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-accent">
              Quản trị nền tảng · TutorBridge
            </p>
            <h1
              id="admin-hero-title"
              className="break-words text-2xl sm:text-3xl lg:text-[34px] font-bold leading-[1.15] tracking-tight text-ink"
            >
              Chào mừng Quản trị viên <span className="text-accent">TutorBridge</span>
            </h1>
            <p className="text-sm sm:text-[15px] text-muted">
              Sử dụng thanh điều hướng phía trên để xử lý xác minh gia sư, chọn gia sư cho lớp, theo dõi giao dịch và giải quyết tranh chấp.
            </p>
          </div>
        </section>
      </div>
    );
  }

  if (homeAudience === "tutor") {
    return (
      <div className="w-full space-y-5 pb-8 pt-3">
        <section
          aria-labelledby="tutor-hero-title"
          className="relative overflow-hidden rounded-2xl border border-gold-line bg-warm px-4 py-5 sm:px-6 sm:py-6 text-center shadow-[0_6px_20px_rgba(48,32,24,0.06)]"
        >
          <div className="orbit-ring -top-[145px] -right-[100px] hidden sm:block" aria-hidden="true" />
          <div className="orbit-ring top-[40px] -left-[185px] hidden sm:block" aria-hidden="true" />

          <div className="relative z-10 w-full space-y-2">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-accent">
              Chế độ Gia sư · TP. Hồ Chí Minh
            </p>
            <h1
              id="tutor-hero-title"
              className="break-words text-2xl sm:text-3xl lg:text-[34px] font-bold leading-[1.15] tracking-tight text-ink"
            >
              Tìm lớp phù hợp
              <br />
              <span data-testid="tutor-hero-accent" className="text-accent">
                Đồng hành cùng người học
              </span>
            </h1>
            <p data-testid="tutor-hero-subtitle" className="text-sm sm:text-[15px] text-muted">
              Khám phá bảng tin lớp đang tuyển, ước tính thu nhập theo tháng và gửi đơn ứng tuyển trực tiếp.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1.5">
              <a
                href="#market"
                className="shared-button px-5 py-2 text-sm shadow-sm"
              >
                <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0" />
                Xem bảng tin lớp
              </a>
              <Link
                href="/tutor/profile"
                className="shared-button secondary border-gold-line px-5 py-2 text-sm"
              >
                <GraduationCap aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                Hồ sơ gia sư
              </Link>
            </div>
          </div>
        </section>

        <section id="market" aria-label="Bảng tin lớp học đang tuyển" className="w-full">
          <PublicClassBoard embedded showMonthlyIncome />
        </section>
      </div>
    );
  }

  const featuredReturnTo = rawQuery ? `/?${rawQuery}#market` : "/#market";

  const handleViewAllTutors = () => {
    setActiveTab("tutors");
    const target = document.getElementById("market");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="w-full space-y-4 pb-8 pt-3">
      {/* 1. Compact Guest / Learner Hero Banner */}
      <section
        aria-labelledby="hero-title"
        className="relative overflow-hidden rounded-2xl border border-gold-line bg-warm px-4 py-5 sm:px-6 sm:py-6 text-center shadow-[0_6px_20px_rgba(48,32,24,0.06)]"
      >
        <div className="orbit-ring -top-[145px] -right-[100px] hidden sm:block" aria-hidden="true" />
        <div className="orbit-ring top-[40px] -left-[185px] hidden sm:block" aria-hidden="true" />

        <div className="relative z-10 w-full space-y-2">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-accent">
            Học 1 kèm 1 · TP. Hồ Chí Minh
          </p>

          <h1
            id="hero-title"
            className="break-words text-2xl sm:text-3xl lg:text-[34px] font-bold leading-[1.15] tracking-tight text-ink"
          >
            Đúng gia sư · <span className="text-accent">Vững từng bước</span>
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1.5">
            <button
              type="button"
              onClick={() => openProtected(HANDOFFS["post-class"])}
              className="shared-button px-5 py-2 text-sm shadow-sm"
            >
              <Send aria-hidden="true" className="h-4 w-4 shrink-0" />
              Đăng yêu cầu học
            </button>

            <button
              type="button"
              onClick={() => openProtected(HANDOFFS["tutor-onboard"])}
              className="shared-button secondary border-gold-line px-5 py-2 text-sm"
            >
              <GraduationCap aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
              Trở thành gia sư
            </button>
          </div>
        </div>
      </section>

      {/* 2. Compact Platform Commitments Trust Bar */}
      <section
        aria-label="Cam kết nền tảng TutorBridge"
        className="grid grid-cols-1 gap-2.5 rounded-xl border border-gold-line bg-surface p-2.5 sm:grid-cols-2 lg:grid-cols-4 sm:p-3 shadow-xs"
      >
        {TRUST_COMMITMENTS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="flex items-start gap-2.5 rounded-lg bg-soft/60 p-2.5">
              <span
                aria-hidden="true"
                className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-sage text-accent"
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-snug text-ink">{item.title}</h2>
                <p className="mt-0.5 text-sm leading-snug text-muted">{item.detail}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* 3. Desktop Asymmetric 2-Column Workspace: Sticky 2x3 Featured Sidebar (D3) + Full-Width Discovery Tabs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[248px_minmax(0,1fr)] items-start">
        <aside
          aria-label="Danh sách gia sư tiêu biểu"
          data-testid="home-featured-tutors-strip"
          className="min-w-0 w-full overflow-hidden rounded-xl border border-line bg-surface shadow-sm lg:sticky lg:top-[72px]"
        >
          <div className="flex items-center justify-between gap-2 bg-accent px-3.5 py-2.5 text-white">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold tracking-wide">
              <Star className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
              Gia sư tiêu biểu
            </h2>
            <span className="shrink-0 text-sm font-bold text-white/90">
              {featuredTutors.length}/{FEATURED_LIMIT}
            </span>
          </div>

          <div className="p-2.5 space-y-2.5">
            {featuredLoading ? (
              <p role="status" className="rounded-lg border border-line bg-paper p-3 text-sm text-muted">
                Đang tải gia sư tiêu biểu…
              </p>
            ) : featuredError ? (
              <div
                role="alert"
                className="space-y-2.5 rounded-lg border border-line bg-paper p-3 text-sm text-ink"
              >
                <p>Không tải được danh sách gia sư tiêu biểu.</p>
                <button
                  type="button"
                  className="shared-button secondary w-full"
                  onClick={() => setFeaturedAttempt((value) => value + 1)}
                >
                  Thử lại
                </button>
              </div>
            ) : featuredTutors.length === 0 ? (
              <p role="status" className="rounded-lg border border-line bg-paper p-3 text-sm text-muted">
                Chưa có gia sư công khai.
              </p>
            ) : (
              <>
                <div
                  data-testid="home-featured-tutors-grid"
                  className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-2"
                >
                  {featuredTutors.map((tutor) => (
                    <FeaturedTutorAvatarCard
                      key={tutor.profile_id}
                      tutor={tutor}
                      returnTo={featuredReturnTo}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={handleViewAllTutors}
                  className="inline-flex w-full min-h-[44px] md:min-h-[36px] items-center justify-center gap-1.5 rounded-lg border border-gold-line bg-paper px-3 py-1.5 text-sm font-bold text-ink transition-colors hover:bg-warm/60 cursor-pointer"
                >
                  <ArrowRight className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                  Xem tất cả
                </button>
              </>
            )}
          </div>
        </aside>

        <section
          id="market"
          aria-label="Khám phá gia sư và bảng tin lớp"
          className="min-w-0 w-full space-y-4"
        >
          <div
            role="tablist"
            aria-label="Chuyển mục khám phá"
            className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-line bg-surface p-1 shadow-xs"
          >
            <button
              type="button"
              role="tab"
              id="home-tab-tutors"
              aria-selected={activeTab === "tutors"}
              aria-controls="home-panel-tutors"
              onClick={() => setActiveTab("tutors")}
              className={`inline-flex min-h-[44px] md:min-h-[36px] items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer ${
                activeTab === "tutors"
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink hover:bg-soft"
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
              className={`inline-flex min-h-[44px] md:min-h-[36px] items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer ${
                activeTab === "classes"
                  ? "bg-accent text-white shadow-xs"
                  : "text-ink hover:bg-soft"
              }`}
            >
              <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
              Bảng tin lớp
            </button>
          </div>

          {activeTab === "tutors" ? (
            <div id="home-panel-tutors" role="tabpanel" aria-labelledby="home-tab-tutors">
              <PublicTutorDirectory embedded />
            </div>
          ) : (
            <div id="home-panel-classes" role="tabpanel" aria-labelledby="home-tab-classes">
              <PublicClassBoard embedded showMonthlyIncome />
            </div>
          )}
        </section>
      </div>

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
