import type { DayOfWeek, PriceUnit, ScheduleSlot, ScheduleType } from "./constants";
import { parseHhmmToMinutes } from "./formatters";

export interface CalendarMonthValue {
  year: number;
  month: number; // 1..12
}

export type MonthlyIncomeUndeterminedReason =
  | "flexible_schedule"
  | "incomplete_schedule"
  | "invalid_budget";

export type MonthlyIncomeEstimate =
  | {
      status: "determined";
      year: number;
      month: number;
      monthLabel: string;
      sessionCount: number;
      estimatedVnd: number;
      isLegacyHourly: boolean;
      isFlexibleEstimate: boolean;
    }
  | {
      status: "undetermined";
      year: number;
      month: number;
      monthLabel: string;
      reason: MonthlyIncomeUndeterminedReason;
    };

export const MONTHLY_INCOME_DISCLAIMER =
  "Ước tính khi dạy đủ lịch cả tháng, chưa trừ phí nhận lớp; thu nhập thực tế phụ thuộc số buổi đã dạy.";

export const MONTHLY_INCOME_FLEXIBLE_DISCLAIMER =
  "Ước tính quy đổi theo 4 tuần (số buổi/tuần × 4), chưa trừ phí nhận lớp; thu nhập thực tế phụ thuộc lịch chốt và số buổi đã dạy.";

export const MONTHLY_INCOME_UNDETERMINED_REASONS: Record<MonthlyIncomeUndeterminedReason, string> = {
  flexible_schedule: "Chưa đủ thông tin số buổi/tuần để ước tính lương tháng cho lịch linh hoạt",
  incomplete_schedule: "Chưa đủ thông tin lịch học để tính lương tháng dự kiến",
  invalid_budget: "Học phí chưa hợp lệ để ước tính theo tháng",
};

const DAY_OF_WEEK_TO_UTC_DAY: Record<DayOfWeek, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

export function formatMonthLabel(value: CalendarMonthValue): string {
  const mm = String(value.month).padStart(2, "0");
  return `${mm}/${value.year}`;
}

export function formatMonthInputValue(value: CalendarMonthValue): string {
  const mm = String(value.month).padStart(2, "0");
  return `${value.year}-${mm}`;
}

export function parseMonthInputValue(raw: string): CalendarMonthValue | null {
  const match = /^(\d{4})-(\d{2})$/.exec(raw.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (!Number.isInteger(year) || year < 1970 || year > 2100) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  return { year, month };
}

export function getCurrentVietnamMonth(now: Date = new Date()): CalendarMonthValue {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(now);
    const yearPart = parts.find((p) => p.type === "year")?.value;
    const monthPart = parts.find((p) => p.type === "month")?.value;
    const year = Number(yearPart);
    const month = Number(monthPart);
    if (Number.isInteger(year) && Number.isInteger(month) && month >= 1 && month <= 12) {
      return { year, month };
    }
  } catch {
    // Fallback to fixed UTC+7 offset if ICU timezone tables are unavailable.
  }
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return {
    year: vnTime.getUTCFullYear(),
    month: vnTime.getUTCMonth() + 1,
  };
}

export function countWeekdayOccurrencesInMonth(
  year: number,
  month: number,
  dayOfWeek: DayOfWeek,
): number {
  const targetDay = DAY_OF_WEEK_TO_UTC_DAY[dayOfWeek];
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12 ||
    targetDay === undefined
  ) {
    return 0;
  }

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let count = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    if (new Date(Date.UTC(year, month - 1, day)).getUTCDay() === targetDay) {
      count += 1;
    }
  }
  return count;
}

export function calculateMonthlyIncomeEstimate(
  cls: {
    schedule_type: ScheduleType;
    schedule_slots: ReadonlyArray<ScheduleSlot>;
    budget: number;
    price_unit: PriceUnit;
    sessions_per_week?: number | null;
    session_minutes?: number | null;
  },
  monthValue: CalendarMonthValue,
): MonthlyIncomeEstimate {
  const monthLabel = formatMonthLabel(monthValue);

  if (!Number.isFinite(cls.budget) || cls.budget <= 0) {
    return {
      status: "undetermined",
      year: monthValue.year,
      month: monthValue.month,
      monthLabel,
      reason: "invalid_budget",
    };
  }

  if (cls.schedule_type === "flexible") {
    const spw = cls.sessions_per_week;
    if (typeof spw !== "number" || !Number.isInteger(spw) || spw < 1 || spw > 7) {
      return {
        status: "undetermined",
        year: monthValue.year,
        month: monthValue.month,
        monthLabel,
        reason: "flexible_schedule",
      };
    }

    const sessionCount = spw * 4;
    if (cls.price_unit === "hour") {
      if (
        typeof cls.session_minutes !== "number" ||
        !Number.isFinite(cls.session_minutes) ||
        cls.session_minutes <= 0
      ) {
        return {
          status: "undetermined",
          year: monthValue.year,
          month: monthValue.month,
          monthLabel,
          reason: "incomplete_schedule",
        };
      }
      return {
        status: "determined",
        year: monthValue.year,
        month: monthValue.month,
        monthLabel,
        sessionCount,
        estimatedVnd: Math.round(sessionCount * (cls.session_minutes / 60) * cls.budget),
        isLegacyHourly: true,
        isFlexibleEstimate: true,
      };
    }

    return {
      status: "determined",
      year: monthValue.year,
      month: monthValue.month,
      monthLabel,
      sessionCount,
      estimatedVnd: Math.round(sessionCount * cls.budget),
      isLegacyHourly: false,
      isFlexibleEstimate: true,
    };
  }

  if (cls.schedule_type !== "fixed") {
    return {
      status: "undetermined",
      year: monthValue.year,
      month: monthValue.month,
      monthLabel,
      reason: "incomplete_schedule",
    };
  }

  if (!Array.isArray(cls.schedule_slots) || cls.schedule_slots.length === 0) {
    return {
      status: "undetermined",
      year: monthValue.year,
      month: monthValue.month,
      monthLabel,
      reason: "incomplete_schedule",
    };
  }

  let totalSessions = 0;
  let totalVnd = 0;

  for (const slot of cls.schedule_slots) {
    const startMin = parseHhmmToMinutes(slot.start_time || "");
    const endMin = parseHhmmToMinutes(slot.end_time || "");
    const occurrences = countWeekdayOccurrencesInMonth(
      monthValue.year,
      monthValue.month,
      slot.day_of_week,
    );

    if (startMin === null || endMin === null || endMin <= startMin || occurrences <= 0) {
      return {
        status: "undetermined",
        year: monthValue.year,
        month: monthValue.month,
        monthLabel,
        reason: "incomplete_schedule",
      };
    }

    totalSessions += occurrences;
    if (cls.price_unit === "hour") {
      const slotHours = (endMin - startMin) / 60;
      totalVnd += occurrences * slotHours * cls.budget;
    } else {
      totalVnd += occurrences * cls.budget;
    }
  }

  if (totalSessions <= 0) {
    return {
      status: "undetermined",
      year: monthValue.year,
      month: monthValue.month,
      monthLabel,
      reason: "incomplete_schedule",
    };
  }

  return {
    status: "determined",
    year: monthValue.year,
    month: monthValue.month,
    monthLabel,
    sessionCount: totalSessions,
    estimatedVnd: Math.round(totalVnd),
    isLegacyHourly: cls.price_unit === "hour",
    isFlexibleEstimate: false,
  };
}

export type FourWeekMonthlyTuition =
  | {
      status: "determined";
      sessionCount: number;
      estimatedVnd: number;
      isLegacyHourly: boolean;
    }
  | {
      status: "undetermined";
      reason: MonthlyIncomeUndeterminedReason;
    };

/**
 * Uniform 4-week monthly tuition estimate (`sessions_per_week × 4`) used on
 * PublicClassBoard cards for both fixed and flexible schedules.
 */
export function calculateFourWeekMonthlyTuition(cls: {
  budget: number;
  price_unit: PriceUnit;
  sessions_per_week?: number | null;
  session_minutes?: number | null;
}): FourWeekMonthlyTuition {
  if (!Number.isFinite(cls.budget) || cls.budget <= 0) {
    return { status: "undetermined", reason: "invalid_budget" };
  }

  const spw = cls.sessions_per_week;
  if (typeof spw !== "number" || !Number.isInteger(spw) || spw < 1 || spw > 7) {
    return { status: "undetermined", reason: "incomplete_schedule" };
  }

  const sessionCount = spw * 4;
  if (cls.price_unit === "hour") {
    if (
      typeof cls.session_minutes !== "number" ||
      !Number.isFinite(cls.session_minutes) ||
      cls.session_minutes <= 0
    ) {
      return { status: "undetermined", reason: "incomplete_schedule" };
    }
    return {
      status: "determined",
      sessionCount,
      estimatedVnd: Math.round(sessionCount * (cls.session_minutes / 60) * cls.budget),
      isLegacyHourly: true,
    };
  }

  return {
    status: "determined",
    sessionCount,
    estimatedVnd: Math.round(sessionCount * cls.budget),
    isLegacyHourly: false,
  };
}
