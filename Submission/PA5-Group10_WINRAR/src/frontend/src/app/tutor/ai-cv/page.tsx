"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CV_LAYOUTS, renderCvPng, type CvLayout, type TutorCvData } from "@/lib/ai/tutorCvLayouts";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { useAuth } from "@/context/AuthContext";
import { getMyTutorProfile, getVerificationStatus } from "@/lib/tutors/api";
import {
  APPLICANT_GROUP_LABELS,
  GRADE_LEVEL_LABELS,
  TEACHING_FORMAT_LABELS,
} from "@/lib/tutors/types";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { CheckCircle2, Download, RefreshCw, ShieldCheck, Sparkles, UserCheck, Wand2 } from "lucide-react";

type SyncedTutorCvData = TutorCvData;
type SavedCv = { generation_id: string; layout_id: CvLayout; cv_card: TutorCvData; created_at: string };

const LOCAL_PREVIEW_FALLBACK: SyncedTutorCvData = {
  full_name: "Bản xem trước CV Gia sư",
  initials: "TB",
  headline: "Gia sư Toán THCS",
  applicant_group_label: "Học sinh / sinh viên",
  institution: "Đại học Sư phạm TP.HCM",
  academic_details: "Ngành Sư phạm Toán · GPA 3.7 / 4.0",
  subjects: ["Toán", "Khoa học tự nhiên"],
  grade_levels_display: ["Lớp 6", "Lớp 7", "Lớp 8", "Lớp 9"],
  teaching_formats_display: ["Dạy trực tiếp", "Học trực tuyến (Online)"],
  teaching_areas: ["Quận 5", "Quận 10"],
  bio_summary:
    "Thích giải thích bằng ví dụ gần gũi, hệ thống hóa kiến thức nền và theo sát tiến độ từng buổi học.",
  teaching_methods: "Kiểm tra lỗ hổng kiến thức, luyện tập theo chuyên đề từ cơ bản đến nâng cao.",
  strengths: "Kiên nhẫn, truyền đạt dễ hiểu, báo cáo tiến độ định kỳ cho phụ huynh",
  experience_summary: "Hơn 2 năm gia sư kèm 1-1 môn Toán THCS tại TP.HCM.",
  verified_badge: "Chế độ xem trước cục bộ",
};

export default function TutorAiCvPage() {
  return (
    <Suspense fallback={null}>
      <PrivateArea action="tạo ảnh CV gia sư" next="/tutor/ai-cv">
        <TutorAiCvContent />
      </PrivateArea>
    </Suspense>
  );
}

function TutorAiCvContent() {
  const [remaining, setRemaining] = useState<number | null>(null);
  const [quotaError, setQuotaError] = useState<string | null>(null);
  const generatingRef = useRef(false);
  const showNewestOnRefresh = useRef(false);
  const refreshQuota = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error("Vui lòng đăng nhập lại.");
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
    const response = await fetch(`${base}/api/ai/tutor-cv/quota`, {headers:{Authorization:`Bearer ${data.session.access_token}`},cache:"no-store"});
    if (!response.ok) {
      const failure = await response.json().catch(() => null);
      throw new Error(typeof failure?.detail === "string" ? failure.detail : "Chưa tải được số lượt tạo CV.");
    }
    const quota = await response.json();
    setQuotaError(null);
    setRemaining(quota.remaining);
    const saved: SavedCv[] = (quota.generations || []).filter((item: SavedCv) =>
      item?.generation_id && CV_LAYOUTS.includes(item.layout_id) && item.cv_card
    );
    const showNewest = showNewestOnRefresh.current;
    setSavedCvs(saved);
    setSelectedCvIndex(previous => saved.length === 0 ? null
      : showNewest || previous === null ? saved.length - 1 : Math.min(previous, saved.length - 1));
    showNewestOnRefresh.current = false;
    return quota;
  }, []);
  const { user, profile, mode, isTutor, isLoading, switchMode } = useAuth();

  const [syncedProfile, setSyncedProfile] = useState<SyncedTutorCvData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [missingProfile, setMissingProfile] = useState(false);
  const [isSuspendedTutor, setIsSuspendedTutor] = useState(false);
  const [suspendedTutorReason, setSuspendedTutorReason] = useState<string | null>(null);

  const [cvImageUrl, setCvImageUrl] = useState<string>("");
  const [savedCvs, setSavedCvs] = useState<SavedCv[]>([]);
  const [selectedCvIndex, setSelectedCvIndex] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; kind: "info" | "success" | "error" } | null>(null);

  const requestCounter = useRef(0);

  const loadProfileFromNhanModule = useCallback(async () => {
    setLoadingProfile(true);
    setMissingProfile(false);
    setIsSuspendedTutor(false);
    setSuspendedTutorReason(null);

    if (!isSupabaseConfigured || !user) {
      // Bản xem trước cục bộ khi chưa bật kết nối Supabase thật
      const displayName = profile?.display_name || LOCAL_PREVIEW_FALLBACK.full_name;
      const parts = displayName.trim().split(/\s+/).filter(Boolean);
      const initials = parts.length >= 2 ? (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase() : "TB";
      setSyncedProfile({ ...LOCAL_PREVIEW_FALLBACK, full_name: displayName, initials });
      setLoadingProfile(false);
      return;
    }

    try {
      if (!isTutor) {
        throw new Error("CHECK_VERIFICATION_STATUS");
      }
      const myProfile = await getMyTutorProfile();
      const p = myProfile.profile;
      const cleanName = myProfile.display_name || profile?.display_name || "Gia sư TutorBridge";
      const parts = cleanName.trim().split(/\s+/).filter(Boolean);
      const initials = parts.length >= 2 ? (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase() : "TB";

      const expParts = [p.approved_experience_workplace, p.approved_experience_period].filter(Boolean).join(" · ");
      const expSummary =
        p.approved_has_experience && (expParts || p.approved_experience_summary)
          ? [expParts, p.approved_experience_summary].filter(Boolean).join(": ")
          : "Sẵn sàng đồng hành và giảng dạy theo mục tiêu học tập của học viên.";

      setSyncedProfile({
        full_name: cleanName,
        initials,
        headline: `Gia sư ${p.approved_subjects.slice(0, 3).join(", ") || "đa môn"}`,
        applicant_group_label: APPLICANT_GROUP_LABELS[p.approved_applicant_group] || "Gia sư",
        institution: p.approved_institution,
        academic_details: p.approved_academic_details,
        subjects: p.approved_subjects,
        grade_levels_display: p.approved_grade_levels.map((g) => GRADE_LEVEL_LABELS[g] || g),
        teaching_formats_display: p.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f] || f),
        teaching_areas: p.teaching_areas,
        bio_summary: p.approved_bio,
        teaching_methods: p.approved_teaching_methods,
        strengths: p.approved_strengths,
        experience_summary: expSummary,
        verified_badge: "Đã xác minh trên TutorBridge",
      });
    } catch {
      try {
        const verification = await getVerificationStatus();
        const suspended =
          verification.tutor_profile?.verification_status === "suspended" ||
          verification.suspension?.verification_status === "suspended";
        if (suspended) {
          setIsSuspendedTutor(true);
          setSuspendedTutorReason(
            verification.suspension?.suspended_reason || verification.tutor_profile?.suspended_reason || null,
          );
          setSyncedProfile(null);
          return;
        }
        const app = verification.current_verification;
        if (!app) {
          setMissingProfile(true);
          setSyncedProfile(null);
        } else {
          const cleanName = profile?.display_name || app.declared_full_name;
          const parts = cleanName.trim().split(/\s+/).filter(Boolean);
          const initials = parts.length >= 2 ? (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase() : "TB";
          setSyncedProfile({
            full_name: cleanName,
            initials,
            headline: `Gia sư ${app.proposed_subjects.slice(0, 3).join(", ") || "đa môn"}`,
            applicant_group_label: APPLICANT_GROUP_LABELS[app.applicant_group] || "Gia sư",
            institution: app.institution,
            academic_details: app.academic_details,
            subjects: app.proposed_subjects,
            grade_levels_display: app.proposed_grade_levels.map((g) => GRADE_LEVEL_LABELS[g] || g),
            teaching_formats_display: app.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f] || f),
            teaching_areas: app.teaching_areas,
            bio_summary: app.bio,
            teaching_methods: app.teaching_methods,
            strengths: app.strengths,
            experience_summary: app.experience_summary || "Hồ sơ đang chờ xét duyệt trên TutorBridge.",
            verified_badge: "Hồ sơ đăng ký đang chờ xác minh",
          });
        }
      } catch {
        setMissingProfile(true);
        setSyncedProfile(null);
      }
    } finally {
      setLoadingProfile(false);
    }
  }, [isTutor, profile?.display_name, user]);

  useEffect(() => {
    if (!isLoading) {
      void loadProfileFromNhanModule();
    }
  }, [isLoading, loadProfileFromNhanModule]);

  const userId = user?.id;
  useEffect(() => {
    let live = true;
    setRemaining(null);
    setQuotaError(null);
    if (!userId || mode !== "tutor") return;
    setSavedCvs([]);
    setSelectedCvIndex(null);
    setCvImageUrl("");
    void refreshQuota().catch(error => {if(live) {setQuotaError(error.message); setFeedback({text:error.message,kind:"error"});}});
    return () => {live=false;};
  }, [userId, mode, refreshQuota]);

  useEffect(() => {
    const selected = selectedCvIndex === null ? null : savedCvs[selectedCvIndex];
    let live = true;
    setCvImageUrl("");
    setDownloaded(false);
    if (selected) void document.fonts.ready.then(() => {
      if (live) setCvImageUrl(renderCvPng(selected.cv_card, selected.layout_id));
    });
    return () => { live = false; };
  }, [savedCvs, selectedCvIndex]);

  const handleGenerateCvImage = async () => {
    if (!syncedProfile || generatingRef.current || remaining === null || remaining <= 0) return;
    generatingRef.current = true;
    const currentId = ++requestCounter.current;
    setGenerating(true);
    setDownloaded(false);
    setFeedback({ text: "Đang tổng hợp dữ liệu từ Hồ sơ gia sư và tạo hình ảnh CV…", kind: "info" });

    try {
      {
        if (!isSupabaseConfigured) throw new Error("Chưa kết nối dịch vụ tạo CV bằng AI.");
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error("Vui lòng đăng nhập lại trước khi tạo CV.");
        const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
        const res = await fetch(`${apiBase}/api/ai/tutor-cv/generate`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          signal: AbortSignal.timeout(120000),
        });
        if (!res.ok) {
          const failure = await res.json().catch(() => null);
          throw new Error(typeof failure?.detail === "string" ? failure.detail : "Chưa tạo được CV. Vui lòng thử lại.");
        }
        const payload = await res.json();
        if (!payload?.cv_card) throw new Error("Chưa nhận được nội dung CV hợp lệ.");
        if (!CV_LAYOUTS.includes(payload.layout_id)) throw new Error("Mẫu CV không hợp lệ.");
        setSavedCvs((previous) => {
          const next = [
            ...previous.filter((item) => item.generation_id !== payload.generation_id),
            {
              generation_id: payload.generation_id,
              layout_id: payload.layout_id,
              cv_card: payload.cv_card,
              created_at: payload.generated_at,
            },
          ];
          setSelectedCvIndex(next.length - 1);
          return next;
        });
        setRemaining(payload.remaining_generations);
      }
      if (currentId !== requestCounter.current) return;
      showNewestOnRefresh.current = true;
      setFeedback({
        text: "AI đã biên tập CV từ hồ sơ của bạn. Hãy kiểm tra nội dung trước khi tải và chia sẻ.",
        kind: "success",
      });
    } catch (error) {
      if (currentId !== requestCounter.current) return;
      setFeedback({ text: error instanceof Error ? error.message : "Không kết nối được dịch vụ AI. Vui lòng thử lại.", kind: "error" });
    } finally {
      try { await refreshQuota(); } catch (error) {
        setRemaining(null);
        showNewestOnRefresh.current = false;
        setQuotaError(error instanceof Error ? error.message : "Chưa kiểm tra lại được số lượt tạo CV.");
      }
      generatingRef.current = false;
      if (currentId === requestCounter.current) setGenerating(false);
    }
  };

  const handleDownloadPng = () => {
    if (!cvImageUrl || !syncedProfile) return;
    const link = document.createElement("a");
    const slug = syncedProfile.full_name.toLowerCase().replace(/\s+/g, "-");
    link.href = cvImageUrl;
    link.download = `cv-giasu-${slug}-ban-${(selectedCvIndex ?? 0) + 1}.png`;
    link.click();
    setDownloaded(true);
  };

  // Chặn hiển thị công cụ tạo CV ở giao diện Người học (ưu tiên thông báo riêng nếu hồ sơ đang tạm ngưng)
  if (!isLoading && mode !== "tutor") {
    if (isSuspendedTutor) {
      return (
        <div className="w-full pb-16 pt-10">
          <section className="rounded-3xl border border-[var(--error-line)] bg-[var(--error-bg)] p-8 shadow-sm">
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-widest text-[var(--error)]">
              <ShieldCheck size={16} /> Trạng thái tài khoản gia sư
            </span>
            <h1 className="mt-3 text-2xl font-extrabold text-[var(--ink)]">
              Hồ sơ gia sư đang tạm ngưng hoạt động
            </h1>
            <p className="mt-2 leading-7 text-[var(--error)]">
              Công cụ tạo ảnh CV bằng AI tạm khóa trong thời gian hồ sơ gia sư của bạn đang bị tạm ngưng.
            </p>
            {suspendedTutorReason ? (
              <p className="mt-3 rounded-xl border border-[var(--error-line)] bg-surface px-4 py-2.5 text-sm text-[var(--error)]">
                Lý do tạm ngưng: {suspendedTutorReason}
              </p>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/verification-status"
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Xem trạng thái xác minh
              </Link>
              <Link
                href="/"
                className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold text-ink hover:bg-soft"
              >
                Về trang chủ
              </Link>
            </div>
          </section>
        </div>
      );
    }

    return (
      <div className="w-full py-4 sm:py-5">
        <section className="rounded-2xl border border-gold-line bg-warm p-5 shadow-sm">
          <span className="inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-accent">
            <ShieldCheck size={16} /> Giao diện dành riêng cho Gia sư
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-ink">
            Tính năng tạo ảnh CV chỉ hiển thị ở chế độ Gia sư
          </h1>
          <p className="mt-2 leading-7 text-muted">
            Bạn đang sử dụng giao diện <strong>Người học</strong>. Công cụ tạo ảnh CV bằng AI không hiển thị trong chế độ Người học.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {isTutor ? (
              <button
                type="button"
                onClick={() => void switchMode("tutor")}
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Chuyển sang chế độ Gia sư
              </button>
            ) : (
              <Link
                href="/tutor/profile"
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Đi tới Hồ sơ gia sư
              </Link>
            )}
            <Link
              href="/"
              className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold text-ink hover:bg-soft"
            >
              Về trang chủ
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="py-4 sm:py-5">
      <div className="mb-4 text-sm text-muted">
        <Link href="/tutor/profile" className="font-bold text-accent hover:underline">
          Hồ sơ gia sư
        </Link>{" "}
        / Tạo ảnh CV bằng AI
      </div>

      {/* Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-gold-line bg-warm p-4 sm:p-5 shadow-xs">
        <div
          className="absolute -right-12 -top-14 h-48 w-48 rounded-full border border-gold-line opacity-60"
          aria-hidden="true"
        />
        <div className="relative w-full">
          <span className="inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider text-accent">
            <Sparkles size={15} /> Công cụ dành riêng cho Gia sư
          </span>
          <h1 className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
            Tạo ảnh CV từ hồ sơ gia sư
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Hệ thống tự động lấy dữ liệu học vấn, môn dạy và kinh nghiệm từ <strong>Hồ sơ gia sư</strong> của bạn để tạo thành hình ảnh CV chuyên nghiệp — bạn không cần nhập lại thông tin.
          </p>
        </div>
      </section>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        {/* Cột trái: Dữ liệu đồng bộ tự động từ Hồ sơ của Nhân */}
        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-ink">Thông tin từ Hồ sơ gia sư</h2>
            {syncedProfile && isSupabaseConfigured && Boolean(user) ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-bg)] px-3 py-1 text-sm font-bold text-success">
                <UserCheck size={14} /> Đã đồng bộ
              </span>
            ) : syncedProfile ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-soft px-3 py-1 text-sm font-bold text-muted">
                Chế độ xem trước
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm text-muted">
            Dữ liệu được đọc tự động từ hồ sơ của bạn (ẩn số điện thoại, email và giấy tờ tùy thân).
          </p>

          {loadingProfile ? (
            <div className="mt-5 rounded-xl border border-line bg-soft p-6 text-sm text-muted">
              Đang tải thông tin từ Hồ sơ gia sư…
            </div>
          ) : isSuspendedTutor ? (
            <div className="mt-5 rounded-xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-5 text-sm text-[var(--ink)]">
              <p className="font-bold">Tài khoản gia sư của bạn hiện đang tạm ngưng hoạt động.</p>
              <p className="mt-1">
                Công cụ tạo ảnh CV bằng AI tạm khóa trong thời gian hồ sơ gia sư đang bị tạm ngưng.
                {suspendedTutorReason ? ` Lý do: ${suspendedTutorReason}` : ""}
              </p>
              <Link
                href="/verification-status"
                className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Xem trạng thái tài khoản gia sư
              </Link>
            </div>
          ) : missingProfile || !syncedProfile ? (
            <div className="mt-5 rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-5 text-sm text-[var(--error)]">
              <p className="font-bold">Chưa tìm thấy thông tin Hồ sơ gia sư.</p>
              <p className="mt-1">Vui lòng khai báo thông tin giảng dạy tại trang Hồ sơ gia sư trước khi tạo ảnh CV.</p>
              <Link
                href="/tutor/profile"
                className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-accent px-4 py-2 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Đi tới Hồ sơ gia sư
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-5 space-y-4 rounded-2xl border border-line bg-soft p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-base font-extrabold text-white">
                    {syncedProfile.initials}
                  </span>
                  <div>
                    <p className="text-base font-extrabold text-ink">{syncedProfile.full_name}</p>
                    <p className="text-sm font-semibold text-muted">
                      {syncedProfile.applicant_group_label} · {syncedProfile.verified_badge}
                    </p>
                  </div>
                </div>

                <dl className="space-y-3 border-t border-line pt-4 text-sm">
                  <div>
                    <dt className="text-sm font-bold text-muted">Trường &amp; Chuyên môn</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {syncedProfile.institution} · {syncedProfile.academic_details}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm font-bold text-muted">Môn dạy &amp; Khối lớp</dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {syncedProfile.subjects.map((sub) => (
                        <span
                          key={sub}
                          className="rounded-full border border-gold-line bg-warm px-2.5 py-0.5 text-sm font-bold text-ink"
                        >
                          {sub}
                        </span>
                      ))}
                      {syncedProfile.grade_levels_display.map((gr) => (
                        <span
                          key={gr}
                          className="rounded-full border border-line bg-white px-2.5 py-0.5 text-sm font-semibold text-muted"
                        >
                          {gr}
                        </span>
                      ))}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm font-bold text-muted">Hình thức &amp; Khu vực giảng dạy</dt>
                    <dd className="mt-0.5 text-ink">
                      {syncedProfile.teaching_formats_display.join(", ")}
                      {syncedProfile.teaching_areas.length > 0 && ` (${syncedProfile.teaching_areas.join(", ")})`}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm font-bold text-muted">Giới thiệu &amp; Kinh nghiệm</dt>
                    <dd className="mt-0.5 leading-6 text-ink">{syncedProfile.bio_summary}</dd>
                  </div>
                </dl>
              </div>

              <p className="mt-4 text-sm text-muted" role="status">
                {remaining === null ? quotaError || "Đang kiểm tra số lượt tạo CV…" : remaining === 0 ? "Bạn đã dùng đủ 3 lượt tạo CV thành công. Bạn vẫn có thể tải CV đã tạo." : `Bạn còn ${remaining}/3 lượt tạo CV thành công. Mỗi lượt dùng một mẫu khác nhau (lỗi AI không bị trừ lượt).`}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={generating || remaining === null || remaining <= 0}
                  onClick={() => void handleGenerateCvImage()}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-60"
                >
                  {cvImageUrl ? <RefreshCw size={16} /> : <Wand2 size={16} />}
                  {generating ? "Đang tạo ảnh CV…" : cvImageUrl ? "Tạo lại ảnh CV" : "Tạo ảnh CV bằng AI"}
                </button>

                <Link
                  href="/tutor/profile"
                  className="inline-flex items-center rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink hover:bg-soft"
                >
                  Chỉnh sửa ở Hồ sơ gia sư
                </Link>
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`mt-4 rounded-xl border px-4 py-3 text-sm font-medium ${
                    feedback.kind === "success"
                      ? "border-[var(--success-line)] bg-[var(--success-bg)] text-success"
                      : feedback.kind === "error"
                      ? "border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]"
                      : "border-line bg-soft text-ink"
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </>
          )}
        </section>

        {/* Cột phải: Hình ảnh CV kết xuất */}
        <section className="rounded-2xl border border-line bg-surface p-4 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-ink">Hình ảnh CV gia sư</h2>
              <p className="mt-1 text-sm text-muted">
                Xem trước ảnh CV được tạo từ hồ sơ và tải xuống dạng PNG.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-sm font-bold ${
                downloaded
                  ? "bg-[var(--success-bg)] text-success"
                  : cvImageUrl
                  ? "border border-gold-line bg-warm text-ink"
                  : "border border-line bg-soft text-muted"
              }`}
            >
              {downloaded ? "Đã tải ảnh CV" : cvImageUrl ? "Ảnh CV đã sẵn sàng" : "Chưa tạo ảnh CV"}
            </span>
          </div>

          {!cvImageUrl ? (
            <div className="mt-5 flex min-h-[300px] items-center justify-center rounded-xl border border-dashed border-line bg-soft p-3 sm:p-6 text-center text-sm text-muted">
              Bấm “Tạo ảnh CV bằng AI” để tạo hình ảnh CV trực tiếp từ thông tin hồ sơ của bạn.
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-gold-line bg-warm p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cvImageUrl}
                alt={`Hình ảnh CV gia sư ${syncedProfile?.full_name || ""}`}
                className="w-full rounded-xl border border-line bg-white shadow-sm"
              />
            </div>
          )}

          {downloaded && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#bbdecb] bg-[#e9f5ed] px-4 py-3 text-sm font-semibold text-success">
              <CheckCircle2 size={18} /> Đã tải xuống ảnh CV định dạng PNG thành công!
            </div>
          )}

          {savedCvs.length > 0 && selectedCvIndex !== null && (
            <div className="mt-4 flex flex-wrap items-center gap-3" aria-label="Duyệt các bản CV đã tạo">
              <button type="button" disabled={selectedCvIndex === 0} onClick={() => setSelectedCvIndex(selectedCvIndex - 1)} className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold text-ink disabled:opacity-50">← Xem bản trước</button>
              <span className="text-sm font-semibold text-muted" aria-live="polite">Đang xem bản {selectedCvIndex + 1}/{savedCvs.length}</span>
              <button type="button" disabled={selectedCvIndex === savedCvs.length - 1} onClick={() => setSelectedCvIndex(selectedCvIndex + 1)} className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold text-ink disabled:opacity-50">Xem bản sau →</button>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!cvImageUrl}
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={16} /> Tải ảnh CV (PNG)
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
