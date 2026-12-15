"use client";

import { scrollBehavior } from "@/lib/utils";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  checkOperationStatus,
  getVerificationStatus,
  submitTutorApplication,
} from "@/lib/tutors/api";
import {
  clearAllTutorRecoveryState,
  clearRecoveryRecord,
  createOperationId,
  loadRecoveryRecord,
  saveRecoveryRecord,
} from "@/lib/tutors/recovery";
import {
  APPLICANT_GROUP_LABELS,
  COMMON_SUBJECT_OPTIONS,
  COMMON_TEACHING_AREAS,
  CREDENTIAL_CATEGORY_LABELS,
  GENDER_LABELS,
  GRADE_LEVEL_LABELS,
  GRADE_LEVEL_OPTIONS,
  TEACHING_FORMAT_LABELS,
  formatGenderLabel,
  step1Schema,
  step2Schema,
  step3Schema,
  validateStep4Credentials,
  type ApplicantGroup,
  type CredentialCategory,
  type GenderOption,
  type GradeLevel,
  type TeachingFormat,
  type VerificationStatusResponse,
} from "@/lib/tutors/types";
import { Camera, Check, ChevronLeft, ChevronRight, FileCheck2, Info, ShieldCheck } from "lucide-react";
import { AvatarCropModal } from "@/components/ui/AvatarCropModal";
import { uploadTutorCardAvatar, validateTutorAvatarFile } from "@/lib/tutors/avatarUpload";
import { CredentialPreviewDialog, type PreviewTarget } from "./CredentialPreviewDialog";
import { CredentialUploader, type UploadedFileItem } from "./CredentialUploader";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import { TutorPolicyDialog } from "./TutorPolicyDialog";
import { UncertainOutcomeBanner } from "./UncertainOutcomeBanner";
import { UnsavedChangesDialog } from "./UnsavedChangesDialog";
import "./tutor-motion.css";

const STEPS = [
  { id: 1, label: "Cá nhân & học vấn" },
  { id: 2, label: "Thông tin dạy" },
  { id: 3, label: "Giới thiệu & phương pháp" },
  { id: 4, label: "Minh chứng" },
  { id: 5, label: "Kiểm tra & gửi" },
] as const;

interface WizardDraft {
  declared_full_name: string;
  gender: GenderOption | "";
  tutor_avatar_url: string;
  application_phone: string;
  application_email: string;
  applicant_group: ApplicantGroup;
  institution: string;
  academic_details: string;
  proposed_subjects: string[];
  custom_subject: string;
  proposed_grade_levels: GradeLevel[];
  teaching_formats: TeachingFormat[];
  teaching_areas: string[];
  draft_teaching_areas: string[];
  bio: string;
  teaching_methods: string;
  strengths: string;
  has_experience: boolean;
  experience_workplace: string;
  experience_period: string;
  experience_summary: string;
}

const INITIAL_DRAFT: WizardDraft = {
  declared_full_name: "",
  gender: "",
  tutor_avatar_url: "",
  application_phone: "",
  application_email: "",
  applicant_group: "student",
  institution: "",
  academic_details: "",
  proposed_subjects: [],
  custom_subject: "",
  proposed_grade_levels: [],
  teaching_formats: ["online"],
  teaching_areas: [],
  draft_teaching_areas: [],
  bio: "",
  teaching_methods: "",
  strengths: "",
  has_experience: false,
  experience_workplace: "",
  experience_period: "",
  experience_summary: "",
};

function groupApplicableCategories(
  group: ApplicantGroup,
  hasExperience: boolean
): CredentialCategory[] {
  if (group === "student") {
    return ["cccd_front", "cccd_back", "student_card", "enrollment_cert", "transcript", "academic_material"];
  }
  const list: CredentialCategory[] = ["cccd_front", "cccd_back", "degree_cert", "employment_proof"];
  if (hasExperience) list.push("experience_proof");
  return list;
}

export function TutorRegistrationWizard() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const accountId = profile?.id || user?.id || "";

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [existingStatus, setExistingStatus] = useState<VerificationStatusResponse | null>(null);

  const [step, setStep] = useState<number>(1);
  const [draft, setDraft] = useState<WizardDraft>(INITIAL_DRAFT);
  const [filesByCategory, setFilesByCategory] = useState<
    Partial<Record<CredentialCategory, UploadedFileItem[]>>
  >({});
  const [dirty, setDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const [uploadOpId, setUploadOpId] = useState<string>(() => createOperationId());
  const [submitOpId, setSubmitOpId] = useState<string>(() => createOperationId());
  const [uncertainState, setUncertainState] = useState<{
    operationId: string;
    checking: boolean;
    confirmedAbsent: boolean;
    message?: string;
  } | null>(null);

  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [discardTargetHref, setDiscardTargetHref] = useState<string | null>(null);
  const [rawAvatarForCrop, setRawAvatarForCrop] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState("");
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const previousAccountRef = useRef<string>(accountId);

  // Clear private in-memory drafts, object URLs & recovery keys on sign-out or account change
  useEffect(() => {
    if (previousAccountRef.current && previousAccountRef.current !== accountId) {
      Object.values(filesByCategory).forEach((items) =>
        items?.forEach((f) => {
          if (f.localObjectUrl) URL.revokeObjectURL(f.localObjectUrl);
        })
      );
      setFilesByCategory({});
      setDraft(INITIAL_DRAFT);
      setDirty(false);
      clearAllTutorRecoveryState();
    }
    previousAccountRef.current = accountId;
  }, [accountId, filesByCategory]);

  // Warn before browser tab unload when dirty
  useEffect(() => {
    if (!dirty || submittedCode) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, submittedCode]);

  const loadAccountState = async () => {
    if (!accountId) return;
    setLoadingInitial(true);
    setLoadError("");
    try {
      const status = await getVerificationStatus();
      setExistingStatus(status);

      const recovered = loadRecoveryRecord<{ draft: WizardDraft; files: UploadedFileItem[] }>(
        accountId,
        "tutor_application"
      );
      if (recovered) {
        setSubmitOpId(recovered.operationId);
        setDraft(recovered.draft.draft);
        const grouped: Partial<Record<CredentialCategory, UploadedFileItem[]>> = {};
        for (const f of recovered.draft.files) {
          grouped[f.category] = [...(grouped[f.category] || []), f];
        }
        setFilesByCategory(grouped);
        setUncertainState({
          operationId: recovered.operationId,
          checking: false,
          confirmedAbsent: false,
        });
        setStep(5);
      } else if (status.current_verification?.status === "rejected") {
        const prev = status.current_verification;
        setDraft({
          declared_full_name: prev.declared_full_name,
          gender: prev.gender || "",
          tutor_avatar_url: prev.tutor_avatar_url || "",
          application_phone: prev.application_phone,
          application_email: prev.application_email,
          applicant_group: prev.applicant_group,
          institution: prev.institution,
          academic_details: prev.academic_details,
          proposed_subjects: prev.proposed_subjects,
          custom_subject: "",
          proposed_grade_levels: prev.proposed_grade_levels,
          teaching_formats: prev.teaching_formats,
          teaching_areas: prev.teaching_areas,
          draft_teaching_areas: prev.teaching_areas,
          bio: prev.bio,
          teaching_methods: prev.teaching_methods,
          strengths: prev.strengths || "",
          has_experience: prev.has_experience,
          experience_workplace: prev.experience_workplace || "",
          experience_period: prev.experience_period || "",
          experience_summary: prev.experience_summary || "",
        });
        const grouped: Partial<Record<CredentialCategory, UploadedFileItem[]>> = {};
        for (const cred of prev.credentials) {
          grouped[cred.category] = [
            ...(grouped[cred.category] || []),
            {
              id: cred.id,
              category: cred.category,
              target_subjects: cred.target_subjects,
              file_name: cred.file_name,
              mime_type: cred.mime_type,
              file_size_bytes: cred.file_size_bytes,
              checksum_sha256: cred.checksum_sha256,
              storage_provider: cred.storage_provider,
              storage_bucket: cred.storage_bucket,
              storage_path: cred.storage_path,
              upload_operation_id: cred.upload_operation_id,
            },
          ];
        }
        setFilesByCategory(grouped);
      } else {
        setDraft((cur) => ({
          ...cur,
          application_email: cur.application_email || profile?.email || "",
          application_phone: cur.application_phone || profile?.contact_phone || "",
        }));
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Chưa tải được trạng thái hồ sơ.");
    } finally {
      setLoadingInitial(false);
    }
  };

  useEffect(() => {
    void loadAccountState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  const applicableCategories = useMemo(
    () => groupApplicableCategories(draft.applicant_group, draft.has_experience),
    [draft.applicant_group, draft.has_experience]
  );

  const applicableFiles = useMemo(() => {
    const out: UploadedFileItem[] = [];
    for (const cat of applicableCategories) {
      const items = filesByCategory[cat] || [];
      out.push(...items);
    }
    return out;
  }, [applicableCategories, filesByCategory]);

  function updateDraft<K extends keyof WizardDraft>(key: K, value: WizardDraft[K]) {
    setDirty(true);
    setDraft((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key as string]) return prev;
      const next = { ...prev };
      delete next[key as string];
      return next;
    });
  }

  function toggleFormat(fmt: TeachingFormat) {
    setDirty(true);
    setDraft((prev) => {
      const exists = prev.teaching_formats.includes(fmt);
      const nextFormats = exists
        ? prev.teaching_formats.filter((f) => f !== fmt)
        : [...prev.teaching_formats, fmt];

      const hasInPerson = nextFormats.includes("in_person");
      if (!hasInPerson) {
        return {
          ...prev,
          teaching_formats: nextFormats,
          draft_teaching_areas:
            prev.teaching_areas.length > 0 ? prev.teaching_areas : prev.draft_teaching_areas,
          teaching_areas: [],
        };
      }
      return {
        ...prev,
        teaching_formats: nextFormats,
        teaching_areas:
          prev.teaching_areas.length > 0 ? prev.teaching_areas : prev.draft_teaching_areas,
      };
    });
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.teaching_formats;
      delete next.teaching_areas;
      return next;
    });
  }

  function validateStep(targetStep: number): boolean {
    const errs: Record<string, string> = {};
    if (targetStep === 1) {
      const res = step1Schema.safeParse({
        declared_full_name: draft.declared_full_name,
        application_phone: draft.application_phone,
        application_email: draft.application_email,
        gender: draft.gender || null,
        applicant_group: draft.applicant_group,
        institution: draft.institution,
        academic_details: draft.academic_details,
      });
      if (!res.success) {
        for (const issue of res.error.issues) {
          errs[String(issue.path[0])] = issue.message;
        }
      }
      if (!draft.tutor_avatar_url.trim()) {
        errs.tutor_avatar_url = "Vui lòng tải ảnh thẻ đại diện gia sư (tỉ lệ 3×4) trước khi tiếp tục.";
      }
    } else if (targetStep === 2) {
      const res = step2Schema.safeParse({
        proposed_subjects: draft.proposed_subjects,
        proposed_grade_levels: draft.proposed_grade_levels,
        teaching_formats: draft.teaching_formats,
        teaching_areas: draft.teaching_formats.includes("in_person") ? draft.teaching_areas : [],
      });
      if (!res.success) {
        for (const issue of res.error.issues) {
          errs[String(issue.path[0])] = issue.message;
        }
      }
    } else if (targetStep === 3) {
      const res = step3Schema.safeParse({
        bio: draft.bio,
        teaching_methods: draft.teaching_methods,
        strengths: draft.strengths,
      });
      if (!res.success) {
        for (const issue of res.error.issues) {
          errs[String(issue.path[0])] = issue.message;
        }
      }
    } else if (targetStep === 4) {
      Object.assign(
        errs,
        validateStep4Credentials(
          draft.applicant_group,
          draft.has_experience,
          draft.experience_workplace,
          draft.experience_period,
          applicableFiles
        )
      );
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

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
      setAvatarUploadError("Không thể đọc tệp ảnh vừa chọn. Vui lòng thử ảnh khác.");
    };
    reader.readAsDataURL(file);
  }

  async function handleApplyCroppedAvatar(croppedDataUrl: string) {
    setRawAvatarForCrop(null);
    setAvatarUploadError("");
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadTutorCardAvatar(croppedDataUrl, accountId || "applicant");
      updateDraft("tutor_avatar_url", publicUrl);
    } catch (err) {
      setAvatarUploadError(
        err instanceof Error ? err.message : "Chưa tải được ảnh thẻ gia sư. Vui lòng thử lại."
      );
    } finally {
      setUploadingAvatar(false);
    }
  }

  function handleNext() {
    if (validateStep(step)) {
      setStep((s) => Math.min(5, s + 1));
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    }
  }

  async function executeSubmit(operationIdToUse: string) {
    if (submitting) return;
    for (let s = 1; s <= 4; s += 1) {
      if (!validateStep(s)) {
        setStep(s);
        return;
      }
    }

    setSubmitting(true);
    setSubmitError("");
    const sanitizedFiles: UploadedFileItem[] = applicableFiles.map(
      ({ localObjectUrl: _url, id: _id, ...rest }) => rest
    );
    if (accountId) {
      saveRecoveryRecord(accountId, "tutor_application", operationIdToUse, {
        draft,
        files: sanitizedFiles,
      });
    }

    try {
      const res = await submitTutorApplication({
        client_submission_id: operationIdToUse,
        declared_full_name: draft.declared_full_name.trim(),
        application_phone: draft.application_phone.trim(),
        application_email: draft.application_email.trim(),
        gender: draft.gender || null,
        tutor_avatar_url: draft.tutor_avatar_url.trim() || null,
        applicant_group: draft.applicant_group,
        institution: draft.institution.trim(),
        academic_details: draft.academic_details.trim(),
        proposed_subjects: draft.proposed_subjects,
        proposed_grade_levels: draft.proposed_grade_levels,
        teaching_formats: draft.teaching_formats,
        teaching_areas: draft.teaching_formats.includes("in_person") ? draft.teaching_areas : [],
        bio: draft.bio.trim(),
        teaching_methods: draft.teaching_methods.trim(),
        strengths: draft.strengths.trim(),
        has_experience: draft.has_experience,
        experience_workplace: draft.has_experience ? draft.experience_workplace.trim() : null,
        experience_period: draft.has_experience ? draft.experience_period.trim() : null,
        experience_summary: draft.has_experience ? draft.experience_summary.trim() || null : null,
        credentials: sanitizedFiles,
      });

      if (accountId) clearRecoveryRecord(accountId, "tutor_application");
      setUncertainState(null);
      setDirty(false);
      setSubmittedCode(res.application_code);
      setUploadOpId(createOperationId());
      setSubmitOpId(createOperationId());
    } catch (err: unknown) {
      const apiErr = err as { isUncertain?: boolean; message?: string; fieldErrors?: Record<string, string> };
      if (apiErr?.isUncertain) {
        setUncertainState({
          operationId: operationIdToUse,
          checking: false,
          confirmedAbsent: false,
        });
      } else {
        if (apiErr?.fieldErrors && Object.keys(apiErr.fieldErrors).length > 0) {
          setFieldErrors(apiErr.fieldErrors);
        }
        if (accountId) clearRecoveryRecord(accountId, "tutor_application");
        setSubmitError(apiErr?.message || "Chưa thể gửi hồ sơ. Vui lòng kiểm tra lại và thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckUncertainStatus() {
    if (!uncertainState) return;
    setUncertainState((prev) => (prev ? { ...prev, checking: true } : null));
    try {
      const result = await checkOperationStatus(uncertainState.operationId);
      if (result.state === "recorded") {
        if (accountId) clearRecoveryRecord(accountId, "tutor_application");
        setUncertainState(null);
        setDirty(false);
        setSubmittedCode(result.summary || "Đã ghi nhận");
      } else {
        setUncertainState((prev) =>
          prev
            ? {
                ...prev,
                checking: false,
                confirmedAbsent: true,
                message:
                  "Hệ thống xác nhận chưa ghi nhận hồ sơ này. Bạn có thể bấm Thử lại với cùng mã đối chiếu.",
              }
            : null
        );
      }
    } catch {
      setUncertainState((prev) =>
        prev
          ? {
              ...prev,
              checking: false,
              confirmedAbsent: false,
              message:
                "Chưa thể kiểm tra trạng thái lúc này. Hệ thống vẫn giữ nguyên bản nháp và chặn gửi trùng.",
            }
          : null
      );
    }
  }

  function handleSafeLeave(href: string) {
    if (dirty && !submittedCode) {
      setDiscardTargetHref(href);
      return;
    }
    router.push(href);
  }

  if (loadingInitial) {
    return (
      <div className="w-full space-y-4 py-8" role="status" aria-label="Đang tải hồ sơ">
        <TutorSkeleton className="h-10 w-64" />
        <TutorSkeleton className="h-6 w-full" />
        <TutorSkeleton className="h-64 w-full" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="w-full rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-4"
      >
        <h1 className="text-[24px] font-bold text-[var(--ink)]">Đăng ký làm gia sư</h1>
        <p className="text-[16px] text-[var(--error)]">{loadError}</p>
        <button type="button" onClick={() => void loadAccountState()} className="shared-button tutor-btn-press">
          Thử lại
        </button>
      </div>
    );
  }

  // Alternative flow 1a: initial application already pending
  if (existingStatus?.current_verification?.status === "pending" && !existingStatus.is_verified_tutor) {
    return (
      <section className="w-full tutor-view-fade rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">Đăng ký làm gia sư</h1>
          <StatusBadge tone="pending" label="Chờ xét duyệt" />
        </div>
        <p className="text-[16px] text-[var(--muted)]">
          Bạn đã gửi hồ sơ <strong>{existingStatus.current_verification.application_code}</strong> và hiện đang chờ quản trị viên xét duyệt. Hệ thống không tạo thêm hồ sơ trùng lặp.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/verification-status" className="shared-button tutor-btn-press">
            Xem trạng thái xác minh
          </Link>
          <Link href="/" className="shared-button secondary tutor-btn-press">
            Về trang chủ
          </Link>
        </div>
      </section>
    );
  }

  // Alternative flow 1b / 1e: already verified tutor
  if (existingStatus?.is_verified_tutor) {
    return (
      <section className="w-full tutor-view-fade rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[24px] sm:text-[32px] font-bold text-[var(--ink)]">Tài khoản đã xác minh</h1>
          <StatusBadge tone="approved" label="Đã xác minh" />
        </div>
        <p className="text-[16px] text-[var(--muted)]">
          {existingStatus.update_revision?.status === "pending"
            ? "Bạn hiện có một yêu cầu cập nhật đang chờ xét duyệt. Mọi chỉnh sửa chuyên môn và thay thế giấy tờ tiếp tục trên bản cập nhật này."
            : "Tài khoản của bạn đã được xác minh làm gia sư. Bạn có thể quản lý hồ sơ giảng dạy hoặc cập nhật giấy tờ tại trang Hồ sơ gia sư."}
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/tutor/profile" className="shared-button tutor-btn-press">
            Mở hồ sơ gia sư
          </Link>
          <Link href="/verification-status" className="shared-button secondary tutor-btn-press">
            Xem trạng thái xác minh
          </Link>
        </div>
      </section>
    );
  }

  // Submission success screen
  if (submittedCode) {
    return (
      <section className="w-full tutor-step-enter rounded-2xl border border-[var(--success-line)] bg-[var(--surface)] p-6 space-y-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="tutor-check-pop grid h-12 w-12 place-items-center rounded-full bg-[var(--success-bg)] text-[var(--success)]">
            <ShieldCheck size={24} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-[24px] font-bold text-[var(--ink)]">Đã gửi hồ sơ · Chờ xét duyệt</h1>
            <p className="text-[14px] text-[var(--muted)]">Mã hồ sơ: {submittedCode}</p>
          </div>
        </div>
        <p className="text-[16px] text-[var(--muted)]">
          Hồ sơ và giấy tờ xác minh của bạn đã được lưu an toàn. Quản trị viên sẽ kiểm tra và phản hồi kết quả tại trang Trạng thái xác minh.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/verification-status" className="shared-button tutor-btn-press">
            Xem trạng thái xác minh
          </Link>
          <Link href="/" className="shared-button secondary tutor-btn-press">
            Về trang chủ
          </Link>
        </div>
      </section>
    );
  }

  const progressRatio = step / STEPS.length;
  const hasInPerson = draft.teaching_formats.includes("in_person");

  return (
    <div className="w-full py-4 sm:py-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink)]">
            Đăng ký làm gia sư
          </h1>
          <p className="text-[14px] text-[var(--muted)] mt-0.5">
            Hoàn thành 5 bước thông tin và minh chứng để quản trị viên xét duyệt hồ sơ của bạn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPolicyOpen(true)}
          className="shared-button secondary tutor-btn-press"
        >
          <Info size={16} aria-hidden="true" />
          Quy định nộp hồ sơ
        </button>
      </div>

      {existingStatus?.current_verification?.status === "rejected" && (
        <div
          role="alert"
          className="tutor-item-enter rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[14px] font-bold text-[var(--error)]">
              Hồ sơ trước đó bị từ chối — vui lòng chỉnh sửa và gửi lại
            </span>
            <StatusBadge tone="rejected" label="Bị từ chối" />
          </div>
          {existingStatus.current_verification.rejection_feedback && (
            <p className="text-[14px] text-[var(--ink)]">
              Phản hồi: {existingStatus.current_verification.rejection_feedback}
            </p>
          )}
        </div>
      )}

      {/* Stepper & GPU-composited progress bar */}
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex items-center justify-between text-[14px]">
          <span className="font-bold text-[var(--accent)]">
            Bước {step}/5 · {STEPS[step - 1].label}
          </span>
          <span className="text-[var(--muted)]">{Math.round(progressRatio * 100)}%</span>
        </div>
        <div className="tutor-progress-track" aria-hidden="true">
          <div
            className="tutor-progress-fill"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>
        <ol className="grid grid-cols-5 gap-2 pt-1">
          {STEPS.map((item) => {
            const done = item.id < step;
            const current = item.id === step;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={current ? "step" : undefined}
                  disabled={item.id > step}
                  onClick={() => {
                    if (item.id < step) setStep(item.id);
                  }}
                  className={`flex flex-wrap w-full min-h-[44px] items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-sm font-bold transition-colors ${
                    current
                      ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--accent)]"
                      : done
                      ? "border-[var(--success-line)] bg-[var(--success-bg)] text-[var(--success)]"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] opacity-70"
                  }`}
                >
                  {done && <Check size={14} className="tutor-check-pop shrink-0" aria-hidden="true" />}
                  <span className="min-w-0 [overflow-wrap:anywhere]">{item.id}<span className="sr-only sm:not-sr-only">. {item.label}</span></span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {uncertainState && (
        <UncertainOutcomeBanner
          operationId={uncertainState.operationId}
          checking={uncertainState.checking}
          statusMessage={uncertainState.message}
          confirmedAbsent={uncertainState.confirmedAbsent}
          onCheckStatus={() => void handleCheckUncertainStatus()}
          onRetry={() => void executeSubmit(uncertainState.operationId)}
        />
      )}

      {submitError && (
        <div
          role="alert"
          className="tutor-item-enter rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 text-[14px] text-[var(--error)]"
        >
          {submitError}
        </div>
      )}

      {/* Main Step Card */}
      <div
        key={step}
        className="tutor-step-enter rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-5 shadow-sm"
      >
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">
              1. Thông tin cá nhân &amp; học vấn
            </h2>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-[14px]">
              <span className="text-[var(--muted)]">Tên hiển thị tài khoản (chỉ đọc): </span>
              <strong className="text-[var(--ink)]">{profile?.display_name || "Chưa đặt tên"}</strong>
              <p className="text-[14px] text-[var(--muted)] mt-1">
                Họ và tên theo CCCD bên dưới chỉ dùng để quản trị viên đối chiếu giấy tờ, không thay đổi tên tài khoản hay ảnh đại diện tài khoản của bạn.
              </p>
            </div>

            {/* Mandatory 3:4 Tutor Card Portrait Upload (R5) */}
            <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 space-y-3">
              <div className="flex flex-wrap items-start gap-4">
                <div className="w-[108px] aspect-[3/4] shrink-0 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--paper)] flex items-center justify-center">
                  {draft.tutor_avatar_url ? (
                    <img
                      src={draft.tutor_avatar_url}
                      alt="Ảnh thẻ đại diện gia sư 3×4"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="px-2 text-center text-[14px] font-medium text-[var(--muted)]">
                      Ảnh thẻ 3×4
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-[14px] font-bold text-[var(--ink)]">
                    Ảnh thẻ đại diện gia sư (tỉ lệ 3×4) <span className="text-[var(--error)]">*</span>
                  </p>
                  <p id="avatar-help" className="text-[14px] text-[var(--muted)]">
                    Khuyến khích tải ảnh thẻ hoặc ảnh chân dung rõ mặt tỉ lệ 3×4. Mọi ảnh tải lên đều được tự động mở khung cắt chuẩn 3×4 để hiển thị công khai trên hồ sơ gia sư (độc lập với ảnh tài khoản).
                  </p>
                  <input
                    ref={avatarInputRef}
                    id="tutor-card-avatar-input"
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={handleSelectAvatarFile}
                    aria-label="Ảnh thẻ đại diện gia sư 3×4"
                    hidden
                  />
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      id="tutor_avatar_url"
                      aria-busy={uploadingAvatar}
                      aria-describedby={avatarUploadError || fieldErrors.tutor_avatar_url ? "avatar-help avatar-error" : "avatar-help"}
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="shared-button secondary min-h-[44px] text-[14px]"
                    >
                      <Camera size={16} aria-hidden="true" />
                      {uploadingAvatar
                        ? "Đang tải ảnh thẻ…"
                        : draft.tutor_avatar_url
                          ? "Đổi ảnh thẻ 3×4"
                          : "Tải ảnh thẻ 3×4"}
                    </button>
                    {draft.tutor_avatar_url && (
                      <span className="text-[14px] font-semibold text-[var(--success)]">
                        Đã chuẩn hóa ảnh 3×4
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {(avatarUploadError || fieldErrors.tutor_avatar_url) && (
                <p id="avatar-error" role="alert" className="text-[14px] font-medium text-[var(--error)]">
                  {avatarUploadError || fieldErrors.tutor_avatar_url}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="declared_full_name" className="block text-[14px] font-bold text-[var(--ink)]">
                Họ và tên theo CCCD <span className="text-[var(--error)]">*</span>
              </label>
              <input
                id="declared_full_name"
                type="text"
                value={draft.declared_full_name}
                onChange={(e) => updateDraft("declared_full_name", e.target.value)}
                placeholder="Ví dụ: Nguyễn Trần Trọng Nhân"
                className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] px-3.5 text-[16px]"
              />
              {fieldErrors.declared_full_name && (
                <p role="alert" className="text-[14px] text-[var(--error)]">
                  {fieldErrors.declared_full_name}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="gender" className="block text-[14px] font-bold text-[var(--ink)]">
                  Giới tính (tùy chọn)
                </label>
                <select
                  id="gender"
                  value={draft.gender}
                  onChange={(e) => updateDraft("gender", e.target.value as GenderOption | "")}
                  className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[16px]"
                >
                  <option value="">Chưa cung cấp</option>
                  {(Object.keys(GENDER_LABELS) as GenderOption[]).map((g) => (
                    <option key={g} value={g}>
                      {GENDER_LABELS[g]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="application_phone" className="block text-[14px] font-bold text-[var(--ink)]">
                  Số điện thoại xét duyệt <span className="text-[var(--error)]">*</span>
                </label>
                <input
                  id="application_phone"
                  type="tel"
                  value={draft.application_phone}
                  onChange={(e) => updateDraft("application_phone", e.target.value)}
                  placeholder="0901234567"
                  className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] px-3.5 text-[16px]"
                />
                {fieldErrors.application_phone && (
                  <p role="alert" className="text-[14px] text-[var(--error)]">
                    {fieldErrors.application_phone}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="application_email" className="block text-[14px] font-bold text-[var(--ink)]">
                Email liên hệ xét duyệt <span className="text-[var(--error)]">*</span>
              </label>
              <input
                id="application_email"
                type="email"
                value={draft.application_email}
                onChange={(e) => updateDraft("application_email", e.target.value)}
                className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] px-3.5 text-[16px]"
              />
              {fieldErrors.application_email && (
                <p role="alert" className="text-[14px] text-[var(--error)]">
                  {fieldErrors.application_email}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <span className="block text-[14px] font-bold text-[var(--ink)]">
                Nhóm ứng viên <span className="text-[var(--error)]">*</span>
              </span>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["student", "professional"] as ApplicantGroup[]).map((grp) => {
                  const active = draft.applicant_group === grp;
                  return (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => updateDraft("applicant_group", grp)}
                      className={`min-h-[48px] rounded-xl border p-3.5 text-left text-[14px] font-bold transition-colors ${
                        active
                          ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--accent)]"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--paper)]"
                      }`}
                    >
                      {APPLICANT_GROUP_LABELS[grp]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="institution" className="block text-[14px] font-bold text-[var(--ink)]">
                {draft.applicant_group === "student"
                  ? "Trường đang theo học"
                  : "Đơn vị công tác / tổ chức"}{" "}
                <span className="text-[var(--error)]">*</span>
              </label>
              <input
                id="institution"
                type="text"
                value={draft.institution}
                onChange={(e) => updateDraft("institution", e.target.value)}
                placeholder={
                  draft.applicant_group === "student"
                    ? "Ví dụ: Trường ĐH Khoa học Tự nhiên - ĐHQG TP.HCM"
                    : "Ví dụ: Trường THPT Chuyên Lê Hồng Phong"
                }
                className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] px-3.5 text-[16px]"
              />
              {fieldErrors.institution && (
                <p role="alert" className="text-[14px] text-[var(--error)]">
                  {fieldErrors.institution}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="academic_details" className="block text-[14px] font-bold text-[var(--ink)]">
                {draft.applicant_group === "student"
                  ? "Thông tin học tập liên quan"
                  : "Thông tin chuyên môn liên quan"}{" "}
                <span className="text-[var(--error)]">*</span>
              </label>
              <textarea
                id="academic_details"
                rows={3}
                value={draft.academic_details}
                onChange={(e) => updateDraft("academic_details", e.target.value)}
                placeholder="Ngành học, thành tích, chứng chỉ hoặc chuyên môn chính"
                className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
              />
              {fieldErrors.academic_details && (
                <p role="alert" className="text-[14px] text-[var(--error)]">
                  {fieldErrors.academic_details}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">2. Thông tin giảng dạy</h2>

            <div className="space-y-2">
              <span className="block text-[14px] font-bold text-[var(--ink)]">
                Môn nhận dạy <span className="text-[var(--error)]">*</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {COMMON_SUBJECT_OPTIONS.map((subj) => {
                  const selected = draft.proposed_subjects.includes(subj);
                  return (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? draft.proposed_subjects.filter((s) => s !== subj)
                          : [...draft.proposed_subjects, subj];
                        updateDraft("proposed_subjects", next);
                      }}
                      className={`min-h-[44px] rounded-full border px-3.5 py-1.5 text-[14px] font-bold transition-colors ${
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--soft)]"
                      }`}
                    >
                      {subj}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={draft.custom_subject}
                  onChange={(e) => updateDraft("custom_subject", e.target.value)}
                  placeholder="Thêm môn khác (ví dụ: Lập trình Python)"
                  className="flex-1 min-h-[44px] rounded-[10px] border border-[var(--line)] px-3 text-[16px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = draft.custom_subject.trim();
                    if (!trimmed) return;
                    if (!draft.proposed_subjects.includes(trimmed)) {
                      updateDraft("proposed_subjects", [...draft.proposed_subjects, trimmed]);
                    }
                    updateDraft("custom_subject", "");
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

            <div className="space-y-2">
              <span className="block text-[14px] font-bold text-[var(--ink)]">
                Khối / cấp học nhận dạy <span className="text-[var(--error)]">*</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {GRADE_LEVEL_OPTIONS.map((opt) => {
                  const selected = draft.proposed_grade_levels.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? draft.proposed_grade_levels.filter((g) => g !== opt.value)
                          : [...draft.proposed_grade_levels, opt.value];
                        updateDraft("proposed_grade_levels", next);
                      }}
                      className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-[14px] font-bold transition-colors ${
                        selected
                          ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--accent)]"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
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

            <div className="space-y-2">
              <span className="block text-[14px] font-bold text-[var(--ink)]">
                Hình thức dạy <span className="text-[var(--error)]">*</span>
              </span>
              <div className="grid gap-3 sm:grid-cols-2">
                {(["online", "in_person"] as TeachingFormat[]).map((fmt) => {
                  const selected = draft.teaching_formats.includes(fmt);
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => toggleFormat(fmt)}
                      className={`min-h-[44px] rounded-xl border px-4 py-2.5 text-left text-[14px] font-bold transition-colors ${
                        selected
                          ? "border-[var(--accent)] bg-[var(--soft)] text-[var(--accent)]"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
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

            <div
              className={`space-y-2 rounded-2xl border border-[var(--line)] p-4 transition-opacity ${
                hasInPerson ? "bg-[var(--surface)]" : "bg-[var(--paper)] opacity-70"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-[var(--ink)]">
                  Khu vực dạy trực tiếp {hasInPerson && <span className="text-[var(--error)]">*</span>}
                </span>
                {!hasInPerson && (
                  <span className="text-sm font-bold text-[var(--muted)]">
                    Không áp dụng khi chỉ dạy trực tuyến
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {COMMON_TEACHING_AREAS.map((area) => {
                  const selected = hasInPerson
                    ? draft.teaching_areas.includes(area)
                    : draft.draft_teaching_areas.includes(area);
                  return (
                    <button
                      key={area}
                      type="button"
                      disabled={!hasInPerson}
                      onClick={() => {
                        const next = draft.teaching_areas.includes(area)
                          ? draft.teaching_areas.filter((a) => a !== area)
                          : [...draft.teaching_areas, area];
                        updateDraft("teaching_areas", next);
                      }}
                      className={`min-h-[44px] rounded-full border px-3 py-1.5 text-[14px] transition-colors ${
                        selected
                          ? "border-[var(--accent)] bg-[var(--soft)] font-bold text-[var(--accent)]"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"
                      }`}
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
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">
              3. Giới thiệu, phương pháp &amp; điểm mạnh
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="bio" className="block text-[14px] font-bold text-[var(--ink)]">
                Giới thiệu bản thân <span className="text-[var(--error)]">*</span>
              </label>
              <textarea
                id="bio"
                rows={4}
                value={draft.bio}
                onChange={(e) => updateDraft("bio", e.target.value)}
                placeholder="Giới thiệu ngắn gọn về nền tảng học tập, chuyên môn và đối tượng học viên phù hợp"
                className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
              />
              {fieldErrors.bio && (
                <p role="alert" className="text-[14px] text-[var(--error)]">
                  {fieldErrors.bio}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="teaching_methods" className="block text-[14px] font-bold text-[var(--ink)]">
                Phương pháp giảng dạy <span className="text-[var(--error)]">*</span>
              </label>
              <textarea
                id="teaching_methods"
                rows={4}
                value={draft.teaching_methods}
                onChange={(e) => updateDraft("teaching_methods", e.target.value)}
                placeholder="Cách bạn hệ thống kiến thức, theo dõi tiến độ và luyện tập cùng học viên"
                className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
              />
              {fieldErrors.teaching_methods && (
                <p role="alert" className="text-[14px] text-[var(--error)]">
                  {fieldErrors.teaching_methods}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="strengths" className="block text-[14px] font-bold text-[var(--ink)]">
                Điểm mạnh nổi bật (tùy chọn)
              </label>
              <textarea
                id="strengths"
                rows={3}
                value={draft.strengths}
                onChange={(e) => updateDraft("strengths", e.target.value)}
                placeholder="Ví dụ: Kiên nhẫn với học sinh mất gốc, tài liệu ôn thi bám sát đề"
                className="w-full rounded-[10px] border border-[var(--line)] p-3 text-[16px]"
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[20px] font-bold text-[var(--ink)]">
                4. Minh chứng xác minh ({APPLICANT_GROUP_LABELS[draft.applicant_group]})
              </h2>
              <button
                type="button"
                onClick={() => setPolicyOpen(true)}
                className="text-[14px] font-bold text-[var(--accent)] underline"
              >
                Xem quy định giấy tờ
              </button>
            </div>

            <CredentialUploader
              category="cccd_front"
              required
              files={filesByCategory.cccd_front || []}
              uploadOperationId={uploadOpId}
              error={fieldErrors.cccd_front}
              onAddFile={(item) => {
                setDirty(true);
                setFilesByCategory((prev) => ({
                  ...prev,
                  cccd_front: [...(prev.cccd_front || []), item],
                }));
              }}
              onRemoveFile={(idx) => {
                setDirty(true);
                setFilesByCategory((prev) => ({
                  ...prev,
                  cccd_front: (prev.cccd_front || []).filter((_, i) => i !== idx),
                }));
              }}
              onPreview={setPreviewTarget}
            />

            <CredentialUploader
              category="cccd_back"
              required
              files={filesByCategory.cccd_back || []}
              uploadOperationId={uploadOpId}
              error={fieldErrors.cccd_back}
              onAddFile={(item) => {
                setDirty(true);
                setFilesByCategory((prev) => ({
                  ...prev,
                  cccd_back: [...(prev.cccd_back || []), item],
                }));
              }}
              onRemoveFile={(idx) => {
                setDirty(true);
                setFilesByCategory((prev) => ({
                  ...prev,
                  cccd_back: (prev.cccd_back || []).filter((_, i) => i !== idx),
                }));
              }}
              onPreview={setPreviewTarget}
            />

            {draft.applicant_group === "student" ? (
              <>
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3">
                  <p className="text-[14px] font-bold text-[var(--ink)]">
                    Nhóm giấy tờ 1: Thẻ học sinh/sinh viên hoặc Giấy xác nhận đang theo học{" "}
                    <span className="text-[var(--error)]">*</span>
                  </p>
                  {fieldErrors.student_identity && (
                    <p role="alert" className="text-[14px] text-[var(--error)]">
                      {fieldErrors.student_identity}
                    </p>
                  )}
                  <CredentialUploader
                    category="student_card"
                    files={filesByCategory.student_card || []}
                    uploadOperationId={uploadOpId}
                    onAddFile={(item) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        student_card: [...(prev.student_card || []), item],
                      }));
                    }}
                    onRemoveFile={(idx) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        student_card: (prev.student_card || []).filter((_, i) => i !== idx),
                      }));
                    }}
                    onPreview={setPreviewTarget}
                  />
                  <CredentialUploader
                    category="enrollment_cert"
                    files={filesByCategory.enrollment_cert || []}
                    uploadOperationId={uploadOpId}
                    onAddFile={(item) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        enrollment_cert: [...(prev.enrollment_cert || []), item],
                      }));
                    }}
                    onRemoveFile={(idx) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        enrollment_cert: (prev.enrollment_cert || []).filter((_, i) => i !== idx),
                      }));
                    }}
                    onPreview={setPreviewTarget}
                  />
                </div>

                <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3">
                  <p className="text-[14px] font-bold text-[var(--ink)]">
                    Nhóm giấy tờ 2: Bảng điểm hoặc Tài liệu học tập liên quan{" "}
                    <span className="text-[var(--error)]">*</span>
                  </p>
                  {fieldErrors.academic_proof && (
                    <p role="alert" className="text-[14px] text-[var(--error)]">
                      {fieldErrors.academic_proof}
                    </p>
                  )}
                  <CredentialUploader
                    category="transcript"
                    files={filesByCategory.transcript || []}
                    uploadOperationId={uploadOpId}
                    onAddFile={(item) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        transcript: [...(prev.transcript || []), item],
                      }));
                    }}
                    onRemoveFile={(idx) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        transcript: (prev.transcript || []).filter((_, i) => i !== idx),
                      }));
                    }}
                    onPreview={setPreviewTarget}
                  />
                  <CredentialUploader
                    category="academic_material"
                    files={filesByCategory.academic_material || []}
                    uploadOperationId={uploadOpId}
                    onAddFile={(item) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        academic_material: [...(prev.academic_material || []), item],
                      }));
                    }}
                    onRemoveFile={(idx) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        academic_material: (prev.academic_material || []).filter((_, i) => i !== idx),
                      }));
                    }}
                    onPreview={setPreviewTarget}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3">
                  <p className="text-[14px] font-bold text-[var(--ink)]">
                    Bằng cấp, chứng chỉ hoặc Giấy xác nhận công tác{" "}
                    <span className="text-[var(--error)]">*</span>
                  </p>
                  {fieldErrors.professional_proof && (
                    <p role="alert" className="text-[14px] text-[var(--error)]">
                      {fieldErrors.professional_proof}
                    </p>
                  )}
                  <CredentialUploader
                    category="degree_cert"
                    files={filesByCategory.degree_cert || []}
                    uploadOperationId={uploadOpId}
                    onAddFile={(item) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        degree_cert: [...(prev.degree_cert || []), item],
                      }));
                    }}
                    onRemoveFile={(idx) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        degree_cert: (prev.degree_cert || []).filter((_, i) => i !== idx),
                      }));
                    }}
                    onPreview={setPreviewTarget}
                  />
                  <CredentialUploader
                    category="employment_proof"
                    files={filesByCategory.employment_proof || []}
                    uploadOperationId={uploadOpId}
                    onAddFile={(item) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        employment_proof: [...(prev.employment_proof || []), item],
                      }));
                    }}
                    onRemoveFile={(idx) => {
                      setDirty(true);
                      setFilesByCategory((prev) => ({
                        ...prev,
                        employment_proof: (prev.employment_proof || []).filter((_, i) => i !== idx),
                      }));
                    }}
                    onPreview={setPreviewTarget}
                  />
                </div>

                <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-3">
                  <label className="flex min-h-[44px] items-center gap-3 text-[14px] font-bold text-[var(--ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.has_experience}
                      onChange={(e) => updateDraft("has_experience", e.target.checked)}
                      className="h-5 w-5 rounded border-[var(--line)] accent-[var(--accent)]"
                    />
                    Tôi có kinh nghiệm giảng dạy muốn kê khai (tùy chọn)
                  </label>

                  {draft.has_experience && (
                    <div className="tutor-item-enter space-y-3 pt-2">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <label htmlFor="exp_workplace" className="block text-[14px] font-bold">
                            Nơi giảng dạy <span className="text-[var(--error)]">*</span>
                          </label>
                          <input
                            id="exp_workplace"
                            type="text"
                            value={draft.experience_workplace}
                            onChange={(e) => updateDraft("experience_workplace", e.target.value)}
                            placeholder="Ví dụ: Trung tâm Bồi dưỡng ABC"
                            className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[16px]"
                          />
                          {fieldErrors.experience_workplace && (
                            <p role="alert" className="text-[14px] text-[var(--error)]">
                              {fieldErrors.experience_workplace}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1">
                          <label htmlFor="exp_period" className="block text-[14px] font-bold">
                            Thời gian giảng dạy <span className="text-[var(--error)]">*</span>
                          </label>
                          <input
                            id="exp_period"
                            type="text"
                            value={draft.experience_period}
                            onChange={(e) => updateDraft("experience_period", e.target.value)}
                            placeholder="Ví dụ: 09/2023 – Hiện tại"
                            className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[16px]"
                          />
                          {fieldErrors.experience_period && (
                            <p role="alert" className="text-[14px] text-[var(--error)]">
                              {fieldErrors.experience_period}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="exp_summary" className="block text-[14px] font-bold">
                          Mô tả thêm (tùy chọn)
                        </label>
                        <textarea
                          id="exp_summary"
                          rows={2}
                          value={draft.experience_summary}
                          onChange={(e) => updateDraft("experience_summary", e.target.value)}
                          className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-[16px]"
                        />
                      </div>
                      <CredentialUploader
                        category="experience_proof"
                        required
                        files={filesByCategory.experience_proof || []}
                        uploadOperationId={uploadOpId}
                        error={fieldErrors.experience_proof}
                        onAddFile={(item) => {
                          setDirty(true);
                          setFilesByCategory((prev) => ({
                            ...prev,
                            experience_proof: [...(prev.experience_proof || []), item],
                          }));
                        }}
                        onRemoveFile={(idx) => {
                          setDirty(true);
                          setFilesByCategory((prev) => ({
                            ...prev,
                            experience_proof: (prev.experience_proof || []).filter((_, i) => i !== idx),
                          }));
                        }}
                        onPreview={setPreviewTarget}
                      />
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="space-y-5">
            <h2 className="text-[20px] font-bold text-[var(--ink)]">5. Kiểm tra &amp; gửi hồ sơ</h2>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 flex flex-col sm:flex-row gap-4 text-[14px]">
              {draft.tutor_avatar_url && (
                <div className="w-[96px] aspect-[3/4] shrink-0 overflow-hidden rounded-xl border border-[var(--line)] bg-white">
                  <img
                    src={draft.tutor_avatar_url}
                    alt="Ảnh thẻ gia sư 3×4"
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="space-y-2 min-w-0 flex-1">
                <p><strong>Họ tên theo CCCD:</strong> {draft.declared_full_name}</p>
                <p><strong>Giới tính:</strong> {formatGenderLabel(draft.gender || null)}</p>
                <p><strong>Số điện thoại / Email:</strong> {draft.application_phone} · {draft.application_email}</p>
                <p><strong>Nhóm ứng viên:</strong> {APPLICANT_GROUP_LABELS[draft.applicant_group]}</p>
                <p><strong>Đơn vị:</strong> {draft.institution}</p>
                <p><strong>Học vấn / Chuyên môn:</strong> {draft.academic_details}</p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2 text-[14px]">
              <p><strong>Môn dạy:</strong> {draft.proposed_subjects.join(", ")}</p>
              <p>
                <strong>Khối lớp:</strong>{" "}
                {draft.proposed_grade_levels.map((g) => GRADE_LEVEL_LABELS[g]).join(", ")}
              </p>
              <p>
                <strong>Hình thức dạy:</strong>{" "}
                {draft.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
              </p>
              <p>
                <strong>Khu vực dạy:</strong>{" "}
                {hasInPerson ? draft.teaching_areas.join(", ") : "Không áp dụng (chỉ dạy trực tuyến)"}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2 text-[14px]">
              <p><strong>Giới thiệu bản thân:</strong> {draft.bio}</p>
              <p><strong>Phương pháp giảng dạy:</strong> {draft.teaching_methods}</p>
              {draft.strengths && <p><strong>Điểm mạnh:</strong> {draft.strengths}</p>}
            </div>

            {draft.has_experience && (
              <div className="rounded-xl border border-[var(--line)] bg-[var(--paper)] p-4 space-y-2 text-[14px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold">Kinh nghiệm giảng dạy đã kê khai</p>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="text-[14px] font-bold text-[var(--accent)] underline"
                  >
                    Quay lại sửa minh chứng
                  </button>
                </div>
                <p><strong>Nơi giảng dạy:</strong> {draft.experience_workplace}</p>
                <p><strong>Thời gian giảng dạy:</strong> {draft.experience_period}</p>
                {draft.experience_summary && <p>{draft.experience_summary}</p>}
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-[var(--ink)]">Tài liệu minh chứng đính kèm</h3>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="text-[14px] font-bold text-[var(--accent)] underline"
                >
                  Chỉnh sửa tệp
                </button>
              </div>
              {applicableCategories.map((cat) => {
                const items = filesByCategory[cat] || [];
                if (items.length === 0) return null;
                return (
                  <div
                    key={cat}
                    className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3.5 space-y-2"
                  >
                    <p className="text-[14px] font-bold text-[var(--ink)]">
                      {CREDENTIAL_CATEGORY_LABELS[cat]}
                    </p>
                    <ul className="space-y-1.5">
                      {items.map((item, idx) => (
                        <li
                          key={`${item.storage_path}-${idx}`}
                          className="flex items-center justify-between gap-2 text-[14px]"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <FileCheck2 size={16} className="text-[var(--success)] shrink-0" aria-hidden="true" />
                            <span className="truncate">{item.file_name}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewTarget({
                                id: item.id,
                                file_name: item.file_name,
                                mime_type: item.mime_type,
                                localObjectUrl: item.localObjectUrl,
                              })
                            }
                            className="shared-button ghost px-2.5 text-[14px]"
                          >
                            Xem trước
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
          <div className="flex gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="shared-button secondary tutor-btn-press"
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Quay lại
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleSafeLeave("/")}
                className="shared-button ghost tutor-btn-press"
              >
                Hủy
              </button>
            )}
          </div>

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="shared-button tutor-btn-press"
            >
              Tiếp tục
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting || Boolean(uncertainState && !uncertainState.confirmedAbsent)}
              onClick={() => void executeSubmit(submitOpId)}
              className="shared-button tutor-btn-press min-w-[180px]"
            >
              {submitting ? "Đang gửi…" : "Gửi hồ sơ xét duyệt"}
            </button>
          )}
        </div>
      </div>

      {rawAvatarForCrop && (
        <AvatarCropModal
          aspectRatio="3:4"
          imageSrc={rawAvatarForCrop}
          onClose={() => setRawAvatarForCrop(null)}
          onApply={(cropped) => void handleApplyCroppedAvatar(cropped)}
        />
      )}
      <CredentialPreviewDialog target={previewTarget} onClose={() => setPreviewTarget(null)} />
      <TutorPolicyDialog open={policyOpen} onClose={() => setPolicyOpen(false)} />
      <UnsavedChangesDialog
        open={Boolean(discardTargetHref)}
        onContinueEditing={() => setDiscardTargetHref(null)}
        onDiscard={() => {
          const target = discardTargetHref || "/";
          setDiscardTargetHref(null);
          setDirty(false);
          router.push(target);
        }}
      />
    </div>
  );
}
