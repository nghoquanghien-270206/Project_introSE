import test from "node:test";
import assert from "node:assert/strict";

import { APPLICATION_STATUS_META, GRADE_OPTIONS, normalizeAreaName } from "../constants";
import {
  addMinutesToHhmm,
  computeFourWeekEstimateFromDraft,
  createInitialWizardDraft,
  formatDurationMinutes,
  formatPublicClassLocation,
  formatScheduleSummary,
  formatTuitionRate,
  validateStep1,
  validateStep2,
} from "../formatters";

test("GRADE_OPTIONS contains all 14 distinct levels including 'other'", () => {
  assert.equal(GRADE_OPTIONS.length, 14);
  assert.equal(GRADE_OPTIONS.some((g) => g.value === "other"), true);
});

test("normalizeAreaName unifies TP. Thủ Đức to Thủ Đức", () => {
  assert.equal(normalizeAreaName("  TP. Thủ Đức "), "Thủ Đức");
  assert.equal(normalizeAreaName("Quận 5"), "Quận 5");
});

test("validateStep1 allows positive budget without 100k floor and skips address for online", () => {
  const draft = createInitialWizardDraft();
  draft.title = "Tìm gia sư Tiếng Anh giao tiếp";
  draft.subject = "Tiếng Anh";
  draft.grade = "other";
  draft.budget = "50000";
  draft.sessionMinutes = "60";
  draft.learningMode = "online";

  assert.deepEqual(validateStep1(draft), {});
});

test("validateStep1 requires private full_address separately for in_person", () => {
  const draft = createInitialWizardDraft();
  draft.title = "Tìm gia sư Toán lớp 9";
  draft.subject = "Toán";
  draft.grade = "grade_9";
  draft.budget = "200000";
  draft.sessionMinutes = "90";
  draft.learningMode = "in_person";
  draft.publicStreet = "Nguyễn Văn Cừ";
  draft.district = "Quận 5";
  draft.fullAddress = "   ";

  const errors = validateStep1(draft);
  assert.ok(errors.fullAddress);
});

test("validateStep2 accepts 1 day/week fixed and flexible, rejects unequal fixed durations", () => {
  const fixedDraft = createInitialWizardDraft();
  fixedDraft.budget = "200000";
  fixedDraft.sessionMinutes = "90";
  fixedDraft.scheduleType = "fixed";
  fixedDraft.fixedSlots = {
    tuesday: { start_time: "18:30", end_time: addMinutesToHhmm("18:30", 90) },
  };
  assert.deepEqual(validateStep2(fixedDraft), {});
  assert.equal(computeFourWeekEstimateFromDraft(fixedDraft).estimateVnd, 800000);

  // Add second fixed day with differing start time -> valid if equal 90m duration
  fixedDraft.fixedSlots.saturday = { start_time: "09:15", end_time: "10:45" };
  assert.deepEqual(validateStep2(fixedDraft), {});
  assert.equal(computeFourWeekEstimateFromDraft(fixedDraft).estimateVnd, 1600000);

  // Unequal fixed duration -> MUST reject without silent substitution
  fixedDraft.fixedSlots.saturday = { start_time: "09:15", end_time: "10:15" };
  const mismatch = validateStep2(fixedDraft);
  assert.ok(mismatch.schedule);
});

test("flexible 4-week estimate uses sessionsPerWeek rather than counting selectable availability windows", () => {
  const flexDraft = createInitialWizardDraft();
  flexDraft.budget = "180000";
  flexDraft.sessionMinutes = "90";
  flexDraft.scheduleType = "flexible";
  flexDraft.sessionsPerWeek = "2";
  flexDraft.flexibleSlots = {
    monday: { start_time: "18:00", end_time: "20:00" },
    wednesday: { start_time: "18:00", end_time: "20:00" },
    friday: { start_time: "18:00", end_time: "20:00" },
    sunday: { start_time: "09:00", end_time: "11:00" },
  };
  assert.deepEqual(validateStep2(flexDraft), {});
  assert.equal(computeFourWeekEstimateFromDraft(flexDraft).estimateVnd, 1440000);

  flexDraft.sessionsPerWeek = "5";
  assert.ok(validateStep2(flexDraft).schedule);
});

test("formatters preserve legacy 'hour' unit alongside 'session' without conversion", () => {
  assert.match(formatTuitionRate(200000, "session"), /200\.000.*\/buổi/);
  assert.match(formatTuitionRate(200000, "hour"), /200\.000.*\/giờ/);
  assert.equal(formatDurationMinutes(90), "90 phút/buổi");
});

test("public class formatters format public location and schedule slots without private PII", () => {
  assert.equal(
    formatPublicClassLocation({
      learning_mode: "online",
      public_street: "Đường A",
      district: "Quận 1",
      public_area: "TP.HCM",
    }),
    "Trực tuyến (Online)",
  );
  assert.equal(
    formatPublicClassLocation({
      learning_mode: "in_person",
      public_street: "Võ Văn Ngân",
      district: "TP. Thủ Đức",
      public_area: "TP. Thủ Đức",
    }),
    "Võ Văn Ngân, TP. Thủ Đức",
  );
  assert.equal(
    formatScheduleSummary([
      { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
      { day_of_week: "thursday", start_time: "19:00", end_time: "20:30" },
    ]),
    "Thứ 3 18:30–20:00 · Thứ 5 19:00–20:30",
  );
});

test("APPLICATION_STATUS_META provides 6 mutually exclusive Vietnamese labels", () => {
  const keys = Object.keys(APPLICATION_STATUS_META);
  assert.equal(keys.length, 6);
  const labels = keys.map((k) => APPLICATION_STATUS_META[k as keyof typeof APPLICATION_STATUS_META].label);
  assert.equal(new Set(labels).size, 6);
  assert.equal(APPLICATION_STATUS_META.pending.label, "Đang chờ");
  assert.equal(APPLICATION_STATUS_META.selected.label, "Đã được chọn");
  assert.equal(APPLICATION_STATUS_META.assigned.label, "Đã nhận lớp");
  assert.equal(APPLICATION_STATUS_META.withdrawn.label, "Đã rút đơn");
});
