"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getVerificationStatus } from "@/lib/tutors/api";
import {
  APPLICANT_GROUP_LABELS,
  CREDENTIAL_CATEGORY_LABELS,
  GRADE_LEVEL_LABELS,
  TEACHING_FORMAT_LABELS,
  formatDateTimeVn,
  formatGenderLabel,
  type ApplicationRecord,
  type RevisionRecord,
  type VerificationStatusResponse,
} from "@/lib/tutors/types";
import { Eye, FileText, RotateCcw } from "lucide-react";
import { CredentialPreviewDialog, type PreviewTarget } from "./CredentialPreviewDialog";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import "./tutor-motion.css";

function mapStatusBadge(status: "pending" | "approved" | "rejected", isRevision = false) {
  if (status === "approved") {
    return <StatusBadge tone="approved" label="Đã xác minh" />;
  }
  if (status === "rejected") {
    return (
      <StatusBadge
        tone="rejected"
        label={isRevision ? "Bản cập nhật bị từ chối" : "Bị từ chối"}
      />
    );
  }
  return <StatusBadge tone="pending" label={isRevision ? "Đang chờ duyệt" : "Chờ xét duyệt"} />;
}

export function VerificationStatusView() {
  const { user } = useAuth();
  return <AccountVerification key={user?.id} />;
}

function AccountVerification() {
  const { isTutor, refreshProfile } = useAuth();
  const profile = useRef({ isTutor, refreshProfile });
  useEffect(() => {
    profile.current = { isTutor, refreshProfile };
  }, [isTutor, refreshProfile]);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<VerificationStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAppReceipt, setShowAppReceipt] = useState(false);
  const [showRevReceipt, setShowRevReceipt] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    async function load() {
      try {
        const res = await getVerificationStatus();
        if (!active) return;
        setData(res);
        if (Boolean(res.is_verified_tutor) !== profile.current.isTutor) {
          void profile.current.refreshProfile();
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Chưa tải được trạng thái xác minh.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);

  if (loading) {
    return (
      <div className="w-full space-y-4" role="status" aria-label="Đang tải trạng thái xác minh">
        <TutorSkeleton className="h-10 w-60" />
        <TutorSkeleton className="h-44 w-full" />
        <TutorSkeleton className="h-36 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div
        role="alert"
        className="w-full rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-4"
      >
        <h1 className="text-[24px] font-bold text-[var(--ink)]">Trạng thái xác minh</h1>
        <p className="text-[16px] text-[var(--error)]">
          {error || "Không thể tải thông tin xác minh. Vui lòng thử lại."}
        </p>
        <button type="button" onClick={() => setAttempt((value) => value + 1)} className="shared-button tutor-btn-press">
          <RotateCcw size={16} aria-hidden="true" />
          Thử lại
        </button>
      </div>
    );
  }

  const app: ApplicationRecord | null = data.current_verification;
  const rev: RevisionRecord | null = data.update_revision;
  const supp = data.suspension;
  const isSuspended =
    data.tutor_profile?.verification_status === "suspended" ||
    supp?.verification_status === "suspended";
  const suspendedReason = supp?.suspended_reason || data.tutor_profile?.suspended_reason;
  const suspendedAt = supp?.suspended_at || data.tutor_profile?.suspended_at;

  return (
    <div className="w-full py-4 sm:py-5 space-y-4 tutor-view-fade">
      <div className="space-y-0.5">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink)]">
          Trạng thái xác minh
        </h1>
        <p className="text-[14px] text-[var(--muted)]">
          Theo dõi riêng biệt kết quả xác minh hiện tại và tiến độ yêu cầu cập nhật hồ sơ.
        </p>
      </div>

      {!data.has_application && !data.is_verified_tutor ? (
        <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-[var(--ink)]">Xác minh hiện tại</h2>
            <StatusBadge tone="neutral" label="Chưa gửi hồ sơ" />
          </div>
          <p className="text-[15px] text-[var(--muted)]">
            Bạn chưa gửi hồ sơ đăng ký làm gia sư. Hoàn thành 5 bước thông tin và giấy tờ để được xét duyệt.
          </p>
          <Link href="/tutors/register" className="shared-button tutor-btn-press">
            Đăng ký làm gia sư
          </Link>
        </section>
      ) : (
        <>
          {/* Section 1: Xác minh hiện tại */}
          <section className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--ink)]">Xác minh hiện tại</h2>
                {app && (
                  <p className="text-[14px] text-[var(--muted)] mt-0.5">
                    Mã hồ sơ: {app.application_code} · Gửi lúc {formatDateTimeVn(app.created_at)}
                  </p>
                )}
              </div>
              {data.is_verified_tutor ? (
                <StatusBadge tone="approved" label="Đã xác minh" />
              ) : isSuspended ? (
                <StatusBadge tone="suspended" label="Tạm ngưng" />
              ) : app ? (
                mapStatusBadge(app.status, false)
              ) : (
                <StatusBadge tone="neutral" label="Chưa gửi hồ sơ" />
              )}
            </div>

            {isSuspended && (
              <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-2.5">
                <p className="text-[16px] font-bold text-[var(--error)]">
                  Hồ sơ gia sư đang tạm ngưng
                </p>
                <p className="text-[14px] text-[var(--ink)]">
                  Quyền chuyển sang chế độ Gia sư, nhận lớp mới và hiển thị công khai trên hệ thống hiện đang tạm dừng
                  {suspendedAt ? ` từ ${formatDateTimeVn(suspendedAt)}` : ""}
                  {supp?.suspended_by_display ? ` (${supp.suspended_by_display})` : ""}.
                </p>
                <div className="rounded-lg border border-[var(--error-line)] bg-[var(--surface)] p-3 space-y-1">
                  <p className="text-sm font-bold text-[var(--muted)]">Lý do tạm ngưng</p>
                  <p className="text-[14px] text-[var(--ink)]">
                    {suspendedReason || "Chưa có lý do chi tiết."}
                  </p>
                </div>
                <p className="text-sm text-[var(--muted)]">
                  Thông báo tạm ngưng đã được gửi tới email tài khoản đã xác thực (không đính kèm giấy tờ cá nhân). Bạn vẫn có thể nộp lại hồ sơ mới để được xem xét lại hoặc chờ Quản trị viên gỡ tạm ngưng.
                </p>
              </div>
            )}

            {app?.status === "pending" && !data.is_verified_tutor && (
              <p className="text-[16px] text-[var(--muted)]">
                Bước tiếp theo: <strong>Quản trị viên</strong> đang đối chiếu CCCD và giấy tờ học vấn/chuyên môn của bạn.
              </p>
            )}

            {data.is_verified_tutor && (
              <p className="text-[16px] text-[var(--muted)]">
                Tài khoản đã được xác minh gia sư
                {data.tutor_profile?.verified_at
                  ? ` vào ${formatDateTimeVn(data.tutor_profile.verified_at)}`
                  : ""}
                . Bạn có thể chuyển sang chế độ Gia sư trên thanh điều hướng để quản lý hồ sơ và lịch dạy.
              </p>
            )}

            {app?.status === "rejected" && !data.is_verified_tutor && !isSuspended && (
              <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-2">
                <p className="text-[14px] font-bold text-[var(--error)]">
                  Lý do từ chối {app.reviewed_at ? `(${formatDateTimeVn(app.reviewed_at)})` : ""}
                </p>
                <p className="text-[16px] text-[var(--ink)]">
                  {app.rejection_feedback || "Chưa có phản hồi chi tiết."}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {app && (
                <button
                  type="button"
                  onClick={() => setShowAppReceipt((v) => !v)}
                  className="shared-button secondary tutor-btn-press"
                >
                  <FileText size={16} aria-hidden="true" />
                  {showAppReceipt ? "Ẩn hồ sơ đã gửi" : "Xem hồ sơ đã gửi"}
                </button>
              )}
              {((app?.status === "rejected" && !data.is_verified_tutor) || isSuspended) && (
                <Link href="/tutors/register" className="shared-button tutor-btn-press">
                  {isSuspended ? "Nộp lại hồ sơ gia sư" : "Chỉnh sửa và gửi lại"}
                </Link>
              )}
              {data.is_verified_tutor && (
                <Link href="/tutor/profile" className="shared-button tutor-btn-press">
                  Quản lý hồ sơ gia sư
                </Link>
              )}
            </div>

            {showAppReceipt && app && (
              <div className="tutor-item-enter rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3 text-[14px]">
                <p className="font-bold text-[var(--ink)]">
                  Bản ghi hồ sơ đã gửi (tách biệt với hồ sơ công khai hiện tại)
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <p><strong>Họ tên CCCD:</strong> {app.declared_full_name}</p>
                  <p><strong>Giới tính:</strong> {formatGenderLabel(app.gender)}</p>
                  <p><strong>Liên hệ:</strong> {app.application_phone} · {app.application_email}</p>
                  <p><strong>Nhóm ứng viên:</strong> {APPLICANT_GROUP_LABELS[app.applicant_group]}</p>
                  <p><strong>Đơn vị:</strong> {app.institution}</p>
                </div>
                <p><strong>Môn dạy:</strong> {app.proposed_subjects.join(", ")}</p>
                <p>
                  <strong>Khối lớp:</strong>{" "}
                  {app.proposed_grade_levels.map((g) => GRADE_LEVEL_LABELS[g]).join(", ")}
                </p>
                <p>
                  <strong>Hình thức:</strong>{" "}
                  {app.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
                  {app.teaching_areas.length > 0 ? ` · Khu vực: ${app.teaching_areas.join(", ")}` : ""}
                </p>
                {app.has_experience && (
                  <p>
                    <strong>Kinh nghiệm:</strong> {app.experience_workplace} ({app.experience_period})
                  </p>
                )}
                <div className="space-y-1.5 pt-1">
                  <p className="font-bold">Tài liệu đính kèm:</p>
                  {app.credentials.map((cred) => (
                    <div
                      key={cred.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                    >
                      <span className="truncate">
                        {CREDENTIAL_CATEGORY_LABELS[cred.category]} — {cred.file_name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTarget({
                            id: cred.id,
                            file_name: cred.file_name,
                            mime_type: cred.mime_type,
                          })
                        }
                        className="shared-button ghost px-2.5 text-[14px]"
                      >
                        <Eye size={15} aria-hidden="true" />
                        Xem
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Section 2: Yêu cầu cập nhật (only when revision exists) */}
          {rev && (
            <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[20px] font-bold text-[var(--ink)]">Yêu cầu cập nhật</h2>
                  <p className="text-sm text-[var(--muted)] mt-0.5">
                    Phiên bản #{rev.review_version} · Gửi lúc {formatDateTimeVn(rev.created_at)}
                  </p>
                </div>
                {mapStatusBadge(rev.status, true)}
              </div>

              {rev.status === "pending" && (
                <p className="text-[16px] text-[var(--muted)]">
                  Bản cập nhật đang chờ quản trị viên xét duyệt. Trạng thái <strong>Đã xác minh</strong> và nội dung công khai đã duyệt hiện tại vẫn giữ nguyên hiệu lực.
                </p>
              )}

              {rev.status === "rejected" && (
                <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-2">
                  <p className="text-[14px] font-bold text-[var(--error)]">
                    Lý do từ chối cập nhật {rev.reviewed_at ? `(${formatDateTimeVn(rev.reviewed_at)})` : ""}
                  </p>
                  <p className="text-[16px] text-[var(--ink)]">
                    {rev.rejection_feedback || "Chưa có phản hồi chi tiết."}
                  </p>
                </div>
              )}

              {rev.status === "approved" && (
                <p className="text-[16px] text-[var(--muted)]">
                  Bản cập nhật đã được phê duyệt{rev.reviewed_at ? ` vào ${formatDateTimeVn(rev.reviewed_at)}` : ""} và đã áp dụng lên hồ sơ gia sư.
                </p>
              )}

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setShowRevReceipt((v) => !v)}
                  className="shared-button secondary tutor-btn-press"
                >
                  <FileText size={16} aria-hidden="true" />
                  {showRevReceipt ? "Ẩn hồ sơ cập nhật" : "Xem hồ sơ cập nhật"}
                </button>
                {(rev.status === "pending" || rev.status === "rejected") && (
                  <Link href="/tutor/profile" className="shared-button tutor-btn-press">
                    Chỉnh sửa bản cập nhật
                  </Link>
                )}
              </div>

              {showRevReceipt && (
                <div className="tutor-item-enter rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2 text-[14px]">
                  <p className="font-bold text-[var(--ink)]">Nội dung bản cập nhật đã ghi nhận</p>
                  {rev.proposed_declared_full_name && (
                    <p><strong>Họ và tên CCCD đề xuất (riêng tư):</strong> {rev.proposed_declared_full_name}</p>
                  )}
                  {rev.proposed_applicant_group && (
                    <p><strong>Nhóm đề xuất:</strong> {APPLICANT_GROUP_LABELS[rev.proposed_applicant_group]}</p>
                  )}
                  {rev.proposed_institution && (
                    <p><strong>Trường / Đơn vị đề xuất:</strong> {rev.proposed_institution}</p>
                  )}
                  {rev.proposed_academic_details && (
                    <p><strong>Học vấn / Chuyên môn đề xuất:</strong> {rev.proposed_academic_details}</p>
                  )}
                  {rev.proposed_tutor_avatar_url && (
                    <p>
                      <strong>Ảnh thẻ 3×4 đề xuất:</strong>{" "}
                      <a
                        href={rev.proposed_tutor_avatar_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--accent)] underline font-semibold"
                      >
                        Xem ảnh thẻ đề xuất
                      </a>
                    </p>
                  )}
                  {!rev.moderated_only && (
                    <>
                      <p><strong>Môn dạy đề xuất:</strong> {rev.proposed_subjects.join(", ")}</p>
                      <p>
                        <strong>Khối lớp đề xuất:</strong>{" "}
                        {rev.proposed_grade_levels.map((g) => GRADE_LEVEL_LABELS[g]).join(", ")}
                      </p>
                      <p><strong>Giới thiệu đề xuất:</strong> {rev.proposed_bio}</p>
                      <p><strong>Phương pháp đề xuất:</strong> {rev.proposed_teaching_methods}</p>
                      {rev.proposed_strengths && <p><strong>Điểm mạnh đề xuất:</strong> {rev.proposed_strengths}</p>}
                    </>
                  )}
                  {rev.credentials.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <p className="font-bold">Minh chứng đính kèm bản cập nhật:</p>
                      {rev.credentials.map((cred) => (
                        <div
                          key={cred.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2"
                        >
                          <span className="truncate">
                            {CREDENTIAL_CATEGORY_LABELS[cred.category]} — {cred.file_name}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewTarget({
                                id: cred.id,
                                file_name: cred.file_name,
                                mime_type: cred.mime_type,
                              })
                            }
                            className="shared-button ghost px-2.5 text-[14px]"
                          >
                            <Eye size={15} aria-hidden="true" />
                            Xem
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}

      <CredentialPreviewDialog target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
}
