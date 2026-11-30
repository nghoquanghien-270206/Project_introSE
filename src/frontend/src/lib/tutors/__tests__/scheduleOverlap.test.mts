import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWeekOverlays,
  getIsoWeekdayKey,
  parseHhmmToMinutes,
  splitAvailabilityAgainstLessons,
} from "../scheduleOverlap.ts";

test("splitAvailabilityAgainstLessons splits partial and multiple intersections cleanly", () => {
  const segments = splitAvailabilityAgainstLessons(
    parseHhmmToMinutes("18:00"),
    parseHhmmToMinutes("21:00"),
    [
      { startMin: parseHhmmToMinutes("18:30"), endMin: parseHhmmToMinutes("19:00"), classTitle: "Toán 9" },
      { startMin: parseHhmmToMinutes("20:00"), endMin: parseHhmmToMinutes("20:30"), classTitle: "Lý 11" },
    ]
  );

  assert.deepEqual(segments, [
    { start_time: "18:00", end_time: "18:30", kind: "free", conflicting_classes: [] },
    { start_time: "18:30", end_time: "19:00", kind: "conflict", conflicting_classes: ["Toán 9"] },
    { start_time: "19:00", end_time: "20:00", kind: "free", conflicting_classes: [] },
    { start_time: "20:00", end_time: "20:30", kind: "conflict", conflicting_classes: ["Lý 11"] },
    { start_time: "20:30", end_time: "21:00", kind: "free", conflicting_classes: [] },
  ]);
});

test("endpoint-touching intervals and cancelled lessons do not block availability", () => {
  assert.equal(getIsoWeekdayKey("2026-11-24"), "tuesday");

  const overlays = buildWeekOverlays(
    ["2026-11-24"],
    [{ day_of_week: "tuesday", start_time: "18:00", end_time: "19:00" }],
    [
      {
        entry_id: "1",
        engagement_id: "eng-1",
        date: "2026-11-24",
        start_time: "19:00",
        end_time: "20:00",
        class_title: "Toán 9",
        subject: "Toán",
        grade: "Lớp 9",
        learner_display_name: "An",
        learning_mode: "online",
        schedule_type: "fixed",
        monitoring_status: "monitoring",
        lesson_type: "official",
        status: "recorded",
        overlap_warnings: [],
      },
      {
        entry_id: "2",
        engagement_id: "eng-2",
        date: "2026-11-24",
        start_time: "18:00",
        end_time: "19:00",
        class_title: "Lý đã hủy",
        subject: "Vật lý",
        grade: "Lớp 10",
        learner_display_name: "Bình",
        learning_mode: "online",
        schedule_type: "fixed",
        monitoring_status: "monitoring",
        lesson_type: "official",
        status: "cancelled",
        overlap_warnings: [],
      },
    ],
    "eng-avail"
  );

  assert.equal(overlays.length, 1);
  assert.deepEqual(overlays[0].segments, [
    { start_time: "18:00", end_time: "19:00", kind: "free", conflicting_classes: [] },
  ]);
});
