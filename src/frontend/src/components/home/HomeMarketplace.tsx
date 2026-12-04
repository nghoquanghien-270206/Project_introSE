"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, GraduationCap, ShieldCheck } from "lucide-react";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { useAuth } from "@/context/AuthContext";
import { listPublicTutors } from "@/lib/tutors/api";
import type { PublicTutorSummary } from "@/lib/tutors/types";
import { fetchPublicClasses } from "@/lib/tuition/api";
import { GRADE_LABEL_BY_VALUE, type PublicClassSummary } from "@/lib/tuition/constants";
import { formatLessonDurations, formatPublicClassLocation, formatTuitionRate, formatVnd, FOUR_WEEK_ESTIMATE_DISCLAIMER } from "@/lib/tuition/formatters";

const PREVIEW_LIMIT = 3;
const loadTutors = () => listPublicTutors({ limit: PREVIEW_LIMIT, offset: 0 });
const loadClasses = () => fetchPublicClasses({ page: 1, page_size: PREVIEW_LIMIT });
const HANDOFFS = {
  "post-class": { next: "/requests/new", action: "đăng yêu cầu học" },
  "tutor-onboard": { next: "/tutor/profile", action: "đăng ký làm gia sư" },
};
type ProtectedEntry = (typeof HANDOFFS)[keyof typeof HANDOFFS];

// Each public preview owns its loading/error/retry state, independently of auth.
function FeaturedSection<T>({ title, noun, href, browseLabel, load, renderCard }: {
  title: string; noun: string; href: string; browseLabel: string;
  load: () => Promise<{ items: T[] }>; renderCard: (item: T) => React.ReactNode;
}) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(false); setItems([]);
    load().then((result) => { if (active) setItems(result.items.slice(0, PREVIEW_LIMIT)); })
      .catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load, attempt]);
  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-ink">{title}</h2>
        <Link href={href} className="shared-button secondary">{browseLabel}<ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
      </div>
      {loading ? <p role="status" className="rounded-2xl border border-line bg-surface p-6 text-sm">Đang tải {noun}...</p>
        : error ? <div role="alert" className="rounded-2xl border border-line bg-surface p-6 text-sm space-y-3">
          <p>Không tải được {noun}.</p><button type="button" className="shared-button secondary" onClick={() => setAttempt((value) => value + 1)}>Thử lại</button>
        </div>
        : items.length === 0 ? <p role="status" className="rounded-2xl border border-line bg-surface p-6 text-sm">Chưa có {noun} công khai.</p>
        : <div className="grid gap-4 md:grid-cols-3">{items.map(renderCard)}</div>}
    </section>
  );
}

function tutorCard(tutor: PublicTutorSummary) {
  return <article key={tutor.profile_id} className="rounded-2xl border border-[#d5bf87] bg-surface p-5 space-y-3 break-words">
    <p className="text-sm text-[#214aa5] flex items-center gap-2"><ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0" />Hồ sơ đã xác minh</p>
    <h3 className="text-xl font-bold"><Link href={`/tutors/${encodeURIComponent(tutor.profile_id)}`} className="inline-flex min-h-[44px] items-center text-[#214aa5] underline underline-offset-4">{tutor.display_name}</Link></h3>
    <p className="text-sm">{tutor.approved_institution || "Chưa cung cấp cơ sở đào tạo"}</p>
    <p className="text-sm">{tutor.approved_subjects.join(", ") || "Chưa cung cấp môn dạy"}</p>
    <p className="text-sm">{tutor.approved_grade_levels.map((grade) => GRADE_LABEL_BY_VALUE[grade]).join(", ") || "Chưa cung cấp cấp học"}</p>
    <p className="text-sm">{tutor.teaching_formats.map((format) => format === "online" ? "Dạy trực tuyến" : "Dạy trực tiếp").join(", ") || "Chưa cung cấp hình thức dạy"}{tutor.teaching_areas.length > 0 ? ` · ${tutor.teaching_areas.join(", ")}` : ""}</p>
    <p className="text-sm text-muted">Chưa có đánh giá xác thực</p>
  </article>;
}

function classCard(cls: PublicClassSummary) {
  return <article key={cls.id} className="rounded-2xl border border-line bg-surface p-5 space-y-3 break-words">
    <p className="text-sm text-[#214aa5]">{cls.recruitment_paused ? "Tạm dừng tuyển" : "Đang tuyển gia sư"}</p>
    <h3 className="text-xl font-bold"><Link href={`/classes/${encodeURIComponent(cls.id)}`} className="inline-flex min-h-[44px] items-center text-[#214aa5] underline underline-offset-4">{cls.title}</Link></h3>
    <p className="text-sm">{[cls.subject, ...cls.additional_subjects].join(", ")} · {GRADE_LABEL_BY_VALUE[cls.grade]}</p>
    <p className="text-sm">{formatPublicClassLocation(cls)}</p>
    <dl className="text-sm space-y-2">
      <div><dt>{cls.price_unit === "hour" ? "Học phí (lớp cũ theo giờ)" : "Học phí/buổi"}</dt><dd className="font-bold">{formatTuitionRate(cls.budget, cls.price_unit)}</dd></div>
      <div><dt>Thời lượng/buổi</dt><dd>{formatLessonDurations(cls.lesson_durations_minutes, cls.session_minutes)} · {cls.sessions_per_week} buổi/tuần</dd></div>
    </dl>
    {cls.four_week_estimate_vnd !== null && <p className="text-sm text-muted">{FOUR_WEEK_ESTIMATE_DISCLAIMER}: {formatVnd(cls.four_week_estimate_vnd)}</p>}
    <p className="text-sm text-muted">Xem thông tin và điều kiện ứng tuyển tại trang lớp học.</p>
  </article>;
}

export function HomeMarketplace() {
  const { user, profile, isLoading } = useAuth();
  const router = useRouter();
  const query = useSearchParams();
  const action = query.get("action");
  const view = query.get("view");
  const [prompt, setPrompt] = useState<ProtectedEntry | null>(null);
  const handledLegacy = useRef<string | null>(null);
  const signedIn = Boolean(user || profile);
  const openProtected = (entry: ProtectedEntry) => {
    if (isLoading) return;
    if (signedIn) router.push(entry.next);
    else setPrompt(entry);
  };

  useEffect(() => {
    const key = `${action || ""}:${view || ""}`;
    if (handledLegacy.current === key) return;
    // Old demo IDs must never become application submissions or real record IDs.
    if (action === "apply-class") { handledLegacy.current = key; router.replace("/classes"); return; }
    const entry = action === "post-class" || action === "tutor-onboard" ? HANDOFFS[action] : null;
    if (entry) {
      if (isLoading) return;
      handledLegacy.current = key;
      if (signedIn) router.replace(entry.next);
      else setPrompt(entry);
      return;
    }
    if (view === "tutors" || view === "classes") { handledLegacy.current = key; router.replace(`/${view}`); }
  }, [action, view, isLoading, signedIn, router]);

  // Session transitions close any obsolete guest prompt without submitting anything.
  useEffect(() => { if (signedIn || isLoading) setPrompt(null); }, [signedIn, isLoading]);

  return <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8 space-y-10">
    <section aria-labelledby="hero-title" className="relative overflow-hidden rounded-[28px] border border-[#d5bf87] bg-[#fff3c4] px-5 py-12 sm:px-10 sm:py-16 text-center">
      <div className="orbit-ring -top-[125px] -right-[85px] hidden sm:block" aria-hidden="true" />
      <div className="relative space-y-5 max-w-3xl mx-auto">
        <p className="text-sm font-bold tracking-wide text-[#214aa5]">Học 1 kèm 1 · TP. Hồ Chí Minh</p>
        <h1 id="hero-title" className="text-3xl sm:text-5xl font-bold leading-tight text-ink">Đúng gia sư<br /><span className="text-[#214aa5]">Vững từng bước</span></h1>
        <p className="text-base text-ink">Khám phá hồ sơ đã xác minh và nhu cầu học thực tế. Kết nối từ một yêu cầu học rõ ràng.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className="shared-button" disabled={isLoading} onClick={() => openProtected(HANDOFFS["post-class"])}>Đăng yêu cầu học</button>
          <button type="button" className="shared-button secondary" disabled={isLoading} onClick={() => openProtected(HANDOFFS["tutor-onboard"])}><GraduationCap aria-hidden="true" className="h-5 w-5" />Trở thành gia sư</button>
        </div>
        {isLoading && <p role="status" className="text-sm">Đang kiểm tra phiên đăng nhập. Bạn vẫn có thể xem gia sư và lớp học.</p>}
        <p className="text-sm text-muted">Học sinh, sinh viên, giáo viên, người đi làm và các ứng viên đủ năng lực khác có thể nộp hồ sơ. Hồ sơ cần được quản trị viên phê duyệt trước khi công khai và sử dụng chế độ Gia sư.</p>
      </div>
    </section>
    <section aria-label="Cam kết của TutorBridge" className="space-y-4">
      <h2 className="text-xl font-bold text-ink">Cam kết của TutorBridge</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <li className="rounded-2xl border border-[#d5bf87] bg-[#fff9e6] p-5 space-y-2">
          <h3 className="font-bold text-[#214aa5]">Xác minh danh tính và hồ sơ</h3>
          <p>Xác minh hai mặt CCCD và minh chứng theo nhóm: thẻ học sinh/sinh viên hoặc xác nhận đang học cùng minh chứng học tập; bằng cấp, chứng chỉ hoặc xác nhận công việc cho các nhóm còn lại.</p>
        </li>
        <li className="rounded-2xl border border-[#d5bf87] bg-[#fff9e6] p-5 space-y-2">
          <h3 className="font-bold text-[#214aa5]">Bảo hiểm lớp học 30 ngày</h3>
          <p>Mức hoàn phí căn cứ các buổi đã dạy và chính sách bảo hiểm lớp học trong 30 ngày.</p>
        </li>
        <li className="rounded-2xl border border-[#d5bf87] bg-[#fff9e6] p-5 space-y-2">
          <h3 className="font-bold text-[#214aa5]">Một tài khoản, hai vai trò</h3>
          <p>Sử dụng chế độ Người học và Gia sư trên cùng tài khoản sau khi hồ sơ gia sư được phê duyệt.</p>
        </li>
        <li className="rounded-2xl border border-[#d5bf87] bg-[#fff9e6] p-5 space-y-2">
          <h3 className="font-bold text-[#214aa5]">Trợ lý AI thông minh 24/7</h3>
          <p>Hỗ trợ tìm gia sư và tạo ảnh CV từ hồ sơ đã được duyệt bằng AI.</p>
        </li>
      </ul>
    </section>
    <div id="market" className="space-y-10">
      <FeaturedSection title="Gia sư đã xác minh" noun="gia sư" href="/tutors" browseLabel="Tìm gia sư" load={loadTutors} renderCard={tutorCard} />
      <FeaturedSection title="Lớp học đang tuyển" noun="lớp học" href="/classes" browseLabel="Bảng tin lớp" load={loadClasses} renderCard={classCard} />
    </div>
    {prompt && <SignInRequired action={prompt.action} next={prompt.next} onClose={() => setPrompt(null)} />}
  </div>;
}
