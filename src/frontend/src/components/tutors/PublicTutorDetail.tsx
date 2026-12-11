"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getPublicTutorDetail } from "@/lib/tutors/api";
import {
  APPLICANT_GROUP_LABELS,
  GRADE_LEVEL_LABELS,
  TEACHING_FORMAT_LABELS,
  formatGenderLabel,
  type PublicTutorSummary,
} from "@/lib/tutors/types";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import { ArrowLeft, Check, Star } from "lucide-react";
import { TutorSkeleton } from "./StatusBadge";
import "./tutor-motion.css";

const SAFE_ID_PATTERN = /^[a-zA-Z0-9-]+$/;

function isSafeInternalReturnTo(raw: string): boolean {
  if (!raw.startsWith("/") || raw.startsWith("//")) return false;
  if (/^\/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) return false;
  if (raw.includes("\\")) return false;
  return true;
}

function resolveBackTarget(sp: Readonly<URLSearchParams>): { href: string; label: string } {
  const from = sp.get("from");
  const requestId = (sp.get("requestId") || "").trim();
  if (from === "admin-selections" && SAFE_ID_PATTERN.test(requestId)) {
    return {
      href: `/admin?view=selections&requestId=${encodeURIComponent(requestId)}`,
      label: "Quay lại hàng đợi chọn gia sư",
    };
  }
  if (from === "applications" && SAFE_ID_PATTERN.test(requestId)) {
    return {
      href: `/requests/${encodeURIComponent(requestId)}/applications`,
      label: "Quay lại hàng đợi ứng viên",
    };
  }

  const returnTo = (sp.get("returnTo") || "").trim();
  if (isSafeInternalReturnTo(returnTo)) {
    if (returnTo.startsWith("/tutors")) {
      return {
        href: returnTo,
        label: "Quay lại kết quả",
      };
    }
    if (returnTo === "/requests" || returnTo.startsWith("/requests?")) {
      return {
        href: returnTo,
        label: "Quay lại yêu cầu học của tôi",
      };
    }
    if (returnTo === "/" || returnTo.startsWith("/?") || returnTo.startsWith("/#")) {
      return {
        href: returnTo,
        label: "Quay lại trang chủ",
      };
    }
  }

  return {
    href: "/tutors",
    label: "Quay lại kết quả",
  };
}

export function PublicTutorDetail({ profileId }: { profileId: string }) {
  const router = useRouter();
  const { user, profile, mode, isAdmin, isLoading: authLoading, switchMode } = useAuth();
  const searchParams = useSearchParams();
  const rawQuery = searchParams.toString();
  const fromParam = searchParams.get("from");
  const backTarget = useMemo(
    () => resolveBackTarget(new URLSearchParams(rawQuery)),
    [rawQuery]
  );

  const [tutor, setTutor] = useState<PublicTutorSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSignInPrompt, setShowSignInPrompt] = useState(false);
  const [showSwitchDialog, setShowSwitchDialog] = useState(false);
  const [switchingToLearner, setSwitchingToLearner] = useState(false);
  const [switchError, setSwitchError] = useState("");

  const signedIn = Boolean(user || profile);
  const currentUserId = user?.id ?? profile?.id ?? null;
  const mountedRef = useRef(true);
  const switchSeqRef = useRef(0);
  const currentUserIdRef = useRef<string | null>(currentUserId);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      switchSeqRef.current += 1;
    };
  }, []);

  useEffect(() => {
    currentUserIdRef.current = currentUserId;
    switchSeqRef.current += 1;
    setSwitchingToLearner(false);
    setSwitchError("");
    setShowSwitchDialog(false);
  }, [currentUserId]);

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
      <div className="w-full py-6 space-y-4">
        <TutorSkeleton className="h-10 w-48" />
        <TutorSkeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !tutor) {
    return (
      <div className="w-full py-6">
        <div className="rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-4">
          <h1 className="text-[24px] font-bold text-[var(--ink)]">Không tìm thấy hồ sơ</h1>
          <p className="text-[16px] text-[var(--error)]">
            {error || "Hồ sơ này không còn công khai hoặc đã được tạm ẩn."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={backTarget.href} className="shared-button secondary min-h-[44px]">
              <ArrowLeft size={16} aria-hidden="true" />
              {backTarget.label}
            </Link>
          </div>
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

  const portraitSrc = tutor.tutor_avatar_url || tutor.avatar_url;
  const tutorCodeDisplay = tutor.tutor_code || tutor.profile_id.slice(0, 8).toUpperCase();
  const isOwnProfile = Boolean(currentUserId && tutor.account_id && currentUserId === tutor.account_id);
  const showNominationCta = !isAdmin && fromParam !== "admin-selections" && !isOwnProfile;
  const nominationHref = `/requests/new?preferredTutorProfileId=${encodeURIComponent(tutor.profile_id)}`;

  const handleRequestWithTutor = () => {
    if (authLoading) return;
    if (!signedIn) {
      setShowSignInPrompt(true);
      return;
    }
    if (mode === "tutor") {
      setSwitchError("");
      setShowSwitchDialog(true);
      return;
    }
    router.push(nominationHref);
  };

  const handleConfirmSwitchAndRequest = async () => {
    if (switchingToLearner) return;
    const seq = ++switchSeqRef.current;
    const sessionAtStart = currentUserIdRef.current;
    setSwitchingToLearner(true);
    setSwitchError("");
    try {
      const result = await switchMode("learner");
      if (
        !mountedRef.current ||
        switchSeqRef.current !== seq ||
        currentUserIdRef.current !== sessionAtStart
      ) {
        return;
      }
      if (!result.success) {
        setSwitchError(result.error || "Chưa chuyển sang chế độ Người học. Vui lòng thử lại.");
        return;
      }
      setShowSwitchDialog(false);
      router.push(nominationHref);
    } catch {
      if (
        mountedRef.current &&
        switchSeqRef.current === seq &&
        currentUserIdRef.current === sessionAtStart
      ) {
        setSwitchError("Chưa chuyển sang chế độ Người học. Vui lòng thử lại.");
      }
    } finally {
      if (mountedRef.current && switchSeqRef.current === seq) {
        setSwitchingToLearner(false);
      }
    }
  };

  return (
    <div className="w-full py-4 space-y-4 tutor-view-fade">
      <div>
        <Link
          href={backTarget.href}
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-2 text-[14px] font-bold text-[var(--accent)]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {backTarget.label}
        </Link>
      </div>

      {/* Structured THÔNG TIN GIA SƯ Card (R6) */}
      <article className="w-full overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] shadow-sm">
        {/* Top Blue Header Bar */}
        <header className="bg-[var(--accent)] px-5 py-2.5 text-center text-white">
          <h1 className="text-lg sm:text-xl font-bold uppercase tracking-wide">
            THÔNG TIN GIA SƯ
          </h1>
        </header>

        {/* Card Body */}
        <div className="p-4 sm:p-5 space-y-5">
          {/* Upper 2-Column Identity Block */}
          <div className="flex flex-col sm:flex-row items-start gap-5">
            {/* Left 3:4 Portrait Photo with Verified Badge */}
            <div className="relative w-[156px] sm:w-[176px] aspect-[3/4] shrink-0 mx-auto sm:mx-0 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--soft)] shadow-xs">
              <span className="grid h-full w-full place-items-center text-[32px] font-bold text-[var(--accent)]">
                <AvatarImage
                  src={portraitSrc}
                  alt={`Ảnh thẻ 3×4 của gia sư ${tutor.display_name}`}
                  fallback={(tutor.display_name || "GS").slice(0, 2).toUpperCase()}
                />
              </span>
              <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-md bg-[#8a5a00] px-2.5 py-1 text-[14px] font-bold text-white shadow-sm">
                <Star size={14} className="fill-current shrink-0" aria-hidden="true" />
                Đã xác minh
              </span>
            </div>

            {/* Right Key-Value Identity Rows */}
            <dl className="min-w-0 flex-1 space-y-2 text-[15px] sm:text-[16px] leading-relaxed text-[var(--ink)] break-words">
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="font-bold">Mã số:</dt>
                <dd className="font-bold text-[var(--accent)]">{tutorCodeDisplay}</dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="font-bold">Tên gia sư:</dt>
                <dd className="font-bold text-[var(--accent)] text-[17px] sm:text-[18px]">
                  {tutor.display_name}
                </dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="font-bold">Hiện là:</dt>
                <dd>{APPLICANT_GROUP_LABELS[tutor.approved_applicant_group]}</dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="font-bold">Giới tính:</dt>
                <dd>{formatGenderLabel(tutor.approved_gender)}</dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="font-bold">Trường:</dt>
                <dd>{tutor.approved_institution}</dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="font-bold">Học vấn / Chuyên môn:</dt>
                <dd>{tutor.approved_academic_details}</dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="font-bold">Hình thức dạy:</dt>
                <dd>{tutor.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}</dd>
              </div>
              <div className="flex flex-wrap gap-x-1.5">
                <dt className="font-bold">Khu vực dạy:</dt>
                <dd>{areaLabel}</dd>
              </div>
            </dl>
          </div>

          {/* Middle Stacked Detail Sections */}
          <div className="space-y-4 border-t border-[var(--line)] pt-5 text-[15px] sm:text-[16px] leading-relaxed text-[var(--ink)] break-words">
            {tutor.approved_strengths && (
              <div>
                <h2 className="font-bold text-[var(--ink)]">Ưu điểm:</h2>
                <p className="mt-1 text-[var(--muted)] whitespace-pre-line">
                  {tutor.approved_strengths}
                </p>
              </div>
            )}

            <div>
              <h2 className="font-bold text-[var(--ink)]">Kinh nghiệm:</h2>
              <p className="mt-1 text-[var(--muted)]">
                {tutor.approved_has_experience
                  ? `${tutor.approved_experience_workplace} (${tutor.approved_experience_period})${
                      tutor.approved_experience_summary ? ` — ${tutor.approved_experience_summary}` : ""
                    }`
                  : "Chưa kê khai kinh nghiệm giảng dạy"}
              </p>
            </div>

            <div>
              <h2 className="font-bold text-[var(--ink)]">Giới thiệu bản thân:</h2>
              <p className="mt-1 text-[var(--muted)] whitespace-pre-line">{tutor.approved_bio}</p>
            </div>

            <div>
              <h2 className="font-bold text-[var(--ink)]">Phương pháp giảng dạy:</h2>
              <p className="mt-1 text-[var(--muted)] whitespace-pre-line">
                {tutor.approved_teaching_methods}
              </p>
            </div>

            <p>
              <strong className="text-[var(--ink)]">Nhận dạy:</strong>{" "}
              <span className="text-[var(--muted)]">
                {tutor.approved_grade_levels.map((g) => GRADE_LEVEL_LABELS[g] || g).join(", ")}
              </span>
            </p>

            <p>
              <strong className="text-[var(--ink)]">Các môn:</strong>{" "}
              <span className="text-[var(--muted)]">{tutor.approved_subjects.join(", ")}</span>
            </p>
          </div>

          {/* Verified Review & Privacy Disclosure (UC-23) */}
          <div className="space-y-4 border-t border-[var(--line)] pt-5">
            {tutor.rating_count && tutor.rating_count > 0 && tutor.rating_avg != null ? (
              <div
                data-testid="tutor-rating-summary"
                className="rounded-xl border border-[var(--gold-line)] bg-[var(--warm)] p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-2xl sm:text-3xl font-bold text-[var(--ink)]">
                    {Number(tutor.rating_avg).toFixed(1)} ★
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {tutor.is_featured_tutor && (
                        <span
                          data-testid="featured-tutor-badge"
                          className="inline-flex items-center gap-1 rounded-full border border-[#e6c15c] bg-[#fff5d6] px-2.5 py-0.5 text-sm font-bold text-[#734b00]"
                        >
                          ★ Gia sư nổi bật
                        </span>
                      )}
                      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-sm font-semibold text-emerald-800">
                        {tutor.rating_count} đánh giá xác thực
                      </span>
                    </div>
                    <p className="text-sm text-[var(--muted)]">
                      Điểm trung bình từ các lớp học đã được phân công chính thức (tên người học đã được ẩn bớt một phần).
                    </p>
                  </div>
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2.5">
                <h2 className="text-[16px] font-bold text-[var(--ink)]">Đánh giá từ người học</h2>
                {tutor.reviews && tutor.reviews.length > 0 ? (
                  <div data-testid="tutor-public-reviews" className="space-y-2.5">
                    {tutor.reviews.map((rev) => (
                      <article
                        key={rev.id}
                        className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong className="text-sm text-[var(--ink)]">
                              {rev.reviewer_masked_name}
                            </strong>
                            <span className="ml-2 text-sm text-[var(--muted)]">
                              {new Date(rev.created_at).toLocaleDateString("vi-VN")}
                              {rev.is_edited ? " · Đã chỉnh sửa" : ""}
                            </span>
                          </div>
                          <span
                            className="text-sm font-bold text-[#b87b08]"
                            aria-label={`${rev.stars} trên 5 sao`}
                          >
                            {"★".repeat(rev.stars)}
                            {"☆".repeat(Math.max(0, 5 - rev.stars))}
                          </span>
                        </div>
                        {rev.comment && (
                          <p className="text-sm text-[var(--ink)] whitespace-pre-line">
                            {rev.comment}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="text-[14px] text-[var(--muted)]">
                    Chưa có đánh giá xác thực cho hồ sơ này. Đánh giá xác thực chỉ hiển thị từ các lớp học đã được phân công chính thức.
                  </p>
                )}
              </div>

              <aside className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-1.5">
                <h2 className="text-[16px] font-bold text-[var(--ink)]">
                  Thông tin xác minh &amp; quyền riêng tư
                </h2>
                <p className="text-[14px] text-[var(--muted)]">
                  Hồ sơ học tập và chứng chỉ đã được đối chiếu. Bản chụp giấy tờ, số điện thoại và địa chỉ riêng không được công khai.
                </p>
              </aside>
            </div>
          </div>
        </div>

        {/* Bottom Centered B7 CTA Footer */}
        {showNominationCta && (
          <footer className="border-t border-[var(--line)] bg-[var(--paper)]/70 px-4 py-4 text-center space-y-2">
            <div className="flex justify-center">
              <button
                type="button"
                disabled={authLoading}
                onClick={handleRequestWithTutor}
                className="tutor-btn-press inline-flex min-h-[44px] md:min-h-[40px] max-w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--success)] bg-[var(--success)] px-6 py-2 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-[#194531] disabled:cursor-not-allowed disabled:opacity-65 whitespace-normal text-center"
              >
                <Check size={18} className="shrink-0" aria-hidden="true" />
                Đăng yêu cầu học cùng gia sư này
              </button>
            </div>
            <p className="w-full text-[14px] text-[var(--muted)]">
              Gia sư sẽ nhận lời mời ứng tuyển lớp của bạn. Quản trị viên sẽ xem xét và chọn gia sư phù hợp.
            </p>
          </footer>
        )}
      </article>

      {showSignInPrompt && (
        <SignInRequired
          action="đăng yêu cầu học cùng gia sư này"
          next={nominationHref}
          onClose={() => setShowSignInPrompt(false)}
        />
      )}

      {showSwitchDialog && (
        <Dialog
          title="Chuyển sang chế độ Người học"
          onClose={() => {
            if (!switchingToLearner) setShowSwitchDialog(false);
          }}
        >
          <div className="space-y-4">
            <p className="text-[14px] text-[var(--muted)]">
              Bạn đang ở chế độ <strong>Gia sư</strong>. Để đăng yêu cầu học và đề xuất{" "}
              <strong className="text-[var(--ink)]">{tutor.display_name}</strong>, hệ thống cần chuyển sang chế độ{" "}
              <strong>Người học</strong>.
            </p>
            {switchError && (
              <p
                role="alert"
                className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] px-3.5 py-2.5 text-[14px] text-[var(--error)]"
              >
                {switchError}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={switchingToLearner}
                onClick={() => void handleConfirmSwitchAndRequest()}
                className="shared-button min-h-[44px]"
              >
                {switchingToLearner ? "Đang chuyển chế độ…" : "Chuyển sang Người học và tiếp tục"}
              </button>
              <button
                type="button"
                disabled={switchingToLearner}
                onClick={() => setShowSwitchDialog(false)}
                className="shared-button secondary min-h-[44px]"
              >
                Quay lại
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
