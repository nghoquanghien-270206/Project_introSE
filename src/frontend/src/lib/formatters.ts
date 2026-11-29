/** Vietnamese formatting utilities (ICT UTC+7, DD/MM/YYYY, HH:mm, X.XXX ₫ & half-up 1,000 VND rounding preview). */

export function formatVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "0 ₫";
  }
  const rounded = Math.round(amount);
  return `${rounded.toLocaleString("vi-VN").replace(/,/g, ".")} ₫`;
}

export function previewRoundedThousandVnd(rawAmount: number, maxBound?: number): number {
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) return 0;
  const rounded = Math.floor((rawAmount + 500) / 1000) * 1000;
  if (typeof maxBound === "number") {
    return Math.min(Math.max(0, rounded), maxBound);
  }
  return Math.max(0, rounded);
}

const ICT_TZ = "Asia/Ho_Chi_Minh";

export function formatVnDate(isoOrDate: string | Date | null | undefined): string {
  if (!isoOrDate) return "—";
  if (typeof isoOrDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) {
    const [year, month, day] = isoOrDate.split("-");
    return `${day}/${month}/${year}`;
  }
  const parsed = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: ICT_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(parsed);
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = parts.find((p) => p.type === "month")?.value ?? "";
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  return `${day}/${month}/${year}`;
}

export function formatVnDateTimeIct(isoOrDate: string | Date | null | undefined): string {
  if (!isoOrDate) return "—";
  const parsed = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return "—";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: ICT_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(parsed);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} · ${get("hour")}:${get("minute")} (UTC+7)`;
}

export const WEEKDAY_LABELS_VI: Record<string, string> = {
  monday: "Thứ Hai",
  tuesday: "Thứ Ba",
  wednesday: "Thứ Tư",
  thursday: "Thứ Năm",
  friday: "Thứ Sáu",
  saturday: "Thứ Bảy",
  sunday: "Chủ Nhật",
};

export function formatWeekdayVi(code: string): string {
  return WEEKDAY_LABELS_VI[code] ?? code;
}

export function formatDurationMinutesVi(minutes: number | null | undefined): string {
  if (!minutes || minutes <= 0) return "—";
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours > 0 && rem > 0) return `${hours} giờ ${rem} phút (${minutes} phút)`;
  if (hours > 0) return `${hours} giờ (${minutes} phút)`;
  return `${minutes} phút`;
}
