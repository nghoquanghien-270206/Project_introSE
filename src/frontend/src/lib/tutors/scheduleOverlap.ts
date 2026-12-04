import type { AvailabilitySlotItem, ScheduleLessonEntry, ScheduleSlotSegment } from "./types";

const WEEKDAY_KEYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export function parseHhmmToMinutes(value: string): number {
  const [h, m] = value.trim().split(":");
  return Number(h) * 60 + Number(m);
}

export function minutesToHhmm(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function getIsoWeekdayKey(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const jsDay = utc.getUTCDay(); // 0=Sun..6=Sat
  const idx = jsDay === 0 ? 6 : jsDay - 1;
  return WEEKDAY_KEYS[idx];
}

export function splitAvailabilityAgainstLessons(
  slotStartMin: number,
  slotEndMin: number,
  activeLessonsOnDay: Array<{ startMin: number; endMin: number; classTitle: string }>
): ScheduleSlotSegment[] {
  if (slotEndMin <= slotStartMin) return [];

  const boundaries = new Set<number>([slotStartMin, slotEndMin]);
  for (const lesson of activeLessonsOnDay) {
    const ovStart = Math.max(slotStartMin, lesson.startMin);
    const ovEnd = Math.min(slotEndMin, lesson.endMin);
    if (ovStart < ovEnd) {
      boundaries.add(ovStart);
      boundaries.add(ovEnd);
    }
  }

  const points = Array.from(boundaries).sort((a, b) => a - b);
  const segments: ScheduleSlotSegment[] = [];

  for (let i = 0; i < points.length - 1; i += 1) {
    const segStart = points[i];
    const segEnd = points[i + 1];
    if (segEnd <= segStart) continue;

    const conflicting: string[] = [];
    for (const lesson of activeLessonsOnDay) {
      if (Math.max(segStart, lesson.startMin) < Math.min(segEnd, lesson.endMin)) {
        if (!conflicting.includes(lesson.classTitle)) {
          conflicting.push(lesson.classTitle);
        }
      }
    }

    const kind: "free" | "conflict" = conflicting.length > 0 ? "conflict" : "free";
    const last = segments[segments.length - 1];
    if (last && last.kind === "free" && kind === "free") {
      last.end_time = minutesToHhmm(segEnd);
    } else {
      segments.push({
        start_time: minutesToHhmm(segStart),
        end_time: minutesToHhmm(segEnd),
        kind,
        conflicting_classes: conflicting,
      });
    }
  }

  return segments;
}

export function buildWeekOverlays(
  weekDates: string[],
  slots: AvailabilitySlotItem[],
  lessons: ScheduleLessonEntry[],
  engagementId: string
) {
  const activeByDate = new Map<
    string,
    Array<{ startMin: number; endMin: number; classTitle: string }>
  >();

  for (const lesson of lessons) {
    if (lesson.status === "cancelled") continue;
    const list = activeByDate.get(lesson.date) ?? [];
    list.push({
      startMin: parseHhmmToMinutes(lesson.start_time),
      endMin: parseHhmmToMinutes(lesson.end_time),
      classTitle: lesson.class_title,
    });
    activeByDate.set(lesson.date, list);
  }

  const overlays: Array<{
    engagement_id: string;
    date: string;
    start_time: string;
    end_time: string;
    segments: ScheduleSlotSegment[];
  }> = [];

  for (const isoDate of weekDates) {
    const dayKey = getIsoWeekdayKey(isoDate);
    const dayLessons = activeByDate.get(isoDate) ?? [];
    for (const slot of slots) {
      if (slot.day_of_week.toLowerCase() !== dayKey) continue;
      const startMin = parseHhmmToMinutes(slot.start_time);
      const endMin = parseHhmmToMinutes(slot.end_time);
      overlays.push({
        engagement_id: engagementId,
        date: isoDate,
        start_time: slot.start_time,
        end_time: slot.end_time,
        segments: splitAvailabilityAgainstLessons(startMin, endMin, dayLessons),
      });
    }
  }

  return overlays;
}
