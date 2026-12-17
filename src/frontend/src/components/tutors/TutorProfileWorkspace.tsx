"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  checkOperationStatus,
  createCredentialSignedUrl,
  deactivateCredential,
  getMyTutorProfile,
  getVerificationStatus,
  saveMyTutorProfile,
  uploadCredentialFile,
} from "@/lib/tutors/api";
import {
  clearRecoveryRecord,
  createOperationId,
  loadRecoveryRecord,
  saveRecoveryRecord,
} from "@/lib/tutors/recovery";
import {
  ACCEPTED_CREDENTIAL_MIME_TYPES,
  APPLICANT_GROUP_LABELS,
  COMMON_SUBJECT_OPTIONS,
  COMMON_TEACHING_AREAS,
  COMMON_TUTOR_INSTITUTIONS,
  CREDENTIAL_CATEGORY_LABELS,
  GENDER_LABELS,
  GRADE_LEVEL_LABELS,
  GRADE_LEVEL_OPTIONS,
  MAX_CREDENTIAL_FILE_BYTES,
  TEACHING_FORMAT_LABELS,
  formatDateTimeVn,
  formatFileSizeBytes,
  formatGenderLabel,
  resolveProfileExperienceItems,
  type ApplicantGroup,
  type CredentialCategory,
  type CredentialMetadata,
  type ExperienceItem,
  type GenderOption,
  type GradeLevel,
  type MyTutorProfileResponse,
  type TeachingFormat,
  type VerificationStatusResponse,
} from "@/lib/tutors/types";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  IdCard,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { AvatarCropModal } from "@/components/ui/AvatarCropModal";
import { Dialog } from "@/components/ui/Dialog";
import { uploadTutorCardAvatar, validateTutorAvatarFile } from "@/lib/tutors/avatarUpload";
import { CredentialPreviewDialog, type PreviewTarget } from "./CredentialPreviewDialog";
import type { UploadedFileItem } from "./CredentialUploader";
import { StatusBadge, TutorSkeleton } from "./StatusBadge";
import { UncertainOutcomeBanner } from "./UncertainOutcomeBanner";
import { UnsavedChangesDialog } from "./UnsavedChangesDialog";
import "./tutor-motion.css";

interface DraftExperienceItem extends ExperienceItem {
  id: string;
}

interface ProfileEditorState {
  // Immediate Step 1 fields (applied directly on Save without Admin review)
  is_public: boolean;
  teaching_formats: TeachingFormat[];
  teaching_areas: string[];
  draft_teaching_areas: string[];
  gender: GenderOption | "";
  subjects: string[];
  custom_subject: string;
  grade_levels: GradeLevel[];
  bio: string;
  teaching_methods: string;
  strengths: string;
  has_experience: boolean;
  experience_items: DraftExperienceItem[];
  // Admin-reviewed Step 2 fields (portrait 3x4, CCCD name, group, institution, academic details)
  tutor_avatar_url: string;
  proposed_declared_full_name: string;
  proposed_applicant_group: ApplicantGroup;
  proposed_institution: string;
  proposed_academic_details: string;
}

type SignedThumbEntry =
  | { status: "loading" }
  | { status: "loaded"; url: string; fetchedAt: number; retried?: boolean }
  | { status: "error"; retriedAt?: number };

const SIGNED_THUMB_FRESH_MS = 95_000;
const SIGNED_THUMB_ERROR_COOLDOWN_MS = 5_000;

interface RecoverableProfileDraft extends Partial<ProfileEditorState> {
  staged_credentials?: UploadedFileItem[];
}

const STUDENT_UPLOAD_CATEGORIES: CredentialCategory[] = [
  "cccd_front",
  "cccd_back",
  "student_card",
  "enrollment_cert",
  "transcript",
  "academic_material",
  "experience_proof",
  "teaching_proof",
  "new_subject_proof",
];

const PROFESSIONAL_UPLOAD_CATEGORIES: CredentialCategory[] = [
  "cccd_front",
  "cccd_back",
  "degree_cert",
  "employment_proof",
  "experience_proof",
  "teaching_proof",
  "new_subject_proof",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "GS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getFormatShortLabel(mimeType: string, fileName: string): string {
  if (mimeType === "application/pdf" || fileName.toLowerCase().endsWith(".pdf")) return "PDF";
  if (mimeType === "image/png" || fileName.toLowerCase().endsWith(".png")) return "PNG";
  return "JPG";
}

function formatExperienceSummaryText(hasExp: boolean, items: ExperienceItem[]): string {
  const valid = hasExp
    ? items.filter((it) => it.workplace.trim() || it.period.trim() || (it.summary || "").trim())
    : [];
  if (valid.length === 0) return "Chưa kê khai kinh nghiệm giảng dạy";
  return valid
    .map((it, idx) => {
      const wp = it.workplace.trim() || "Chưa rõ nơi giảng dạy";
      const per = it.period.trim();
      const sum = (it.summary || "").trim();
      return `${idx + 1}. ${wp}${per ? ` (${per})` : ""}${sum ? ` — ${sum}` : ""}`;
    })
    .join("\n");
}

function normalizeRecoveredDraft(raw: Partial<ProfileEditorState>): ProfileEditorState {
  const legacyItems = Array.isArray(raw.experience_items) && raw.experience_items.length > 0
    ? raw.experience_items.map((it, idx) => ({
        id: it.id || `exp-rec-${idx}`,
        workplace: String(it.workplace || ""),
        period: String(it.period || ""),
        summary: String(it.summary || ""),
      }))
    : [{ id: "exp-rec-0", workplace: "", period: "", summary: "" }];

  return {
    is_public: Boolean(raw.is_public ?? true),
    teaching_formats: Array.isArray(raw.teaching_formats) ? raw.teaching_formats : ["online"],
    teaching_areas: Array.isArray(raw.teaching_areas) ? raw.teaching_areas : [],
    draft_teaching_areas: Array.isArray(raw.draft_teaching_areas) ? raw.draft_teaching_areas : [],
    gender: (raw.gender ?? "") as GenderOption | "",
    subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
    custom_subject: String(raw.custom_subject || ""),
    grade_levels: Array.isArray(raw.grade_levels) ? raw.grade_levels : [],
    bio: String(raw.bio || ""),
    teaching_methods: String(raw.teaching_methods || ""),
    strengths: String(raw.strengths || ""),
    has_experience: Boolean(raw.has_experience),
    experience_items: legacyItems,
    tutor_avatar_url: String(raw.tutor_avatar_url || ""),
    proposed_declared_full_name: String(raw.proposed_declared_full_name || ""),
    proposed_applicant_group: (raw.proposed_applicant_group || "student") as ApplicantGroup,
    proposed_institution: String(raw.proposed_institution || ""),
    proposed_academic_details: String(raw.proposed_academic_details || ""),
  };
}

function FieldRuleNote({
  changed,
  tier,
  mode = "edit",
}: {
  changed: boolean;
  tier: "immediate" | "reviewed";
  mode?: "edit" | "review";
}) {
  if (!changed) {
    return (
      <span className="text-[14px] font-medium text-[var(--muted)]">
        {tier === "immediate" ? "Cập nhật ngay" : "Cần Admin duyệt"}
      </span>
    );
  }
  if (tier === "immediate") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--success-line)] bg-[var(--success-bg)] px-3 py-0.5 text-[14px] font-bold text-[var(--success)]">
        <Check size={14} strokeWidth={2} aria-hidden="true" />
        Cập nhật ngay
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--warning-line)] bg-[var(--warning-bg)] px-3 py-0.5 text-[14px] font-bold text-[var(--warning)]">
      <span aria-hidden="true" className="tutor-pending-dot" />
      {mode === "review" ? "Gửi Admin duyệt" : "Đã sửa · Chờ Admin duyệt"}
    </span>
  );
}

function VisibilityMarker({ priv }: { priv: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[14px] font-bold ${
        priv
          ? "border-[var(--line)] bg-[var(--soft)] text-[var(--muted)]"
          : "border-[var(--info-line)] bg-[var(--info-bg)] text-[var(--info)]"
      }`}
    >
      {priv ? (
        <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Globe size={14} strokeWidth={1.75} aria-hidden="true" />
      )}
      <span>{priv ? "Riêng tư · Không công khai" : "Công khai"}</span>
    </span>
  );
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
  const [uploadCategory, setUploadCategory] = useState<CredentialCategory>("transcript");
  const [uploadingCred, setUploadingCred] = useState(false);
  const [credUploadError, setCredUploadError] = useState("");
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  const [uploadOpId, setUploadOpId] = useState<string>(() => createOperationId());
  const [saveOpId, setSaveOpId] = useState<string>(() => createOperationId());

  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uncertainState, setUncertainState] = useState<{
    operationId: string;
    checking: boolean;
    confirmedAbsent: boolean;
    message?: string;
  } | null>(null);

  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [confirmDeactivateCred, setConfirmDeactivateCred] = useState<CredentialMetadata | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);
  const [rawAvatarForCrop, setRawAvatarForCrop] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState("");
  const [viewAvatarFailed, setViewAvatarFailed] = useState(false);
  const [editAvatarFailed, setEditAvatarFailed] = useState(false);
  const [signedThumbUrls, setSignedThumbUrls] = useState<Record<string, SignedThumbEntry>>({});

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const newCredInputRef = useRef<HTMLInputElement | null>(null);
  const pendingExpFocusIdxRef = useRef<number | null>(null);
  const expInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const signedThumbCacheRef = useRef<Record<string, SignedThumbEntry>>({});
  const inFlightThumbsRef = useRef<Set<string>>(new Set());
  const createdObjectUrlsRef = useRef<Set<string>>(new Set());
  const isMountedRef = useRef(true);
  const accountIdRef = useRef(accountId);
  const previousAccountIdRef = useRef(accountId);
  const loadSeqRef = useRef(0);

  function revokeSingleObjectUrl(url: string | null | undefined) {
    if (!url || !createdObjectUrlsRef.current.has(url)) return;
    URL.revokeObjectURL(url);
    createdObjectUrlsRef.current.delete(url);
  }

  function revokeAllObjectUrls() {
    createdObjectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    createdObjectUrlsRef.current.clear();
  }

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      revokeAllObjectUrls();
    };
  }, []);

  useEffect(() => {
    const prevAccount = previousAccountIdRef.current;
    previousAccountIdRef.current = accountId;
    accountIdRef.current = accountId;
    if (prevAccount !== accountId) {
      loadSeqRef.current += 1;
      revokeAllObjectUrls();
      inFlightThumbsRef.current.clear();
      signedThumbCacheRef.current = {};
      setSignedThumbUrls({});
      setSaving(false);
      setUploadingAvatar(false);
      setUploadingCred(false);
      setDeactivatingId(null);
      setError("");
      setData(null);
      setSuspendedInfo(null);
      setEditing(false);
      setEditStep(1);
      setEditor(null);
      setDirty(false);
      setNewFiles([]);
      setPreviewTarget(null);
      setConfirmDeactivateCred(null);
      setDiscardConfirmOpen(false);
      setRawAvatarForCrop(null);
      setFieldErrors({});
      setSaveBanner(null);
      setUncertainState(null);
      setCredUploadError("");
      setAvatarUploadError("");
      setViewAvatarFailed(false);
      setEditAvatarFailed(false);
      setSaveOpId(createOperationId());
      setUploadOpId(createOperationId());
    }
  }, [accountId]);

  const load = async (opts?: { silent?: boolean }) => {
    const seq = ++loadSeqRef.current;
    const reqAccount = accountId;
    if (!isTutor) {
      if (!reqAccount) {
        if (!isMountedRef.current || seq !== loadSeqRef.current) return;
        setLoading(false);
        return;
      }
      if (!opts?.silent) setLoading(true);
      try {
        const vs = await getVerificationStatus();
        if (!isMountedRef.current || seq !== loadSeqRef.current || accountIdRef.current !== reqAccount) return;
        setSuspendedInfo(vs);
        if (vs.is_verified_tutor) {
          void refreshProfile();
        }
      } catch {
        if (!isMountedRef.current || seq !== loadSeqRef.current || accountIdRef.current !== reqAccount) return;
        setSuspendedInfo(null);
      } finally {
        if (!isMountedRef.current || seq !== loadSeqRef.current) return;
        if (!opts?.silent) setLoading(false);
      }
      return;
    }
    if (!opts?.silent) setLoading(true);
    setError("");
    try {
      const res = await getMyTutorProfile();
      if (!isMountedRef.current || seq !== loadSeqRef.current || accountIdRef.current !== reqAccount) return;
      setData(res);
    } catch (err) {
      if (!isMountedRef.current || seq !== loadSeqRef.current || accountIdRef.current !== reqAccount) return;
      setError(err instanceof Error ? err.message : "Chưa tải được hồ sơ gia sư.");
    } finally {
      if (!isMountedRef.current || seq !== loadSeqRef.current) return;
      if (!opts?.silent) setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTutor, accountId]);

  useEffect(() => {
    if (!accountId) return;
    const recovered = loadRecoveryRecord<RecoverableProfileDraft>(accountId, "tutor_profile_save");
    if (recovered) {
      setSaveOpId(recovered.operationId);
      setEditor(normalizeRecoveredDraft(recovered.draft));
      if (Array.isArray(recovered.draft.staged_credentials)) {
        const restored = recovered.draft.staged_credentials.filter(
          (item): item is UploadedFileItem =>
            Boolean(item && typeof item === "object" && item.storage_path && item.file_name)
        );
        setNewFiles(restored);
      }
      setEditing(true);
      setDirty(true);
      setUncertainState({
        operationId: recovered.operationId,
        checking: false,
        confirmedAbsent: false,
      });
    }
  }, [accountId]);

  useEffect(() => {
    if (editing && mode !== "tutor") {
      revokeAllObjectUrls();
      setNewFiles([]);
      setEditing(false);
      setDiscardConfirmOpen(false);
      setConfirmDeactivateCred(null);
      setRawAvatarForCrop(null);
    }
  }, [editing, mode]);

  useEffect(() => {
    if (!editing || !dirty || saving) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [editing, dirty, saving]);

  useEffect(() => {
    setViewAvatarFailed(false);
  }, [data?.profile.tutor_avatar_url, data?.avatar_url]);

  useEffect(() => {
    setEditAvatarFailed(false);
  }, [editor?.tutor_avatar_url, data?.avatar_url]);

  // Focus newly added experience workplace input immediately after adding an entry
  useEffect(() => {
    const idx = pendingExpFocusIdxRef.current;
    if (idx !== null && expInputRefs.current[idx]) {
      expInputRefs.current[idx]?.focus();
      pendingExpFocusIdxRef.current = null;
    }
  }, [editor?.experience_items.length]);

  const verifiedCredentials = useMemo(
    () => data?.verified_credentials ?? [],
    [data?.verified_credentials]
  );
  const pendingCredentials = useMemo(
    () => data?.pending_revision?.credentials ?? [],
    [data?.pending_revision?.credentials]
  );

  function fetchCredentialThumbs(credIds: string[], opts?: { isRetry?: boolean }) {
    if (!accountId || credIds.length === 0) return;
    const sessionAccount = accountId;
    const isRetry = Boolean(opts?.isRetry);
    const toFetch = credIds.filter((id) => !inFlightThumbsRef.current.has(id));
    if (toFetch.length === 0) return;

    toFetch.forEach((id) => {
      inFlightThumbsRef.current.add(id);
      signedThumbCacheRef.current[id] = { status: "loading" };
    });
    setSignedThumbUrls((prev) => {
      const next = { ...prev };
      toFetch.forEach((id) => {
        next[id] = { status: "loading" };
      });
      return next;
    });

    void Promise.allSettled(
      toFetch.map(async (id) => {
        const res = await createCredentialSignedUrl(id);
        return { id, url: res.signed_url };
      })
    ).then((results) => {
      toFetch.forEach((id) => inFlightThumbsRef.current.delete(id));
      if (!isMountedRef.current || accountIdRef.current !== sessionAccount) return;
      const updates: Record<string, SignedThumbEntry> = {};
      results.forEach((result, i) => {
        const credId = toFetch[i];
        const entry: SignedThumbEntry =
          result.status === "fulfilled" && result.value.url
            ? { status: "loaded", url: result.value.url, fetchedAt: Date.now(), retried: isRetry }
            : { status: "error", retriedAt: Date.now() };
        signedThumbCacheRef.current[credId] = entry;
        updates[credId] = entry;
      });
      setSignedThumbUrls((prev) => ({ ...prev, ...updates }));
    });
  }

  function refreshCredentialThumb(credId: string) {
    if (!accountId || inFlightThumbsRef.current.has(credId)) return;
    const cached = signedThumbCacheRef.current[credId];
    if (
      cached?.status === "error" &&
      cached.retriedAt &&
      Date.now() - cached.retriedAt < SIGNED_THUMB_ERROR_COOLDOWN_MS
    ) {
      return;
    }
    if (cached?.status === "loaded") {
      const age = Date.now() - cached.fetchedAt;
      if (cached.retried || age < SIGNED_THUMB_ERROR_COOLDOWN_MS) {
        const errEntry: SignedThumbEntry = { status: "error", retriedAt: Date.now() };
        signedThumbCacheRef.current[credId] = errEntry;
        setSignedThumbUrls((prev) => ({ ...prev, [credId]: errEntry }));
        return;
      }
      fetchCredentialThumbs([credId], { isRetry: true });
      return;
    }
    fetchCredentialThumbs([credId]);
  }

  // Automatically fetch/refresh short-lived signed URLs for stored & pending IMAGE credentials when entering Step 2
  useEffect(() => {
    if (!editing || editStep !== 2 || !accountId) return;
    const now = Date.now();
    const imageCreds = [...verifiedCredentials, ...pendingCredentials].filter(
      (c) => c.id && c.mime_type !== "application/pdf"
    );
    const neededIds = imageCreds
      .filter((c) => {
        if (inFlightThumbsRef.current.has(c.id)) return false;
        const cached = signedThumbCacheRef.current[c.id];
        if (!cached) return true;
        if (cached.status === "loading") return false;
        if (cached.status === "error") {
          return !cached.retriedAt || now - cached.retriedAt >= SIGNED_THUMB_ERROR_COOLDOWN_MS;
        }
        return now - cached.fetchedAt > SIGNED_THUMB_FRESH_MS;
      })
      .map((c) => c.id);

    if (neededIds.length > 0) {
      fetchCredentialThumbs(neededIds);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, editStep, accountId, verifiedCredentials, pendingCredentials]);

  const resolvedDeclaredName = useMemo(() => {
    if (!data) return "";
    return (
      data.declared_full_name?.trim() ||
      data.profile.declared_full_name?.trim() ||
      data.display_name ||
      "Gia sư TutorBridge"
    );
  }, [data]);

  const resolvedPhone = useMemo(() => {
    if (!data) return "";
    return data.application_phone?.trim() || authProfile?.contact_phone?.trim() || "";
  }, [data, authProfile?.contact_phone]);

  const resolvedEmail = useMemo(() => {
    if (!data) return "";
    return data.application_email?.trim() || user?.email?.trim() || "";
  }, [data, user?.email]);

  const baselineExpItems = useMemo(() => {
    if (!data) return [];
    return resolveProfileExperienceItems(data.profile);
  }, [data]);

  const areaOptions = useMemo(() => {
    const merged = [...COMMON_TEACHING_AREAS];
    const extras = [
      ...(data?.profile.teaching_areas || []),
      ...(data?.profile.draft_teaching_areas || []),
      ...(editor?.teaching_areas || []),
      ...(editor?.draft_teaching_areas || []),
    ];
    extras.forEach((area) => {
      const cleaned = area.trim();
      if (cleaned && !merged.includes(cleaned)) merged.push(cleaned);
    });
    return merged;
  }, [data, editor]);

  const customSubjects = useMemo(() => {
    if (!editor) return [];
    return editor.subjects.filter((s) => !COMMON_SUBJECT_OPTIONS.includes(s));
  }, [editor]);

  const uploadCategoryOptions = useMemo(() => {
    const group = editor?.proposed_applicant_group || data?.profile.approved_applicant_group || "student";
    return group === "student" ? STUDENT_UPLOAD_CATEGORIES : PROFESSIONAL_UPLOAD_CATEGORIES;
  }, [editor?.proposed_applicant_group, data?.profile.approved_applicant_group]);

  useEffect(() => {
    if (!uploadCategoryOptions.includes(uploadCategory)) {
      setUploadCategory(uploadCategoryOptions[0]);
    }
  }, [uploadCategoryOptions, uploadCategory]);

  function openEditor() {
    if (!data) return;
    const p = data.profile;
    const rev = data.pending_revision;
    const existingExp = resolveProfileExperienceItems(p);
    const hasPendingAvatar = Boolean(rev?.proposed_tutor_avatar_url?.trim());

    setEditor({
      is_public: p.is_public,
      teaching_formats: [...p.teaching_formats],
      teaching_areas: [...p.teaching_areas],
      draft_teaching_areas:
        p.draft_teaching_areas.length > 0 ? [...p.draft_teaching_areas] : [...p.teaching_areas],
      gender: (p.approved_gender ?? "") as GenderOption | "",
      subjects: [...p.approved_subjects],
      custom_subject: "",
      grade_levels: [...p.approved_grade_levels],
      bio: p.approved_bio,
      teaching_methods: p.approved_teaching_methods,
      strengths: p.approved_strengths || "",
      has_experience: p.approved_has_experience && existingExp.length > 0,
      experience_items:
        existingExp.length > 0
          ? existingExp.map((it, idx) => ({
              id: `exp-init-${idx}`,
              workplace: it.workplace,
              period: it.period,
              summary: it.summary || "",
            }))
          : [{ id: "exp-init-0", workplace: "", period: "", summary: "" }],
      tutor_avatar_url: (hasPendingAvatar ? rev?.proposed_tutor_avatar_url : p.tutor_avatar_url) || "",
      proposed_declared_full_name: rev?.proposed_declared_full_name || resolvedDeclaredName,
      proposed_applicant_group: rev?.proposed_applicant_group || p.approved_applicant_group,
      proposed_institution: rev?.proposed_institution || p.approved_institution,
      proposed_academic_details: rev?.proposed_academic_details || p.approved_academic_details,
    });
    revokeAllObjectUrls();
    setNewFiles([]);
    setCredUploadError("");
    setAvatarUploadError("");
    setFieldErrors({});
    setSaveBanner(null);
    setDirty(false);
    setEditStep(1);
    setEditing(true);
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
      if (editor.subjects.length === 0) {
        errs.subjects = "Vui lòng chọn ít nhất một môn giảng dạy.";
      }
      if (editor.grade_levels.length === 0) {
        errs.grade_levels = "Vui lòng chọn ít nhất một khối lớp.";
      }
      if (editor.bio.trim().length < 10) {
        errs.bio = "Phần giới thiệu cần ít nhất 10 ký tự.";
      }
      if (editor.teaching_methods.trim().length < 10) {
        errs.teaching_methods = "Phương pháp giảng dạy cần ít nhất 10 ký tự.";
      }
      if (editor.has_experience) {
        if (editor.experience_items.length === 0) {
          errs.exp_workplace_0 = "Vui lòng nhập ít nhất một mốc kinh nghiệm giảng dạy.";
        } else {
          editor.experience_items.forEach((item, idx) => {
            if (!item.workplace.trim()) {
              errs[`exp_workplace_${idx}`] = "Vui lòng nhập nơi giảng dạy.";
            }
            if (!item.period.trim()) {
              errs[`exp_period_${idx}`] = "Vui lòng nhập khoảng thời gian giảng dạy.";
            }
          });
        }
      }
    } else {
      if (editor.proposed_declared_full_name.trim().length < 2) {
        errs.proposed_declared_full_name = "Vui lòng nhập họ và tên theo CCCD (tối thiểu 2 ký tự).";
      }
      if (editor.proposed_institution.trim().length < 2) {
        errs.proposed_institution = "Vui lòng nhập tên trường học hoặc đơn vị công tác (tối thiểu 2 ký tự).";
      }
      if (editor.proposed_academic_details.trim().length < 2) {
        errs.proposed_academic_details = "Vui lòng mô tả thông tin học vấn hoặc chuyên môn.";
      }
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  const diffFlags = useMemo(() => {
    if (!data || !editor) {
      return {
        is_public: false,
        teaching_formats: false,
        teaching_areas: false,
        gender: false,
        subjects: false,
        grade_levels: false,
        bio: false,
        teaching_methods: false,
        strengths: false,
        experience: false,
        tutor_avatar_url: false,
        proposed_declared_full_name: false,
        proposed_applicant_group: false,
        proposed_institution: false,
        proposed_academic_details: false,
        new_credentials: false,
      };
    }
    const p = data.profile;
    const rev = data.pending_revision;
    const effectiveAreas = editor.teaching_formats.includes("in_person") ? editor.teaching_areas : [];
    const normExp = (list: ExperienceItem[]) =>
      list.map((it) => ({
        workplace: it.workplace.trim(),
        period: it.period.trim(),
        summary: (it.summary || "").trim(),
      }));
    const curExp = editor.has_experience ? normExp(editor.experience_items) : [];
    const baseExp = p.approved_has_experience ? normExp(baselineExpItems) : [];

    const baseAvatar = (rev?.proposed_tutor_avatar_url ?? p.tutor_avatar_url) || "";
    const baseDeclaredName = rev?.proposed_declared_full_name || resolvedDeclaredName;
    const baseGroup = rev?.proposed_applicant_group || p.approved_applicant_group;
    const baseInst = rev?.proposed_institution || p.approved_institution;
    const baseAcad = rev?.proposed_academic_details || p.approved_academic_details;

    return {
      is_public: editor.is_public !== p.is_public,
      teaching_formats: JSON.stringify(editor.teaching_formats) !== JSON.stringify(p.teaching_formats),
      teaching_areas: JSON.stringify(effectiveAreas) !== JSON.stringify(p.teaching_areas),
      gender: editor.gender !== ((p.approved_gender ?? "") as GenderOption | ""),
      subjects: JSON.stringify(editor.subjects) !== JSON.stringify(p.approved_subjects),
      grade_levels: JSON.stringify(editor.grade_levels) !== JSON.stringify(p.approved_grade_levels),
      bio: editor.bio.trim() !== p.approved_bio,
      teaching_methods: editor.teaching_methods.trim() !== p.approved_teaching_methods,
      strengths: editor.strengths.trim() !== (p.approved_strengths || ""),
      experience: JSON.stringify(curExp) !== JSON.stringify(baseExp),
      tutor_avatar_url: editor.tutor_avatar_url !== baseAvatar,
      proposed_declared_full_name: editor.proposed_declared_full_name.trim() !== baseDeclaredName,
      proposed_applicant_group: editor.proposed_applicant_group !== baseGroup,
      proposed_institution: editor.proposed_institution.trim() !== baseInst,
      proposed_academic_details: editor.proposed_academic_details.trim() !== baseAcad,
      new_credentials: newFiles.length > 0,
    };
  }, [data, editor, baselineExpItems, resolvedDeclaredName, newFiles.length]);

  const isAccountSuspended =
    data?.profile.verification_status === "suspended" ||
    suspendedInfo?.tutor_profile?.verification_status === "suspended" ||
    suspendedInfo?.suspension?.verification_status === "suspended";

  function handleSelectAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reqAccount = accountId;
    const validationErr = validateTutorAvatarFile(file);
    if (validationErr) {
      setAvatarUploadError(validationErr);
      return;
    }
    setAvatarUploadError("");
    const reader = new FileReader();
    reader.onload = () => {
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      if (typeof reader.result === "string") {
        setRawAvatarForCrop(reader.result);
      }
    };
    reader.onerror = () => {
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      setAvatarUploadError("Không đọc được tệp ảnh vừa chọn. Vui lòng thử ảnh khác.");
    };
    reader.readAsDataURL(file);
  }

  async function handleApplyCroppedAvatar(croppedDataUrl: string) {
    const reqAccount = accountId;
    setRawAvatarForCrop(null);
    setAvatarUploadError("");
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadTutorCardAvatar(croppedDataUrl, reqAccount || "tutor");
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      setDirty(true);
      setEditor((prev) => (prev ? { ...prev, tutor_avatar_url: publicUrl } : prev));
    } catch (err) {
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      setAvatarUploadError(
        err instanceof Error ? err.message : "Chưa tải được ảnh thẻ gia sư. Vui lòng thử lại."
      );
    } finally {
      if (isMountedRef.current && accountIdRef.current === reqAccount) {
        setUploadingAvatar(false);
      }
    }
  }

  async function handleSelectNewCredentials(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const reqAccount = accountId;
    setCredUploadError("");

    for (let i = 0; i < fileList.length; i += 1) {
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) break;
      const file = fileList[i];
      if (file.size <= 0) {
        setCredUploadError("Tệp rỗng hoặc không đọc được. Các tệp hợp lệ trước đó vẫn được giữ nguyên.");
        continue;
      }
      if (file.size > MAX_CREDENTIAL_FILE_BYTES) {
        setCredUploadError(
          `Tệp "${file.name}" vượt quá 10 MB. Các tệp hợp lệ trước đó vẫn được giữ nguyên.`
        );
        continue;
      }
      const lower = file.name.toLowerCase();
      const validExt =
        lower.endsWith(".pdf") ||
        lower.endsWith(".png") ||
        lower.endsWith(".jpg") ||
        lower.endsWith(".jpeg");
      const normalizedType = file.type === "image/jpg" ? "image/jpeg" : file.type;
      const validMime = ACCEPTED_CREDENTIAL_MIME_TYPES.includes(
        normalizedType as (typeof ACCEPTED_CREDENTIAL_MIME_TYPES)[number]
      );
      if (!validExt && !validMime) {
        setCredUploadError(
          `Tệp "${file.name}" không đúng định dạng PDF, PNG hoặc JPG/JPEG. Tệp cũ vẫn được giữ nguyên.`
        );
        continue;
      }

      setUploadingCred(true);
      try {
        const staged = await uploadCredentialFile({
          file,
          category: uploadCategory,
          uploadOperationId: uploadOpId,
        });
        if (!isMountedRef.current || accountIdRef.current !== reqAccount) break;
        const localObjectUrl = URL.createObjectURL(file);
        createdObjectUrlsRef.current.add(localObjectUrl);
        setDirty(true);
        setNewFiles((prev) => [...prev, { ...staged, localObjectUrl }]);
      } catch (err) {
        if (!isMountedRef.current || accountIdRef.current !== reqAccount) break;
        setCredUploadError(
          err instanceof Error
            ? `${err.message} Các tệp hợp lệ trước đó vẫn được giữ nguyên.`
            : "Tải tệp chưa thành công. Các tệp hợp lệ trước đó vẫn được giữ nguyên."
        );
      } finally {
        if (isMountedRef.current && accountIdRef.current === reqAccount) {
          setUploadingCred(false);
        }
      }
    }

    if (newCredInputRef.current) {
      newCredInputRef.current.value = "";
    }
  }

  async function confirmAndDeactivatePendingFile(cred: CredentialMetadata) {
    if (deactivatingId) return;
    const reqAccount = accountId;
    setConfirmDeactivateCred(null);
    setDeactivatingId(cred.id);
    setCredUploadError("");
    try {
      await deactivateCredential(cred.id);
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      await load({ silent: true });
    } catch (err) {
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      setCredUploadError(
        err instanceof Error ? err.message : "Chưa gỡ được tệp đang chờ duyệt. Vui lòng thử lại."
      );
    } finally {
      if (isMountedRef.current && accountIdRef.current === reqAccount) {
        setDeactivatingId(null);
      }
    }
  }

  if (isAccountSuspended) {
    const reasonText =
      data?.profile.suspended_reason ||
      suspendedInfo?.suspension?.suspended_reason ||
      suspendedInfo?.tutor_profile?.suspended_reason;
    return (
      <section className="w-full tutor-view-fade rounded-[18px] border border-[var(--error-line)] bg-[var(--surface)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[18px] font-bold text-[var(--ink)]">Tài khoản gia sư đang bị tạm ngưng</h1>
          <StatusBadge tone="suspended" label="Tạm ngưng" />
        </div>
        <p className="text-[15px] text-[var(--muted)]">
          Các công cụ chỉnh sửa hồ sơ, tạo CV bằng AI và hiển thị công khai hiện đang tạm khóa trong thời gian hồ sơ gia sư bị tạm ngưng.
        </p>
        {reasonText && (
          <div className="rounded-[12px] border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-1">
            <p className="text-[14px] font-bold text-[var(--error)]">Lý do tạm ngưng</p>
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
      <section className="w-full tutor-view-fade rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-6 space-y-4">
        <h1 className="text-[18px] font-bold text-[var(--ink)]">Hồ sơ gia sư</h1>
        <p className="text-[15px] text-[var(--muted)]">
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
      <div role="alert" className="w-full rounded-[18px] border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-4">
        <h1 className="text-[18px] font-bold text-[var(--ink)]">Hồ sơ gia sư</h1>
        <p className="text-[15px] text-[var(--error)]">{error || "Không thể tải hồ sơ."}</p>
        <button type="button" onClick={() => void load()} className="shared-button tutor-btn-press">
          <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
          Thử lại
        </button>
      </div>
    );
  }

  const prof = data.profile;
  const pendingRev = data.pending_revision;
  const rejectedRev = data.latest_rejected_revision;
  const identityCreds = verifiedCredentials.filter(
    (c) => c.category === "cccd_front" || c.category === "cccd_back"
  );
  const academicAndTeachingCreds = verifiedCredentials.filter(
    (c) => c.category !== "cccd_front" && c.category !== "cccd_back"
  );
  const displayAvatar = (prof.tutor_avatar_url || "").trim() || data.avatar_url;

  const pendingAvatarDiff = Boolean(
    pendingRev?.proposed_tutor_avatar_url &&
      pendingRev.proposed_tutor_avatar_url !== (prof.tutor_avatar_url || "")
  );
  const pendingNameDiff = Boolean(
    pendingRev?.proposed_declared_full_name &&
      pendingRev.proposed_declared_full_name.trim() !== resolvedDeclaredName.trim()
  );
  const pendingGroupDiff = Boolean(
    pendingRev?.proposed_applicant_group &&
      pendingRev.proposed_applicant_group !== prof.approved_applicant_group
  );
  const pendingInstDiff = Boolean(
    pendingRev?.proposed_institution &&
      pendingRev.proposed_institution.trim() !== prof.approved_institution.trim()
  );
  const pendingAcadDiff = Boolean(
    pendingRev?.proposed_academic_details &&
      pendingRev.proposed_academic_details.trim() !== prof.approved_academic_details.trim()
  );

  const wizardBusy = saving || uploadingAvatar || uploadingCred || Boolean(deactivatingId);

  async function executeSave(opId: string) {
    if (!editor || wizardBusy) return;
    if (!validateStep(1)) {
      setEditStep(1);
      return;
    }
    if (!validateStep(2)) {
      setEditStep(2);
      return;
    }

    const immediateChanged =
      diffFlags.is_public ||
      diffFlags.teaching_formats ||
      diffFlags.teaching_areas ||
      diffFlags.gender ||
      diffFlags.subjects ||
      diffFlags.grade_levels ||
      diffFlags.bio ||
      diffFlags.teaching_methods ||
      diffFlags.strengths ||
      diffFlags.experience;

    const reviewedChanged =
      diffFlags.tutor_avatar_url ||
      diffFlags.proposed_declared_full_name ||
      diffFlags.proposed_applicant_group ||
      diffFlags.proposed_institution ||
      diffFlags.proposed_academic_details ||
      newFiles.length > 0;

    if (!immediateChanged && !reviewedChanged) {
      if (accountId) clearRecoveryRecord(accountId, "tutor_profile_save");
      setUncertainState(null);
      revokeAllObjectUrls();
      setNewFiles([]);
      setEditing(false);
      setDirty(false);
      setSaveBanner({ tone: "success", text: "Chưa có thay đổi nào cần lưu." });
      return;
    }

    const immediatePayload: Record<string, unknown> = {};
    if (diffFlags.is_public || diffFlags.teaching_formats || diffFlags.teaching_areas) {
      immediatePayload.is_public = editor.is_public;
      immediatePayload.teaching_formats = editor.teaching_formats;
      immediatePayload.teaching_areas = editor.teaching_formats.includes("in_person")
        ? editor.teaching_areas
        : [];
      immediatePayload.draft_teaching_areas = editor.draft_teaching_areas;
    }
    if (diffFlags.gender) immediatePayload.gender = editor.gender;
    if (diffFlags.subjects) immediatePayload.subjects = editor.subjects;
    if (diffFlags.grade_levels) immediatePayload.grade_levels = editor.grade_levels;
    if (diffFlags.bio) immediatePayload.bio = editor.bio.trim();
    if (diffFlags.teaching_methods) immediatePayload.teaching_methods = editor.teaching_methods.trim();
    if (diffFlags.strengths) immediatePayload.strengths = editor.strengths.trim();
    if (diffFlags.experience) {
      immediatePayload.has_experience = editor.has_experience;
      immediatePayload.experience_items = editor.has_experience
        ? editor.experience_items.map((it) => ({
            workplace: it.workplace.trim(),
            period: it.period.trim(),
            summary: (it.summary || "").trim(),
          }))
        : [];
    }

    const moderatedTextChanged =
      diffFlags.tutor_avatar_url ||
      diffFlags.proposed_declared_full_name ||
      diffFlags.proposed_applicant_group ||
      diffFlags.proposed_institution ||
      diffFlags.proposed_academic_details;

    const sparseReviewedChanges: Record<string, unknown> | null = reviewedChanged
      ? {
          revision_kind:
            newFiles.length > 0 && moderatedTextChanged
              ? "combined"
              : newFiles.length > 0
                ? "credential_update"
                : "profile_update",
          ...(diffFlags.proposed_declared_full_name
            ? { proposed_declared_full_name: editor.proposed_declared_full_name.trim() }
            : {}),
          ...(diffFlags.proposed_applicant_group
            ? { proposed_applicant_group: editor.proposed_applicant_group }
            : {}),
          ...(diffFlags.proposed_institution
            ? { proposed_institution: editor.proposed_institution.trim() }
            : {}),
          ...(diffFlags.proposed_academic_details
            ? { proposed_academic_details: editor.proposed_academic_details.trim() }
            : {}),
          ...(diffFlags.tutor_avatar_url
            ? { proposed_tutor_avatar_url: editor.tutor_avatar_url || null }
            : {}),
        }
      : null;

    const reqAccount = accountId;
    setSaving(true);
    setFieldErrors({});
    setSaveBanner(null);
    const stagedCredsForRecovery = newFiles.map(({ localObjectUrl: _u, ...rest }) => rest);
    if (reqAccount) {
      saveRecoveryRecord<RecoverableProfileDraft>(reqAccount, "tutor_profile_save", opId, {
        ...editor,
        staged_credentials: stagedCredsForRecovery,
      });
    }

    try {
      const res = await saveMyTutorProfile({
        operation_id: opId,
        immediate_changes: immediateChanged ? immediatePayload : null,
        reviewed_changes: sparseReviewedChanges,
        new_credentials: newFiles.map(({ localObjectUrl: _u, id: _i, ...rest }) => rest),
      });

      if (reqAccount) clearRecoveryRecord(reqAccount, "tutor_profile_save");
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      setUncertainState(null);
      setDirty(false);
      setEditing(false);
      revokeAllObjectUrls();
      setNewFiles([]);
      setSaveBanner({ tone: "success", text: res.message });
      setSaveOpId(createOperationId());
      setUploadOpId(createOperationId());
      await load();
    } catch (err: unknown) {
      const apiErr = err as { isUncertain?: boolean; message?: string; fieldErrors?: Record<string, string> };
      if (!apiErr?.isUncertain && reqAccount) {
        clearRecoveryRecord(reqAccount, "tutor_profile_save");
      }
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      if (apiErr?.isUncertain) {
        setUncertainState({
          operationId: opId,
          checking: false,
          confirmedAbsent: false,
        });
      } else {
        if (apiErr?.fieldErrors) setFieldErrors(apiErr.fieldErrors);
        setSaveBanner({
          tone: "error",
          text: apiErr?.message || "Chưa thể lưu thay đổi hồ sơ.",
        });
      }
    } finally {
      if (isMountedRef.current && accountIdRef.current === reqAccount) {
        setSaving(false);
      }
    }
  }

  async function handleCheckUncertain() {
    if (!uncertainState) return;
    const reqAccount = accountId;
    const targetOpId = uncertainState.operationId;
    setUncertainState((prev) => (prev ? { ...prev, checking: true } : null));
    try {
      const res = await checkOperationStatus(targetOpId);
      if (res.state === "recorded" && reqAccount) {
        clearRecoveryRecord(reqAccount, "tutor_profile_save");
      }
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      if (res.state === "recorded") {
        setUncertainState(null);
        setDirty(false);
        setEditing(false);
        revokeAllObjectUrls();
        setNewFiles([]);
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
      if (!isMountedRef.current || accountIdRef.current !== reqAccount) return;
      setUncertainState((prev) =>
        prev ? { ...prev, checking: false, confirmedAbsent: false } : null
      );
    }
  }

  function renderGalleryCard({
    keyId,
    category,
    fileName,
    mimeType,
    sizeLabel,
    imageUrl,
    loadingUrl,
    errorUrl,
    isPending,
    onPreview,
    onRemove,
    onImageError,
    removing,
  }: {
    keyId: string;
    category: CredentialCategory;
    fileName: string;
    mimeType: string;
    sizeLabel: string;
    imageUrl?: string;
    loadingUrl?: boolean;
    errorUrl?: boolean;
    isPending?: boolean;
    onPreview: () => void;
    onRemove?: () => void;
    onImageError?: () => void;
    removing?: boolean;
  }) {
    const label = CREDENTIAL_CATEGORY_LABELS[category] || category;
    const fmt = getFormatShortLabel(mimeType, fileName);
    const isPdf = fmt === "PDF";

    return (
      <figure key={keyId} className="m-0 flex min-w-0 flex-col gap-2">
        <button
          type="button"
          onClick={onPreview}
          aria-label={`Phóng to ${label}: ${fileName}`}
          className={`group relative block aspect-[16/10] w-full overflow-hidden rounded-[10px] border text-left transition-colors ${
            isPending
              ? "border-[var(--warning-line)] bg-[var(--warning-bg)] hover:border-[var(--warning)]"
              : "border-[var(--line)] bg-[var(--soft)] hover:border-[var(--accent)]"
          }`}
        >
          {isPdf ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center">
              <span className="inline-flex items-center gap-1 rounded-[8px] border border-[var(--error-line)] bg-[var(--error-bg)] px-2.5 py-0.5 text-[14px] font-bold text-[var(--error)]">
                <FileText size={14} strokeWidth={1.75} aria-hidden="true" />
                PDF
              </span>
              <span className="line-clamp-2 text-[14px] font-medium text-[var(--ink)]">
                {fileName}
              </span>
            </div>
          ) : loadingUrl ? (
            <TutorSkeleton className="h-full w-full rounded-none" />
          ) : imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={`${label} — ${fileName}`}
              loading="lazy"
              onError={onImageError}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 p-3 text-center">
              <FileText size={20} strokeWidth={1.75} className="text-[var(--accent)]" aria-hidden="true" />
              <span className="text-[14px] font-medium text-[var(--muted)]">
                {errorUrl ? "Không tải được ảnh · Bấm để xem" : fileName}
              </span>
            </div>
          )}
        </button>

        <figcaption className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <span className="truncate text-[14px] font-bold text-[var(--ink)]" title={label}>
              {label}
            </span>
            <span className="shrink-0 text-[14px] font-semibold text-[var(--muted)]">{fmt}</span>
          </div>
          <span className="truncate text-[14px] text-[var(--muted)] tb-tabular" title={fileName}>
            {fileName} · {sizeLabel}
          </span>
          {onRemove && (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onPreview}
                className="shared-button ghost px-2.5 text-[14px]"
              >
                <Eye size={15} strokeWidth={1.75} aria-hidden="true" />
                Phóng to
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={onRemove}
                className="shared-button ghost px-2.5 text-[14px] text-[var(--error)]"
              >
                <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                {removing ? "Đang gỡ…" : "Gỡ tệp"}
              </button>
            </div>
          )}
        </figcaption>
      </figure>
    );
  }

  return (
    <div className="w-full py-4 sm:py-5 space-y-4 tutor-view-fade">
      {/* Page Banner — Single Edit Entry Point */}
      <section className="rounded-[18px] border border-[var(--gold-line)] bg-[var(--hero-gold)] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[18px] font-bold text-[var(--ink)]">Hồ sơ gia sư</h1>
          <p className="mt-0.5 text-[14px] text-[var(--muted)]">
            Thông tin giảng dạy được hiển thị với người học.
          </p>
        </div>

        {!editing && mode === "tutor" && (
          <button type="button" onClick={openEditor} className="shared-button tutor-btn-press">
            <Edit3 size={16} strokeWidth={1.75} aria-hidden="true" />
            Chỉnh sửa hồ sơ
          </button>
        )}
      </section>

      {mode !== "tutor" && (
        <div className="rounded-[18px] border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[var(--ink)]">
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

      {uncertainState && mode === "tutor" && (
        <UncertainOutcomeBanner
          operationId={uncertainState.operationId}
          checking={uncertainState.checking}
          statusMessage={uncertainState.message}
          confirmedAbsent={uncertainState.confirmedAbsent}
          onCheckStatus={() => void handleCheckUncertain()}
          onRetry={() => void executeSave(uncertainState.operationId)}
        />
      )}

      {saveBanner && (
        <div
          role="alert"
          className={`tutor-item-enter flex flex-wrap items-center justify-between gap-3 rounded-[18px] border p-4 text-[14px] font-bold ${
            saveBanner.tone === "success"
              ? "border-[var(--success-line)] bg-[var(--success-bg)] text-[var(--success)]"
              : "border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]"
          }`}
        >
          <span>{saveBanner.text}</span>
          <button
            type="button"
            onClick={() => setSaveBanner(null)}
            className="shared-button ghost px-2.5 text-[14px]"
          >
            Đóng
          </button>
        </div>
      )}

      {!editing ? (
        <div className="space-y-6">
          {pendingRev && (
            <div className="rounded-[18px] border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] font-bold text-[var(--ink)]">
                  Đang có bản cập nhật định danh / học vấn chờ xét duyệt (Phiên bản #{pendingRev.review_version})
                </p>
                <StatusBadge tone="pending" label="Đang chờ duyệt" />
              </div>
              <p className="text-[14px] text-[var(--muted)]">
                Hồ sơ công khai hiện giữ nguyên bản đã duyệt cho tới khi Quản trị viên xác nhận; các phần thay đổi có đánh dấu chờ duyệt ngay tại từng mục bên dưới.
              </p>
            </div>
          )}

          {!pendingRev && rejectedRev?.rejection_feedback && (
            <div className="rounded-[18px] border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[14px] font-bold text-[var(--error)]">
                  Bản cập nhật gần nhất bị từ chối (Phiên bản #{rejectedRev.review_version})
                </p>
                <StatusBadge tone="rejected" label="Bị từ chối" />
              </div>
              <p className="text-[14px] text-[var(--ink)]">
                <strong>Lý do:</strong> {rejectedRev.rejection_feedback}
              </p>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)] items-start">
            {/* Left Identity Rail */}
            <aside className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 space-y-4">
              <div className="flex flex-col items-center text-center space-y-3">
                {displayAvatar && !viewAvatarFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={displayAvatar}
                    alt={data.display_name || "Ảnh thẻ gia sư 3×4"}
                    onError={() => setViewAvatarFailed(true)}
                    className="w-[144px] aspect-[3/4] rounded-[12px] border border-[var(--line)] bg-[var(--soft)] object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex w-[144px] aspect-[3/4] items-center justify-center rounded-[12px] border border-[var(--line)] bg-[var(--soft)] text-[18px] font-bold text-[var(--accent)]"
                  >
                    {getInitials(data.display_name || "Gia sư")}
                  </div>
                )}

                {pendingAvatarDiff && (
                  <p className="w-full rounded-[8px] border border-[var(--warning-line)] bg-[var(--warning-bg)] px-3 py-1.5 text-[14px] font-medium text-[var(--ink)]">
                    Ảnh thẻ 3×4 mới đang chờ Admin duyệt
                  </p>
                )}

                <div>
                  <p className="text-[14px] text-[var(--muted)]">Tên hiển thị công khai</p>
                  <h2 className="mt-0.5 text-[18px] font-bold text-[var(--ink)]">
                    {data.display_name || "Gia sư TutorBridge"}
                  </h2>
                  {prof.tutor_code && (
                    <p className="mt-1.5 inline-flex items-center rounded-full bg-[var(--soft)] px-3 py-0.5 text-[14px] font-bold text-[var(--accent)] tb-tabular">
                      Mã số: {prof.tutor_code}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <StatusBadge tone="approved" label="Đã xác minh" />
                  <VisibilityMarker priv={!prof.is_public} />
                </div>

                <p className="text-[14px] font-medium text-[var(--muted)]">
                  {APPLICANT_GROUP_LABELS[prof.approved_applicant_group]}
                </p>
              </div>

              {/* Private Identity & Contact Readout */}
              <div className="border-t border-[var(--line)] pt-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[var(--ink)]">
                    <Lock size={14} strokeWidth={1.75} className="text-[var(--muted)]" aria-hidden="true" />
                    Thông tin cá nhân riêng tư
                  </span>
                </div>
                <dl className="space-y-2.5 text-[14px]">
                  <div className="flex flex-col gap-0.5">
                    <dt className="flex flex-wrap items-center justify-between gap-1 text-[var(--muted)]">
                      <span>Họ và tên CCCD</span>
                      {pendingNameDiff && <StatusBadge tone="pending" label="Chờ Admin duyệt" />}
                    </dt>
                    <dd className="font-bold text-[var(--ink)]">{resolvedDeclaredName}</dd>
                    {pendingNameDiff && (
                      <dd className="rounded-[8px] border border-[var(--warning-line)] bg-[var(--warning-bg)] px-2.5 py-1.5 text-[14px] text-[var(--ink)]">
                        Đề xuất: {pendingRev?.proposed_declared_full_name}
                      </dd>
                    )}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-[var(--muted)]">Số điện thoại</dt>
                    <dd className="font-bold text-[var(--ink)] tb-tabular">
                      {resolvedPhone || "Chưa cung cấp"}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <dt className="text-[var(--muted)]">Email liên hệ</dt>
                    <dd className="break-all font-bold text-[var(--ink)]">
                      {resolvedEmail || "Chưa cung cấp"}
                    </dd>
                  </div>
                  {prof.verified_at && (
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-[var(--muted)]">Ngày xác minh</dt>
                      <dd className="font-bold text-[var(--ink)] tb-tabular">
                        {formatDateTimeVn(prof.verified_at)}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Actions */}
              <div className="border-t border-[var(--line)] pt-4 space-y-2.5">
                {prof.is_public && (
                  <Link
                    href={`/tutors/${prof.id}`}
                    className="shared-button secondary tutor-btn-press w-full justify-center"
                  >
                    <ExternalLink size={16} strokeWidth={1.75} aria-hidden="true" />
                    Xem trang công khai
                  </Link>
                )}
                {mode === "tutor" && (
                  <button
                    type="button"
                    data-feature-slot="ai-tutor-cv"
                    onClick={() => router.push("/tutor/ai-cv")}
                    className="shared-button secondary tutor-btn-press w-full justify-center"
                  >
                    <Sparkles size={16} strokeWidth={1.75} aria-hidden="true" />
                    Tạo CV bằng AI
                  </button>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[14px]">
                  <Link href="/account/settings" className="font-bold text-[var(--accent)] hover:underline">
                    Cài đặt tài khoản
                  </Link>
                  <Link href="/verification-status" className="font-bold text-[var(--accent)] hover:underline">
                    Trạng thái xác minh
                  </Link>
                </div>
              </div>
            </aside>

            {/* Right 5 Content Cards */}
            <div className="space-y-5">
              {/* Card 1: Giới thiệu + Môn học và cấp học */}
              <section className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[18px] font-bold text-[var(--ink)]">Giới thiệu</h2>
                  <VisibilityMarker priv={false} />
                </div>
                <p className="max-w-[72ch] whitespace-pre-line text-[15px] text-[var(--ink)]">
                  {prof.approved_bio}
                </p>

                <div className="border-t border-[var(--line)] pt-4 space-y-3">
                  <h2 className="text-[18px] font-bold text-[var(--ink)]">Môn học và cấp học</h2>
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

                  <dl className="grid gap-3 sm:grid-cols-2 pt-1 text-[14px]">
                    <div className="rounded-[12px] bg-[var(--market)] p-3.5">
                      <dt className="font-semibold text-[var(--muted)]">Cấp học</dt>
                      <dd className="mt-1 text-[15px] font-bold text-[var(--ink)]">
                        {prof.approved_grade_levels.map((g) => GRADE_LEVEL_LABELS[g] || g).join(", ")}
                      </dd>
                    </div>
                    <div className="rounded-[12px] bg-[var(--market)] p-3.5">
                      <dt className="font-semibold text-[var(--muted)]">Hình thức dạy</dt>
                      <dd className="mt-1 text-[15px] font-bold text-[var(--ink)]">
                        {prof.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", ")}
                      </dd>
                    </div>
                    <div className="rounded-[12px] bg-[var(--market)] p-3.5">
                      <dt className="font-semibold text-[var(--muted)]">Khu vực giảng dạy</dt>
                      <dd className="mt-1 text-[15px] font-bold text-[var(--ink)]">
                        {prof.teaching_formats.includes("in_person")
                          ? prof.teaching_areas.join(", ")
                          : "Không áp dụng"}
                      </dd>
                    </div>
                    <div className="rounded-[12px] bg-[var(--market)] p-3.5">
                      <dt className="font-semibold text-[var(--muted)]">Giới tính</dt>
                      <dd className="mt-1 text-[15px] font-bold text-[var(--ink)]">
                        {formatGenderLabel(prof.approved_gender)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              {/* Card 2: Kinh nghiệm giảng dạy (Multi-Entry) */}
              <section className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[18px] font-bold text-[var(--ink)]">Kinh nghiệm giảng dạy</h2>
                  <VisibilityMarker priv={false} />
                </div>
                {prof.approved_has_experience && baselineExpItems.length > 0 ? (
                  <ol className="divide-y divide-[var(--soft)]">
                    {baselineExpItems.map((item, idx) => (
                      <li key={`${item.workplace}-${idx}`} className="py-3 first:pt-0 last:pb-0 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-[15px] font-bold text-[var(--ink)]">
                            {item.workplace}
                          </span>
                          <span className="text-[14px] font-semibold text-[var(--muted)] tb-tabular">
                            {item.period}
                          </span>
                        </div>
                        {item.summary && (
                          <p className="max-w-[72ch] whitespace-pre-line text-[15px] text-[var(--muted)]">
                            {item.summary}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-[15px] text-[var(--muted)]">Chưa kê khai kinh nghiệm giảng dạy</p>
                )}
              </section>

              {/* Card 3: Phương pháp và điểm mạnh */}
              <section className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[18px] font-bold text-[var(--ink)]">Phương pháp và điểm mạnh</h2>
                  <VisibilityMarker priv={false} />
                </div>
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-[12px] bg-[var(--market)] p-3.5">
                    <dt className="text-[14px] font-semibold text-[var(--muted)]">Phương pháp</dt>
                    <dd className="mt-1 whitespace-pre-line text-[15px] text-[var(--ink)]">
                      {prof.approved_teaching_methods}
                    </dd>
                  </div>
                  <div className="rounded-[12px] bg-[var(--market)] p-3.5">
                    <dt className="text-[14px] font-semibold text-[var(--muted)]">Điểm mạnh</dt>
                    <dd className="mt-1 whitespace-pre-line text-[15px] text-[var(--ink)]">
                      {prof.approved_strengths || "Chưa bổ sung"}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Card 4: Trình độ học vấn & chuyên môn */}
              <section className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[18px] font-bold text-[var(--ink)]">Trình độ học vấn &amp; chuyên môn</h2>
                  <VisibilityMarker priv={false} />
                </div>
                <dl className="grid gap-3 sm:grid-cols-2 text-[14px]">
                  <div className="rounded-[12px] bg-[var(--market)] p-3.5 space-y-1.5">
                    <dt className="flex flex-wrap items-center justify-between gap-1 font-semibold text-[var(--muted)]">
                      <span>Hiện là</span>
                      {pendingGroupDiff && <StatusBadge tone="pending" label="Chờ Admin duyệt" />}
                    </dt>
                    <dd className="text-[15px] font-bold text-[var(--ink)]">
                      {APPLICANT_GROUP_LABELS[prof.approved_applicant_group]}
                    </dd>
                    {pendingGroupDiff && pendingRev?.proposed_applicant_group && (
                      <dd className="rounded-[8px] border border-[var(--warning-line)] bg-[var(--warning-bg)] px-2.5 py-1.5 text-[14px] text-[var(--ink)]">
                        Đề xuất: {APPLICANT_GROUP_LABELS[pendingRev.proposed_applicant_group]}
                      </dd>
                    )}
                  </div>
                  <div className="rounded-[12px] bg-[var(--market)] p-3.5 space-y-1.5">
                    <dt className="flex flex-wrap items-center justify-between gap-1 font-semibold text-[var(--muted)]">
                      <span>Trường / Đơn vị đào tạo</span>
                      {pendingInstDiff && <StatusBadge tone="pending" label="Chờ Admin duyệt" />}
                    </dt>
                    <dd className="text-[15px] font-bold text-[var(--ink)]">{prof.approved_institution}</dd>
                    {pendingInstDiff && (
                      <dd className="rounded-[8px] border border-[var(--warning-line)] bg-[var(--warning-bg)] px-2.5 py-1.5 text-[14px] text-[var(--ink)]">
                        Đề xuất: {pendingRev?.proposed_institution}
                      </dd>
                    )}
                  </div>
                  <div className="rounded-[12px] bg-[var(--market)] p-3.5 space-y-1.5 sm:col-span-2">
                    <dt className="flex flex-wrap items-center justify-between gap-1 font-semibold text-[var(--muted)]">
                      <span>Học vấn / Chuyên môn &amp; Chi tiết bằng cấp</span>
                      {pendingAcadDiff && <StatusBadge tone="pending" label="Chờ Admin duyệt" />}
                    </dt>
                    <dd className="max-w-[72ch] whitespace-pre-line text-[15px] text-[var(--ink)]">
                      {prof.approved_academic_details}
                    </dd>
                    {pendingAcadDiff && (
                      <dd className="whitespace-pre-line rounded-[8px] border border-[var(--warning-line)] bg-[var(--warning-bg)] px-2.5 py-1.5 text-[14px] text-[var(--ink)]">
                        Đề xuất: {pendingRev?.proposed_academic_details}
                      </dd>
                    )}
                  </div>
                </dl>
              </section>

              {/* Card 5: Hình ảnh & giấy tờ xác minh (Private Row List) */}
              <section className="rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[18px] font-bold text-[var(--ink)]">Hình ảnh &amp; giấy tờ xác minh</h2>
                  <VisibilityMarker priv />
                </div>

                {verifiedCredentials.length === 0 ? (
                  <p className="text-[14px] text-[var(--muted)]">
                    Chưa có tệp xác minh nào được lưu trên hồ sơ.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {identityCreds.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[14px] font-bold text-[var(--ink)]">Giấy tờ định danh</p>
                        <ul className="divide-y divide-[var(--soft)]">
                          {identityCreds.map((cred) => (
                            <li
                              key={cred.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <IdCard size={18} strokeWidth={1.75} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
                                <div className="min-w-0">
                                  <p className="text-[14px] font-bold text-[var(--ink)]">
                                    {CREDENTIAL_CATEGORY_LABELS[cred.category] || cred.category}
                                  </p>
                                  <p className="truncate text-[14px] text-[var(--muted)] tb-tabular">
                                    {cred.file_name} · {formatFileSizeBytes(cred.file_size_bytes)}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewTarget({
                                    id: cred.id,
                                    file_name: cred.file_name,
                                    mime_type: cred.mime_type,
                                  })
                                }
                                className="shared-button ghost px-3 text-[14px]"
                              >
                                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                                Xem
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {academicAndTeachingCreds.length > 0 && (
                      <div className={identityCreds.length > 0 ? "border-t border-[var(--line)] pt-4 space-y-2" : "space-y-2"}>
                        <p className="text-[14px] font-bold text-[var(--ink)]">
                          Bằng cấp, bảng điểm &amp; minh chứng dạy học
                        </p>
                        <ul className="divide-y divide-[var(--soft)]">
                          {academicAndTeachingCreds.map((cred) => (
                            <li
                              key={cred.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <FileText size={18} strokeWidth={1.75} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
                                <div className="min-w-0">
                                  <p className="text-[14px] font-bold text-[var(--ink)]">
                                    {CREDENTIAL_CATEGORY_LABELS[cred.category] || cred.category}
                                  </p>
                                  <p className="truncate text-[14px] text-[var(--muted)] tb-tabular">
                                    {cred.file_name} · {formatFileSizeBytes(cred.file_size_bytes)}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewTarget({
                                    id: cred.id,
                                    file_name: cred.file_name,
                                    mime_type: cred.mime_type,
                                  })
                                }
                                className="shared-button ghost px-3 text-[14px]"
                              >
                                <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                                Xem
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {pendingCredentials.length > 0 && (
                  <div className="border-t border-[var(--line)] pt-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[14px] font-bold text-[var(--ink)]">Tệp mới gửi bổ sung</p>
                      <StatusBadge tone="pending" label="Chờ Admin duyệt" />
                    </div>
                    <ul className="space-y-2">
                      {pendingCredentials.map((cred) => (
                        <li
                          key={cred.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--warning-line)] bg-[var(--warning-bg)] px-3.5 py-2.5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <FileText size={18} strokeWidth={1.75} className="shrink-0 text-[var(--warning)]" aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="text-[14px] font-bold text-[var(--ink)]">
                                {CREDENTIAL_CATEGORY_LABELS[cred.category] || cred.category}
                              </p>
                              <p className="truncate text-[14px] text-[var(--muted)] tb-tabular">
                                {cred.file_name} · {formatFileSizeBytes(cred.file_size_bytes)}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewTarget({
                                id: cred.id,
                                file_name: cred.file_name,
                                mime_type: cred.mime_type,
                              })
                            }
                            className="shared-button ghost px-3 text-[14px]"
                          >
                            <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
                            Xem
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      ) : editor ? (
        <section className="w-full tutor-step-enter rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6 space-y-6">
          {/* Wizard Header + 3 Step Pills */}
          <div className="space-y-3.5 border-b border-[var(--line)] pb-4">
            <div>
              <h2 className="text-[18px] font-bold text-[var(--ink)]">Chỉnh sửa hồ sơ</h2>
              <p className="text-[14px] text-[var(--muted)] tb-tabular">
                Bước {editStep}/3 ·{" "}
                {editStep === 1
                  ? "Thông tin giảng dạy, giới thiệu & kinh nghiệm"
                  : editStep === 2
                    ? "Ảnh thẻ, định danh CCCD, học vấn & giấy tờ xác minh"
                    : "Kiểm tra và lưu"}
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-3" role="group" aria-label="Các bước chỉnh sửa">
              {([
                { num: 1 as const, label: "1. Giảng dạy & Giới thiệu" },
                { num: 2 as const, label: "2. Định danh, Học vấn & Giấy tờ" },
                { num: 3 as const, label: "3. Kiểm tra & Lưu" },
              ]).map((stepItem) => {
                const isActive = editStep === stepItem.num;
                const isDone = editStep > stepItem.num;
                return (
                  <button
                    key={stepItem.num}
                    type="button"
                    disabled={wizardBusy}
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => {
                      if (stepItem.num === 2 && !validateStep(1)) return;
                      if (stepItem.num === 3) {
                        if (!validateStep(1)) {
                          setEditStep(1);
                          return;
                        }
                        if (!validateStep(2)) {
                          setEditStep(2);
                          return;
                        }
                      }
                      setEditStep(stepItem.num);
                    }}
                    className={`min-h-[44px] rounded-[10px] border px-3 py-2 text-[14px] font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      isActive
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--surface)]"
                        : isDone
                          ? "border-[var(--info-line)] bg-[var(--soft)] text-[var(--accent)]"
                          : "border-[var(--line)] bg-[var(--paper)] text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {isDone && <Check size={14} strokeWidth={2} aria-hidden="true" />}
                    <span>{stepItem.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {pendingRev && (
            <div className="rounded-[12px] border border-[var(--warning-line)] bg-[var(--warning-bg)] p-3.5 text-[14px] font-bold text-[var(--ink)]">
              Bạn đang chỉnh tiếp bản chờ duyệt (Phiên bản #{pendingRev.review_version})
            </div>
          )}

          {/* STEP 1/3: Immediate Self-Managed Teaching & Personal Experience */}
          {editStep === 1 && (
            <div className="space-y-6">
              {/* Group 1: Visibility, Formats, Areas */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-[18px] font-bold text-[var(--ink)]">Hiển thị, hình thức &amp; khu vực</h3>
                  <p className="text-[14px] text-[var(--muted)]">
                    Tất cả thông tin ở bước này được cập nhật trực tiếp lên hồ sơ ngay sau khi lưu, không cần chờ Quản trị viên duyệt.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px] font-bold text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={editor.is_public}
                      onChange={(e) => {
                        setDirty(true);
                        setEditor({ ...editor, is_public: e.target.checked });
                      }}
                      className="h-5 w-5 accent-[var(--accent)]"
                    />
                    <span>Hiển thị công khai hồ sơ trên danh sách tìm gia sư</span>
                  </label>
                  <FieldRuleNote changed={diffFlags.is_public} tier="immediate" />
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-[var(--ink)]">
                      Hình thức dạy <span className="text-[var(--error)]">*</span>
                    </span>
                    <FieldRuleNote changed={diffFlags.teaching_formats} tier="immediate" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(["online", "in_person"] as TeachingFormat[]).map((fmt) => {
                      const selected = editor.teaching_formats.includes(fmt);
                      return (
                        <button
                          key={fmt}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setDirty(true);
                            const nextFormats = selected
                              ? editor.teaching_formats.filter((f) => f !== fmt)
                              : [...editor.teaching_formats, fmt];
                            const hasInPerson = nextFormats.includes("in_person");
                            setFieldErrors((prev) => {
                              const nextErr = { ...prev };
                              delete nextErr.teaching_formats;
                              delete nextErr.teaching_areas;
                              return nextErr;
                            });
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
                          className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-[10px] border px-3.5 text-[14px] transition-colors ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--info-bg)] font-bold text-[var(--accent)]"
                              : "border-[var(--line)] bg-[var(--surface)] font-semibold text-[var(--ink)] hover:bg-[var(--soft)]"
                          }`}
                        >
                          {selected && <Check size={14} strokeWidth={2} aria-hidden="true" />}
                          <span>{TEACHING_FORMAT_LABELS[fmt]}</span>
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.teaching_formats && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.teaching_formats}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-[var(--ink)]">
                      Khu vực giảng dạy (17 quận/huyện TP.HCM)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <FieldRuleNote changed={diffFlags.teaching_areas} tier="immediate" />
                      {!editor.teaching_formats.includes("in_person") && (
                        <span className="text-[14px] text-[var(--muted)]">Không áp dụng</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {areaOptions.map((area) => {
                      const hasInPerson = editor.teaching_formats.includes("in_person");
                      const selected = hasInPerson
                        ? editor.teaching_areas.includes(area)
                        : editor.draft_teaching_areas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          disabled={!hasInPerson}
                          aria-pressed={selected}
                          onClick={() => {
                            setDirty(true);
                            const nextAreas = editor.teaching_areas.includes(area)
                              ? editor.teaching_areas.filter((a) => a !== area)
                              : [...editor.teaching_areas, area];
                            setFieldErrors((prev) => {
                              const nextErr = { ...prev };
                              delete nextErr.teaching_areas;
                              return nextErr;
                            });
                            setEditor({ ...editor, teaching_areas: nextAreas });
                          }}
                          className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-full border px-3.5 text-[14px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--info-bg)] font-bold text-[var(--accent)]"
                              : "border-[var(--line)] bg-[var(--surface)] font-semibold text-[var(--ink)] hover:bg-[var(--soft)]"
                          }`}
                        >
                          {selected && <Check size={14} strokeWidth={2} aria-hidden="true" />}
                          <span>{area}</span>
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.teaching_areas && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.teaching_areas}
                    </p>
                  )}
                </div>
              </div>

              {/* Group 2: Subjects, Grades, Gender */}
              <div className="border-t border-[var(--line)] pt-6 space-y-4">
                <h3 className="text-[18px] font-bold text-[var(--ink)]">Môn dạy, cấp học &amp; thông tin cơ bản</h3>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="profile_gender" className="text-[14px] font-bold text-[var(--ink)]">
                      Giới tính công khai
                    </label>
                    <FieldRuleNote changed={diffFlags.gender} tier="immediate" />
                  </div>
                  <select
                    id="profile_gender"
                    value={editor.gender}
                    onChange={(e) => {
                      setDirty(true);
                      setEditor({ ...editor, gender: e.target.value as GenderOption | "" });
                    }}
                    className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] text-[var(--ink)]"
                  >
                    <option value="">Chưa cung cấp</option>
                    {(Object.keys(GENDER_LABELS) as GenderOption[]).map((key) => (
                      <option key={key} value={key}>
                        {GENDER_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-[var(--ink)]">
                      Môn nhận dạy <span className="text-[var(--error)]">*</span>
                    </span>
                    <FieldRuleNote changed={diffFlags.subjects} tier="immediate" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_SUBJECT_OPTIONS.map((subj) => {
                      const selected = editor.subjects.includes(subj);
                      return (
                        <button
                          key={subj}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setDirty(true);
                            const next = selected
                              ? editor.subjects.filter((s) => s !== subj)
                              : [...editor.subjects, subj];
                            setFieldErrors((prev) => {
                              const nextErr = { ...prev };
                              delete nextErr.subjects;
                              return nextErr;
                            });
                            setEditor({ ...editor, subjects: next });
                          }}
                          className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-full border px-3.5 text-[14px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--info-bg)] font-bold text-[var(--accent)]"
                              : "border-[var(--line)] bg-[var(--surface)] font-semibold text-[var(--ink)] hover:bg-[var(--soft)]"
                          }`}
                        >
                          {selected && <Check size={14} strokeWidth={2} aria-hidden="true" />}
                          <span>{subj}</span>
                        </button>
                      );
                    })}
                    {customSubjects.map((subj) => (
                      <button
                        key={subj}
                        type="button"
                        aria-pressed="true"
                        aria-label={`Bỏ môn tự thêm ${subj}`}
                        onClick={() => {
                          setDirty(true);
                          setEditor({
                            ...editor,
                            subjects: editor.subjects.filter((s) => s !== subj),
                          });
                        }}
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[var(--info-bg)] px-3.5 text-[14px] font-bold text-[var(--accent)]"
                      >
                        <span>{subj}</span>
                        <X size={14} strokeWidth={2} aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={100}
                      value={editor.custom_subject}
                      onChange={(e) => setEditor({ ...editor, custom_subject: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const trimmed = editor.custom_subject.trim();
                          if (!trimmed) return;
                          setDirty(true);
                          setFieldErrors((prev) => {
                            const nextErr = { ...prev };
                            delete nextErr.subjects;
                            return nextErr;
                          });
                          setEditor({
                            ...editor,
                            subjects: editor.subjects.includes(trimmed)
                              ? editor.subjects
                              : [...editor.subjects, trimmed],
                            custom_subject: "",
                          });
                        }
                      }}
                      placeholder="Thêm môn dạy khác (ví dụ: Báo bài, Python)"
                      aria-label="Thêm môn dạy khác"
                      className="min-h-[44px] min-w-[200px] flex-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] text-[var(--ink)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const trimmed = editor.custom_subject.trim();
                        if (!trimmed) return;
                        setDirty(true);
                        setFieldErrors((prev) => {
                          const nextErr = { ...prev };
                          delete nextErr.subjects;
                          return nextErr;
                        });
                        setEditor({
                          ...editor,
                          subjects: editor.subjects.includes(trimmed)
                            ? editor.subjects
                            : [...editor.subjects, trimmed],
                          custom_subject: "",
                        });
                      }}
                      className="shared-button secondary tutor-btn-press"
                    >
                      Thêm
                    </button>
                  </div>
                  {fieldErrors.subjects && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.subjects}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-[var(--ink)]">
                      Khối / cấp học <span className="text-[var(--error)]">*</span>
                    </span>
                    <FieldRuleNote changed={diffFlags.grade_levels} tier="immediate" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {GRADE_LEVEL_OPTIONS.map((opt) => {
                      const selected = editor.grade_levels.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setDirty(true);
                            const next = selected
                              ? editor.grade_levels.filter((g) => g !== opt.value)
                              : [...editor.grade_levels, opt.value];
                            setFieldErrors((prev) => {
                              const nextErr = { ...prev };
                              delete nextErr.grade_levels;
                              return nextErr;
                            });
                            setEditor({ ...editor, grade_levels: next });
                          }}
                          className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-[10px] border px-3 text-[14px] transition-colors ${
                            selected
                              ? "border-[var(--accent)] bg-[var(--info-bg)] font-bold text-[var(--accent)]"
                              : "border-[var(--line)] bg-[var(--surface)] font-semibold text-[var(--ink)] hover:bg-[var(--soft)]"
                          }`}
                        >
                          {selected && <Check size={14} strokeWidth={2} aria-hidden="true" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  {fieldErrors.grade_levels && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.grade_levels}
                    </p>
                  )}
                </div>
              </div>

              {/* Group 3: Bio, Methods, Strengths & Multi-Entry Teaching Experience */}
              <div className="border-t border-[var(--line)] pt-6 space-y-4">
                <h3 className="text-[18px] font-bold text-[var(--ink)]">
                  Giới thiệu, phương pháp &amp; kinh nghiệm cá nhân
                </h3>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="edit_bio" className="text-[14px] font-bold text-[var(--ink)]">
                      Giới thiệu bản thân <span className="text-[var(--error)]">*</span>
                    </label>
                    <FieldRuleNote changed={diffFlags.bio} tier="immediate" />
                  </div>
                  <textarea
                    id="edit_bio"
                    rows={3}
                    maxLength={3000}
                    value={editor.bio}
                    aria-invalid={Boolean(fieldErrors.bio)}
                    onChange={(e) => {
                      setDirty(true);
                      setFieldErrors((prev) => {
                        const nextErr = { ...prev };
                        delete nextErr.bio;
                        return nextErr;
                      });
                      setEditor({ ...editor, bio: e.target.value });
                    }}
                    className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-[15px] text-[var(--ink)]"
                  />
                  {fieldErrors.bio && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.bio}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="edit_methods" className="text-[14px] font-bold text-[var(--ink)]">
                      Phương pháp giảng dạy <span className="text-[var(--error)]">*</span>
                    </label>
                    <FieldRuleNote changed={diffFlags.teaching_methods} tier="immediate" />
                  </div>
                  <textarea
                    id="edit_methods"
                    rows={3}
                    maxLength={3000}
                    value={editor.teaching_methods}
                    aria-invalid={Boolean(fieldErrors.teaching_methods)}
                    onChange={(e) => {
                      setDirty(true);
                      setFieldErrors((prev) => {
                        const nextErr = { ...prev };
                        delete nextErr.teaching_methods;
                        return nextErr;
                      });
                      setEditor({ ...editor, teaching_methods: e.target.value });
                    }}
                    className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-[15px] text-[var(--ink)]"
                  />
                  {fieldErrors.teaching_methods && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.teaching_methods}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="edit_strengths" className="text-[14px] font-bold text-[var(--ink)]">
                      Điểm mạnh (tùy chọn)
                    </label>
                    <FieldRuleNote changed={diffFlags.strengths} tier="immediate" />
                  </div>
                  <textarea
                    id="edit_strengths"
                    rows={2}
                    maxLength={2000}
                    value={editor.strengths}
                    onChange={(e) => {
                      setDirty(true);
                      setEditor({ ...editor, strengths: e.target.value });
                    }}
                    className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-[15px] text-[var(--ink)]"
                  />
                </div>

                {/* Multi-Entry Experience Checklist */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-[14px] font-bold text-[var(--ink)]">
                      <input
                        type="checkbox"
                        checked={editor.has_experience}
                        onChange={(e) => {
                          setDirty(true);
                          const checked = e.target.checked;
                          setFieldErrors((prev) => {
                            const nextErr = { ...prev };
                            Object.keys(nextErr).forEach((k) => {
                              if (k.startsWith("exp_")) delete nextErr[k];
                            });
                            return nextErr;
                          });
                          setEditor({
                            ...editor,
                            has_experience: checked,
                            experience_items:
                              checked && editor.experience_items.length === 0
                                ? [{ id: `exp-${Date.now()}`, workplace: "", period: "", summary: "" }]
                                : editor.experience_items,
                          });
                        }}
                        className="h-5 w-5 accent-[var(--accent)]"
                      />
                      <span>Đã có kinh nghiệm giảng dạy</span>
                    </label>
                    <FieldRuleNote changed={diffFlags.experience} tier="immediate" />
                  </div>

                  {editor.has_experience && (
                    <div className="space-y-4">
                      {editor.experience_items.map((item, idx) => (
                        <div
                          key={item.id}
                          className={
                            idx === 0
                              ? "space-y-3 pt-1"
                              : "space-y-3 border-t border-[var(--soft)] pt-4"
                          }
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[14px] font-bold text-[var(--ink)]">
                              Mốc kinh nghiệm #{idx + 1}
                            </span>
                            {editor.experience_items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDirty(true);
                                  setFieldErrors((prev) => {
                                    const nextErr = { ...prev };
                                    Object.keys(nextErr).forEach((k) => {
                                      if (k.startsWith("exp_")) delete nextErr[k];
                                    });
                                    return nextErr;
                                  });
                                  setEditor({
                                    ...editor,
                                    experience_items: editor.experience_items.filter((_, i) => i !== idx),
                                  });
                                }}
                                className="shared-button ghost px-2.5 text-[14px] text-[var(--error)]"
                              >
                                <X size={14} strokeWidth={2} aria-hidden="true" />
                                Xóa mục
                              </button>
                            )}
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                              <label htmlFor={`edit_exp_workplace_${idx}`} className="block text-[14px] font-bold text-[var(--ink)]">
                                Nơi giảng dạy / Đơn vị <span className="text-[var(--error)]">*</span>
                              </label>
                              <input
                                ref={(el) => {
                                  expInputRefs.current[idx] = el;
                                }}
                                id={`edit_exp_workplace_${idx}`}
                                type="text"
                                maxLength={200}
                                placeholder="Ví dụ: Gia sư tự do Quận 5, Trung tâm Toán..."
                                value={item.workplace}
                                aria-invalid={Boolean(fieldErrors[`exp_workplace_${idx}`])}
                                onChange={(e) => {
                                  setDirty(true);
                                  setFieldErrors((prev) => {
                                    const nextErr = { ...prev };
                                    delete nextErr[`exp_workplace_${idx}`];
                                    return nextErr;
                                  });
                                  const nextItems = editor.experience_items.map((row, i) =>
                                    i === idx ? { ...row, workplace: e.target.value } : row
                                  );
                                  setEditor({ ...editor, experience_items: nextItems });
                                }}
                                className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] text-[var(--ink)]"
                              />
                              {fieldErrors[`exp_workplace_${idx}`] && (
                                <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                                  {fieldErrors[`exp_workplace_${idx}`]}
                                </p>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              <label htmlFor={`edit_exp_period_${idx}`} className="block text-[14px] font-bold text-[var(--ink)]">
                                Khoảng thời gian <span className="text-[var(--error)]">*</span>
                              </label>
                              <input
                                id={`edit_exp_period_${idx}`}
                                type="text"
                                maxLength={120}
                                placeholder="Ví dụ: 06/2024 – nay hoặc 09/2023 – 05/2024"
                                value={item.period}
                                aria-invalid={Boolean(fieldErrors[`exp_period_${idx}`])}
                                onChange={(e) => {
                                  setDirty(true);
                                  setFieldErrors((prev) => {
                                    const nextErr = { ...prev };
                                    delete nextErr[`exp_period_${idx}`];
                                    return nextErr;
                                  });
                                  const nextItems = editor.experience_items.map((row, i) =>
                                    i === idx ? { ...row, period: e.target.value } : row
                                  );
                                  setEditor({ ...editor, experience_items: nextItems });
                                }}
                                className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] text-[var(--ink)]"
                              />
                              {fieldErrors[`exp_period_${idx}`] && (
                                <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                                  {fieldErrors[`exp_period_${idx}`]}
                                </p>
                              )}
                            </div>

                            <div className="space-y-1.5 sm:col-span-2">
                              <label htmlFor={`edit_exp_summary_${idx}`} className="block text-[14px] font-bold text-[var(--ink)]">
                                Mô tả công việc / kết quả (tùy chọn)
                              </label>
                              <textarea
                                id={`edit_exp_summary_${idx}`}
                                rows={2}
                                maxLength={500}
                                placeholder="Ví dụ: Kèm 1-1 môn Toán lớp 6, 7; giúp học sinh nắm chắc kiến thức nền..."
                                value={item.summary || ""}
                                onChange={(e) => {
                                  setDirty(true);
                                  const nextItems = editor.experience_items.map((row, i) =>
                                    i === idx ? { ...row, summary: e.target.value } : row
                                  );
                                  setEditor({ ...editor, experience_items: nextItems });
                                }}
                                className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-[15px] text-[var(--ink)]"
                              />
                            </div>
                          </div>
                        </div>
                      ))}

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          disabled={editor.experience_items.length >= 5}
                          onClick={() => {
                            if (editor.experience_items.length >= 5) return;
                            const nextIdx = editor.experience_items.length;
                            pendingExpFocusIdxRef.current = nextIdx;
                            setDirty(true);
                            setEditor({
                              ...editor,
                              experience_items: [
                                ...editor.experience_items,
                                { id: `exp-${Date.now()}`, workplace: "", period: "", summary: "" },
                              ],
                            });
                          }}
                          className="shared-button secondary tutor-btn-press"
                        >
                          <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                          Thêm mốc kinh nghiệm
                        </button>
                        <span className="text-[14px] text-[var(--muted)] tb-tabular">
                          Đã kê khai {editor.experience_items.length}/5 mốc kinh nghiệm.
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2/3: Admin-Moderated Fields (3x4 Portrait, CCCD Name, Education & Inline Credential Gallery) */}
          {editStep === 2 && (
            <div className="space-y-6">
              {/* Group 1: Portrait & CCCD Name */}
              <div className="space-y-4">
                <div>
                  <h3 className="text-[18px] font-bold text-[var(--ink)]">Ảnh thẻ đại diện &amp; định danh CCCD</h3>
                  <p className="text-[14px] text-[var(--muted)]">
                    Các thay đổi liên quan đến ảnh thẻ, CCCD, học vấn và bằng chứng dạy học sẽ gửi Quản trị viên xét duyệt; hồ sơ công khai giữ nguyên bản đã duyệt trong thời gian chờ.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="w-[104px] aspect-[3/4] shrink-0 overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--soft)] flex items-center justify-center">
                    {(editor.tutor_avatar_url || data.avatar_url) && !editAvatarFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={editor.tutor_avatar_url || data.avatar_url}
                        alt="Ảnh thẻ gia sư 3×4"
                        onError={() => setEditAvatarFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-[15px] font-bold text-[var(--accent)]">
                        {getInitials(data.display_name || "GS")}
                      </span>
                    )}
                  </div>

                  <div className="min-w-[240px] flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[14px] font-bold text-[var(--ink)]">
                        Ảnh thẻ đại diện gia sư (tỉ lệ 3×4)
                      </span>
                      <FieldRuleNote changed={diffFlags.tutor_avatar_url} tier="reviewed" />
                    </div>
                    <p className="text-[14px] text-[var(--muted)]">
                      Tự động cắt chuẩn 3×4 khi tải lên.
                    </p>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      tabIndex={-1}
                      accept="image/jpeg,image/png"
                      onChange={handleSelectAvatarFile}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={uploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="shared-button secondary tutor-btn-press"
                    >
                      <Camera size={16} strokeWidth={1.75} aria-hidden="true" />
                      {uploadingAvatar ? "Đang tải ảnh thẻ…" : "Đổi ảnh thẻ 3×4"}
                    </button>
                    {avatarUploadError && (
                      <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                        {avatarUploadError}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="edit_declared_name" className="text-[14px] font-bold text-[var(--ink)]">
                      Họ và tên theo CCCD (riêng tư) <span className="text-[var(--error)]">*</span>
                    </label>
                    <FieldRuleNote changed={diffFlags.proposed_declared_full_name} tier="reviewed" />
                  </div>
                  <input
                    id="edit_declared_name"
                    type="text"
                    maxLength={120}
                    value={editor.proposed_declared_full_name}
                    aria-invalid={Boolean(fieldErrors.proposed_declared_full_name)}
                    onChange={(e) => {
                      setDirty(true);
                      setFieldErrors((prev) => {
                        const nextErr = { ...prev };
                        delete nextErr.proposed_declared_full_name;
                        return nextErr;
                      });
                      setEditor({ ...editor, proposed_declared_full_name: e.target.value });
                    }}
                    className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] text-[var(--ink)]"
                  />
                  {fieldErrors.proposed_declared_full_name && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.proposed_declared_full_name}
                    </p>
                  )}
                </div>
              </div>

              {/* Group 2: Education & Institution */}
              <div className="border-t border-[var(--line)] pt-6 space-y-4">
                <h3 className="text-[18px] font-bold text-[var(--ink)]">
                  Trình độ học vấn &amp; đơn vị đào tạo / công tác
                </h3>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="edit_applicant_group" className="text-[14px] font-bold text-[var(--ink)]">
                      Hiện là <span className="text-[var(--error)]">*</span>
                    </label>
                    <FieldRuleNote changed={diffFlags.proposed_applicant_group} tier="reviewed" />
                  </div>
                  <select
                    id="edit_applicant_group"
                    value={editor.proposed_applicant_group}
                    onChange={(e) => {
                      setDirty(true);
                      setEditor({ ...editor, proposed_applicant_group: e.target.value as ApplicantGroup });
                    }}
                    className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] text-[var(--ink)]"
                  >
                    <option value="student">{APPLICANT_GROUP_LABELS.student}</option>
                    <option value="professional">{APPLICANT_GROUP_LABELS.professional}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="edit_institution" className="text-[14px] font-bold text-[var(--ink)]">
                      {editor.proposed_applicant_group === "student"
                        ? "Trường học / Đại học đang theo học"
                        : "Trường tốt nghiệp / Đơn vị công tác"}{" "}
                      <span className="text-[var(--error)]">*</span>
                    </label>
                    <FieldRuleNote changed={diffFlags.proposed_institution} tier="reviewed" />
                  </div>
                  <input
                    id="edit_institution"
                    type="text"
                    maxLength={200}
                    list="tutor-institution-presets"
                    value={editor.proposed_institution}
                    aria-invalid={Boolean(fieldErrors.proposed_institution)}
                    onChange={(e) => {
                      setDirty(true);
                      setFieldErrors((prev) => {
                        const nextErr = { ...prev };
                        delete nextErr.proposed_institution;
                        return nextErr;
                      });
                      setEditor({ ...editor, proposed_institution: e.target.value });
                    }}
                    className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] text-[var(--ink)]"
                  />
                  <datalist id="tutor-institution-presets">
                    {COMMON_TUTOR_INSTITUTIONS.map((inst) => (
                      <option key={inst} value={inst} />
                    ))}
                  </datalist>
                  {fieldErrors.proposed_institution && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.proposed_institution}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="edit_academic_details" className="text-[14px] font-bold text-[var(--ink)]">
                      Học vấn / Chuyên môn &amp; Chi tiết bằng cấp <span className="text-[var(--error)]">*</span>
                    </label>
                    <FieldRuleNote changed={diffFlags.proposed_academic_details} tier="reviewed" />
                  </div>
                  <textarea
                    id="edit_academic_details"
                    rows={4}
                    maxLength={1500}
                    value={editor.proposed_academic_details}
                    aria-invalid={Boolean(fieldErrors.proposed_academic_details)}
                    onChange={(e) => {
                      setDirty(true);
                      setFieldErrors((prev) => {
                        const nextErr = { ...prev };
                        delete nextErr.proposed_academic_details;
                        return nextErr;
                      });
                      setEditor({ ...editor, proposed_academic_details: e.target.value });
                    }}
                    className="w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] p-3 text-[15px] text-[var(--ink)]"
                  />
                  {fieldErrors.proposed_academic_details && (
                    <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                      {fieldErrors.proposed_academic_details}
                    </p>
                  )}
                </div>
              </div>

              {/* Group 3: Inline Visual Gallery of Stored & New Verification Credentials */}
              <div className="border-t border-[var(--line)] pt-6 space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[18px] font-bold text-[var(--ink)]">
                      Hình ảnh CCCD, thẻ sinh viên, bằng cấp &amp; bằng chứng dạy học
                    </h3>
                    <FieldRuleNote
                      changed={diffFlags.new_credentials || pendingCredentials.length > 0}
                      tier="reviewed"
                    />
                  </div>
                  <p className="text-[14px] text-[var(--muted)]">
                    Tệp đã lưu bên dưới vẫn được giữ nguyên; bạn có thể kiểm tra trực tiếp ảnh hiện tại hoặc tải bổ sung CCCD, thẻ sinh viên, bằng cấp, bằng chứng dạy học mới để Quản trị viên xác minh.
                  </p>
                </div>

                {/* Stored Credentials Inline Thumbnail Gallery */}
                <div className="space-y-2">
                  <p className="text-[14px] font-bold text-[var(--ink)] tb-tabular">
                    Giấy tờ hiện đang lưu ({verifiedCredentials.length} tệp)
                  </p>
                  {verifiedCredentials.length > 0 ? (
                    <>
                      <p className="text-[14px] text-[var(--muted)]">
                        Ảnh CCCD, thẻ sinh viên và giấy tờ đang lưu hiển thị trực tiếp bên dưới; bấm vào từng hình để phóng to kiểm tra.
                      </p>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {verifiedCredentials.map((cred) => {
                          const entry = signedThumbUrls[cred.id];
                          return renderGalleryCard({
                            keyId: cred.id,
                            category: cred.category,
                            fileName: cred.file_name,
                            mimeType: cred.mime_type,
                            sizeLabel: formatFileSizeBytes(cred.file_size_bytes),
                            imageUrl: entry?.status === "loaded" ? entry.url : undefined,
                            loadingUrl: cred.mime_type !== "application/pdf" && (!entry || entry.status === "loading"),
                            errorUrl: entry?.status === "error",
                            onImageError: () => refreshCredentialThumb(cred.id),
                            onPreview: () =>
                              setPreviewTarget({
                                id: cred.id,
                                file_name: cred.file_name,
                                mime_type: cred.mime_type,
                              }),
                          });
                        })}
                      </div>
                    </>
                  ) : (
                    <p className="text-[14px] text-[var(--muted)]">
                      Chưa tìm thấy tệp minh chứng cũ nào trên hồ sơ.
                    </p>
                  )}
                </div>

                {/* Upload New File Picker */}
                <div className="grid gap-4 sm:grid-cols-2 items-end pt-2">
                  <div className="space-y-1.5">
                    <label htmlFor="upload_cred_category" className="block text-[14px] font-bold text-[var(--ink)]">
                      Loại giấy tờ muốn tải lên
                    </label>
                    <select
                      id="upload_cred_category"
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value as CredentialCategory)}
                      className="w-full min-h-[44px] rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-[15px] text-[var(--ink)]"
                    >
                      {uploadCategoryOptions.map((cat) => (
                        <option key={cat} value={cat}>
                          {CREDENTIAL_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <input
                      ref={newCredInputRef}
                      type="file"
                      tabIndex={-1}
                      multiple
                      accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                      onChange={(e) => void handleSelectNewCredentials(e.target.files)}
                      className="sr-only"
                      aria-label="Chọn tệp giấy tờ xác minh tải lên"
                    />
                    <button
                      type="button"
                      disabled={uploadingCred}
                      onClick={() => newCredInputRef.current?.click()}
                      className="shared-button secondary tutor-btn-press w-full justify-center"
                    >
                      <UploadCloud size={16} strokeWidth={1.75} aria-hidden="true" />
                      {uploadingCred ? "Đang tải tệp lên…" : "Chọn tệp tải lên (PDF/PNG/JPG ≤ 10 MB)"}
                    </button>
                  </div>
                </div>

                {credUploadError && (
                  <p role="alert" className="text-[14px] font-semibold text-[var(--error)]">
                    {credUploadError}
                  </p>
                )}

                {/* Pending Server Credentials + Newly Staged Files Gallery */}
                {(pendingCredentials.length > 0 || newFiles.length > 0) ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-[14px] font-bold text-[var(--ink)] tb-tabular">
                      Giấy tờ mới đính kèm chờ duyệt ({pendingCredentials.length + newFiles.length} tệp)
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {pendingCredentials.map((cred) => {
                        const entry = signedThumbUrls[cred.id];
                        return renderGalleryCard({
                          keyId: `pending-${cred.id}`,
                          category: cred.category,
                          fileName: cred.file_name,
                          mimeType: cred.mime_type,
                          sizeLabel: formatFileSizeBytes(cred.file_size_bytes),
                          imageUrl: entry?.status === "loaded" ? entry.url : undefined,
                          loadingUrl: cred.mime_type !== "application/pdf" && (!entry || entry.status === "loading"),
                          errorUrl: entry?.status === "error",
                          isPending: true,
                          removing: deactivatingId === cred.id,
                          onImageError: () => refreshCredentialThumb(cred.id),
                          onPreview: () =>
                            setPreviewTarget({
                              id: cred.id,
                              file_name: cred.file_name,
                              mime_type: cred.mime_type,
                            }),
                          onRemove: () => setConfirmDeactivateCred(cred),
                        });
                      })}

                      {newFiles.map((file, idx) =>
                        renderGalleryCard({
                          keyId: `staged-${file.storage_path}-${idx}`,
                          category: file.category,
                          fileName: file.file_name,
                          mimeType: file.mime_type,
                          sizeLabel: formatFileSizeBytes(file.file_size_bytes),
                          imageUrl: file.localObjectUrl,
                          loadingUrl: false,
                          isPending: true,
                          onPreview: () =>
                            setPreviewTarget({
                              id: file.id,
                              file_name: file.file_name,
                              mime_type: file.mime_type,
                              localObjectUrl: file.localObjectUrl,
                            }),
                          onRemove: () => {
                            revokeSingleObjectUrl(file.localObjectUrl);
                            setDirty(true);
                            setNewFiles((prev) => prev.filter((_, i) => i !== idx));
                          },
                        })
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-[14px] text-[var(--muted)]">
                    Chưa có tệp mới nào được chọn trong lần chỉnh sửa này.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 3/3: Flat 2-Group Review Ledger (NO Top 2-Box Summary Grid) */}
          {editStep === 3 && (
            <div className="space-y-6">
              {/* Group 1: Immediate Changes */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-[18px] font-bold text-[var(--ink)]">1. Thông tin cập nhật ngay khi lưu</h3>
                  <p className="text-[14px] text-[var(--muted)]">
                    Áp dụng trực tiếp lên hồ sơ gia sư của bạn, không cần chờ Quản trị viên duyệt.
                  </p>
                </div>

                <dl className="grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      label: "Hiển thị công khai",
                      changed: diffFlags.is_public,
                      newVal: editor.is_public ? "Đang hiển thị công khai" : "Tạm ẩn khỏi danh sách",
                      oldVal: prof.is_public ? "Đang hiển thị công khai" : "Tạm ẩn khỏi danh sách",
                    },
                    {
                      label: "Hình thức dạy",
                      changed: diffFlags.teaching_formats,
                      newVal: editor.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", "),
                      oldVal: prof.teaching_formats.map((f) => TEACHING_FORMAT_LABELS[f]).join(", "),
                    },
                    {
                      label: "Khu vực giảng dạy",
                      changed: diffFlags.teaching_areas,
                      spanFull: true,
                      newVal: editor.teaching_formats.includes("in_person")
                        ? editor.teaching_areas.join(", ")
                        : "Không áp dụng",
                      oldVal: prof.teaching_formats.includes("in_person")
                        ? prof.teaching_areas.join(", ")
                        : "Không áp dụng",
                    },
                    {
                      label: "Giới tính",
                      changed: diffFlags.gender,
                      newVal: formatGenderLabel((editor.gender || null) as GenderOption | null),
                      oldVal: formatGenderLabel(prof.approved_gender),
                    },
                    {
                      label: "Môn học",
                      changed: diffFlags.subjects,
                      newVal: editor.subjects.join(", "),
                      oldVal: prof.approved_subjects.join(", "),
                    },
                    {
                      label: "Cấp học",
                      changed: diffFlags.grade_levels,
                      spanFull: true,
                      newVal: editor.grade_levels.map((g) => GRADE_LEVEL_LABELS[g] || g).join(", "),
                      oldVal: prof.approved_grade_levels.map((g) => GRADE_LEVEL_LABELS[g] || g).join(", "),
                    },
                    {
                      label: "Kinh nghiệm giảng dạy",
                      changed: diffFlags.experience,
                      spanFull: true,
                      isProse: true,
                      newVal: formatExperienceSummaryText(editor.has_experience, editor.experience_items),
                      oldVal: formatExperienceSummaryText(prof.approved_has_experience, baselineExpItems).replace(/\n/g, " · "),
                    },
                    {
                      label: "Giới thiệu",
                      changed: diffFlags.bio,
                      spanFull: true,
                      isProse: true,
                      newVal: editor.bio.trim(),
                      oldVal: prof.approved_bio,
                    },
                    {
                      label: "Phương pháp giảng dạy",
                      changed: diffFlags.teaching_methods,
                      isProse: true,
                      newVal: editor.teaching_methods.trim(),
                      oldVal: prof.approved_teaching_methods,
                    },
                    {
                      label: "Điểm mạnh",
                      changed: diffFlags.strengths,
                      isProse: true,
                      newVal: editor.strengths.trim() || "Chưa bổ sung",
                      oldVal: prof.approved_strengths || "Chưa bổ sung",
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={`${row.spanFull ? "sm:col-span-2" : ""} ${
                        row.changed
                          ? "rounded-[12px] border border-[var(--success-line)] bg-[var(--success-bg)] p-3.5"
                          : "border-b border-[var(--soft)] py-2.5"
                      }`}
                    >
                      <dt className="flex flex-wrap items-center justify-between gap-2 text-[14px] font-semibold text-[var(--muted)]">
                        <span>{row.label}</span>
                        <FieldRuleNote changed={row.changed} tier="immediate" mode="review" />
                      </dt>
                      <dd
                        className={`mt-1 text-[15px] text-[var(--ink)] ${
                          row.isProse ? "max-w-[72ch] whitespace-pre-line font-normal" : "font-bold"
                        }`}
                      >
                        {row.newVal}
                      </dd>
                      {row.changed && (
                        <dd className="mt-1 text-[14px] text-[var(--muted)]">Trước đó: {row.oldVal}</dd>
                      )}
                    </div>
                  ))}
                </dl>
              </div>

              {/* Group 2: Admin-Moderated Changes */}
              <div className="border-t border-[var(--line)] pt-6 space-y-3">
                <div>
                  <h3 className="text-[18px] font-bold text-[var(--ink)]">2. Thông tin &amp; giấy tờ gửi Quản trị viên duyệt</h3>
                  <p className="text-[14px] text-[var(--muted)]">
                    Chỉ các mục liên quan tới ảnh thẻ, định danh CCCD, học vấn và giấy tờ mới cần Quản trị viên đối chiếu.
                  </p>
                </div>

                <dl className="grid gap-3 sm:grid-cols-2">
                  {diffFlags.tutor_avatar_url && (
                    <div className="sm:col-span-2 rounded-[12px] border border-[var(--warning-line)] bg-[var(--warning-bg)] p-3.5">
                      <dt className="flex flex-wrap items-center justify-between gap-2 text-[14px] font-semibold text-[var(--muted)]">
                        <span>Ảnh thẻ gia sư 3×4</span>
                        <FieldRuleNote changed tier="reviewed" mode="review" />
                      </dt>
                      <dd className="mt-1 text-[15px] font-bold text-[var(--ink)]">Đã thay ảnh thẻ 3×4 mới</dd>
                      <dd className="mt-1 text-[14px] text-[var(--muted)]">Đang hiển thị: Ảnh thẻ đã duyệt hiện tại</dd>
                    </div>
                  )}

                  {[
                    {
                      label: "Họ và tên CCCD (riêng tư)",
                      changed: diffFlags.proposed_declared_full_name,
                      newVal: editor.proposed_declared_full_name.trim(),
                      oldVal: resolvedDeclaredName,
                    },
                    {
                      label: "Hiện là",
                      changed: diffFlags.proposed_applicant_group,
                      newVal: APPLICANT_GROUP_LABELS[editor.proposed_applicant_group],
                      oldVal: APPLICANT_GROUP_LABELS[prof.approved_applicant_group],
                    },
                    {
                      label: "Trường / Đơn vị",
                      changed: diffFlags.proposed_institution,
                      spanFull: true,
                      newVal: editor.proposed_institution.trim(),
                      oldVal: prof.approved_institution,
                    },
                    {
                      label: "Học vấn / Chuyên môn",
                      changed: diffFlags.proposed_academic_details,
                      spanFull: true,
                      isProse: true,
                      newVal: editor.proposed_academic_details.trim(),
                      oldVal: prof.approved_academic_details,
                    },
                    {
                      label: "Giấy tờ minh chứng mới đính kèm",
                      changed: newFiles.length > 0 || pendingCredentials.length > 0,
                      spanFull: true,
                      newVal:
                        newFiles.length + pendingCredentials.length > 0
                          ? [...pendingCredentials, ...newFiles]
                              .map((c) => `${CREDENTIAL_CATEGORY_LABELS[c.category] || c.category} (${c.file_name})`)
                              .join(" · ")
                          : "Không có tệp mới",
                      oldVal:
                        pendingCredentials.length > 0
                          ? pendingCredentials
                              .map((c) => `${CREDENTIAL_CATEGORY_LABELS[c.category] || c.category} (${c.file_name})`)
                              .join(" · ")
                          : "Chưa đính kèm tệp bổ sung",
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={`${row.spanFull ? "sm:col-span-2" : ""} ${
                        row.changed
                          ? "rounded-[12px] border border-[var(--warning-line)] bg-[var(--warning-bg)] p-3.5"
                          : "border-b border-[var(--soft)] py-2.5"
                      }`}
                    >
                      <dt className="flex flex-wrap items-center justify-between gap-2 text-[14px] font-semibold text-[var(--muted)]">
                        <span>{row.label}</span>
                        <FieldRuleNote changed={row.changed} tier="reviewed" mode="review" />
                      </dt>
                      <dd
                        className={`mt-1 text-[15px] text-[var(--ink)] ${
                          row.isProse ? "max-w-[72ch] whitespace-pre-line font-normal" : "font-bold"
                        }`}
                      >
                        {row.newVal}
                      </dd>
                      {row.changed && row.oldVal !== row.newVal && (
                        <dd className="mt-1 text-[14px] text-[var(--muted)]">Đang hiển thị: {row.oldVal}</dd>
                      )}
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          )}

          {/* Wizard Footer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
            <div className="flex flex-wrap gap-2">
              {editStep > 1 && (
                <button
                  type="button"
                  disabled={wizardBusy}
                  onClick={() => setEditStep((s) => (s === 3 ? 2 : 1))}
                  className="shared-button secondary tutor-btn-press"
                >
                  <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                  Quay lại
                </button>
              )}
              <button
                type="button"
                disabled={wizardBusy}
                onClick={() => {
                  if (dirty) {
                    setDiscardConfirmOpen(true);
                  } else {
                    if (accountId) clearRecoveryRecord(accountId, "tutor_profile_save");
                    revokeAllObjectUrls();
                    setUncertainState(null);
                    setEditor(null);
                    setNewFiles([]);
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
                disabled={wizardBusy}
                onClick={() => {
                  const cur = editStep === 1 ? 1 : 2;
                  if (validateStep(cur)) {
                    setEditStep(cur === 1 ? 2 : 3);
                  }
                }}
                className="shared-button tutor-btn-press"
              >
                <span>Tiếp tục</span>
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={wizardBusy || Boolean(uncertainState && !uncertainState.confirmedAbsent)}
                onClick={() => void executeSave(saveOpId)}
                className="shared-button tutor-btn-press min-w-[150px]"
              >
                <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
                {saving ? "Đang lưu…" : "Lưu hồ sơ"}
              </button>
            )}
          </div>
        </section>
      ) : null}

      {confirmDeactivateCred && (
        <Dialog
          title="Xác nhận gỡ giấy tờ chờ duyệt"
          onClose={() => {
            if (!deactivatingId) setConfirmDeactivateCred(null);
          }}
        >
          <p className="mb-5 text-[15px] text-[var(--muted)]">
            Tệp <strong>{confirmDeactivateCred.file_name}</strong> đang đính kèm trong bản cập nhật chờ duyệt sẽ được gỡ ngay khỏi hàng đợi xét duyệt mà không ảnh hưởng tới các giấy tờ đã duyệt trước đó. Bạn có chắc muốn gỡ tệp này?
          </p>
          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              type="button"
              disabled={Boolean(deactivatingId)}
              onClick={() => setConfirmDeactivateCred(null)}
              className="shared-button secondary tutor-btn-press"
            >
              Giữ lại tệp
            </button>
            <button
              type="button"
              disabled={Boolean(deactivatingId)}
              onClick={() => void confirmAndDeactivatePendingFile(confirmDeactivateCred)}
              className="shared-button tutor-btn-press border-[var(--error)] bg-[var(--error)] text-white"
            >
              {deactivatingId ? "Đang gỡ…" : "Xác nhận gỡ tệp"}
            </button>
          </div>
        </Dialog>
      )}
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
          if (accountId) clearRecoveryRecord(accountId, "tutor_profile_save");
          revokeAllObjectUrls();
          setUncertainState(null);
          setEditor(null);
          setDirty(false);
          setEditing(false);
          setNewFiles([]);
          router.refresh();
        }}
      />
    </div>
  );
}
