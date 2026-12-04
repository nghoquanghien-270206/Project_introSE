import {
  DAY_LABEL_BY_VALUE,
  DAY_OPTIONS,
  type DayOfWeek,
  type GradeLevel,
  type LearningMode,
  type PriceUnit,
  type ScheduleSlot,
  type ScheduleType,
} from "./constants";

export const FOUR_WEEK_ESTIMATE_DISCLAIMER =
  "Ước tính 4 tuần (không phải hóa đơn tháng thực tế)";

const WEEKDAY_ORDER: Record<DayOfWeek, number> = Object.fromEntries(
  DAY_OPTIONS.map((d, idx) => [d.value, idx]),
) as Record<DayOfWeek, number>;

export interface RequestWizardDraft {
  title: string;
  subject: string;
  additionalSubjectsText: string;
  grade: GradeLevel | "";
  budget: string;
  learningMode: LearningMode;
  publicStreet: string;
  district: string;
  publicArea: string;
  fullAddress: string;
  studentInformation: string;
  tutorRequirements: string;
  studentNotes: string;
  scheduleType: ScheduleType;
  sessionsPerWeek: string;
  flexibleLessonDurations: string[];
  fixedSlots: Partial<Record<DayOfWeek, { start_time: string; end_time: string }>>;
  flexibleSlots: Partial<Record<DayOfWeek, { start_time: string; end_time: string }>>;
}

export function createInitialWizardDraft(): RequestWizardDraft {
  return {
    title: "",
    subject: "",
    additionalSubjectsText: "",
    grade: "",
    budget: "",
    learningMode: "in_person",
    publicStreet: "",
    district: "",
    publicArea: "",
    fullAddress: "",
    studentInformation: "",
    tutorRequirements: "",
    studentNotes: "",
    scheduleType: "fixed",
    sessionsPerWeek: "2",
    flexibleLessonDurations: ["", ""],
    fixedSlots: {},
    flexibleSlots: {},
  };
}

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(amount))} ₫`;
}

export function formatTuitionRate(amount: number, unit: PriceUnit): string {
  return `${formatVnd(amount)}/${unit === "session" ? "buổi" : "giờ"}`;
}

export function formatDurationMinutes(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "Chưa ghi nhận";
  return `${minutes} phút/buổi`;
}

export function commonDurationSummary(durations: readonly number[]): number | null {
  if (durations.length === 0) return null;
  const first = durations[0];
  if (!Number.isInteger(first) || first <= 0) return null;
  return durations.every((d) => d === first) ? first : null;
}

export function formatLessonDurations(
  durations: readonly number[] | null | undefined,
  fallbackScalar?: number | null,
): string {
  const valid = (durations || []).filter((d) => Number.isInteger(d) && d > 0);
  if (valid.length > 0) {
    const common = commonDurationSummary(valid);
    if (common !== null) {
      return formatDurationMinutes(common);
    }
    return `${valid.join(", ")} phút`;
  }
  return formatDurationMinutes(fallbackScalar);
}

export function parseHhmmToMinutes(raw: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.trim())) return null;
  const [hh, mm] = raw.trim().split(":").map(Number);
  return hh * 60 + mm;
}

export function addMinutesToHhmm(startHhmm: string, durationMinutes: number): string {
  const start = parseHhmmToMinutes(startHhmm);
  if (start === null || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    return "";
  }
  const end = start + Math.round(durationMinutes);
  if (end >= 24 * 60) return "23:59";
  const hh = String(Math.floor(end / 60)).padStart(2, "0");
  const mm = String(end % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function computeSlotDurationMinutes(slot: Pick<ScheduleSlot, "start_time" | "end_time">): number | null {
  const start = parseHhmmToMinutes(slot.start_time);
  const end = parseHhmmToMinutes(slot.end_time);
  if (start === null || end === null || end <= start) return null;
  return end - start;
}

export function canonicalizeSlots(slots: readonly ScheduleSlot[]): ScheduleSlot[] {
  return [...slots].sort((a, b) => {
    const dayDiff = WEEKDAY_ORDER[a.day_of_week] - WEEKDAY_ORDER[b.day_of_week];
    if (dayDiff !== 0) return dayDiff;
    const startA = parseHhmmToMinutes(a.start_time) ?? 0;
    const startB = parseHhmmToMinutes(b.start_time) ?? 0;
    if (startA !== startB) return startA - startB;
    return (parseHhmmToMinutes(a.end_time) ?? 0) - (parseHhmmToMinutes(b.end_time) ?? 0);
  });
}

export function extractSelectedSlots(draft: RequestWizardDraft): ScheduleSlot[] {
  const source = draft.scheduleType === "fixed" ? draft.fixedSlots : draft.flexibleSlots;
  const raw = (Object.entries(source) as Array<[DayOfWeek, { start_time: string; end_time: string } | undefined]>)
    .filter(([, range]) => Boolean(range))
    .map(([day_of_week, range]) => ({
      day_of_week,
      start_time: range!.start_time.trim(),
      end_time: range!.end_time.trim(),
    }));
  return canonicalizeSlots(raw);
}

export function extractDraftLessonDurations(draft: RequestWizardDraft): number[] {
  if (draft.scheduleType === "fixed") {
    return extractSelectedSlots(draft)
      .map((slot) => computeSlotDurationMinutes(slot))
      .filter((d): d is number => d !== null && d > 0);
  }
  const sessions = Number(draft.sessionsPerWeek);
  if (!Number.isInteger(sessions) || sessions < 1 || sessions > 7) return [];
  const durations: number[] = [];
  for (let i = 0; i < sessions; i++) {
    const raw = (draft.flexibleLessonDurations[i] ?? "").trim();
    const num = Number(raw);
    if (raw !== "" && Number.isInteger(num) && num >= 1 && num <= 1440) {
      durations.push(num);
    }
  }
  return durations;
}

export function coalesceSameDayWindowCapacities(slots: readonly ScheduleSlot[]): number[] {
  const byDay = new Map<DayOfWeek, Array<[number, number]>>();
  for (const slot of slots) {
    const start = parseHhmmToMinutes(slot.start_time);
    const end = parseHhmmToMinutes(slot.end_time);
    if (start === null || end === null || end <= start) continue;
    const list = byDay.get(slot.day_of_week) || [];
    list.push([start, end]);
    byDay.set(slot.day_of_week, list);
  }

  const capacities: number[] = [];
  for (const ranges of byDay.values()) {
    ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const merged: Array<[number, number]> = [];
    for (const [start, end] of ranges) {
      if (merged.length > 0 && start === merged[merged.length - 1][1]) {
        merged[merged.length - 1][1] = end;
      } else {
        merged.push([start, end]);
      }
    }
    for (const [start, end] of merged) {
      capacities.push(end - start);
    }
  }
  return capacities;
}

export function windowsFitLessonsExact(
  durations: readonly number[],
  windowCapacities: readonly number[],
): boolean {
  const n = durations.length;
  if (n === 0) return true;
  if (n > 7) return false;
  if (durations.some((d) => !Number.isInteger(d) || d <= 0)) return false;

  const totalStates = 1 << n;
  const fullMask = totalStates - 1;
  const maskSum = new Int32Array(totalStates);
  for (let mask = 1; mask < totalStates; mask++) {
    const lsb = mask & -mask;
    const idx = Math.clz32(lsb) ^ 31;
    maskSum[mask] = maskSum[mask ^ lsb] + durations[idx];
  }

  let reachable = new Set<number>([0]);
  for (const rawCap of windowCapacities) {
    const cap = Math.floor(rawCap);
    if (cap <= 0) continue;
    const nextReachable = new Set<number>(reachable);
    for (const mask of reachable) {
      const rem = fullMask ^ mask;
      for (let sub = rem; sub > 0; sub = (sub - 1) & rem) {
        if (maskSum[sub] <= cap) {
          nextReachable.add(mask | sub);
        }
      }
    }
    reachable = nextReachable;
    if (reachable.has(fullMask)) return true;
  }
  return reachable.has(fullMask);
}

export function computeFourWeekEstimateFromDraft(draft: RequestWizardDraft): {
  sessionsPerWeek: number;
  lessonDurations: number[];
  commonMinutes: number | null;
  budget: number;
  estimateVnd: number | null;
} {
  const budget = Number(draft.budget);
  const selected = extractSelectedSlots(draft);
  const sessionsPerWeek =
    draft.scheduleType === "fixed" ? selected.length : Number(draft.sessionsPerWeek);
  const lessonDurations = extractDraftLessonDurations(draft);
  const commonMinutes = commonDurationSummary(lessonDurations);

  if (
    !Number.isFinite(budget) ||
    budget <= 0 ||
    !Number.isInteger(sessionsPerWeek) ||
    sessionsPerWeek < 1
  ) {
    return {
      sessionsPerWeek: Number.isInteger(sessionsPerWeek) ? sessionsPerWeek : 0,
      lessonDurations,
      commonMinutes,
      budget: Number.isFinite(budget) ? budget : 0,
      estimateVnd: null,
    };
  }

  return {
    sessionsPerWeek,
    lessonDurations,
    commonMinutes,
    budget,
    estimateVnd: Math.round(budget * sessionsPerWeek * 4),
  };
}

export function validateStep1(draft: RequestWizardDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = draft.title.trim();
  const subject = draft.subject.trim();
  const budget = Number(draft.budget);

  if (title.length < 5 || title.length > 200) {
    errors.title = "Nhập tiêu đề yêu cầu học từ 5 đến 200 ký tự.";
  }
  if (subject.length < 2) {
    errors.subject = "Vui lòng chọn hoặc nhập môn học chính.";
  }
  if (!draft.grade) {
    errors.grade = "Vui lòng chọn trình độ / lớp học.";
  }
  if (!Number.isFinite(budget) || budget <= 0) {
    errors.budget = "Học phí/buổi phải là số dương lớn hơn 0.";
  }

  if (draft.learningMode === "in_person") {
    if (!draft.publicStreet.trim()) {
      errors.publicStreet = "Nhập tên đường công khai cho lớp học tại nhà.";
    }
    if (!draft.district.trim()) {
      errors.district = "Chọn hoặc nhập Quận / Huyện công khai.";
    }
    if (!draft.fullAddress.trim()) {
      errors.fullAddress = "Nhập địa chỉ học riêng tư (chỉ chủ lớp và gia sư được mở khóa liên hệ mới thấy).";
    }
  }

  return errors;
}

export function validateStep2(draft: RequestWizardDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  const slots = extractSelectedSlots(draft);

  if (slots.length === 0) {
    errors.schedule = "Chọn ít nhất 1 ngày trong tuần (từ 1 đến 7 buổi/tuần).";
    return errors;
  }

  for (const slot of slots) {
    const dayLabel = DAY_LABEL_BY_VALUE[slot.day_of_week];
    const startMin = parseHhmmToMinutes(slot.start_time);
    const endMin = parseHhmmToMinutes(slot.end_time);
    if (startMin === null || endMin === null) {
      errors.schedule = `${dayLabel}: nhập giờ học đúng định dạng 24 giờ HH:mm.`;
      return errors;
    }
    if (endMin <= startMin) {
      errors.schedule = `${dayLabel}: giờ kết thúc phải sau giờ bắt đầu.`;
      return errors;
    }
  }

  if (draft.scheduleType === "flexible") {
    const sessions = Number(draft.sessionsPerWeek);
    if (!Number.isInteger(sessions) || sessions < 1 || sessions > 7) {
      errors.sessionsPerWeek = "Số buổi học mỗi tuần phải từ 1 đến 7.";
      return errors;
    }
    const durations: number[] = [];
    for (let i = 0; i < sessions; i++) {
      const raw = (draft.flexibleLessonDurations[i] ?? "").trim();
      const num = Number(raw);
      if (raw === "" || !Number.isInteger(num) || num < 1 || num > 1440) {
        errors.flexibleLessonDurations = `Buổi ${i + 1}: nhập thời lượng là số nguyên dương (1–1440 phút).`;
        return errors;
      }
      durations.push(num);
    }
    const capacities = coalesceSameDayWindowCapacities(slots);
    if (!windowsFitLessonsExact(durations, capacities)) {
      errors.schedule =
        "Các khung giờ rảnh hiện tại không thể xếp đủ toàn bộ các buổi học với thời lượng đã khai báo.";
    }
  }

  return errors;
}

export function parseAdditionalSubjects(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  );
}

export function formatPublicClassLocation(item: {
  learning_mode: LearningMode;
  public_street: string;
  district: string;
  public_area: string;
}): string {
  if (item.learning_mode === "online") {
    return "Trực tuyến (Online)";
  }
  const parts = Array.from(
    new Set(
      [item.public_street, item.district, item.public_area]
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  );
  return parts.length > 0 ? parts.join(", ") : "Chưa cập nhật khu vực công khai";
}

export function formatScheduleSummary(slots: ReadonlyArray<ScheduleSlot>): string {
  if (!slots.length) return "Chưa có khung giờ";
  return slots
    .map((slot) => `${DAY_LABEL_BY_VALUE[slot.day_of_week]} ${slot.start_time}–${slot.end_time}`)
    .join(" · ");
}
