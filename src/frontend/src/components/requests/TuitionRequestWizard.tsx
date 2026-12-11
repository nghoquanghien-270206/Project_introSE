"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Info, ShieldCheck, Sparkles, X } from "lucide-react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TimePicker24h } from "@/components/requests/TimePicker24h";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import { getPublicTutorDetail } from "@/lib/tutors/api";
import type { PublicTutorSummary } from "@/lib/tutors/types";
import { useWizardLeaveGuard } from "@/lib/tuition/useWizardLeaveGuard";
import {
  publishTuitionRequest,
  reconcileRequestByPublicationKey,
  TuitionApiError,
  TuitionOutcomeUnknownError,
} from "@/lib/tuition/api";
import {
  DAY_LABEL_BY_VALUE,
  DAY_OPTIONS,
  DISTRICT_OPTIONS,
  GRADE_LABEL_BY_VALUE,
  GRADE_OPTIONS,
  normalizeAreaName,
  SUBJECT_OPTIONS,
  type DayOfWeek,
  type GradeLevel,
  type LearningMode,
} from "@/lib/tuition/constants";
import {
  addMinutesToHhmm,
  computeFourWeekEstimateFromDraft,
  computeSameDayTimeBounds,
  computeSlotDurationMinutes,
  createInitialWizardDraft,
  extractSelectedSlots,
  formatDurationMinutes,
  formatVnd,
  FOUR_WEEK_ESTIMATE_DISCLAIMER,
  parseAdditionalSubjects,
  subtractMinutesFromHhmm,
  validateStep1,
  validateStep2,
  type RequestWizardDraft,
} from "@/lib/tuition/formatters";

type SlotAnchor = "start" | "end";

const STEP_LABELS = ["Thông tin lớp học", "Lịch học mong muốn", "Kiểm tra & đăng"] as const;

function createUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function recalculateFixedSlotsForDuration(
  slots: RequestWizardDraft["fixedSlots"],
  anchors: Partial<Record<DayOfWeek, SlotAnchor>>,
  durationMinutes: number,
): {
  nextSlots: RequestWizardDraft["fixedSlots"];
  nextOverflow: Partial<Record<DayOfWeek, string>>;
} {
  const nextSlots: RequestWizardDraft["fixedSlots"] = { ...slots };
  const nextOverflow: Partial<Record<DayOfWeek, string>> = {};
  if (!Number.isInteger(durationMinutes) || durationMinutes <= 0 || durationMinutes > 1440) {
    return { nextSlots, nextOverflow };
  }

  for (const [dayKey, slot] of Object.entries(slots) as Array<
    [DayOfWeek, { start_time: string; end_time: string } | undefined]
  >) {
    if (!slot) continue;
    const anchor: SlotAnchor = anchors[dayKey] ?? "start";
    const dayLabel = DAY_LABEL_BY_VALUE[dayKey];
    if (anchor === "end") {
      if (!slot.end_time) continue;
      const computedStart = subtractMinutesFromHhmm(slot.end_time, durationMinutes);
      if (computedStart) {
        nextSlots[dayKey] = { start_time: computedStart, end_time: slot.end_time };
      } else {
        nextSlots[dayKey] = { start_time: "", end_time: slot.end_time };
        nextOverflow[dayKey] =
          `${dayLabel}: giờ bắt đầu lùi qua 00:00 trong cùng ngày. Vui lòng chọn giờ kết thúc muộn hơn hoặc giảm thời lượng/buổi.`;
      }
    } else {
      if (!slot.start_time) continue;
      const computedEnd = addMinutesToHhmm(slot.start_time, durationMinutes);
      if (computedEnd) {
        nextSlots[dayKey] = { start_time: slot.start_time, end_time: computedEnd };
      } else {
        nextSlots[dayKey] = { start_time: slot.start_time, end_time: "" };
        nextOverflow[dayKey] =
          `${dayLabel}: giờ kết thúc vượt quá 23:59 trong cùng ngày. Vui lòng chọn giờ bắt đầu sớm hơn hoặc giảm thời lượng/buổi.`;
      }
    }
  }

  return { nextSlots, nextOverflow };
}

function WizardBody({ preferredTutorProfileId }: { preferredTutorProfileId: string }) {
  const router = useRouter();
  const { user, profile, mode, switchMode } = useAuth();
  const currentUserId = profile?.id ?? user?.id;
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<RequestWizardDraft>(createInitialWizardDraft);
  const [baselineDraft, setBaselineDraft] = useState<RequestWizardDraft>(createInitialWizardDraft);
  const [fixedSlotAnchors, setFixedSlotAnchors] = useState<Partial<Record<DayOfWeek, SlotAnchor>>>({});
  const [fixedSlotOverflowErrors, setFixedSlotOverflowErrors] = useState<
    Partial<Record<DayOfWeek, string>>
  >({});
  const [preferredTutor, setPreferredTutor] = useState<PublicTutorSummary | null>(null);
  const [preferredTutorLoading, setPreferredTutorLoading] = useState(false);
  const [preferredTutorWarning, setPreferredTutorWarning] = useState("");
  const [preferredTutorDismissed, setPreferredTutorDismissed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [roleSwitchError, setRoleSwitchError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [outcomeUnknownKey, setOutcomeUnknownKey] = useState<string | null>(null);
  const [outcomeMessage, setOutcomeMessage] = useState("");
  const [checkingOutcome, setCheckingOutcome] = useState(false);

  const publicationKeyRef = useRef<string>(createUuid());
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const prevProfileIdRef = useRef<string | undefined>(currentUserId);
  const prevModeRef = useRef(mode);
  const operationVersion = useRef(0);
  const mounted = useRef(true);
  const touchedFieldsRef = useRef<Set<keyof RequestWizardDraft>>(new Set());
  const prefilledForProfileRef = useRef<string | null>(null);
  const fixedSlotAnchorsRef = useRef<Partial<Record<DayOfWeek, SlotAnchor>>>({});
  fixedSlotAnchorsRef.current = fixedSlotAnchors;
  const identity = useRef({ id: currentUserId, mode });
  identity.current = { id: currentUserId, mode };
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  // Reset dismissed/prefill tracking if query param changes.
  useEffect(() => {
    setPreferredTutorDismissed(false);
    setPreferredTutor(null);
    setPreferredTutorWarning("");
    prefilledForProfileRef.current = null;
  }, [preferredTutorProfileId]);

  // Load & validate preferred tutor profile from query param (B7).
  useEffect(() => {
    if (!preferredTutorProfileId || preferredTutorDismissed || mode !== "learner") {
      setPreferredTutorLoading(false);
      return;
    }
    let cancelled = false;
    setPreferredTutorLoading(true);
    setPreferredTutorWarning("");
    getPublicTutorDetail(preferredTutorProfileId)
      .then((tutor) => {
        if (cancelled) return;
        if (currentUserId && tutor.account_id && tutor.account_id === currentUserId) {
          setPreferredTutor(null);
          setPreferredTutorWarning(
            "Bạn không thể đề xuất hồ sơ gia sư của chính mình. Bạn vẫn có thể tiếp tục đăng yêu cầu học thông thường.",
          );
          return;
        }
        setPreferredTutor(tutor);
        setPreferredTutorWarning("");
        if (prefilledForProfileRef.current !== tutor.profile_id) {
          prefilledForProfileRef.current = tutor.profile_id;
          const applyPrefill = (prev: RequestWizardDraft): RequestWizardDraft => {
            const next = { ...prev };
            if (
              !touchedFieldsRef.current.has("subject") &&
              prev.subject.trim() === "" &&
              tutor.approved_subjects.length > 0
            ) {
              next.subject = tutor.approved_subjects[0];
            }
            if (
              !touchedFieldsRef.current.has("grade") &&
              prev.grade === "" &&
              tutor.approved_grade_levels.length > 0
            ) {
              next.grade = tutor.approved_grade_levels[0];
            }
            if (!touchedFieldsRef.current.has("learningMode")) {
              const hasOnline = tutor.teaching_formats.includes("online");
              const hasInPerson = tutor.teaching_formats.includes("in_person");
              if (hasOnline && !hasInPerson) {
                next.learningMode = "online";
              } else if (hasInPerson && !hasOnline) {
                next.learningMode = "in_person";
              }
            }
            return next;
          };
          setDraft((prev) => applyPrefill(prev));
          setBaselineDraft((prev) => applyPrefill(prev));
        }
      })
      .catch(() => {
        if (cancelled) return;
        setPreferredTutor(null);
        setPreferredTutorWarning(
          "Gia sư được đề xuất hiện không khả dụng hoặc không còn công khai. Bạn vẫn có thể tiếp tục đăng yêu cầu học thông thường.",
        );
      })
      .finally(() => {
        if (!cancelled) setPreferredTutorLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentUserId, mode, preferredTutorDismissed, preferredTutorProfileId]);

  // Clear ephemeral in-memory draft if account changes or signs out.
  useEffect(() => {
    if (prevProfileIdRef.current !== currentUserId || (prevModeRef.current === "learner" && mode !== "learner")) {
      prevProfileIdRef.current = currentUserId;
      operationVersion.current++;
      const fresh = createInitialWizardDraft();
      setDraft(fresh);
      setBaselineDraft(fresh);
      setFixedSlotAnchors({});
      setFixedSlotOverflowErrors({});
      touchedFieldsRef.current = new Set();
      prefilledForProfileRef.current = null;
      setErrors({});
      setStep(1);
      setSubmitError("");
      setOutcomeUnknownKey(null);
      setOutcomeMessage("");
      setBusy(false);
      setCheckingOutcome(false);
      publicationKeyRef.current = createUuid();
    }
    prevModeRef.current = mode;
  }, [currentUserId, mode]);

  const isDirty = useMemo(() => {
    return JSON.stringify(draft) !== JSON.stringify(baselineDraft);
  }, [baselineDraft, draft]);

  const leave = useWizardLeaveGuard({
    dirty: isDirty,
    active: mode === "learner",
    accountId: currentUserId,
    navigate: (href) => router.push(href),
    discard: () => {
      operationVersion.current++;
      const fresh = createInitialWizardDraft();
      setDraft(fresh);
      setBaselineDraft(fresh);
      setFixedSlotAnchors({});
      setFixedSlotOverflowErrors({});
      touchedFieldsRef.current = new Set();
      setStep(1);
      setErrors({});
      setSubmitError("");
      setOutcomeUnknownKey(null);
      setOutcomeMessage("");
      setBusy(false);
      setCheckingOutcome(false);
      publicationKeyRef.current = createUuid();
    },
  });

  const estimateSummary = useMemo(() => computeFourWeekEstimateFromDraft(draft), [draft]);
  const selectedSlots = useMemo(() => extractSelectedSlots(draft), [draft]);

  if (mode !== "learner") {
    return (
      <section className="w-full py-8">
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-ink">Chuyển sang chế độ Người học</h1>
          <p className="text-sm text-muted leading-relaxed">
            Bạn đang sử dụng chế độ <strong>Gia sư</strong>. Chỉ tài khoản ở chế độ <strong>Người học</strong> mới có thể đăng yêu cầu học mới.
          </p>
          {roleSwitchError && (
            <div role="alert" className="rounded-xl border border-[#edc6c2] bg-[#fff0ef] p-3 text-sm text-[#8a242b]">
              {roleSwitchError}
            </div>
          )}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={switchingRole}
              onClick={async () => {
                setSwitchingRole(true);
                setRoleSwitchError("");
                const result = await switchMode("learner");
                if (!result.success) {
                  setRoleSwitchError(result.error || "Không chuyển được sang chế độ Người học.");
                }
                setSwitchingRole(false);
              }}
              className="shared-button"
            >
              {switchingRole ? "Đang chuyển..." : "Chuyển sang Người học"}
            </button>
            <Link href="/" className="shared-button secondary">
              Về trang chủ
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const focusSummary = () => {
    requestAnimationFrame(() => {
      errorSummaryRef.current?.focus();
    });
  };

  const updateField = <K extends keyof RequestWizardDraft>(key: K, value: RequestWizardDraft[K]) => {
    touchedFieldsRef.current.add(key);
    if (key === "sessionMinutes") {
      const nextDuration = Number(value);
      const { nextSlots, nextOverflow } = recalculateFixedSlotsForDuration(
        draft.fixedSlots,
        fixedSlotAnchorsRef.current,
        nextDuration,
      );
      setFixedSlotOverflowErrors(nextOverflow);
      setDraft((prev) => ({ ...prev, sessionMinutes: value as string, fixedSlots: nextSlots }));
    } else {
      setDraft((prev) => ({ ...prev, [key]: value }));
    }
    setErrors((prev) => {
      if (!prev[key] && !prev.schedule) return prev;
      const next = { ...prev };
      delete next[key];
      if (key === "sessionMinutes" || key === "scheduleType" || key === "sessionsPerWeek") {
        delete next.schedule;
      }
      return next;
    });
  };

  const toggleDay = (day: DayOfWeek, checked: boolean) => {
    const durationNum = Number(draft.sessionMinutes) > 0 ? Number(draft.sessionMinutes) : 90;
    let defaultStart = draft.scheduleType === "fixed" ? "18:30" : "18:00";
    let defaultEnd =
      draft.scheduleType === "fixed"
        ? addMinutesToHhmm(defaultStart, durationNum)
        : "21:00";

    let overflowMsg = "";
    if (draft.scheduleType === "fixed" && checked && !defaultEnd) {
      const fallbackStart = "08:00";
      const fallbackEnd = addMinutesToHhmm(fallbackStart, durationNum);
      if (fallbackEnd) {
        defaultStart = fallbackStart;
        defaultEnd = fallbackEnd;
      } else {
        defaultStart = "08:00";
        defaultEnd = "";
        overflowMsg = `${DAY_LABEL_BY_VALUE[day]}: giờ kết thúc vượt quá 23:59 trong cùng ngày. Vui lòng chọn giờ bắt đầu sớm hơn hoặc giảm thời lượng/buổi.`;
      }
    }

    setDraft((prev) => {
      const targetKey = prev.scheduleType === "fixed" ? "fixedSlots" : "flexibleSlots";
      const nextMap = { ...prev[targetKey] };
      if (checked) {
        nextMap[day] = { start_time: defaultStart, end_time: defaultEnd };
      } else {
        delete nextMap[day];
      }
      return { ...prev, [targetKey]: nextMap };
    });

    if (draft.scheduleType === "fixed") {
      setFixedSlotAnchors((prev) => {
        const next = { ...prev };
        if (checked) next[day] = "start";
        else delete next[day];
        return next;
      });
      setFixedSlotOverflowErrors((prev) => {
        const next = { ...prev };
        if (checked && overflowMsg) next[day] = overflowMsg;
        else delete next[day];
        return next;
      });
    }

    setErrors((prev) => {
      if (!prev.schedule) return prev;
      const next = { ...prev };
      delete next.schedule;
      return next;
    });
  };

  const updateSlotTime = (day: DayOfWeek, field: "start_time" | "end_time", value: string) => {
    const isFixed = draft.scheduleType === "fixed";
    const dur = Number(draft.sessionMinutes);
    const dayLabel = DAY_LABEL_BY_VALUE[day];
    const targetKey = isFixed ? "fixedSlots" : "flexibleSlots";
    const current = draft[targetKey][day] || { start_time: "", end_time: "" };
    const updated = { ...current, [field]: value };

    if (isFixed) {
      const anchor: SlotAnchor = field === "start_time" ? "start" : "end";
      setFixedSlotAnchors((prev) => ({ ...prev, [day]: anchor }));

      if (field === "start_time") {
        const autoEnd = dur > 0 ? addMinutesToHhmm(value, dur) : "";
        if (autoEnd) {
          updated.end_time = autoEnd;
          setFixedSlotOverflowErrors((errPrev) => {
            if (!errPrev[day]) return errPrev;
            const next = { ...errPrev };
            delete next[day];
            return next;
          });
        } else {
          updated.end_time = "";
          setFixedSlotOverflowErrors((errPrev) => ({
            ...errPrev,
            [day]: `${dayLabel}: giờ kết thúc vượt quá 23:59 trong cùng ngày. Vui lòng chọn giờ bắt đầu sớm hơn hoặc giảm thời lượng/buổi.`,
          }));
        }
      } else {
        const autoStart = dur > 0 ? subtractMinutesFromHhmm(value, dur) : "";
        if (autoStart) {
          updated.start_time = autoStart;
          setFixedSlotOverflowErrors((errPrev) => {
            if (!errPrev[day]) return errPrev;
            const next = { ...errPrev };
            delete next[day];
            return next;
          });
        } else {
          updated.start_time = "";
          setFixedSlotOverflowErrors((errPrev) => ({
            ...errPrev,
            [day]: `${dayLabel}: giờ bắt đầu lùi qua 00:00 trong cùng ngày. Vui lòng chọn giờ kết thúc muộn hơn hoặc giảm thời lượng/buổi.`,
          }));
        }
      }
    }

    setDraft((prev) => ({
      ...prev,
      [targetKey]: {
        ...prev[targetKey],
        [day]: updated,
      },
    }));

    setErrors((prev) => {
      if (!prev.schedule) return prev;
      const next = { ...prev };
      delete next.schedule;
      return next;
    });
  };

  const handleLeaveAttempt = leave.request;

  const collectStep2Errors = (): Record<string, string> => {
    const stepErrors = validateStep2(draft);
    if (draft.scheduleType === "fixed") {
      const overflowList = Object.values(fixedSlotOverflowErrors).filter(Boolean);
      if (overflowList.length > 0 && !stepErrors.schedule) {
        stepErrors.schedule = overflowList[0]!;
      }
    }
    return stepErrors;
  };

  const handleStepNext = (event: React.FormEvent) => {
    event.preventDefault();
    if (step === 1) {
      const stepErrors = validateStep1(draft);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        focusSummary();
        return;
      }
      setErrors({});
      setStep(2);
      return;
    }

    if (step === 2) {
      const stepErrors = collectStep2Errors();
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        focusSummary();
        return;
      }
      setErrors({});
      setStep(3);
      return;
    }
  };

  const handlePublish = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || outcomeUnknownKey) return;

    const allErrors = { ...validateStep1(draft), ...collectStep2Errors() };
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      focusSummary();
      return;
    }

    const durationMinutes = Number(draft.sessionMinutes);
    const slots = extractSelectedSlots(draft);
    const sessionsPerWeek =
      draft.scheduleType === "fixed" ? slots.length : Number(draft.sessionsPerWeek);
    const version = operationVersion.current;
    const accountId = currentUserId;
    const stillCurrent = () => mounted.current && operationVersion.current === version && identity.current.id === accountId && identity.current.mode === "learner";

    setBusy(true);
    setSubmitError("");
    try {
      const created = await publishTuitionRequest({
        publication_key: publicationKeyRef.current,
        title: draft.title.trim(),
        subject: draft.subject.trim(),
        additional_subjects: parseAdditionalSubjects(draft.additionalSubjectsText),
        grade: draft.grade as GradeLevel,
        learning_mode: draft.learningMode,
        public_street: draft.learningMode === "in_person" ? draft.publicStreet.trim() : "",
        district: draft.learningMode === "in_person" ? normalizeAreaName(draft.district) : "",
        public_area: draft.learningMode === "in_person" ? normalizeAreaName(draft.publicArea) : "",
        full_address: draft.learningMode === "in_person" ? draft.fullAddress.trim() : "",
        schedule_type: draft.scheduleType,
        sessions_per_week: sessionsPerWeek,
        session_minutes: durationMinutes,
        budget: Number(draft.budget),
        price_unit: "session",
        student_information: draft.studentInformation.trim(),
        tutor_requirements: draft.tutorRequirements.trim(),
        student_notes: draft.studentNotes.trim(),
        schedule_slots: slots,
        preferred_tutor_profile_id: preferredTutor ? preferredTutor.profile_id : null,
      });
      if (!stillCurrent()) return;
      const fresh = createInitialWizardDraft();
      setDraft(fresh);
      setBaselineDraft(fresh);
      setFixedSlotAnchors({});
      setFixedSlotOverflowErrors({});
      publicationKeyRef.current = createUuid();
      leave.allowNavigation(() => router.push(`/requests?published=${encodeURIComponent(created.id)}`));
    } catch (error) {
      if (!stillCurrent()) return;
      if (error instanceof TuitionOutcomeUnknownError) {
        setOutcomeUnknownKey(error.publicationKey);
        setOutcomeMessage(error.message);
      } else if (error instanceof TuitionApiError) {
        setSubmitError(error.message);
      } else {
        setSubmitError("Chưa đăng được yêu cầu học. Vui lòng thử lại.");
      }
    } finally {
      if (stillCurrent()) setBusy(false);
    }
  };

  const handleCheckOutcome = async () => {
    if (!outcomeUnknownKey || checkingOutcome) return;
    const version = operationVersion.current;
    const accountId = currentUserId;
    const stillCurrent = () => mounted.current && operationVersion.current === version && identity.current.id === accountId && identity.current.mode === "learner";
    setCheckingOutcome(true);
    setSubmitError("");
    try {
      const existing = await reconcileRequestByPublicationKey(outcomeUnknownKey);
      if (!stillCurrent()) return;
      if (existing) {
        const fresh = createInitialWizardDraft();
        setDraft(fresh);
        setBaselineDraft(fresh);
        setFixedSlotAnchors({});
        setFixedSlotOverflowErrors({});
        publicationKeyRef.current = createUuid();
        setOutcomeUnknownKey(null);
        leave.allowNavigation(() => router.push(`/requests?published=${encodeURIComponent(existing.id)}`));
        return;
      }
      // Confirmed absent in backend: unlock retry using the exact same publicationKeyRef.
      setOutcomeUnknownKey(null);
      setOutcomeMessage("");
      setSubmitError("Chưa ghi nhận yêu cầu trên máy chủ. Bạn có thể bấm 'Đăng lên bảng tin' để thử lại.");
    } catch (error) {
      if (!stillCurrent()) return;
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Kết quả vẫn chưa xác định. Vui lòng thử kiểm tra lại sau giây lát.",
      );
    } finally {
      if (stillCurrent()) setCheckingOutcome(false);
    }
  };

  const errorEntries = Object.entries(errors);
  const currentSlotsMap = draft.scheduleType === "fixed" ? draft.fixedSlots : draft.flexibleSlots;
  const expectedDurationNum = Number(draft.sessionMinutes);
  const validFixedDuration =
    Number.isInteger(expectedDurationNum) && expectedDurationNum > 0 && expectedDurationNum <= 1440
      ? expectedDurationNum
      : null;
  const fixedTimeBounds =
    validFixedDuration !== null ? computeSameDayTimeBounds(validFixedDuration) : null;

  return (
    <div className="w-full py-4 sm:py-5 space-y-4">
      <div>
        <button
          type="button"
          onClick={() => handleLeaveAttempt("/requests")}
          className="inline-flex items-center gap-2 text-sm font-bold text-accent hover:underline min-h-[44px] md:min-h-[36px]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Yêu cầu học của tôi
        </button>
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight mt-0.5">
          Đăng yêu cầu học
        </h1>
        <p className="text-sm text-muted mt-0.5">
          Thông tin rõ ràng giúp gia sư hiểu đúng nhu cầu học phí theo buổi, thời lượng và lịch học chính thức của bạn.
        </p>
      </div>

      {/* Prototype 3-step indicator */}
      <ol className="grid grid-cols-3 gap-3 list-none p-0 m-0" aria-label="Tiến trình đăng yêu cầu">
        {STEP_LABELS.map((label, idx) => {
          const stepNumber = (idx + 1) as 1 | 2 | 3;
          const isCurrent = step === stepNumber;
          const isComplete = step > stepNumber;
          return (
            <li
              key={label}
              aria-current={isCurrent ? "step" : undefined}
              className={`border-t-4 pt-3 text-sm ${
                isCurrent
                  ? "border-accent text-accent font-bold"
                  : isComplete
                    ? "border-[#21573f] text-[#21573f] font-bold"
                    : "border-line text-muted font-bold"
              }`}
            >
              <span
                className={`inline-grid place-items-center w-7 h-7 rounded-full font-bold mr-1.5 ${
                  isCurrent
                    ? "bg-accent text-white"
                    : isComplete
                      ? "bg-[#e9f5ed] text-[#21573f]"
                      : "bg-soft text-muted"
                }`}
              >
                {stepNumber}
              </span>
              <span className="block sm:inline mt-1 sm:mt-0">{label}</span>
            </li>
          );
        })}
      </ol>

      {preferredTutorLoading && (
        <div role="status" className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">
          Đang tải thông tin gia sư được đề xuất…
        </div>
      )}

      {preferredTutorWarning && (
        <div
          role="alert"
          className="rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-4 text-sm text-[#805400] flex items-start gap-2.5"
        >
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{preferredTutorWarning}</p>
        </div>
      )}

      {preferredTutor && (
        <section
          aria-label="Gia sư được đề xuất"
          data-testid="preferred-tutor-summary-card"
          className="rounded-2xl border border-[#e8c76e] bg-[#fffaf0] p-4 sm:p-5 shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border border-line bg-soft grid place-items-center text-sm font-bold text-accent">
                <AvatarImage
                  src={preferredTutor.avatar_url}
                  alt=""
                  fallback={(preferredTutor.display_name || "GS").slice(0, 2).toUpperCase()}
                />
              </div>
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[#805400]">
                  <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Đăng ký học trực tiếp với gia sư
                </p>
                <p className="text-base font-bold text-ink truncate">{preferredTutor.display_name}</p>
                <p className="text-sm text-muted truncate">
                  {preferredTutor.approved_institution || "Gia sư đã xác minh"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#bbdecb] bg-[#e9f5ed] px-2.5 py-1 text-sm font-bold text-[#21573f]">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                Đã xác minh
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreferredTutorDismissed(true);
                  setPreferredTutor(null);
                  setPreferredTutorWarning("");
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-bold text-ink hover:bg-soft"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                Bỏ đề xuất
              </button>
            </div>
          </div>
          <p className="text-sm text-muted">
            Yêu cầu chỉ hiển thị riêng cho gia sư này trên Bảng tin lớp (ghim ở đầu trang) và gửi thông báo trực tiếp tới gia sư. Nếu gia sư không xác nhận dạy trong 7 ngày, yêu cầu sẽ tự động hủy.
          </p>
        </section>
      )}

      {leave.supported === false && (
        <div
          role="status"
          className="rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-3.5 text-sm text-[#805400]"
        >
          Trình duyệt hiện tại chưa hỗ trợ chặn nút Quay lại/Tiến tới của lịch sử trình duyệt. Các liên kết trong trang, nút Hủy và cảnh báo khi đóng/tải lại trang vẫn hoạt động bình thường.
        </div>
      )}

      {errorEntries.length > 0 && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="rounded-xl border border-[#edc6c2] bg-[#fff0ef] p-4 text-sm text-[#8a242b] focus:outline-none focus:ring-2 focus:ring-accent"
        >
          <strong className="block font-bold">Vui lòng kiểm tra thông tin</strong>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            {errorEntries.map(([fieldKey, message]) => {
              const targetId = fieldKey === "schedule" ? "schedule-feedback" : `req-${fieldKey}`;
              return (
                <li key={fieldKey}>
                  <a
                    href={`#${targetId}`}
                    onClick={(event) => {
                      const target = document.getElementById(targetId);
                      if (target) {
                        event.preventDefault();
                        target.focus();
                        target.scrollIntoView({ behavior: "smooth", block: "center" });
                      }
                    }}
                    className="underline font-bold"
                  >
                    {message}
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {outcomeUnknownKey && (
        <div role="alert" className="rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-4 text-sm text-[#805400] space-y-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <strong className="block font-bold">Chưa xác định được kết quả gửi</strong>
              <p className="mt-1">
                Mã đối chiếu <code>{outcomeUnknownKey}</code>. {outcomeMessage} Hệ thống tạm khóa nút gửi lại để tránh đăng trùng yêu cầu.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={checkingOutcome}
            onClick={handleCheckOutcome}
            className="shared-button"
          >
            {checkingOutcome ? "Đang kiểm tra trạng thái..." : "Kiểm tra trạng thái"}
          </button>
        </div>
      )}

      {submitError && (
        <div role="alert" className="rounded-xl border border-[#edc6c2] bg-[#fff0ef] p-4 text-sm text-[#8a242b]">
          <strong className="block font-bold">Chưa đăng được yêu cầu</strong>
          <p className="mt-1">{submitError}</p>
        </div>
      )}

      <form
        onSubmit={step === 3 ? handlePublish : handleStepNext}
        noValidate
        className="rounded-2xl border border-line bg-surface p-5 sm:p-6 shadow-sm space-y-6"
      >
        {step === 1 && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-ink">Thông tin lớp học</h2>

            <div className="space-y-2">
              <label htmlFor="req-title" className="block text-sm font-bold text-ink">
                Tiêu đề yêu cầu học <span className="text-[#8a242b]" aria-hidden="true">*</span>
              </label>
              <input
                id="req-title"
                type="text"
                value={draft.title}
                onChange={(e) => updateField("title", e.target.value)}
                onBlur={() => setErrors((prev) => ({ ...prev, ...validateStep1(draft) }))}
                aria-invalid={Boolean(errors.title)}
                placeholder="Ví dụ: Tìm gia sư Toán lớp 9 ôn thi vào lớp 10"
                className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
              />
              {errors.title && <p className="text-sm text-[#8a242b]">{errors.title}</p>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="req-subject" className="block text-sm font-bold text-ink">
                  Môn học chính <span className="text-[#8a242b]" aria-hidden="true">*</span>
                </label>
                <input
                  id="req-subject"
                  list="tuition-subject-options"
                  value={draft.subject}
                  onChange={(e) => updateField("subject", e.target.value)}
                  aria-invalid={Boolean(errors.subject)}
                  placeholder="Chọn hoặc nhập môn học (ví dụ: Toán)"
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                />
                <datalist id="tuition-subject-options">
                  {SUBJECT_OPTIONS.map((subj) => (
                    <option key={subj} value={subj} />
                  ))}
                </datalist>
                {errors.subject && <p className="text-sm text-[#8a242b]">{errors.subject}</p>}
              </div>

              <div className="space-y-2">
                <label htmlFor="req-additionalSubjects" className="block text-sm font-bold text-ink">
                  Môn học bổ sung (nếu có)
                </label>
                <input
                  id="req-additionalSubjects"
                  type="text"
                  value={draft.additionalSubjectsText}
                  onChange={(e) => updateField("additionalSubjectsText", e.target.value)}
                  placeholder="Ví dụ: Ngữ văn, Tiếng Anh"
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                />
                <p className="text-sm text-muted">Phân cách các môn cùng yêu cầu bằng dấu phẩy.</p>
              </div>

              <div className="space-y-2">
                <label htmlFor="req-grade" className="block text-sm font-bold text-ink">
                  Trình độ / Lớp <span className="text-[#8a242b]" aria-hidden="true">*</span>
                </label>
                <select
                  id="req-grade"
                  value={draft.grade}
                  onChange={(e) => updateField("grade", e.target.value as GradeLevel | "")}
                  aria-invalid={Boolean(errors.grade)}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                >
                  <option value="">Chọn trình độ</option>
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
                {errors.grade && <p className="text-sm text-[#8a242b]">{errors.grade}</p>}
              </div>

              <div className="space-y-2">
                <label htmlFor="req-learningMode" className="block text-sm font-bold text-ink">
                  Hình thức học <span className="text-[#8a242b]" aria-hidden="true">*</span>
                </label>
                <select
                  id="req-learningMode"
                  value={draft.learningMode}
                  onChange={(e) => updateField("learningMode", e.target.value as LearningMode)}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                >
                  <option value="in_person">Tại nhà</option>
                  <option value="online">Online</option>
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="req-budget" className="block text-sm font-bold text-ink">
                  Học phí/buổi (₫/buổi) <span className="text-[#8a242b]" aria-hidden="true">*</span>
                </label>
                <input
                  id="req-budget"
                  type="number"
                  min={1}
                  step={1000}
                  value={draft.budget}
                  onChange={(e) => updateField("budget", e.target.value)}
                  aria-invalid={Boolean(errors.budget)}
                  placeholder="Ví dụ: 200000"
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                />
                <p className="text-sm text-muted">
                  Đơn vị cố định cho yêu cầu mới là theo buổi (₫/buổi); không áp mức sàn 100.000 ₫.
                </p>
                {errors.budget && <p className="text-sm text-[#8a242b]">{errors.budget}</p>}
              </div>

              <div className="space-y-2">
                <label htmlFor="req-sessionMinutes" className="block text-sm font-bold text-ink">
                  Thời lượng/buổi (phút) <span className="text-[#8a242b]" aria-hidden="true">*</span>
                </label>
                <input
                  id="req-sessionMinutes"
                  type="number"
                  min={1}
                  max={1440}
                  step={1}
                  value={draft.sessionMinutes}
                  onChange={(e) => updateField("sessionMinutes", e.target.value)}
                  aria-invalid={Boolean(errors.sessionMinutes)}
                  placeholder="Ví dụ: 90"
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                />
                <p className="text-sm text-muted">
                  Mọi buổi trong cùng yêu cầu dùng chung một thời lượng/buổi này.
                </p>
                {errors.sessionMinutes && (
                  <p className="text-sm text-[#8a242b]">{errors.sessionMinutes}</p>
                )}
              </div>
            </div>

            {draft.grade === "other" && (
              <div className="rounded-xl border border-line bg-soft p-3 text-sm text-muted">
                Dành cho người đi làm hoặc nhu cầu học thêm (ví dụ: Tiếng Anh giao tiếp, chứng chỉ hoặc kỹ năng công việc). Mô tả rõ mục tiêu bên dưới.
              </div>
            )}

            {draft.learningMode === "in_person" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-line">
                <div className="space-y-2">
                  <label htmlFor="req-publicStreet" className="block text-sm font-bold text-ink">
                    Tên đường (công khai) <span className="text-[#8a242b]" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="req-publicStreet"
                    type="text"
                    value={draft.publicStreet}
                    onChange={(e) => updateField("publicStreet", e.target.value)}
                    aria-invalid={Boolean(errors.publicStreet)}
                    placeholder="Ví dụ: Đường Nguyễn Văn Cừ"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                  />
                  <p className="text-sm text-muted">
                    Chỉ nhập tên đường; không ghi số nhà, căn hộ hay thông tin liên hệ.
                  </p>
                  {errors.publicStreet && (
                    <p className="text-sm text-[#8a242b]">{errors.publicStreet}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label htmlFor="req-district" className="block text-sm font-bold text-ink">
                    Quận / Huyện (công khai) <span className="text-[#8a242b]" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="req-district"
                    list="tuition-district-options"
                    value={draft.district}
                    onChange={(e) => updateField("district", e.target.value)}
                    aria-invalid={Boolean(errors.district)}
                    placeholder="Chọn hoặc nhập Quận / Huyện"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                  />
                  <datalist id="tuition-district-options">
                    {DISTRICT_OPTIONS.map((dist) => (
                      <option key={dist} value={dist} />
                    ))}
                  </datalist>
                  {errors.district && <p className="text-sm text-[#8a242b]">{errors.district}</p>}
                </div>

                <div className="space-y-2">
                  <label htmlFor="req-publicArea" className="block text-sm font-bold text-ink">
                    Khu vực (công khai, tùy chọn)
                  </label>
                  <input
                    id="req-publicArea"
                    type="text"
                    value={draft.publicArea}
                    onChange={(e) => updateField("publicArea", e.target.value)}
                    placeholder="Ví dụ: Thủ Đức hoặc khu vực chung"
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="req-fullAddress" className="block text-sm font-bold text-ink">
                    Địa chỉ học riêng tư <span className="text-[#8a242b]" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="req-fullAddress"
                    type="text"
                    value={draft.fullAddress}
                    onChange={(e) => updateField("fullAddress", e.target.value)}
                    aria-invalid={Boolean(errors.fullAddress)}
                    placeholder="Số nhà, hẻm, tên tòa nhà..."
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                  />
                  <p className="text-sm text-muted">
                    Giữ riêng tư tuyệt đối; không hiển thị trên bảng tin công khai hay đơn chưa duyệt mở liên hệ.
                  </p>
                  {errors.fullAddress && (
                    <p className="text-sm text-[#8a242b]">{errors.fullAddress}</p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-4 pt-2 border-t border-line">
              <div className="space-y-2">
                <label htmlFor="req-studentInformation" className="block text-sm font-bold text-ink">
                  Thông tin người học (công khai)
                </label>
                <textarea
                  id="req-studentInformation"
                  rows={2}
                  maxLength={1000}
                  value={draft.studentInformation}
                  onChange={(e) => updateField("studentInformation", e.target.value)}
                  placeholder="Ví dụ: Học sinh lớp 9, lực học khá. Không ghi họ tên đầy đủ hoặc số điện thoại."
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="req-tutorRequirements" className="block text-sm font-bold text-ink">
                  Yêu cầu gia sư (công khai)
                </label>
                <textarea
                  id="req-tutorRequirements"
                  rows={2}
                  maxLength={1000}
                  value={draft.tutorRequirements}
                  onChange={(e) => updateField("tutorRequirements", e.target.value)}
                  placeholder="Ví dụ: Kinh nghiệm luyện thi, tác phong sư phạm vững."
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="req-studentNotes" className="block text-sm font-bold text-ink">
                  Mục tiêu học tập (công khai)
                </label>
                <textarea
                  id="req-studentNotes"
                  rows={2}
                  maxLength={1000}
                  value={draft.studentNotes}
                  onChange={(e) => updateField("studentNotes", e.target.value)}
                  placeholder="Ví dụ: Nắm chắc chuyên đề hình học và làm đề thi thử."
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface text-base"
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-ink">Lịch học chính thức</h2>

            <div className="inline-flex rounded-full border border-line bg-soft p-1" role="group" aria-label="Loại lịch học">
              <button
                type="button"
                aria-pressed={draft.scheduleType === "fixed"}
                onClick={() => updateField("scheduleType", "fixed")}
                className={`min-h-[44px] px-4 rounded-full text-sm font-bold transition-colors ${
                  draft.scheduleType === "fixed"
                    ? "bg-surface text-accent shadow-sm"
                    : "text-muted"
                }`}
              >
                Lịch cố định
              </button>
              <button
                type="button"
                aria-pressed={draft.scheduleType === "flexible"}
                onClick={() => updateField("scheduleType", "flexible")}
                className={`min-h-[44px] px-4 rounded-full text-sm font-bold transition-colors ${
                  draft.scheduleType === "flexible"
                    ? "bg-surface text-accent shadow-sm"
                    : "text-muted"
                }`}
              >
                Giờ rảnh linh hoạt
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-line bg-paper p-4">
              <div>
                <p className="text-sm font-bold text-muted uppercase tracking-wider">Học phí/buổi</p>
                <p className="text-base font-bold text-accent mt-1">
                  {Number(draft.budget) > 0 ? `${formatVnd(Number(draft.budget))}/buổi` : "Chưa nhập"}
                </p>
              </div>
              <div className="space-y-1">
                <label htmlFor="req-sessionMinutes-step2" className="block text-sm font-bold text-muted uppercase tracking-wider">
                  Thời lượng/buổi đồng nhất (phút)
                </label>
                <input
                  id="req-sessionMinutes-step2"
                  type="number"
                  min={1}
                  max={1440}
                  step={1}
                  value={draft.sessionMinutes}
                  onChange={(e) => updateField("sessionMinutes", e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line bg-surface text-base md:text-sm font-bold"
                />
              </div>
            </div>

            {draft.scheduleType === "fixed" ? (
              <div className="space-y-3">
                <p className="text-sm text-muted">
                  Chọn từ <strong>1 đến 7 ngày/tuần</strong> cho lịch học chính thức. Bạn có thể chọn giờ bắt đầu hoặc giờ kết thúc (hệ thống tự tính đầu còn lại theo{" "}
                  <strong>{formatDurationMinutes(Number(draft.sessionMinutes))}</strong> trong cùng ngày 00:00–23:59).
                </p>
                <div className="space-y-3">
                  {DAY_OPTIONS.map((day) => {
                    const slot = currentSlotsMap[day.value];
                    const checked = Boolean(slot);
                    const dur = slot ? computeSlotDurationMinutes(slot) : null;
                    const expectedDur = Number(draft.sessionMinutes);
                    const durationMismatch =
                      checked && dur !== null && expectedDur > 0 && dur !== expectedDur;
                    const dayOverflowError = checked ? fixedSlotOverflowErrors[day.value] : undefined;

                    return (
                      <div
                        key={day.value}
                        className="rounded-xl border border-line p-3 space-y-2"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr_1fr] gap-3 items-end">
                          <label className="inline-flex items-center gap-2.5 min-h-[44px] font-bold text-sm cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => toggleDay(day.value, e.target.checked)}
                              className="w-5 h-5 accent-[#214aa5]"
                            />
                            {day.label}
                          </label>
                          <div>
                            <label htmlFor={`start-${day.value}`} className="block text-sm font-bold text-muted mb-1">
                              Bắt đầu · {day.label}
                            </label>
                            <TimePicker24h
                              id={`start-${day.value}`}
                              disabled={!checked}
                              minMinutes={fixedTimeBounds?.startMin}
                              maxMinutes={fixedTimeBounds?.startMax}
                              placeholder="Chưa chọn"
                              value={checked ? (slot?.start_time ?? "") : "18:30"}
                              onChange={(next) => updateSlotTime(day.value, "start_time", next)}
                            />
                          </div>
                          <div>
                            <label htmlFor={`end-${day.value}`} className="block text-sm font-bold text-muted mb-1">
                              Kết thúc · {day.label}
                              {checked && dur !== null && (
                                <span className={durationMismatch ? "text-[#8a242b] ml-1" : "text-[#21573f] ml-1"}>
                                  ({dur} phút)
                                </span>
                              )}
                            </label>
                            <TimePicker24h
                              id={`end-${day.value}`}
                              disabled={!checked}
                              minMinutes={fixedTimeBounds?.endMin}
                              maxMinutes={fixedTimeBounds?.endMax}
                              placeholder="Chưa chọn"
                              value={
                                checked
                                  ? (slot?.end_time ?? "")
                                  : addMinutesToHhmm("18:30", validFixedDuration || 90)
                              }
                              onChange={(next) => updateSlotTime(day.value, "end_time", next)}
                            />
                          </div>
                        </div>
                        {dayOverflowError && (
                          <p
                            role="alert"
                            className="rounded-lg border border-[#edc6c2] bg-[#fff0ef] px-3 py-2 text-sm text-[#8a242b]"
                          >
                            {dayOverflowError}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted">
                  Chọn các khung giờ rảnh trong tuần (tối thiểu 1 ngày) và số buổi học dự kiến mỗi tuần (1–7 buổi/tuần). Các khung giờ rảnh chỉ để xếp lịch phù hợp, không tính toàn bộ thành số buổi phải trả tiền.
                </p>

                <div className="space-y-2 max-w-[280px]">
                  <label htmlFor="req-sessionsPerWeek" className="block text-sm font-bold text-ink">
                    Số buổi học mỗi tuần (1–7) <span className="text-[#8a242b]" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="req-sessionsPerWeek"
                    type="number"
                    min={1}
                    max={7}
                    step={1}
                    value={draft.sessionsPerWeek}
                    onChange={(e) => updateField("sessionsPerWeek", e.target.value)}
                    aria-invalid={Boolean(errors.sessionsPerWeek)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-line bg-surface text-base"
                  />
                  {errors.sessionsPerWeek && (
                    <p className="text-sm text-[#8a242b]">{errors.sessionsPerWeek}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {DAY_OPTIONS.map((day) => {
                    const slot = currentSlotsMap[day.value];
                    const checked = Boolean(slot);
                    return (
                      <div key={day.value} className="rounded-xl border border-line p-3 space-y-2">
                        <label className="inline-flex items-center gap-2.5 min-h-[44px] font-bold text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => toggleDay(day.value, e.target.checked)}
                            className="w-5 h-5 accent-[#214aa5]"
                          />
                          {day.label}
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label htmlFor={`flex-start-${day.value}`} className="block text-sm font-bold text-muted mb-1">
                              Từ
                            </label>
                            <TimePicker24h
                              id={`flex-start-${day.value}`}
                              disabled={!checked}
                              value={slot?.start_time ?? "18:00"}
                              onChange={(next) => updateSlotTime(day.value, "start_time", next)}
                              className="px-2.5"
                            />
                          </div>
                          <div>
                            <label htmlFor={`flex-end-${day.value}`} className="block text-sm font-bold text-muted mb-1">
                              Đến
                            </label>
                            <TimePicker24h
                              id={`flex-end-${day.value}`}
                              disabled={!checked}
                              value={slot?.end_time ?? "21:00"}
                              onChange={(next) => updateSlotTime(day.value, "end_time", next)}
                              className="px-2.5"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div id="schedule-feedback" tabIndex={-1} className="focus:outline-none">
              {errors.schedule ? (
                <div className="rounded-xl border border-[#edc6c2] bg-[#fff0ef] p-3 text-sm text-[#8a242b]">
                  {errors.schedule}
                </div>
              ) : selectedSlots.length > 0 ? (
                <div className="rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-3 text-sm text-[#21573f]">
                  <strong>Đã chọn {selectedSlots.length} ngày trong tuần:</strong>{" "}
                  {selectedSlots
                    .map((s) => `${DAY_LABEL_BY_VALUE[s.day_of_week]} ${s.start_time}–${s.end_time}`)
                    .join(" · ")}
                </div>
              ) : (
                <div className="rounded-xl border border-[#e8c76e] bg-[#fff7dc] p-3 text-sm text-[#805400]">
                  Chọn ít nhất 1 ngày học chính thức và giờ học hợp lệ.
                </div>
              )}
            </div>

            <div className="rounded-xl border border-line bg-soft p-4 text-sm space-y-1">
              <strong className="text-ink block">
                {FOUR_WEEK_ESTIMATE_DISCLAIMER}:{" "}
                {estimateSummary.estimateVnd !== null ? formatVnd(estimateSummary.estimateVnd) : "Chưa đủ thông tin"}
              </strong>
              <p className="text-muted">
                {estimateSummary.estimateVnd !== null
                  ? `${formatVnd(estimateSummary.budget)}/buổi × ${estimateSummary.sessionsPerWeek} buổi/tuần × 4 tuần · ${formatDurationMinutes(estimateSummary.sessionMinutes)}.`
                  : "Nhập học phí/buổi, thời lượng/buổi và lịch học để tính ước tính 4 tuần."}
              </p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold text-ink">Kiểm tra yêu cầu trước khi đăng</h2>

            <div className="rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-4 text-sm text-[#21573f] space-y-1">
              <strong>
                {FOUR_WEEK_ESTIMATE_DISCLAIMER}:{" "}
                {estimateSummary.estimateVnd !== null ? formatVnd(estimateSummary.estimateVnd) : "Chưa tính"}
              </strong>
              <p>
                {formatVnd(estimateSummary.budget)}/buổi · {formatDurationMinutes(estimateSummary.sessionMinutes)} · {estimateSummary.sessionsPerWeek} buổi/tuần × 4 tuần.
              </p>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-muted">Tiêu đề</dt>
                <dd className="font-bold text-ink mt-0.5">{draft.title}</dd>
              </div>
              <div>
                <dt className="text-muted">Môn học / Trình độ</dt>
                <dd className="font-bold text-ink mt-0.5">
                  {[draft.subject, ...parseAdditionalSubjects(draft.additionalSubjectsText)].join(", ")} ·{" "}
                  {draft.grade ? GRADE_LABEL_BY_VALUE[draft.grade] : ""}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Học phí/buổi & Thời lượng/buổi</dt>
                <dd className="font-bold text-accent mt-0.5">
                  {formatVnd(Number(draft.budget))}/buổi · {formatDurationMinutes(Number(draft.sessionMinutes))}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Hình thức & Khu vực công khai</dt>
                <dd className="font-bold text-ink mt-0.5">
                  {draft.learningMode === "online"
                    ? "Online"
                    : [draft.publicStreet, normalizeAreaName(draft.district), normalizeAreaName(draft.publicArea)]
                        .filter(Boolean)
                        .join(", ")}
                </dd>
              </div>
              {draft.learningMode === "in_person" && (
                <div>
                  <dt className="text-muted">Địa chỉ học riêng tư (ẩn khỏi bảng tin)</dt>
                  <dd className="font-bold text-ink mt-0.5">{draft.fullAddress}</dd>
                </div>
              )}
              <div>
                <dt className="text-muted">
                  {draft.scheduleType === "fixed" ? "Lịch cố định" : "Giờ rảnh linh hoạt"} ({estimateSummary.sessionsPerWeek} buổi/tuần)
                </dt>
                <dd className="font-bold text-ink mt-0.5 whitespace-pre-line">
                  {selectedSlots
                    .map((s) => `${DAY_LABEL_BY_VALUE[s.day_of_week]} · ${s.start_time}–${s.end_time}`)
                    .join("\n")}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Thông tin người học (công khai)</dt>
                <dd className="text-ink mt-0.5 whitespace-pre-wrap">
                  {draft.studentInformation.trim() || "Chưa cung cấp"}
                </dd>
              </div>
              <div>
                <dt className="text-muted">Yêu cầu gia sư (công khai)</dt>
                <dd className="text-ink mt-0.5 whitespace-pre-wrap">
                  {draft.tutorRequirements.trim() || "Chưa có yêu cầu bổ sung"}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted">Mục tiêu học tập (công khai)</dt>
                <dd className="text-ink mt-0.5 whitespace-pre-wrap">
                  {draft.studentNotes.trim() || "Không có ghi chú bổ sung"}
                </dd>
              </div>
              {preferredTutor && (
                <div className="sm:col-span-2">
                  <dt className="text-muted">Gia sư đề xuất</dt>
                  <dd className="font-bold text-ink mt-0.5">
                    {preferredTutor.display_name}
                    {preferredTutor.approved_institution ? ` · ${preferredTutor.approved_institution}` : ""}
                  </dd>
                </div>
              )}
            </dl>

            <div className="rounded-xl border border-line bg-soft p-4 text-sm flex items-start gap-2.5 text-ink">
              <Info className="w-5 h-5 text-accent shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                <strong>Bảo vệ thông tin riêng tư:</strong> Bảng tin công khai chỉ hiển thị tên đường, quận/huyện, khu vực, học phí/buổi, thời lượng/buổi và lịch mong muốn. Số nhà và thông tin liên hệ chỉ mở khóa khi đáp ứng điều kiện thanh toán/liên hệ của hệ thống.
              </p>
            </div>
          </div>
        )}

        <div className="border-t border-gold-line pt-5 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
          <div>
            {step > 1 ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setErrors({});
                  setStep((prev) => (prev === 3 ? 2 : 1));
                }}
                className="shared-button secondary w-full sm:w-auto"
              >
                Quay lại
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleLeaveAttempt("/requests")}
                className="shared-button ghost w-full sm:w-auto"
              >
                ← Yêu cầu của tôi
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleLeaveAttempt("/requests")}
              className="shared-button secondary"
            >
              Hủy
            </button>
            {step < 3 ? (
              <button type="submit" className="shared-button">
                Tiếp tục
              </button>
            ) : (
              <button
                type="submit"
                disabled={busy || Boolean(outcomeUnknownKey)}
                aria-busy={busy}
                className="shared-button"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                {busy ? "Đang đăng..." : "Đăng lên bảng tin"}
              </button>
            )}
          </div>
        </div>
      </form>

      {leave.error && !leave.open && <p role="alert" className="text-sm text-[var(--error)]">{leave.error}</p>}
      {leave.open && (
        <Dialog title="Bỏ thay đổi đang nhập?" onClose={leave.cancel}>
          {leave.error && <p role="alert" className="text-sm text-[var(--error)] mb-4">{leave.error}</p>}
          <p className="text-sm text-muted mb-5">
            Bản nháp hiện tại chỉ lưu tạm trong bộ nhớ phiên biểu mẫu. Nếu rời khỏi đây, toàn bộ dữ liệu chưa đăng sẽ bị xóa.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={leave.cancel}
              className="shared-button flex-1"
            >
              Tiếp tục chỉnh sửa
            </button>
            <button
              type="button"
              onClick={leave.confirm}
              className="shared-button secondary flex-1"
            >
              Bỏ thay đổi
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function TuitionRequestWizardContent() {
  const searchParams = useSearchParams();
  const preferredTutorProfileId = (searchParams.get("preferredTutorProfileId") || "").trim();
  const nextHref = preferredTutorProfileId
    ? `/requests/new?preferredTutorProfileId=${encodeURIComponent(preferredTutorProfileId)}`
    : "/requests/new";

  return (
    <PrivateArea action="đăng yêu cầu học mới" next={nextHref}>
      <WizardBody preferredTutorProfileId={preferredTutorProfileId} />
    </PrivateArea>
  );
}

export function TuitionRequestWizard() {
  return (
    <Suspense
      fallback={
        <div className="w-full py-8 text-sm text-muted">
          Đang chuẩn bị biểu mẫu đăng yêu cầu học…
        </div>
      }
    >
      <TuitionRequestWizardContent />
    </Suspense>
  );
}
