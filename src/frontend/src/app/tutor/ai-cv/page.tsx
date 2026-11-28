"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { useAuth } from "@/context/AuthContext";
import { getMyTutorProfile, getVerificationStatus } from "@/lib/tutors/api";
import {
  APPLICANT_GROUP_LABELS,
  GRADE_LEVEL_LABELS,
  TEACHING_FORMAT_LABELS,
  formatCurrencyVnd,
} from "@/lib/tutors/types";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { CheckCircle2, Download, RefreshCw, ShieldCheck, Sparkles, Trash2, UserCheck, Wand2 } from "lucide-react";

interface SyncedTutorCvData {
  full_name: string;
  initials: string;
  headline: string;
  applicant_group_label: string;
  institution: string;
  academic_details: string;
  subjects: string[];
  grade_levels_display: string[];
  teaching_formats_display: string[];
  teaching_areas: string[];
  hourly_rate_display: string;
  bio_summary: string;
  teaching_methods: string;
  strengths: string;
  experience_summary: string;
  verified_badge: string;
}

const DEMO_PROFILE_FALLBACK: SyncedTutorCvData = {
  full_name: "Nguyễn Minh Anh",
  initials: "MA",
  headline: "Gia sư Toán THCS",
  applicant_group_label: "Học sinh / sinh viên",
  institution: "Đại học Sư phạm TP.HCM",
  academic_details: "Ngành Sư phạm Toán · GPA 3.7 / 4.0",
  subjects: ["Toán", "Khoa học tự nhiên"],
  grade_levels_display: ["Lớp 6", "Lớp 7", "Lớp 8", "Lớp 9"],
  teaching_formats_display: ["Dạy trực tiếp", "Học trực tuyến (Online)"],
  teaching_areas: ["Quận 5", "Quận 10"],
  hourly_rate_display: "200.000 ₫ / giờ",
  bio_summary:
    "Thích giải thích bằng ví dụ gần gũi, hệ thống hóa kiến thức nền và theo sát tiến độ từng buổi học.",
  teaching_methods: "Kiểm tra lỗ hổng kiến thức, luyện tập theo chuyên đề từ cơ bản đến nâng cao.",
  strengths: "Kiên nhẫn, truyền đạt dễ hiểu, báo cáo tiến độ định kỳ cho phụ huynh",
  experience_summary: "Hơn 2 năm gia sư kèm 1-1 môn Toán THCS tại TP.HCM.",
  verified_badge: "Đã xác minh trên TutorBridge",
};

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function renderCvImageToDataUrl(cv: SyncedTutorCvData): string {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 1220;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Nền giấy ấm TutorBridge
  ctx.fillStyle = "#fbf4e8";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Thẻ CV chính
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#d8c7a8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(36, 36, 888, 1148, 28);
  ctx.fill();
  ctx.stroke();

  // Header xanh dương thương hiệu
  ctx.fillStyle = "#214aa5";
  ctx.beginPath();
  ctx.roundRect(36, 36, 888, 224, [28, 28, 0, 0]);
  ctx.fill();

  // Avatar chữ cái đầu
  ctx.fillStyle = "#fbf4e8";
  ctx.beginPath();
  ctx.arc(124, 148, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#214aa5";
  ctx.font = 'bold 34px "Bridge Sans", "DejaVu Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(cv.initials, 124, 160);

  // Họ tên & học phí
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = 'bold 36px "Bridge Sans", "DejaVu Sans", sans-serif';
  ctx.fillText(cv.full_name, 206, 124);

  ctx.fillStyle = "#dbe6ff";
  ctx.font = '21px "Bridge Sans", "DejaVu Sans", sans-serif';
  ctx.fillText(`${cv.headline} · ${cv.verified_badge}`, 206, 164);

  ctx.fillStyle = "#ffe5a3";
  ctx.font = 'bold 24px "Bridge Sans", "DejaVu Sans", sans-serif';
  ctx.fillText(`Học phí đề xuất: ${cv.hourly_rate_display}`, 206, 208);

  // Các phần nội dung đồng bộ từ Hồ sơ gia sư
  let y = 310;
  const drawSection = (title: string, paragraphs: string[]) => {
    ctx.fillStyle = "#214aa5";
    ctx.font = 'bold 19px "Bridge Sans", "DejaVu Sans", sans-serif';
    ctx.fillText(title.toUpperCase(), 76, y);
    y += 12;
    ctx.strokeStyle = "#d4dbe8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(76, y);
    ctx.lineTo(884, y);
    ctx.stroke();
    y += 34;

    ctx.fillStyle = "#1d2943";
    ctx.font = '21px "Bridge Sans", "DejaVu Sans", sans-serif';
    for (const para of paragraphs) {
      const wrapped = wrapLines(ctx, para, 800);
      for (const line of wrapped) {
        if (y > 1030) break;
        ctx.fillText(line, 76, y);
        y += 32;
      }
    }
    y += 20;
  };

  drawSection("Học vấn & Chuyên môn", [
    `• ${cv.institution} (${cv.applicant_group_label})`,
    `• ${cv.academic_details}`,
  ]);

  const areas = cv.teaching_areas.length > 0 ? ` (${cv.teaching_areas.join(", ")})` : "";
  drawSection("Môn học, Khối lớp & Hình thức dạy", [
    `• Môn dạy: ${cv.subjects.join(", ")} — Khối lớp: ${cv.grade_levels_display.join(", ")}`,
    `• Hình thức: ${cv.teaching_formats_display.join(", ")}${areas}`,
  ]);

  drawSection("Giới thiệu & Phương pháp giảng dạy", [
    cv.bio_summary,
    `Phương pháp: ${cv.teaching_methods}`,
    ...(cv.strengths ? [`Điểm mạnh: ${cv.strengths}`] : []),
  ]);

  drawSection("Kinh nghiệm giảng dạy", [cv.experience_summary]);

  // Chân trang chứng thực
  ctx.fillStyle = "#edf0f8";
  ctx.beginPath();
  ctx.roundRect(76, 1068, 808, 76, 16);
  ctx.fill();
  ctx.fillStyle = "#46526a";
  ctx.font = '16px "Bridge Sans", "DejaVu Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText(
    "Hồ sơ được tổng hợp từ dữ liệu đã khai báo trên TutorBridge · Thông tin liên hệ cá nhân được bảo vệ",
    480,
    1112
  );
  ctx.textAlign = "left";

  return canvas.toDataURL("image/png");
}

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
  const { user, profile, mode, isTutor, isLoading, switchMode } = useAuth();

  const [syncedProfile, setSyncedProfile] = useState<SyncedTutorCvData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [missingProfile, setMissingProfile] = useState(false);

  const [cvImageUrl, setCvImageUrl] = useState<string>("");
  const [generating, setGenerating] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; kind: "info" | "success" | "error" } | null>(null);

  const requestCounter = useRef(0);

  const loadProfileFromNhanModule = useCallback(async () => {
    setLoadingProfile(true);
    setMissingProfile(false);

    if (!isSupabaseConfigured || !user) {
      // Bản xem trước cục bộ khi chưa bật kết nối Supabase thật
      const displayName = profile?.display_name || DEMO_PROFILE_FALLBACK.full_name;
      const parts = displayName.trim().split(/\s+/).filter(Boolean);
      const initials = parts.length >= 2 ? (parts[parts.length - 2][0] + parts[parts.length - 1][0]).toUpperCase() : "TB";
      setSyncedProfile({ ...DEMO_PROFILE_FALLBACK, full_name: displayName, initials });
      setLoadingProfile(false);
      return;
    }

    try {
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
        hourly_rate_display: `${formatCurrencyVnd(p.hourly_rate_vnd)} / giờ`,
        bio_summary: p.approved_bio,
        teaching_methods: p.approved_teaching_methods,
        strengths: p.approved_strengths,
        experience_summary: expSummary,
        verified_badge: "Đã xác minh trên TutorBridge",
      });
    } catch {
      try {
        const verification = await getVerificationStatus();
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
            hourly_rate_display: `${formatCurrencyVnd(app.proposed_hourly_rate_vnd)} / giờ`,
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
  }, [profile?.display_name, user]);

  useEffect(() => {
    if (!isLoading) {
      void loadProfileFromNhanModule();
    }
  }, [isLoading, loadProfileFromNhanModule]);

  const handleGenerateCvImage = async () => {
    if (!syncedProfile) return;
    const currentId = ++requestCounter.current;
    setGenerating(true);
    setDownloaded(false);
    setFeedback({ text: "Đang tổng hợp dữ liệu từ Hồ sơ gia sư và tạo hình ảnh CV…", kind: "info" });

    let cvForRender = syncedProfile;

    if (isSupabaseConfigured) {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (token) {
          const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
          const res = await fetch(`${apiBase}/api/ai/tutor-cv/generate`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          });
          if (res.ok) {
            const payload = await res.json();
            if (payload?.cv_card) {
              cvForRender = payload.cv_card;
            }
          }
        }
      } catch {
        // Giữ nguyên syncedProfile nếu backend tạm chưa kết nối
      }
    } else {
      await new Promise((resolve) => setTimeout(resolve, 350));
    }

    if (currentId !== requestCounter.current) return;

    const dataUrl = renderCvImageToDataUrl(cvForRender);
    setCvImageUrl(dataUrl);
    setGenerating(false);
    setFeedback({
      text: "Đã tạo xong hình ảnh CV từ Hồ sơ gia sư của bạn. Bạn có thể tải xuống ngay bên dưới.",
      kind: "success",
    });
  };

  const handleDownloadPng = () => {
    if (!cvImageUrl || !syncedProfile) return;
    const link = document.createElement("a");
    const slug = syncedProfile.full_name.toLowerCase().replace(/\s+/g, "-");
    link.href = cvImageUrl;
    link.download = `cv-giasu-${slug}.png`;
    link.click();
    setDownloaded(true);
  };

  // Chặn hiển thị công cụ tạo CV ở giao diện Người học
  if (!isLoading && mode !== "tutor") {
    return (
      <div className="mx-auto max-w-2xl pb-16 pt-10">
        <section className="rounded-3xl border border-gold-line bg-warm p-8 shadow-sm">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-accent">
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
    <div className="pb-16 pt-8 md:pt-12">
      <div className="mb-4 text-sm text-muted">
        <Link href="/tutor/profile" className="font-bold text-accent hover:underline">
          Hồ sơ gia sư
        </Link>{" "}
        / Tạo ảnh CV bằng AI
      </div>

      {/* Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-gold-line bg-warm p-6 shadow-sm md:p-8">
        <div
          className="absolute -right-12 -top-14 h-48 w-48 rounded-full border border-gold-line opacity-60"
          aria-hidden="true"
        />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-accent">
            <Sparkles size={16} /> Công cụ dành riêng cho Gia sư
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
            Tạo ảnh CV từ hồ sơ gia sư
          </h1>
          <p className="mt-2 leading-7 text-muted">
            Hệ thống tự động lấy dữ liệu học vấn, môn dạy và kinh nghiệm từ <strong>Hồ sơ gia sư</strong> của bạn để tạo thành hình ảnh CV chuyên nghiệp — bạn không cần nhập lại thông tin.
          </p>
        </div>
      </section>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[0.92fr_1.08fr]">
        {/* Cột trái: Dữ liệu đồng bộ tự động từ Hồ sơ của Nhân */}
        <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-ink">Thông tin từ Hồ sơ gia sư</h2>
            {syncedProfile && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e9f5ed] px-3 py-1 text-xs font-bold text-success">
                <UserCheck size={14} /> Đã đồng bộ
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">
            Dữ liệu được đọc tự động từ hồ sơ của bạn (ẩn số điện thoại, email và giấy tờ tùy thân).
          </p>

          {loadingProfile ? (
            <div className="mt-5 rounded-xl border border-line bg-soft p-6 text-sm text-muted">
              Đang tải thông tin từ Hồ sơ gia sư…
            </div>
          ) : missingProfile || !syncedProfile ? (
            <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
              <p className="font-bold">Chưa tìm thấy thông tin Hồ sơ gia sư.</p>
              <p className="mt-1">Vui lòng khai báo thông tin giảng dạy tại trang Hồ sơ gia sư trước khi tạo ảnh CV.</p>
              <Link
                href="/tutor/profile"
                className="mt-4 inline-block rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-hover"
              >
                Đi tới Hồ sơ gia sư
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-5 space-y-4 rounded-2xl border border-line bg-soft p-5">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-base font-extrabold text-white">
                    {syncedProfile.initials}
                  </span>
                  <div>
                    <p className="text-base font-extrabold text-ink">{syncedProfile.full_name}</p>
                    <p className="text-xs font-semibold text-muted">
                      {syncedProfile.applicant_group_label} · {syncedProfile.verified_badge}
                    </p>
                  </div>
                </div>

                <dl className="space-y-3 border-t border-line pt-4 text-sm">
                  <div>
                    <dt className="text-xs font-bold text-muted">Trường &amp; Chuyên môn</dt>
                    <dd className="mt-0.5 font-semibold text-ink">
                      {syncedProfile.institution} · {syncedProfile.academic_details}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-bold text-muted">Môn dạy &amp; Khối lớp</dt>
                    <dd className="mt-1.5 flex flex-wrap gap-1.5">
                      {syncedProfile.subjects.map((sub) => (
                        <span
                          key={sub}
                          className="rounded-full border border-gold-line bg-warm px-2.5 py-0.5 text-xs font-bold text-ink"
                        >
                          {sub}
                        </span>
                      ))}
                      {syncedProfile.grade_levels_display.map((gr) => (
                        <span
                          key={gr}
                          className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-semibold text-muted"
                        >
                          {gr}
                        </span>
                      ))}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-bold text-muted">Hình thức &amp; Học phí</dt>
                    <dd className="mt-0.5 text-ink">
                      {syncedProfile.teaching_formats_display.join(", ")}
                      {syncedProfile.teaching_areas.length > 0 && ` (${syncedProfile.teaching_areas.join(", ")})`} ·{" "}
                      <strong className="text-accent">{syncedProfile.hourly_rate_display}</strong>
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-bold text-muted">Giới thiệu &amp; Kinh nghiệm</dt>
                    <dd className="mt-0.5 leading-6 text-ink">{syncedProfile.bio_summary}</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={generating}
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
                      ? "border-[#bbdecb] bg-[#e9f5ed] text-success"
                      : feedback.kind === "error"
                      ? "border-red-200 bg-red-50 text-red-700"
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
        <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-ink">Hình ảnh CV gia sư</h2>
              <p className="mt-1 text-sm text-muted">
                Xem trước ảnh CV được tạo từ hồ sơ và tải xuống dạng PNG.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                downloaded
                  ? "bg-[#e9f5ed] text-success"
                  : cvImageUrl
                  ? "border border-gold-line bg-warm text-ink"
                  : "border border-line bg-soft text-muted"
              }`}
            >
              {downloaded ? "Đã tải ảnh CV" : cvImageUrl ? "Ảnh CV đã sẵn sàng" : "Chưa tạo ảnh CV"}
            </span>
          </div>

          {!cvImageUrl ? (
            <div className="mt-5 flex min-h-[300px] items-center justify-center rounded-xl border border-dashed border-line bg-soft p-6 text-center text-sm text-muted">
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

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!cvImageUrl}
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={16} /> Tải ảnh CV (PNG)
            </button>
            <button
              type="button"
              disabled={!cvImageUrl}
              onClick={() => {
                setCvImageUrl("");
                setDownloaded(false);
                setFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink hover:bg-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Trash2 size={15} /> Xóa bản xem trước
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
