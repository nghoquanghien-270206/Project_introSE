"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ClipboardList,
  GraduationCap,
  Send,
  Star,
} from "lucide-react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { PublicClassBoard } from "@/components/classes/PublicClassBoard";
import { PublicTutorDirectory } from "@/components/tutors/PublicTutorDirectory";
import { AvatarImage, tutorInitials } from "@/components/ui/AvatarImage";
import { useAuth } from "@/context/AuthContext";
import { listPublicTutors } from "@/lib/tutors/api";
import type { PublicTutorSummary } from "@/lib/tutors/types";

const FEATURED_LIMIT = 6;
const HANDOFFS = {
  "post-class": { next: "/requests/new", action: "đăng yêu cầu học" },
  "tutor-onboard": { next: "/tutor/profile", action: "đăng ký làm gia sư" },
};
type ProtectedEntry = (typeof HANDOFFS)[keyof typeof HANDOFFS];

function FeaturedTutorAvatarCard({
  tutor,
  returnTo,
}: {
  tutor: PublicTutorSummary;
  returnTo: string;
}) {
  const displayName = tutor.display_name?.trim() || "Gia sư đã xác minh";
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
      className="block aspect-[3/4] shrink-0 overflow-hidden rounded-lg bg-surface ring-1 ring-line shadow-xs transition-[transform,border-color,box-shadow] duration-[var(--motion-base)] ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-accent hover:shadow-md active:scale-[0.98] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <span className="grid h-full w-full place-items-center overflow-hidden bg-sage text-lg font-bold text-accent">
        <AvatarImage src={portraitSrc} alt="" fallback={tutorInitials(tutor.display_name)} />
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
      <div className="tb-market min-h-[inherit] pb-10">
        <section aria-labelledby="tutor-hero-title" data-testid="home-hero-banner" className="tb-market-hero">
          <div className="tb-market-copy tb-hero-stagger">
            <h1 id="tutor-hero-title" className="font-bold leading-[1.08] text-ink">
              Tìm lớp phù hợp
              <span data-testid="tutor-hero-accent" className="block text-balance text-accent">
                với lịch dạy của bạn
              </span>
            </h1>
            <p data-testid="tutor-hero-subtitle" className="tb-intro">
              Chọn môn, trình độ và khu vực dạy tại TP. Hồ Chí Minh.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/applications" className="shared-button shadow-sm">
                <ClipboardList aria-hidden="true" className="h-4 w-4 shrink-0" />
                Ứng tuyển của tôi
              </Link>
              <Link href="/tutor/profile" className="shared-button secondary border-gold-line">
                <GraduationCap aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
                Hồ sơ gia sư
              </Link>
            </div>
          </div>
        </section>

        <div id="market" data-testid="home-content-container" className="mx-auto w-full max-w-[1200px] px-4 md:px-6">
          <PublicClassBoard embedded showMonthlyIncome />
        </div>
      </div>
    );
  }

  const featuredReturnTo = rawQuery ? `/?${rawQuery}#market` : "/#market";

  return (
    <div className="tb-market tb-discovery-home pb-10">
      {/* 1. Guest and learner discovery */}
      <section
        aria-labelledby="hero-title"
        data-testid="home-hero-banner"
        className="tb-market-hero"
      >

        <div className="tb-market-copy tb-hero-stagger">

          <h1
            id="hero-title"
            className="break-words text-3xl sm:text-5xl lg:text-[56px] font-bold leading-[1.08] tracking-tight text-ink"
          >
            Đúng gia sư
            <br />
            <span className="text-accent">Vững từng bước</span>
          </h1>
          <p className="tb-intro">Tìm gia sư dạy 1 kèm 1 tại TP. Hồ Chí Minh theo môn học và khu vực.</p>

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

      {/* 2. Shared discovery: desktop portrait rail, inline portraits on smaller screens. */}
      <div
        data-testid="home-content-container"
        className="mx-auto w-full max-w-[1200px] px-4 md:px-6"
      >
        <section id="market" aria-label="Tìm kiếm gia sư đầy đủ">
          <PublicTutorDirectory embedded featured={
            <aside
              aria-label="Danh sách gia sư tiêu biểu"
              data-testid="home-featured-tutors-strip"
              className="tb-featured"
            >
              <div className="tb-featured-heading flex items-center justify-between flex-wrap gap-2 text-ink">
                <h2 className="inline-flex items-center gap-1.5 text-[14px] font-bold">
                  <Star className="h-4 w-4 fill-current shrink-0" aria-hidden="true" />
                  Gia sư tiêu biểu
                </h2>
                {!featuredLoading && !featuredError && featuredTutors.length > 0 && (
                  <span className="shrink-0 text-[14px] font-bold tb-tabular">
                    <span aria-hidden="true">{featuredTutors.length}/{FEATURED_LIMIT}</span>
                    <span className="sr-only">Hiển thị {featuredTutors.length} trong tối đa {FEATURED_LIMIT} gia sư tiêu biểu</span>
                  </span>
                )}
              </div>

              <div className="tb-featured-content min-w-0">
                {featuredLoading ? (
                  <div className="space-y-2">
                    <p role="status" className="sr-only">
                      Đang tải gia sư tiêu biểu…
                    </p>
                    <div className="tb-featured-portraits flex flex-wrap gap-3" aria-hidden="true">
                      {Array.from({ length: FEATURED_LIMIT }).map((_, idx) => (
                        <div key={idx} className="tb-skeleton aspect-[3/4] rounded-lg" />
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
                    className="tb-featured-portraits flex flex-wrap gap-3 tb-stagger-grid"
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
          } />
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
