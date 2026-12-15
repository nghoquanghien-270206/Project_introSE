import {
  DAY_LABEL_BY_VALUE,
  normalizeAreaName,
  type DayOfWeek,
  type GradeLevel,
  type LearningMode,
  type PriceUnit,
  type ScheduleSlot,
  type ScheduleType,
} from "./constants";

export const FOUR_WEEK_ESTIMATE_DISCLAIMER =
  "Ước tính 4 tuần (không phải hóa đơn tháng thực tế)";

export interface RequestWizardDraft {
  title: string;
  subject: string;
  additionalSubjectsText: string;
  grade: GradeLevel | "";
  budget: string;
  sessionMinutes: string;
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
    sessionMinutes: "90",
    learningMode: "in_person",
    publicStreet: "",
    district: "",
    publicArea: "TP. Hồ Chí Minh",
    fullAddress: "",
    studentInformation: "",
    tutorRequirements: "",
    studentNotes: "",
    scheduleType: "fixed",
    sessionsPerWeek: "2",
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

export function parseHhmmToMinutes(raw: string): number | null {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.trim())) return null;
  const [hh, mm] = raw.trim().split(":").map(Number);
  return hh * 60 + mm;
}

export const MAX_SAME_DAY_MINUTES = 24 * 60 - 1; // 23:59

export function formatMinutesToHhmm(totalMinutes: number): string {
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const mm = String(totalMinutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function addMinutesToHhmm(startHhmm: string, durationMinutes: number): string {
  const start = parseHhmmToMinutes(startHhmm);
  if (start === null || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    return "";
  }
  const end = start + Math.round(durationMinutes);
  if (end > MAX_SAME_DAY_MINUTES) return "";
  return formatMinutesToHhmm(end);
}

export function subtractMinutesFromHhmm(endHhmm: string, durationMinutes: number): string {
  const end = parseHhmmToMinutes(endHhmm);
  if (end === null || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    return "";
  }
  const start = end - Math.round(durationMinutes);
  if (start < 0) return "";
  return formatMinutesToHhmm(start);
}

export function computeSameDayTimeBounds(durationMinutes: number): {
  startMin: number;
  startMax: number;
  endMin: number;
  endMax: number;
} {
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    return { startMin: 0, startMax: MAX_SAME_DAY_MINUTES, endMin: 0, endMax: MAX_SAME_DAY_MINUTES };
  }
  const dur = Math.round(durationMinutes);
  return {
    startMin: 0,
    startMax: MAX_SAME_DAY_MINUTES - dur,
    endMin: dur,
    endMax: MAX_SAME_DAY_MINUTES,
  };
}

export function computeSlotDurationMinutes(slot: Pick<ScheduleSlot, "start_time" | "end_time">): number | null {
  const start = parseHhmmToMinutes(slot.start_time);
  const end = parseHhmmToMinutes(slot.end_time);
  if (start === null || end === null || end <= start) return null;
  return end - start;
}

export function extractSelectedSlots(draft: RequestWizardDraft): ScheduleSlot[] {
  const source = draft.scheduleType === "fixed" ? draft.fixedSlots : draft.flexibleSlots;
  return (Object.entries(source) as Array<[DayOfWeek, { start_time: string; end_time: string } | undefined]>)
    .filter(([, range]) => Boolean(range))
    .map(([day_of_week, range]) => ({
      day_of_week,
      start_time: range!.start_time.trim(),
      end_time: range!.end_time.trim(),
    }));
}

export function computeFourWeekEstimateFromDraft(draft: RequestWizardDraft): {
  sessionsPerWeek: number;
  sessionMinutes: number;
  budget: number;
  estimateVnd: number | null;
} {
  const budget = Number(draft.budget);
  const sessionMinutes = Number(draft.sessionMinutes);
  const selected = extractSelectedSlots(draft);
  const sessionsPerWeek =
    draft.scheduleType === "fixed" ? selected.length : Number(draft.sessionsPerWeek);

  if (
    !Number.isFinite(budget) ||
    budget <= 0 ||
    !Number.isInteger(sessionMinutes) ||
    sessionMinutes <= 0 ||
    !Number.isInteger(sessionsPerWeek) ||
    sessionsPerWeek < 1
  ) {
    return {
      sessionsPerWeek: Number.isInteger(sessionsPerWeek) ? sessionsPerWeek : 0,
      sessionMinutes: Number.isInteger(sessionMinutes) ? sessionMinutes : 0,
      budget: Number.isFinite(budget) ? budget : 0,
      estimateVnd: null,
    };
  }

  return {
    sessionsPerWeek,
    sessionMinutes,
    budget,
    estimateVnd: Math.round(budget * sessionsPerWeek * 4),
  };
}

export function validateStep1(draft: RequestWizardDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  const title = draft.title.trim();
  const subject = draft.subject.trim();
  const budget = Number(draft.budget);
  const duration = Number(draft.sessionMinutes);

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
  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
    errors.sessionMinutes = "Thời lượng/buổi phải là số nguyên dương (1–1440 phút).";
  }
  if (!draft.studentInformation.trim()) {
    errors.studentInformation = "Vui lòng nhập thông tin người học.";
  } else if (draft.studentInformation.trim().length > 1000) {
    errors.studentInformation = "Thông tin người học tối đa 1.000 ký tự.";
  }
  if (!draft.tutorRequirements.trim()) {
    errors.tutorRequirements = "Vui lòng nhập yêu cầu gia sư.";
  } else if (draft.tutorRequirements.trim().length > 1000) {
    errors.tutorRequirements = "Yêu cầu gia sư tối đa 1.000 ký tự.";
  }

  if (draft.learningMode === "in_person") {
    if (!draft.publicStreet.trim()) {
      errors.publicStreet = "Nhập tên đường cho lớp học tại nhà.";
    }
    if (!draft.district.trim()) {
      errors.district = "Chọn hoặc nhập Quận / Huyện cho lớp học tại nhà.";
    }
    if (!draft.publicArea.trim()) {
      errors.publicArea = "Chọn hoặc nhập Thành phố cho lớp học tại nhà.";
    }
    if (!draft.fullAddress.trim()) {
      errors.fullAddress = "Nhập địa chỉ học riêng tư (chỉ chủ lớp và gia sư được mở khóa liên hệ mới thấy).";
    }
  }

  return errors;
}

export function validateStep2(draft: RequestWizardDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  const duration = Number(draft.sessionMinutes);
  const slots = extractSelectedSlots(draft);

  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
    errors.sessionMinutes = "Thời lượng/buổi phải là số nguyên dương (1–1440 phút).";
    return errors;
  }

  if (slots.length === 0) {
    errors.schedule = "Chọn ít nhất 1 ngày trong tuần (từ 1 đến 7 buổi/tuần).";
    return errors;
  }

  for (const slot of slots) {
    const dayLabel = DAY_LABEL_BY_VALUE[slot.day_of_week];
    if (!slot.start_time || !slot.end_time) {
      errors.schedule = `${dayLabel}: vui lòng chọn đầy đủ giờ bắt đầu và giờ kết thúc hợp lệ trong cùng ngày (00:00–23:59).`;
      return errors;
    }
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
    if (draft.scheduleType === "fixed" && endMin - startMin !== duration) {
      errors.schedule = `${dayLabel}: thời lượng ${endMin - startMin} phút chưa khớp ${duration} phút/buổi đồng nhất của yêu cầu.`;
      return errors;
    }
  }

  if (draft.scheduleType === "flexible") {
    const sessions = Number(draft.sessionsPerWeek);
    if (!Number.isInteger(sessions) || sessions < 1 || sessions > 7) {
      errors.sessionsPerWeek = "Số buổi học mỗi tuần phải từ 1 đến 7.";
      return errors;
    }
    const capacity = slots.reduce((sum, slot) => {
      const slotDur = computeSlotDurationMinutes(slot) || 0;
      return sum + Math.floor(slotDur / duration);
    }, 0);
    if (capacity < sessions) {
      errors.schedule = `Tổng khung giờ rảnh hiện đủ cho ${capacity} buổi (${duration} phút/buổi), chưa đủ ${sessions} buổi/tuần đã chọn.`;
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
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  );
  return parts.join(", ") || "Chưa cập nhật khu vực công khai";
}

const HCMC_ALIASES = [
  "tp. hồ chí minh",
  "tp.hcm",
  "tp hcm",
  "hồ chí minh",
  "tphcm",
  "thành phố hồ chí minh",
];

function normalizeWsLower(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function addressAlreadyContains(accumulatedLower: string, segment: string): boolean {
  const segLower = normalizeWsLower(segment);
  if (!segLower) return true;
  if (accumulatedLower.includes(segLower)) return true;
  for (const prefix of ["đường ", "duong "]) {
    if (segLower.startsWith(prefix)) {
      const stripped = segLower.slice(prefix.length).trim();
      if (stripped.length >= 3 && accumulatedLower.includes(stripped)) {
        return true;
      }
    }
  }
  if (HCMC_ALIASES.includes(segLower)) {
    return HCMC_ALIASES.some((alias) => accumulatedLower.includes(alias));
  }
  return false;
}

export function formatDetailedAddress(item: {
  learning_mode?: LearningMode;
  full_address: string;
  public_street?: string;
  district?: string;
  public_area?: string;
}): string {
  if (item.learning_mode === "online") {
    return "";
  }
  const base = (item.full_address || "").trim().replace(/\s+/g, " ");
  if (!base) return "";

  const street = (item.public_street || "").trim().replace(/\s+/g, " ");
  const dist = (item.district || "").trim().replace(/\s+/g, " ");
  const rawCity = (item.public_area || "").trim().replace(/\s+/g, " ");
  let city = rawCity ? normalizeAreaName(rawCity) : "";
  if (!city && (street || dist)) {
    city = "TP. Hồ Chí Minh";
  }

  const parts = [base];
  let accLower = base.toLowerCase();
  for (const seg of [street, dist, city]) {
    if (seg && !addressAlreadyContains(accLower, seg)) {
      parts.push(seg);
      accLower = `${accLower}, ${seg.toLowerCase()}`;
    }
  }
  return parts.join(", ");
}

export function formatScheduleSummary(slots: ReadonlyArray<ScheduleSlot>): string {
  if (!slots.length) return "Chưa có khung giờ";
  return slots
    .map((slot) => `${DAY_LABEL_BY_VALUE[slot.day_of_week]} ${slot.start_time}–${slot.end_time}`)
    .join(" · ");
}
