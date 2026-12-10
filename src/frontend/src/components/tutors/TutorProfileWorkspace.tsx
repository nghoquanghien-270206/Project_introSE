"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  checkOperationStatus,
  getMyTutorProfile,
  getVerificationStatus,
  saveMyTutorProfile,
  supplementRevisionCredentials,
} from "@/lib/tutors/api";
import {
  clearRecoveryRecord,
  createOperationId,
  loadRecoveryRecord,
  saveRecoveryRecord,
} from "@/lib/tutors/recovery";
import {
  APPLICANT_GROUP_LABELS,
  COMMON_SUBJECT_OPTIONS,
  COMMON_TEACHING_AREAS,
  GENDER_LABELS,
  GRADE_LEVEL_LABELS,
  GRADE_LEVEL_OPTIONS,
  TEACHING_FORMAT_LABELS,
  formatGenderLabel,
  type ApplicantGroup,
  type GenderOption,
  type GradeLevel,
  type MyTutorProfileResponse,
  type TeachingFormat,
  type VerificationStatusResponse,
} from "@/lib/tutors/types";
import { Camera, Edit3, ExternalLink, FilePlus2, RotateCcw, Sparkles } from "lucide-react";
import { AvatarCropModal } from "@/components/ui/AvatarCropModal";
import { uploadTutorCardAvatar, validateTutorAvatarFile } from "@/lib/tutors/avatarUpload";
import { CredentialPreviewDialog, type PreviewTarget } from "./CredentialPreviewDialog";
import { CredentialUploader, type UploadedFileItem } from "./CredentialUploader";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import { UncertainOutcomeBanner } from "./UncertainOutcomeBanner";
import { UnsavedChangesDialog } from "./UnsavedChangesDialog";
import "./tutor-motion.css";

interface ProfileEditorState {
  is_public: boolean;
  tutor_avatar_url: string;
  teaching_formats: TeachingFormat[];
  teaching_areas: string[];
  draft_teaching_areas: string[];
  proposed_applicant_group: ApplicantGroup;
  proposed_gender: GenderOption | "";
  proposed_institution: string;
  proposed_academic_details: string;
  proposed_subjects: string[];
  custom_subject: string;
  proposed_grade_levels: GradeLevel[];
  proposed_bio: string;
  proposed_teaching_methods: string;
  proposed_strengths: string;
  proposed_has_experience: boolean;
  proposed_experience_workplace: string;
  proposed_experience_period: string;
  proposed_experience_summary: string;
}

export function TutorProfileWorkspace() {
  const { user, profile: authProfile, isTutor, mode, refreshProfile, switchMode } = useAuth();
  const router = useRouter();
  const accountId = authProfile?.id || user?.id || "";

  const [data, setData] = useState<MyTutorProfileResponse | null>(null);
  const [suspendedInfo, setSuspendedInfo] = useState<VerificationStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [editStep, setEditStep] = useState<1 | 2 | 3>(1);
  const [editor, setEditor] = useState<ProfileEditorState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [newFiles, setNewFiles] = useState<UploadedFileItem[]>([]);
  const [uploadOpId, setUploadOpId] = useState<string>(() => createOperationId());
  const [saveOpId, setSaveOpId] = useState<string>(() => createOperationId());

  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uncertainState, setUncertainState] = useState<{
    operationId: string;
    checking: boolean;
    confirmedAbsent: boolean;
    flow: "save" | "supplement";
    message?: string;
  } | null>(null);

  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [supplementing, setSupplementing] = useState(false);
  const [supplementFiles, setSupplementFiles] = useState<UploadedFileItem[]>([]);
  const [rawAvatarForCrop, setRawAvatarForCrop] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState("");
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const load = async () => {
    if (!isTutor) {
      if (!accountId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const vs = await getVerificationStatus();
        setSuspendedInfo(vs);
        if (vs.is_verified_tutor) {
          void refreshProfile();
        }
      } catch {
        setSuspendedInfo(null);
      } finally {
        setLoading(false);
      }
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await getMyTutorProfile();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chưa tải được hồ sơ gia sư.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTutor, accountId]);

  useEffect(() => {
    if (!accountId) return;
    const recovered = loadRecoveryRecord<ProfileEditorState>(accountId, "tutor_profile_save");
    if (recovered) {
      setSaveOpId(recovered.operationId);
      setEditor(recovered.draft);
      setEditing(true);
      setUncertainState({
        operationId: recovered.operationId,
        checking: false,
        confirmedAbsent: false,
        flow: "save",
      });
    }
  }, [accountId]);

  function openEditor() {
    if (!data) return;
    const p = data.profile;
    const rev = data.pending_revision;
    setEditor({
      is_public: p.is_public,
      tutor_avatar_url: p.tutor_avatar_url || "",
      teaching_formats: p.teaching_formats,
      teaching_areas: p.teaching_areas,
      draft_teaching_areas: p.draft_teaching_areas.length > 0 ? p.draft_teaching_areas : p.teaching_areas,
      proposed_applicant_group: rev?.proposed_applicant_group || p.approved_applicant_group,
      proposed_gender: (rev?.proposed_gender ?? p.approved_gender ?? "") as GenderOption | "",
      proposed_institution: rev?.proposed_institution || p.approved_institution,
      proposed_academic_details: rev?.proposed_academic_details || p.approved_academic_details,
      proposed_subjects: rev ? rev.proposed_subjects : p.approved_subjects,
      custom_subject: "",
      proposed_grade_levels: rev ? rev.proposed_grade_levels : p.approved_grade_levels,
      proposed_bio: rev ? rev.proposed_bio : p.approved_bio,
      proposed_teaching_methods: rev ? rev.proposed_teaching_methods : p.approved_teaching_methods,
      proposed_strengths: rev ? rev.proposed_strengths : p.approved_strengths,
      proposed_has_experience: rev ? rev.proposed_has_experience : p.approved_has_experience,
      proposed_experience_workplace:
        (rev ? rev.proposed_experience_workplace : p.approved_experience_workplace) || "",
      proposed_experience_period:
        (rev ? rev.proposed_experience_period : p.approved_experience_period) || "",
      proposed_experience_summary:
        (rev ? rev.proposed_experience_summary : p.approved_experience_summary) || "",
    });
    setNewFiles([]);
    setFieldErrors({});
    setSaveBanner(null);
    setDirty(false);
    setEditStep(1);
    setEditing(true);
  }

  function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "GS";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }

  function validateStep(step: 1 | 2): boolean {
    if (!editor) return false;
    const errs: Record<string, string> = {};
    if (step === 1) {
      if (editor.teaching_formats.length === 0) {
        errs.teaching_formats = "Vui lòng chọn ít nhất một hình thức dạy.";
      }
      if (editor.teaching_formats.includes("in_person") && editor.teaching_areas.length === 0) {
        errs.teaching_areas = "Vui lòng chọn ít nhất một khu vực khi dạy trực tiếp.";
      }
      if (editor.proposed_subjects.length === 0) {
        errs.proposed_subjects = "Vui lòng chọn ít nhất một môn giảng dạy.";
      }
      if (editor.proposed_grade_levels.length === 0) {
        errs.proposed_grade_levels = "Vui lòng chọn ít nhất một khối lớp.";
      }
    } else {
      if (editor.proposed_bio.trim().length < 10) {
        errs.proposed_bio = "Phần giới thiệu cần ít nhất 10 ký tự.";
      }
      if (editor.proposed_teaching_methods.trim().length < 10) {
        errs.proposed_teaching_methods = "Phương pháp giảng dạy cần ít nhất 10 ký tự.";
      }
      if (editor.proposed_applicant_group === "professional" && editor.proposed_has_experience) {
        if (!editor.proposed_experience_workplace.trim()) {
          errs.proposed_experience_workplace = "Vui lòng nhập nơi giảng dạy.";
        }
        if (!editor.proposed_experience_period.trim()) {
          errs.proposed_experience_period = "Vui lòng nhập thời gian giảng dạy.";
        }
      }
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  const newlyAddedSubjects = useMemo(() => {
    if (!data || !editor) return [];
    const approvedSet = new Set(data.profile.approved_subjects);
    return editor.proposed_subjects.filter((s) => !approvedSet.has(s));
  }, [data, editor]);

  const isAccountSuspended =
    data?.profile.verification_status === "suspended" ||
    suspendedInfo?.tutor_profile?.verification_status === "suspended" ||
    suspendedInfo?.suspension?.verification_status === "suspended";

  function handleSelectAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const validationErr = validateTutorAvatarFile(file);
    if (validationErr) {
      setAvatarUploadError(validationErr);
      return;
    }
    setAvatarUploadError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawAvatarForCrop(reader.result);
      }
    };
    reader.onerror = () => {
      setAvatarUploadError("Không đọc được tệp ảnh vừa chọn. Vui lòng thử ảnh khác.");
    };
    reader.readAsDataURL(file);
  }

  async function handleApplyCroppedAvatar(croppedDataUrl: string) {
    setRawAvatarForCrop(null);
    setAvatarUploadError("");
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadTutorCardAvatar(croppedDataUrl, accountId || "tutor");
      setDirty(true);
      setEditor((prev) => (prev ? { ...prev, tutor_avatar_url: publicUrl } : prev));
    } catch (err) {
      setAvatarUploadError(
        err instanceof Error ? err.message : "Chưa tải được ảnh thẻ gia sư. Vui lòng thử lại."
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  if (isAccountSuspended) {
    const reasonText =
      data?.profile.suspended_reason ||
      suspendedInfo?.suspension?.suspended_reason ||
      suspendedInfo?.tutor_profile?.suspended_reason;
    return (
      <section className="w-full tutor-view-fade rounded-2xl border border-[var(--error-line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">
            Tài khoản gia sư đang bị tạm ngưng
          </h1>
          <StatusBadge tone="suspended" label="Tạm ngưng" />
        </div>
        <p className="text-[16px] text-[var(--muted)]">
          Các công cụ chỉnh sửa hồ sơ, tạo CV bằng AI và hiển thị công khai hiện đang tạm khóa trong thời gian hồ sơ gia sư bị tạm ngưng.
        </p>
        {reasonText && (
          <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-1">
            <p className="text-sm font-bold text-[var(--error)]">Lý do tạm ngưng</p>
            <p className="text-[14px] text-[var(--ink)]">{reasonText}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <Link href="/verification-status" className="shared-button tutor-btn-press">
            Xem trạng thái xác minh
          </Link>
          <Link href="/tutors/register" className="shared-button secondary tutor-btn-press">
            Nộp lại hồ sơ gia sư
          </Link>
        </div>
      </section>
    );
  }

  if (!isTutor) {
    return (
      <section className="w-full tutor-view-fade rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
        <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">Hồ sơ gia sư</h1>
        <p className="text-[16px] text-[var(--muted)]">
          Tài khoản của bạn chưa được xác minh làm gia sư. Hoàn tất hồ sơ đăng ký hoặc kiểm tra tiến độ xét duyệt để mở quyền quản lý hồ sơ giảng dạy.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/verification-status" className="shared-button tutor-btn-press">
            Kiểm tra trạng thái xác minh
          </Link>
          <Link href="/tutors/register" className="shared-button secondary tutor-btn-press">
            Đăng ký làm gia sư
          </Link>
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <div className="w-full space-y-4" role="status" aria-label="Đang tải hồ sơ gia sư">
        <TutorSkeleton className="h-10 w-64" />
        <TutorSkeleton className="h-56 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div role="alert" className="w-full rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-4">
        <h1 className="text-[24px] font-bold text-[var(--ink)]">Hồ sơ gia sư</h1>
        <p className="text-[16px] text-[var(--error)]">{error || "Không thể tải hồ sơ."}</p>
        <button type="button" onClick={() => void load()} className="shared-button tutor-btn-press">
          <RotateCcw size={16} aria-hidden="true" />
          Thử lại
        </button>
      </div>
    );
  }

  const prof = data.profile;
  const pendingRev = data.pending_revision;

  async function executeSave(opId: string) {
    if (!editor || saving) return;
    const errs: Record<string, string> = {};
    if (editor.teaching_formats.length === 0) {
      errs.teaching_formats = "Vui lòng chọn ít nhất một hình thức dạy.";
    }
    if (editor.teaching_formats.includes("in_person") && editor.teaching_areas.length === 0) {
      errs.teaching_areas = "Vui lòng chọn ít nhất một khu vực khi dạy trực tiếp.";
    }
    if (editor.proposed_subjects.length === 0) {
      errs.proposed_subjects = "Vui lòng chọn ít nhất một môn giảng dạy.";
    }
    if (editor.proposed_grade_levels.length === 0) {
      errs.proposed_grade_levels = "Vui lòng chọn ít nhất một khối lớp.";
    }
    if (editor.proposed_bio.trim().length < 10) {
      errs.proposed_bio = "Phần giới thiệu cần ít nhất 10 ký tự.";
    }
    if (editor.proposed_teaching_methods.trim().length < 10) {
      errs.proposed_teaching_methods = "Phương pháp giảng dạy cần ít nhất 10 ký tự.";
    }
    if (editor.proposed_applicant_group === "professional" && editor.proposed_has_experience) {
      if (!editor.proposed_experience_workplace.trim()) {
        errs.proposed_experience_workplace = "Vui lòng nhập nơi giảng dạy.";
      }
      if (!editor.proposed_experience_period.trim()) {
        errs.proposed_experience_period = "Vui lòng nhập thời gian giảng dạy.";
      }
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    const immediateChanged =
      editor.is_public !== prof.is_public ||
      editor.tutor_avatar_url !== (prof.tutor_avatar_url || "") ||
      JSON.stringify(editor.teaching_formats) !== JSON.stringify(prof.teaching_formats) ||
      JSON.stringify(
        editor.teaching_formats.includes("in_person") ? editor.teaching_areas : []
      ) !== JSON.stringify(prof.teaching_areas);

    const baselineSubjects = pendingRev ? pendingRev.proposed_subjects : prof.approved_subjects;
    const baselineGrades = pendingRev ? pendingRev.proposed_grade_levels : prof.approved_grade_levels;
    const baselineBio = pendingRev ? pendingRev.proposed_bio : prof.approved_bio;
    const baselineMethods = pendingRev
      ? pendingRev.proposed_teaching_methods
      : prof.approved_teaching_methods;
    const baselineStrengths = pendingRev ? pendingRev.proposed_strengths : prof.approved_strengths;
    const baselineGroup = pendingRev?.proposed_applicant_group || prof.approved_applicant_group;
    const baselineGender = (pendingRev?.proposed_gender ?? prof.approved_gender ?? "") as GenderOption | "";
    const baselineInst = pendingRev?.proposed_institution || prof.approved_institution;
    const baselineAcad = pendingRev?.proposed_academic_details || prof.approved_academic_details;
    const baselineExp = pendingRev ? pendingRev.proposed_has_experience : prof.approved_has_experience;

    const reviewedChanged =
      editor.proposed_applicant_group !== baselineGroup ||
      editor.proposed_gender !== baselineGender ||
      editor.proposed_institution.trim() !== baselineInst ||
      editor.proposed_academic_details.trim() !== baselineAcad ||
      JSON.stringify(editor.proposed_subjects) !== JSON.stringify(baselineSubjects) ||
      JSON.stringify(editor.proposed_grade_levels) !== JSON.stringify(baselineGrades) ||
      editor.proposed_bio.trim() !== baselineBio ||
      editor.proposed_teaching_methods.trim() !== baselineMethods ||
      editor.proposed_strengths.trim() !== baselineStrengths ||
      editor.proposed_has_experience !== baselineExp ||
      (editor.proposed_has_experience &&
        (editor.proposed_experience_workplace.trim() !==
          ((pendingRev ? pendingRev.proposed_experience_workplace : prof.approved_experience_workplace) || "") ||
          editor.proposed_experience_period.trim() !==
            ((pendingRev ? pendingRev.proposed_experience_period : prof.approved_experience_period) || "")));

    if (!immediateChanged && !reviewedChanged && newFiles.length === 0) {
      setEditing(false);
      return;
    }

    setSaving(true);
    setFieldErrors({});
    setSaveBanner(null);
    if (accountId) saveRecoveryRecord(accountId, "tutor_profile_save", opId, editor);

    try {
      const res = await saveMyTutorProfile({
        operation_id: opId,
        immediate_changes: immediateChanged
          ? {
              is_public: editor.is_public,
              teaching_formats: editor.teaching_formats,
              teaching_areas: editor.teaching_formats.includes("in_person")
                ? editor.teaching_areas
                : [],
              draft_teaching_areas: editor.draft_teaching_areas,
              ...(editor.tutor_avatar_url !== (prof.tutor_avatar_url || "")
                ? { tutor_avatar_url: editor.tutor_avatar_url || "" }
                : {}),
            }
          : null,
        reviewed_changes:
          reviewedChanged || newFiles.length > 0
            ? {
                revision_kind: newFiles.length > 0 && reviewedChanged ? "combined" : newFiles.length > 0 ? "credential_update" : "profile_update",
                proposed_applicant_group: editor.proposed_applicant_group,
                proposed_gender: editor.proposed_gender || null,
                proposed_institution: editor.proposed_institution.trim(),
                proposed_academic_details: editor.proposed_academic_details.trim(),
                proposed_subjects: editor.proposed_subjects,
                proposed_grade_levels: editor.proposed_grade_levels,
                proposed_bio: editor.proposed_bio.trim(),
                proposed_teaching_methods: editor.proposed_teaching_methods.trim(),
                proposed_strengths: editor.proposed_strengths.trim(),
                proposed_has_experience: editor.proposed_has_experience,
                proposed_experience_workplace: editor.proposed_has_experience
                  ? editor.proposed_experience_workplace.trim()
                  : null,
                proposed_experience_period: editor.proposed_has_experience
                  ? editor.proposed_experience_period.trim()
                  : null,
                proposed_experience_summary: editor.proposed_has_experience
                  ? editor.proposed_experience_summary.trim() || null
                  : null,
              }
            : null,
        new_credentials: newFiles.map(({ localObjectUrl: _u, id: _i, ...rest }) => rest),
      });

      if (accountId) clearRecoveryRecord(accountId, "tutor_profile_save");
      setUncertainState(null);
      setDirty(false);
      setEditing(false);
      setSaveBanner({ tone: "success", text: res.message });
      setSaveOpId(createOperationId());
      setUploadOpId(createOperationId());
      await load();
    } catch (err: unknown) {
      const apiErr = err as { isUncertain?: boolean; message?: string; fieldErrors?: Record<string, string> };
      if (apiErr?.isUncertain) {
        setUncertainState({
          operationId: opId,
          checking: false,
          confirmedAbsent: false,
          flow: "save",
        });
      } else {
        if (accountId) clearRecoveryRecord(accountId, "tutor_profile_save");
        if (apiErr?.fieldErrors) setFieldErrors(apiErr.fieldErrors);
        setSaveBanner({
          tone: "error",
          text: apiErr?.message || "Chưa thể lưu thay đổi hồ sơ.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSupplementSubmit(opId: string) {
    if (supplementFiles.length === 0 || supplementing) return;
    setSupplementing(true);
    setSaveBanner(null);
    try {
      const res = await supplementRevisionCredentials({
        upload_operation_id: opId,
        credentials: supplementFiles.map(({ localObjectUrl: _u, id: _i, ...rest }) => rest),
      });
      setSupplementFiles([]);
      setUploadOpId(createOperationId());
      setSaveBanner({
        tone: "success",
        text: `Đã bổ sung ${res.added_count} tệp minh chứng vào bản cập nhật (phiên bản #${res.review_version}).`,
      });
      await load();
    } catch (err: unknown) {
      const apiErr = err as { isUncertain?: boolean; message?: string };
      if (apiErr?.isUncertain) {
        setUncertainState({
          operationId: opId,
          checking: false,
          confirmedAbsent: false,
          flow: "supplement",
        });
      } else {
        setSaveBanner({
          tone: "error",
          text: apiErr?.message || "Chưa thể bổ sung minh chứng.",
        });
      }
    } finally {
      setSupplementing(false);
    }
  }

  async function handleCheckUncertain() {
    if (!uncertainState) return;
    setUncertainState((prev) => (prev ? { ...prev, checking: true } : null));
    try {
      const res = await checkOperationStatus(uncertainState.operationId);
      if (res.state === "recorded") {
        if (accountId) clearRecoveryRecord(accountId, "tutor_profile_save");
        setUncertainState(null);
        setDirty(false);
        setEditing(false);
        setSaveBanner({ tone: "success", text: res.summary || "Thay đổi đã được hệ thống ghi nhận." });
        await load();
      } else {
        setUncertainState((prev) =>
          prev
            ? {
                ...prev,
                checking: false,
                confirmedAbsent: true,
                message: "Hệ thống xác nhận chưa lưu thao tác này. Bạn có thể bấm Thử lại.",
              }
            : null
        );
      }
    } catch {
      setUncertainState((prev) =>
        prev ? { ...prev, checking: false, confirmedAbsent: false } : null
      );
    }
  }

  return (
    <div className="w-full space-y-6 tutor-view-fade">
      {/* Page Banner aligned with UC-10 prototype */}
      <section className="rounded-2xl border border-[#e3cc8c] bg-[linear-gradient(135deg,#f8ecc6_0%,#f1df9d_100%)] p-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div>
          <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">
            Hồ sơ gia sư
          </h1>
          <p className="text-[14px] text-[var(--muted)] mt-1">
            Thông tin giảng dạy được hiển thị với người học.
          </p>
        </div>

        {!editing && mode === "tutor" && (
          <button type="button" onClick={openEditor} className="shared-button tutor-btn-press">
            <Edit3 size={16} aria-hidden="true" />
            Chỉnh sửa hồ sơ
          </button>
        )}
      </section>

      {mode !== "tutor" && (
        <div className="rounded-2xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[var(--ink)]">
          <span>
            Bạn đang ở chế độ <strong>Người học</strong>. Hãy chuyển sang chế độ <strong>Gia sư</strong> để chỉnh sửa hồ sơ giảng dạy.
          </span>
          <button
            type="button"
            onClick={() => void switchMode("tutor")}
            className="shared-button tutor-btn-press"
          >
            Chuyển sang chế độ Gia sư
          </button>
        </div>
      )}

      {uncertainState && (
        <UncertainOutcomeBanner
          operationId={uncertainState.operationId}
          checking={uncertainState.checking}
          statusMessage={uncertainState.message}
          confirmedAbsent={uncertainState.confirmedAbsent}
          onCheckStatus={() => void handleCheckUncertain()}
          onRetry={() =>
            uncertainState.flow === "save"
              ? void executeSave(uncertainState.operationId)
              : void handleSupplementSubmit(uncertainState.operationId)
          }
        />
      )}

      {saveBanner && (
        <div
          role="alert"
          className={`tutor-item-enter rounded-2xl border p-4 text-[14px] font-bold ${
            saveBanner.tone === "success"
              ? "border-[var(--success-line)] bg-[var(--success-bg)] text-[var(--success)]"
              : "border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]"
          }`}
        >
          {saveBanner.text}
        </div>
      )}

      {!editing ? (
        <div className="space-y-6">
          {pendingRev && (
            <div className="rounded-2xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] font-bold text-[var(--ink)]">
                  Đang có bản cập nhật chuyên môn chờ xét duyệt (Phiên bản #{pendingRev.review_version})
                </p>
                <StatusBadge tone="pending" label="Đang chờ duyệt" />
              </div>
              <p className="text-[14px] text-[var(--muted)]">
                Môn đề xuất: {pendingRev.proposed_subjects.join(", ")}. Hồ sơ công khai bên dưới vẫn giữ nguyên giá trị đã duyệt cho tới khi quản trị viên phê duyệt.
              </p>
            </div>
          )}

          {/* Two-Column Prototype Layout: Profile Identity Card + Stacked Teaching Cards */}
          <div className="grid gap-6 lg:grid-cols-[290px_1fr] items-start">
            <aside className="rounded-2xl border border-[var(--line)] border-t-4 border-t-[var(--accent)] bg-[var(--surface)] p-6 text-center space-y-3 shadow-sm">
              {prof.tutor_avatar_url || data.avatar_url ? (
                <img
                  src={prof.tutor_avatar_url || data.avatar_url}
                  alt={data.display_name || "Ảnh thẻ gia sư 3×4"}
                  className="mx-auto w-[144px] aspect-[3/4] rounded-xl object-cover border border-[var(--line)] shadow-xs"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="mx-auto flex w-[144px] aspect-[3/4] items-center justify-center rounded-xl bg-[var(--soft)] text-[28px] font-bold text-[var(--accent)] border border-[var(--line)]"
                >
                  {getInitials(data.display_name || "Gia sư")}
                </div>
              )}

              <div>
                <p className="text-[14px] text-[var(--muted)]">Tên hiển thị công khai</p>
                <h2 className="text-[20px] font-bold text-[var(--ink)] mt-0.5">
                  {data.display_name || "Gia sư TutorBridge"}
                </h2>
                {prof.tutor_code && (
                  <p className="mt-1 inline-flex items-center rounded-full bg-[var(--soft)] px-3 py-0.5 text-[14px] font-bold text-[var(--accent)]">
                    Mã số: {prof.tutor_code}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <StatusBadge tone="approved" label="Đã xác minh" />
              </div>

              <p className="text-[14px] text-[var(--muted)]">
                {APPLICANT_GROUP_LABELS[prof.approved_applicant_group]}
              </p>
              <p className="text-[12px] text-[var(--muted)]">
                {prof.is_public ? "Đang công khai trên danh sách" : "Đang tạm ẩn khỏi danh sách"}
              </p>

              {mode === "tutor" && (
                <div className="pt-2">
                  <button
                    type="button"
                    data-feature-slot="ai-tutor-cv"
                    onClick={() => router.push("/tutor/ai-cv")}
                    className="shared-button secondary tutor-btn-press w-full justify-center"
                  >
                    <Sparkles size={16} aria-hidden="true" />
                    Tạo CV bằng AI
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-[var(--line)]">
                <Link
                  href="/account/settings"
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[var(--accent)] hover:underline"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  Cài đặt tài khoản
                </Link>
              </div>
            </aside>

            <div className="space-y-5">
              <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
                <div>
                  <h2 className="text-[20px] font-bold text-[var(--ink)]">Giới thiệu</h2>
                  <p className="text-[16px] text-[var(--ink)] mt-2 whitespace-pre-line">
                    {prof.approved_bio}
                  </p>
                </div>

                <div className="border-t border-[var(--line)] pt-4 space-y-3">
                  <h2 className="text-[20px] font-bold text-[var(--ink)]">Môn học và cấp học</h2>
                  <div className="flex flex-wrap gap-2">
                    {prof.approved_subjects.map((subject) => (
                      <span
                        key={subject}
                        className="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--soft)] px-3 py-1 text-[14px] font-bold text-[var(--ink)]"
                      >
                        {subject}
                      </span>
                    ))}
                  </div>

                  <dl className="grid gap-3 sm:grid-cols-2 pt-2 text-[14px]">
                    <div className="rounded-xl bg-[var(--paper)] p-3">
                      <dt className="text-[12px] font-bold text-[var(--muted)]">Cấp học</dt>
                      <dd className="text-[15px] font-bold text-[var(--ink)] mt-1">
                        {prof.approved_grade_levels.map((g) => GRADE_LEVEL_LABELS[g]).join(", ")}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-[var(--paper)] p-3">
                      <dt className="text-[12px] font-bold text-[var(--muted)]">Hình thức dạy</dt>
                      <dd className="text-[15px] font-bold text-[var(--ink)] mt-1">
                        {prof.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-[var(--paper)] p-3">
                      <dt className="text-[12px] font-bold text-[var(--muted)]">Khu vực giảng dạy</dt>
                      <dd className="text-[15px] font-bold text-[var(--ink)] mt-1">
                        {prof.teaching_formats.includes("in_person")
                          ? prof.teaching_areas.join(", ")
                          : "Không áp dụng"}
                      </dd>
                    </div>
                    <div className="rounded-xl bg-[var(--paper)] p-3">
                      <dt className="text-[12px] font-bold text-[var(--muted)]">Giới tính</dt>
                      <dd className="text-[15px] font-bold text-[var(--ink)] mt-1">
                        {formatGenderLabel(prof.approved_gender)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-2 shadow-sm">
                <h2 className="text-[20px] font-bold text-[var(--ink)]">Kinh nghiệm giảng dạy</h2>
                {prof.approved_has_experience ? (
                  <div className="space-y-1 text-[15px] text-[var(--ink)]">
                    <p className="font-bold">
                      {prof.approved_experience_workplace}
                      {prof.approved_experience_period ? ` · ${prof.approved_experience_period}` : ""}
                    </p>
                    {prof.approved_experience_summary && (
                      <p className="text-[var(--muted)] whitespace-pre-line">
                        {prof.approved_experience_summary}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[15px] text-[var(--muted)]">Chưa kê khai kinh nghiệm giảng dạy</p>
                )}
              </section>

              <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-3 shadow-sm">
                <h2 className="text-[20px] font-bold text-[var(--ink)]">Phương pháp và điểm mạnh</h2>
                <dl className="grid gap-4 sm:grid-cols-2 text-[14px]">
                  <div>
                    <dt className="text-[12px] font-bold text-[var(--muted)]">Phương pháp</dt>
                    <dd className="text-[15px] text-[var(--ink)] mt-1 whitespace-pre-line">
                      {prof.approved_teaching_methods}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[12px] font-bold text-[var(--muted)]">Điểm mạnh</dt>
                    <dd className="text-[15px] text-[var(--ink)] mt-1 whitespace-pre-line">
                      {prof.approved_strengths || "Chưa bổ sung"}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/tutors/register" className="shared-button secondary tutor-btn-press">
              Cập nhật giấy tờ xác minh
            </Link>
            <Link href="/verification-status" className="shared-button secondary tutor-btn-press">
              Trạng thái xác minh
            </Link>
          </div>

          {/* Supplement new-subject evidence on existing pending revision */}
          {pendingRev && mode === "tutor" && (
            <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-2">
                <FilePlus2 size={20} className="text-[var(--accent)]" aria-hidden="true" />
                <h2 className="text-[18px] font-bold text-[var(--ink)]">
                  Bổ sung minh chứng cho bản cập nhật đang chờ duyệt
                </h2>
              </div>
              <CredentialUploader
                category="new_subject_proof"
                files={supplementFiles}
                uploadOperationId={uploadOpId}
                targetSubjects={pendingRev.proposed_subjects}
                onAddFile={(item) => setSupplementFiles((prev) => [...prev, item])}
                onRemoveFile={(idx) =>
                  setSupplementFiles((prev) => prev.filter((_, i) => i !== idx))
                }
                onPreview={setPreviewTarget}
              />
              {supplementFiles.length > 0 && (
                <button
                  type="button"
                  disabled={supplementing}
                  onClick={() => void handleSupplementSubmit(uploadOpId)}
                  className="shared-button tutor-btn-press"
                >
                  {supplementing ? "Đang bổ sung…" : "Gửi bổ sung minh chứng"}
                </button>
              )}
            </section>
          )}
        </div>
      ) : editor ? (
        <section className="w-full tutor-step-enter rounded-2xl border border-[var(--line)] border-t-4 border-t-[var(--accent)] bg-[var(--surface)] p-6 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] pb-3">
            <div>
              <h2 className="text-[20px] font-bold text-[var(--ink)]">Chỉnh sửa hồ sơ</h2>
              <p className="text-[13px] text-[var(--muted)]">
                Bước {editStep}/3 ·{" "}
                {editStep === 1
                  ? "Môn học và hình thức"
                  : editStep === 2
                    ? "Giới thiệu và kinh nghiệm"
                    : "Kiểm tra và lưu"}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[13px] font-bold">
              {([1, 2, 3] as const).map((s) => (
                <span
                  key={s}
                  className={`rounded-full px-3 py-1 ${
                    editStep === s
                      ? "bg-[var(--accent)] text-white"
                      : editStep > s
                        ? "bg-[var(--soft)] text-[var(--accent)]"
                        : "bg-[var(--paper)] text-[var(--muted)]"
                  }`}
                >
                  {s}/3
                </span>
              ))}
            </div>
          </div>

          {pendingRev && (
            <div className="rounded-xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-3.5 text-[14px] font-bold text-[var(--ink)]">
              Bạn đang chỉnh tiếp bản chờ duyệt (Phiên bản #{pendingRev.review_version})
            </div>
          )}

          {editStep === 1 && (
            <div className="space-y-5">
              <div className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4">
                <h3 className="text-[16px] font-bold text-[var(--ink)]">
                  Thông tin áp dụng ngay sau khi lưu
                </h3>

                {/* Immediate 3:4 Tutor Card Portrait update (R5) */}
                <div className="flex flex-wrap items-start gap-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
                  <div className="w-[96px] aspect-[3/4] shrink-0 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center">
                    {editor.tutor_avatar_url || data.avatar_url ? (
                      <img
                        src={editor.tutor_avatar_url || data.avatar_url}
                        alt="Ảnh thẻ gia sư 3×4"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-[14px] font-bold text-[var(--accent)]">
                        {getInitials(data.display_name || "GS")}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-[14px] font-bold text-[var(--ink)]">
                      Ảnh thẻ đại diện gia sư (tỉ lệ 3×4)
                    </p>
                    <p className="text-[14px] text-[var(--muted)]">
                      Hiển thị công khai trên thẻ gia sư và trang thông tin gia sư. Mọi ảnh tải lên sẽ tự động cắt chuẩn 3×4.
                    </p>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={handleSelectAvatarFile}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="shared-button secondary min-h-[44px] text-[14px]"
                    >
                      <Camera size={16} aria-hidden="true" />
                      {uploadingAvatar ? "Đang tải ảnh thẻ…" : "Đổi ảnh thẻ 3×4"}
                    </button>
                    {avatarUploadError && (
                      <p role="alert" className="text-[14px] font-medium text-[var(--error)]">
                        {avatarUploadError}
                      </p>
                    )}
                  </div>
                </div>

                <label className="flex min-h-[44px] items-center gap-3 text-[14px] font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.is_public}
                    onChange={(e) => {
                      setDirty(true);
                      setEditor({ ...editor, is_public: e.target.checked });
                    }}
                    className="h-5 w-5 accent-[var(--accent)]"
                  />
                  Hiển thị công khai hồ sơ trên danh sách tìm gia sư
                </label>

                <div className="space-y-2">
                  <span className="block text-[14px] font-bold">Hình thức dạy</span>
                  <div className="flex flex-wrap gap-2">
                    {(["online", "in_person"] as TeachingFormat[]).map((fmt) => {
                      const selected = editor.teaching_formats.includes(fmt);
                      return (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => {
                            setDirty(true);
                            const nextFormats = selected
                              ? editor.teaching_formats.filter((f) => f !== fmt)
                              : [...editor.teaching_formats, fmt];
                            const hasInPerson = nextFormats.includes("in_person");
                            setEditor({
                              ...editor,
                              teaching_formats: nextFormats,
                              draft_teaching_areas:
                                !hasInPerson && editor.teaching_areas.length > 0
                                  ? editor.teaching_areas
                                  : editor.draft_teaching_areas,
                              teaching_areas: hasInPerson
                                ? editor.teaching_areas.length > 0
                                  ? editor.teaching_areas
                                  : editor.draft_teaching_areas
                                : [],
                            });
                          }}
                          className={`min-h-[44px] rounded-xl border px-3.5 text-[14px] font-bold ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--accent)]"
                              : "border-[var(--line)] bg-[var(--surface)]"
                          }`}
                        >
                          {TEACHING_FORMAT_LABELS[fmt]}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.teaching_formats && (
                    <p role="alert" className="text-[14px] text-[var(--error)]">
                      {fieldErrors.teaching_formats}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[14px] font-bold">Khu vực giảng dạy</span>
                    {!editor.teaching_formats.includes("in_person") && (
                      <span className="text-[12px] text-[var(--muted)]">Không áp dụng</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_TEACHING_AREAS.map((area) => {
                      const hasInPerson = editor.teaching_formats.includes("in_person");
                      const selected = hasInPerson
                        ? editor.teaching_areas.includes(area)
                        : editor.draft_teaching_areas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          disabled={!hasInPerson}
                          onClick={() => {
                            setDirty(true);
                            const next = editor.teaching_areas.includes(area)
                              ? editor.teaching_areas.filter((a) => a !== area)
                              : [...editor.teaching_areas, area];
                            setEditor({ ...editor, teaching_areas: next });
                          }}
                          className={`min-h-[44px] rounded-full border px-3 text-[14px] ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--soft)] font-bold text-[var(--accent)]"
                              : "border-[var(--line)] bg-[var(--surface)]"
                          } ${!hasInPerson ? "opacity-50" : ""}`}
                        >
                          {area}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.teaching_areas && (
                    <p role="alert" className="text-[14px] text-[var(--error)]">
                      {fieldErrors.teaching_areas}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-[16px] font-bold text-[var(--ink)]">
                  Môn học, khối lớp và giới tính (chờ duyệt khi thay đổi)
                </h3>

                <div className="space-y-1.5">
                  <label htmlFor="profile_proposed_gender" className="block text-[14px] font-bold">
                    Giới tính công khai
                  </label>
                  <select
                    id="profile_proposed_gender"
                    value={editor.proposed_gender}
                    onChange={(e) => {
                      setDirty(true);
                      setEditor({ ...editor, proposed_gender: e.target.value as GenderOption | "" });
                    }}
                    className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[16px]"
                  >
                    {!prof.approved_gender && !pendingRev?.proposed_gender && (
                      <option value="">Chưa cung cấp</option>
                    )}
                    {(Object.keys(GENDER_LABELS) as GenderOption[]).map((key) => (
                      <option key={key} value={key}>
                        {GENDER_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <span className="block text-[14px] font-bold">Môn nhận dạy</span>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_SUBJECT_OPTIONS.map((subj) => {
                      const selected = editor.proposed_subjects.includes(subj);
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => {
                            setDirty(true);
                            const next = selected
                              ? editor.proposed_subjects.filter((s) => s !== subj)
                              : [...editor.proposed_subjects, subj];
                            setEditor({ ...editor, proposed_subjects: next });
                          }}
                          className={`min-h-[44px] rounded-full border px-3.5 text-[14px] font-bold ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--line)] bg-[var(--surface)]"
                          }`}
                        >
                          {subj}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editor.custom_subject}
                      onChange={(e) => setEditor({ ...editor, custom_subject: e.target.value })}
                      placeholder="Thêm môn dạy khác"
                      className="flex-1 min-h-[44px] rounded-[10px] border border-[var(--line)] px-3 text-[16px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = editor.custom_subject.trim();
                        if (!trimmed) return;
                        setDirty(true);
                        setEditor({
                          ...editor,
                          proposed_subjects: editor.proposed_subjects.includes(trimmed)
                            ? editor.proposed_subjects
                            : [...editor.proposed_subjects, trimmed],
                          custom_subject: "",
                        });
                      }}
                      className="shared-button secondary tutor-btn-press"
                    >
                      Thêm
                    </button>
                  </div>
                  {fieldErrors.proposed_subjects && (
                    <p role="alert" className="text-[14px] text-[var(--error)]">
                      {fieldErrors.proposed_subjects}
                    </p>
                  )}
                </div>

                {newlyAddedSubjects.length > 0 && (
                  <div className="tutor-item-enter">
                    <CredentialUploader
                      category="new_subject_proof"
                      label={`Minh chứng cho môn mới (${newlyAddedSubjects.join(", ")})`}
                      files={newFiles}
                      uploadOperationId={uploadOpId}
                      targetSubjects={newlyAddedSubjects}
                      onAddFile={(item) => {
                        setDirty(true);
                        setNewFiles((prev) => [...prev, item]);
                      }}
                      onRemoveFile={(idx) => {
                        setDirty(true);
                        setNewFiles((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      onPreview={setPreviewTarget}
                    />
                  </div>
                )}

                <div className="space-y-2">
                  <span className="block text-[14px] font-bold">Khối / cấp học</span>
                  <div className="flex flex-wrap gap-2">
                    {GRADE_LEVEL_OPTIONS.map((opt) => {
                      const selected = editor.proposed_grade_levels.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setDirty(true);
                            const next = selected
                              ? editor.proposed_grade_levels.filter((g) => g !== opt.value)
                              : [...editor.proposed_grade_levels, opt.value];
                            setEditor({ ...editor, proposed_grade_levels: next });
                          }}
                          className={`min-h-[44px] rounded-xl border px-3 text-[14px] font-bold ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--accent)]"
                              : "border-[var(--line)] bg-[var(--surface)]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.proposed_grade_levels && (
                    <p role="alert" className="text-[14px] text-[var(--error)]">
                      {fieldErrors.proposed_grade_levels}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {editStep === 2 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="edit_bio" className="block text-[14px] font-bold">
                  Giới thiệu bản thân
                </label>
                <textarea
                  id="edit_bio"
                  rows={3}
                  value={editor.proposed_bio}
                  onChange={(e) => {
                    setDirty(true);
                    setEditor({ ...editor, proposed_bio: e.target.value });
                  }}
                  className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
                />
                {fieldErrors.proposed_bio && (
                  <p role="alert" className="text-[14px] text-[var(--error)]">
                    {fieldErrors.proposed_bio}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit_methods" className="block text-[14px] font-bold">
                  Phương pháp giảng dạy
                </label>
                <textarea
                  id="edit_methods"
                  rows={3}
                  value={editor.proposed_teaching_methods}
                  onChange={(e) => {
                    setDirty(true);
                    setEditor({ ...editor, proposed_teaching_methods: e.target.value });
                  }}
                  className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
                />
                {fieldErrors.proposed_teaching_methods && (
                  <p role="alert" className="text-[14px] text-[var(--error)]">
                    {fieldErrors.proposed_teaching_methods}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="edit_strengths" className="block text-[14px] font-bold">
                  Điểm mạnh (tùy chọn)
                </label>
                <textarea
                  id="edit_strengths"
                  rows={2}
                  value={editor.proposed_strengths}
                  onChange={(e) => {
                    setDirty(true);
                    setEditor({ ...editor, proposed_strengths: e.target.value });
                  }}
                  className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
                />
              </div>

              <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4">
                <label className="flex min-h-[44px] items-center gap-3 text-[14px] font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.proposed_has_experience}
                    onChange={(e) => {
                      setDirty(true);
                      setEditor({ ...editor, proposed_has_experience: e.target.checked });
                    }}
                    className="h-5 w-5 accent-[var(--accent)]"
                  />
                  Đã có kinh nghiệm giảng dạy
                </label>

                {editor.proposed_has_experience && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="edit_workplace" className="block text-[14px] font-bold">
                        Nơi giảng dạy
                      </label>
                      <input
                        id="edit_workplace"
                        type="text"
                        value={editor.proposed_experience_workplace}
                        onChange={(e) => {
                          setDirty(true);
                          setEditor({ ...editor, proposed_experience_workplace: e.target.value });
                        }}
                        className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[16px]"
                      />
                      {fieldErrors.proposed_experience_workplace && (
                        <p role="alert" className="text-[14px] text-[var(--error)]">
                          {fieldErrors.proposed_experience_workplace}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="edit_period" className="block text-[14px] font-bold">
                        Thời gian giảng dạy
                      </label>
                      <input
                        id="edit_period"
                        type="text"
                        value={editor.proposed_experience_period}
                        onChange={(e) => {
                          setDirty(true);
                          setEditor({ ...editor, proposed_experience_period: e.target.value });
                        }}
                        className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[16px]"
                      />
                      {fieldErrors.proposed_experience_period && (
                        <p role="alert" className="text-[14px] text-[var(--error)]">
                          {fieldErrors.proposed_experience_period}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <label htmlFor="edit_exp_summary" className="block text-[14px] font-bold">
                        Mô tả kinh nghiệm (tùy chọn)
                      </label>
                      <textarea
                        id="edit_exp_summary"
                        rows={2}
                        value={editor.proposed_experience_summary}
                        onChange={(e) => {
                          setDirty(true);
                          setEditor({ ...editor, proposed_experience_summary: e.target.value });
                        }}
                        className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-[16px]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {editStep === 3 && (
            <div className="space-y-4">
              <p className="text-[14px] text-[var(--muted)]">
                Hình thức và khu vực giảng dạy được áp dụng ngay sau khi lưu; các thông tin chuyên môn khác được lưu vào bản chờ quản trị viên duyệt.
              </p>
              <dl className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 text-[14px]">
                <div>
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Môn học</dt>
                  <dd className="font-bold text-[var(--ink)] mt-1">
                    {editor.proposed_subjects.join(", ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Cấp học</dt>
                  <dd className="font-bold text-[var(--ink)] mt-1">
                    {editor.proposed_grade_levels.map((g) => GRADE_LEVEL_LABELS[g]).join(", ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Hình thức dạy</dt>
                  <dd className="font-bold text-[var(--ink)] mt-1">
                    {editor.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Khu vực giảng dạy</dt>
                  <dd className="font-bold text-[var(--ink)] mt-1">
                    {editor.teaching_formats.includes("in_person")
                      ? editor.teaching_areas.join(", ")
                      : "Không áp dụng"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Giới tính</dt>
                  <dd className="font-bold text-[var(--ink)] mt-1">
                    {formatGenderLabel((editor.proposed_gender || null) as GenderOption | null)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Kinh nghiệm</dt>
                  <dd className="font-bold text-[var(--ink)] mt-1">
                    {editor.proposed_has_experience
                      ? `${editor.proposed_experience_workplace} (${editor.proposed_experience_period})`
                      : "Chưa kê khai kinh nghiệm giảng dạy"}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Giới thiệu</dt>
                  <dd className="text-[var(--ink)] mt-1 whitespace-pre-line">{editor.proposed_bio}</dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Phương pháp</dt>
                  <dd className="text-[var(--ink)] mt-1 whitespace-pre-line">
                    {editor.proposed_teaching_methods}
                  </dd>
                </div>
                <div>
                  <dt className="text-[12px] font-bold text-[var(--muted)]">Điểm mạnh</dt>
                  <dd className="text-[var(--ink)] mt-1 whitespace-pre-line">
                    {editor.proposed_strengths || "Chưa bổ sung"}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
            <div className="flex flex-wrap gap-2">
              {editStep > 1 && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditStep((s) => (s === 3 ? 2 : 1))}
                  className="shared-button secondary tutor-btn-press"
                >
                  ← Quay lại
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (dirty) {
                    setDiscardConfirmOpen(true);
                  } else {
                    setEditing(false);
                  }
                }}
                className="shared-button secondary tutor-btn-press"
              >
                Hủy
              </button>
            </div>

            {editStep < 3 ? (
              <button
                type="button"
                onClick={() => {
                  const current = editStep === 1 ? 1 : 2;
                  if (validateStep(current)) {
                    setEditStep(current === 1 ? 2 : 3);
                  }
                }}
                className="shared-button tutor-btn-press"
              >
                Tiếp tục →
              </button>
            ) : (
              <button
                type="button"
                disabled={saving || Boolean(uncertainState && !uncertainState.confirmedAbsent)}
                onClick={() => void executeSave(saveOpId)}
                className="shared-button tutor-btn-press min-w-[150px]"
              >
                {saving ? "Đang lưu…" : "Lưu hồ sơ"}
              </button>
            )}
          </div>
        </section>
      ) : null}

      {rawAvatarForCrop && (
        <AvatarCropModal
          aspectRatio="3:4"
          imageSrc={rawAvatarForCrop}
          onClose={() => setRawAvatarForCrop(null)}
          onApply={(cropped) => void handleApplyCroppedAvatar(cropped)}
        />
      )}
      <CredentialPreviewDialog target={previewTarget} onClose={() => setPreviewTarget(null)} />
      <UnsavedChangesDialog
        open={discardConfirmOpen}
        onContinueEditing={() => setDiscardConfirmOpen(false)}
        onDiscard={() => {
          setDiscardConfirmOpen(false);
          setDirty(false);
          setEditing(false);
          router.refresh();
        }}
      />
    </div>
  );
}
