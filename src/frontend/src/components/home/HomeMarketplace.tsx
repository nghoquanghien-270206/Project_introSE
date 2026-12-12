"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  GraduationCap,
  Send,
  Star,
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

function getInitials(name: string): string {
  const words = (name.trim().match(/\p{L}+/gu) || []).filter(Boolean);
  if (words.length === 0) return "GS";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
}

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
      className="group block min-h-[44px] min-w-[44px] overflow-hidden rounded-lg border border-line bg-surface shadow-xs transition-[transform,border-color,box-shadow] duration-[var(--motion-base)] ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:scale-[0.98] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <span className="tb-avatar-zoom grid aspect-[3/4] w-full place-items-center overflow-hidden bg-sage text-lg font-bold text-accent">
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

  const [prompt, setPrompt] = useState<ProtectedEntry | null>(null);

  const [featuredTutors, setFeaturedTutors] = useState<PublicTutorSummary[]>([]);
  const [featuredLoading, setFeaturedLoading] = useState(false);
  const [featuredError, setFeaturedError] = useState(false);
  const [featuredAttempt, setFeaturedAttempt] = useState(0);
  const [marketArrived, setMarketArrived] = useState(false);

  const handledLegacy = useRef<string | null>(null);
  const cancelScrollRef = useRef<(() => void) | null>(null);
  const arriveTimerRef = useRef<number | null>(null);
  const arriveRafRef = useRef<number | null>(null);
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

  useEffect(() => {
    return () => {
      cancelScrollRef.current?.();
      cancelScrollRef.current = null;
      if (arriveTimerRef.current !== null) {
        window.clearTimeout(arriveTimerRef.current);
        arriveTimerRef.current = null;
      }
      if (arriveRafRef.current !== null && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(arriveRafRef.current);
        arriveRafRef.current = null;
      }
    };
  }, []);

  const triggerMarketArrival = () => {
    if (arriveTimerRef.current !== null) {
      window.clearTimeout(arriveTimerRef.current);
      arriveTimerRef.current = null;
    }
    if (arriveRafRef.current !== null && typeof window.cancelAnimationFrame === "function") {
      window.cancelAnimationFrame(arriveRafRef.current);
      arriveRafRef.current = null;
    }
    setMarketArrived(false);
    if (typeof window.requestAnimationFrame === "function") {
      arriveRafRef.current = window.requestAnimationFrame(() => {
        arriveRafRef.current = null;
        setMarketArrived(true);
      });
    } else {
      setMarketArrived(true);
    }
    arriveTimerRef.current = window.setTimeout(() => {
      arriveTimerRef.current = null;
      setMarketArrived(false);
    }, 760);
  };

  const handleScrollToMarket = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    const target = document.getElementById("market");
    if (!target) return;

    event.preventDefault();
    cancelScrollRef.current?.();
    cancelScrollRef.current = null;

    if (typeof window.history?.replaceState === "function") {
      window.history.replaceState(null, "", "#market");
    }

    const headerOffset = 72;
    const docEl = document.documentElement;
    const maxScroll = Math.max(0, (docEl?.scrollHeight || 0) - (window.innerHeight || 0));
    const startY = window.scrollY || 0;
    const rawTop = target.getBoundingClientRect().top + startY - headerOffset;
    const destinationY = Math.min(Math.max(0, Math.round(rawTop)), maxScroll);
    const distance = destinationY - startY;

    const prefersReduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const safeScrollY = (y: number) => {
      try {
        if (typeof window.scrollTo === "function") {
          window.scrollTo(0, y);
        }
      } catch {
        // Ignore unimplemented scrollTo in test environments
      }
    };

    if (prefersReduced || typeof window.requestAnimationFrame !== "function" || Math.abs(distance) < 2) {
      if (Math.abs(distance) >= 2) {
        safeScrollY(destinationY);
      }
      target.focus({ preventScroll: true });
      if (!prefersReduced) {
        triggerMarketArrival();
      }
      return;
    }

    const duration = Math.min(540, Math.max(320, Math.round(Math.abs(distance) * 0.85)));
    let startTime: number | null = null;
    let rafId: number | null = null;
    let finished = false;

    const cleanup = () => {
      if (finished) return;
      finished = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("wheel", cancel);
      window.removeEventListener("touchstart", cancel);
      window.removeEventListener("keydown", cancel);
      if (cancelScrollRef.current === cancel) {
        cancelScrollRef.current = null;
      }
    };

    const cancel = () => {
      cleanup();
    };

    cancelScrollRef.current = cancel;
    window.addEventListener("wheel", cancel, { passive: true });
    window.addEventListener("touchstart", cancel, { passive: true });
    window.addEventListener("keydown", cancel, { passive: true });

    const step = (now: number) => {
      if (finished) return;
      if (startTime === null) startTime = now;
      const elapsed = Math.max(0, now - startTime);
      const progress = Math.min(1, elapsed / duration);
      // Cubic ease-out matching --ease-standard deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      safeScrollY(Math.round(startY + distance * eased));

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        cleanup();
        target.focus({ preventScroll: true });
        triggerMarketArrival();
      }
    };

    rafId = window.requestAnimationFrame(step);
  };

  if (homeAudience === "loading") {
    return (
      <div className="w-full pb-10">
        <section
          aria-label="Đang tải trang chủ"
          data-testid="home-hero-banner"
          className="relative w-full overflow-hidden border-b border-gold-line bg-warm px-4 py-12 sm:px-8 text-center shadow-[0_8px_24px_rgba(48,32,24,0.06)]"
        >
          <div role="status" aria-live="polite" className="mx-auto w-full max-w-[1200px] space-y-3">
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
      <div className="w-full pb-10">
        <section
          aria-labelledby="admin-hero-title"
          data-testid="home-hero-banner"
          className="relative w-full overflow-hidden border-b border-gold-line bg-warm px-4 py-10 sm:px-8 sm:py-14 text-center shadow-[0_8px_24px_rgba(48,32,24,0.06)]"
        >
          <div className="orbit-ring tb-orbit-in -top-[125px] -right-[85px] hidden sm:block" aria-hidden="true" />
          <div className="orbit-ring tb-orbit-in top-[60px] -left-[170px] hidden sm:block" aria-hidden="true" />

          <div className="relative z-10 mx-auto w-full max-w-[1200px] space-y-4 tb-hero-stagger">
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
            <p className="text-sm sm:text-base text-muted">
              Sử dụng thanh điều hướng phía trên để xử lý xác minh gia sư, chọn gia sư cho lớp, theo dõi giao dịch và giải quyết tranh chấp.
            </p>
          </div>
        </section>
      </div>
    );
  }

  if (homeAudience === "tutor") {
    return (
      <div className="w-full space-y-6 pb-10">
        <section
          aria-labelledby="tutor-hero-title"
          data-testid="home-hero-banner"
          className="relative w-full overflow-hidden border-b border-gold-line bg-warm px-4 py-8 sm:px-8 sm:py-10 text-center shadow-[0_8px_24px_rgba(48,32,24,0.06)]"
        >
          <div className="orbit-ring tb-orbit-in -top-[125px] -right-[85px] hidden sm:block" aria-hidden="true" />
          <div className="orbit-ring tb-orbit-in top-[60px] -left-[170px] hidden sm:block" aria-hidden="true" />

          <div className="relative z-10 mx-auto w-full max-w-[1200px] space-y-3 sm:space-y-4 tb-hero-stagger">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-accent">
              Chế độ Gia sư · TP. Hồ Chí Minh
            </p>
            <h1
              id="tutor-hero-title"
              className="break-words text-3xl sm:text-5xl lg:text-[56px] font-bold leading-[1.08] tracking-tight text-ink"
            >
              Tìm lớp phù hợp
              <br />
              <span data-testid="tutor-hero-accent" className="text-accent">
                Đồng hành cùng người học
              </span>
            </h1>
            <p data-testid="tutor-hero-subtitle" className="text-sm sm:text-base text-muted">
              Khám phá bảng tin lớp đang tuyển, ước tính thu nhập theo tháng và gửi đơn ứng tuyển trực tiếp.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <a
                href="#market"
                onClick={handleScrollToMarket}
                className="shared-button tb-arrow-down-nudge px-6 py-2.5 text-sm shadow-sm"
              >
                <ArrowDown aria-hidden="true" className="h-4 w-4 shrink-0" />
                Xem bảng tin lớp
              </a>
              <Link
                href="/tutor/profile"
                className="shared-button secondary border-gold-line px-6 py-2.5 text-sm"
              >
                <GraduationCap aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                Hồ sơ gia sư
              </Link>
            </div>
          </div>
        </section>

        <div
          data-testid="home-content-container"
          className="mx-auto w-full max-w-[1200px] px-4 md:px-6"
        >
          <section
            id="market"
            tabIndex={-1}
            aria-label="Bảng tin lớp học đang tuyển"
            className={
              marketArrived
                ? "w-full focus:outline-none tb-anchor-arrive"
                : "w-full focus:outline-none"
            }
          >
            <PublicClassBoard embedded showMonthlyIncome />
          </section>
        </div>
      </div>
    );
  }

  const featuredReturnTo = rawQuery ? `/?${rawQuery}#market` : "/#market";

  return (
    <div className="w-full space-y-6 pb-10">
      {/* 1. Full-Bleed Guest / Learner Hero Banner (original display height) */}
      <section
        aria-labelledby="hero-title"
        data-testid="home-hero-banner"
        className="relative w-full overflow-hidden border-b border-gold-line bg-warm px-4 py-8 sm:px-8 sm:py-10 text-center shadow-[0_8px_24px_rgba(48,32,24,0.06)]"
      >
        <div className="orbit-ring tb-orbit-in -top-[125px] -right-[85px] hidden sm:block" aria-hidden="true" />
        <div className="orbit-ring tb-orbit-in top-[60px] -left-[170px] hidden sm:block" aria-hidden="true" />

        <div className="relative z-10 mx-auto w-full max-w-[1200px] space-y-3 sm:space-y-4 tb-hero-stagger">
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
              className="shared-button px-6 py-2.5 text-sm shadow-sm"
            >
              <Send aria-hidden="true" className="h-4 w-4 shrink-0" />
              Đăng yêu cầu học
            </button>

            <button
              type="button"
              onClick={() => openProtected(HANDOFFS["tutor-onboard"])}
              className="shared-button secondary border-gold-line px-6 py-2.5 text-sm"
            >
              <GraduationCap aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
              Trở thành gia sư
            </button>
          </div>
        </div>
      </section>

      {/* 2. Centered 1,200 px Workspace: Sticky 2x3 Featured Sidebar + Tutor Discovery */}
      <div
        data-testid="home-content-container"
        className="mx-auto w-full max-w-[1200px] px-4 md:px-6"
      >
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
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
              <span className="shrink-0 text-sm font-bold text-white/90 tb-tabular">
                {featuredTutors.length}/{FEATURED_LIMIT}
              </span>
            </div>

            <div className="p-2.5 space-y-2.5">
              {featuredLoading ? (
                <div className="space-y-2">
                  <p role="status" className="rounded-lg border border-line bg-paper p-3 text-sm text-muted">
                    Đang tải gia sư tiêu biểu…
                  </p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-2" aria-hidden="true">
                    {Array.from({ length: FEATURED_LIMIT }).map((_, idx) => (
                      <div key={idx} className="tb-skeleton aspect-[3/4] w-full rounded-lg" />
                    ))}
                  </div>
                </div>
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
                <div
                  data-testid="home-featured-tutors-grid"
                  className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-2 tb-stagger-grid"
                >
                  {featuredTutors.map((tutor) => (
                    <FeaturedTutorAvatarCard
                      key={tutor.profile_id}
                      tutor={tutor}
                      returnTo={featuredReturnTo}
                    />
                  ))}
                </div>
              )}
            </div>
          </aside>

          <section
            id="market"
            aria-label="Tìm kiếm gia sư đầy đủ"
            className="min-w-0 w-full"
          >
            <PublicTutorDirectory embedded />
          </section>
        </div>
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
