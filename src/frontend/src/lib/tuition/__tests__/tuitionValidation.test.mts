import test from "node:test";
import assert from "node:assert/strict";

import {
  APPLICATION_STATUS_META,
  CITY_OPTIONS,
  GRADE_OPTIONS,
  normalizeAreaName,
  TUITION_STATUS_META,
} from "../constants";
import {
  addMinutesToHhmm,
  computeFourWeekEstimateFromDraft,
  computeSameDayTimeBounds,
  createInitialWizardDraft,
  formatDetailedAddress,
  formatDurationMinutes,
  formatPublicClassLocation,
  formatScheduleSummary,
  formatTuitionRate,
  subtractMinutesFromHhmm,
  validateStep1,
  validateStep2,
} from "../formatters";
import {
  calculateFourWeekMonthlyTuition,
  calculateMonthlyIncomeEstimate,
  countWeekdayOccurrencesInMonth,
  getCurrentVietnamMonth,
} from "../monthlyIncome";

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
  draft.studentInformation = "Người đi làm cần cải thiện giao tiếp";
  draft.tutorRequirements = "Phát âm chuẩn, có giáo trình rõ";

  assert.deepEqual(validateStep1(draft), {});
});

test("validateStep1 requires non-empty studentInformation, tutorRequirements, and in-person address including Thành phố", () => {
  const draft = createInitialWizardDraft();
  assert.equal(draft.publicArea, "TP. Hồ Chí Minh");
  draft.title = "Tìm gia sư Toán lớp 9";
  draft.subject = "Toán";
  draft.grade = "grade_9";
  draft.budget = "200000";
  draft.sessionMinutes = "90";
  draft.learningMode = "in_person";
  draft.publicStreet = "Nguyễn Văn Cừ";
  draft.district = "Quận 5";
  draft.publicArea = "";
  draft.fullAddress = "   ";
  draft.studentInformation = "   ";
  draft.tutorRequirements = "";

  const errors = validateStep1(draft);
  assert.ok(errors.publicArea);
  assert.ok(errors.fullAddress);
  assert.ok(errors.studentInformation);
  assert.ok(errors.tutorRequirements);

  draft.publicArea = "TP. Hồ Chí Minh";
  draft.fullAddress = "123 Nguyễn Văn Cừ";
  draft.studentInformation = "Học sinh lớp 9";
  draft.tutorRequirements = "Vững hình học";
  assert.deepEqual(validateStep1(draft), {});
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

test("B3 monthlyIncome computes exact calendar-month weekday occurrences, fixed session, legacy hourly, and flexible undetermined states", () => {
  // Vietnam UTC+7 month rollover check
  assert.deepEqual(getCurrentVietnamMonth(new Date("2026-11-30T16:30:00Z")), { year: 2026, month: 11 });
  assert.deepEqual(getCurrentVietnamMonth(new Date("2026-11-30T17:30:00Z")), { year: 2026, month: 12 });

  // Dec 2026 starts on Tuesday (31 days): 5 Tuesdays (1,8,15,22,29), 5 Thursdays (3,10,17,24,31), 4 Fridays (4,11,18,25)
  assert.equal(countWeekdayOccurrencesInMonth(2026, 12, "tuesday"), 5);
  assert.equal(countWeekdayOccurrencesInMonth(2026, 12, "thursday"), 5);
  assert.equal(countWeekdayOccurrencesInMonth(2026, 12, "friday"), 4);
  // Feb 2027 (non-leap, 28 days) has 4 Tuesdays and 4 Thursdays => 8 sessions
  assert.equal(countWeekdayOccurrencesInMonth(2027, 2, "tuesday"), 4);
  assert.equal(countWeekdayOccurrencesInMonth(2027, 2, "thursday"), 4);
  // Feb 2028 (leap year, 29 days, starts Tuesday) has 5 Tuesdays and 4 Thursdays => 9 sessions
  assert.equal(countWeekdayOccurrencesInMonth(2028, 2, "tuesday"), 5);
  assert.equal(countWeekdayOccurrencesInMonth(2028, 2, "thursday"), 4);

  const fixedSessionClass = {
    schedule_type: "fixed" as const,
    schedule_slots: [
      { day_of_week: "tuesday" as const, start_time: "18:30", end_time: "20:00" },
      { day_of_week: "friday" as const, start_time: "18:30", end_time: "20:00" },
    ],
    budget: 250000,
    price_unit: "session" as const,
    session_minutes: 90,
  };

  const decEstimate = calculateMonthlyIncomeEstimate(fixedSessionClass, { year: 2026, month: 12 });
  assert.equal(decEstimate.status, "determined");
  if (decEstimate.status === "determined") {
    assert.equal(decEstimate.monthLabel, "12/2026");
    assert.equal(decEstimate.sessionCount, 9);
    assert.equal(decEstimate.estimatedVnd, 2250000);
    assert.equal(decEstimate.isLegacyHourly, false);
  }

  const febEstimate = calculateMonthlyIncomeEstimate(fixedSessionClass, { year: 2027, month: 2 });
  assert.equal(febEstimate.status, "determined");
  if (febEstimate.status === "determined") {
    assert.equal(febEstimate.monthLabel, "02/2027");
    assert.equal(febEstimate.sessionCount, 8);
    assert.equal(febEstimate.estimatedVnd, 2000000);
  }

  // Legacy hourly fixed class uses actual slot duration (1.5h) * rate * exact weekday count without unit conversion
  const legacyHourlyClass = {
    ...fixedSessionClass,
    budget: 200000,
    price_unit: "hour" as const,
  };
  const hourlyDec = calculateMonthlyIncomeEstimate(legacyHourlyClass, { year: 2026, month: 12 });
  assert.equal(hourlyDec.status, "determined");
  if (hourlyDec.status === "determined") {
    assert.equal(hourlyDec.sessionCount, 9);
    assert.equal(hourlyDec.estimatedVnd, 2700000);
    assert.equal(hourlyDec.isLegacyHourly, true);
  }

  // Flexible schedule with valid sessions_per_week => 4-week equivalent (sessions_per_week * 4)
  const flexSessionEst = calculateMonthlyIncomeEstimate(
    { ...fixedSessionClass, schedule_type: "flexible", sessions_per_week: 3 },
    { year: 2026, month: 12 },
  );
  assert.equal(flexSessionEst.status, "determined");
  if (flexSessionEst.status === "determined") {
    assert.equal(flexSessionEst.sessionCount, 12);
    assert.equal(flexSessionEst.estimatedVnd, 3000000);
    assert.equal(flexSessionEst.isLegacyHourly, false);
    assert.equal(flexSessionEst.isFlexibleEstimate, true);
  }

  // Flexible legacy hourly class uses sessions_per_week * 4 * (session_minutes / 60) * budget
  const flexHourlyEst = calculateMonthlyIncomeEstimate(
    { ...legacyHourlyClass, schedule_type: "flexible", sessions_per_week: 2, session_minutes: 90 },
    { year: 2026, month: 12 },
  );
  assert.equal(flexHourlyEst.status, "determined");
  if (flexHourlyEst.status === "determined") {
    assert.equal(flexHourlyEst.sessionCount, 8);
    assert.equal(flexHourlyEst.estimatedVnd, 2400000);
    assert.equal(flexHourlyEst.isLegacyHourly, true);
    assert.equal(flexHourlyEst.isFlexibleEstimate, true);
  }

  // Flexible schedule missing sessions_per_week => undetermined
  const flexMissingSpw = calculateMonthlyIncomeEstimate(
    { ...fixedSessionClass, schedule_type: "flexible" },
    { year: 2026, month: 12 },
  );
  assert.equal(flexMissingSpw.status, "undetermined");
  if (flexMissingSpw.status === "undetermined") {
    assert.equal(flexMissingSpw.reason, "flexible_schedule");
  }

  // Flexible hourly missing session_minutes => undetermined
  const flexMissingMin = calculateMonthlyIncomeEstimate(
    { ...legacyHourlyClass, schedule_type: "flexible", sessions_per_week: 2, session_minutes: null },
    { year: 2026, month: 12 },
  );
  assert.equal(flexMissingMin.status, "undetermined");
  if (flexMissingMin.status === "undetermined") {
    assert.equal(flexMissingMin.reason, "incomplete_schedule");
  }

  // Incomplete / empty slots => undetermined
  const emptyEst = calculateMonthlyIncomeEstimate(
    { ...fixedSessionClass, schedule_slots: [] },
    { year: 2026, month: 12 },
  );
  assert.equal(emptyEst.status, "undetermined");
  if (emptyEst.status === "undetermined") {
    assert.equal(emptyEst.reason, "incomplete_schedule");
  }
});

test("B4 bidirectional same-day time math rejects midnight overflow without 23:59 clamping", () => {
  assert.equal(addMinutesToHhmm("18:30", 90), "20:00");
  assert.equal(addMinutesToHhmm("18:30", 75), "19:45");
  assert.equal(addMinutesToHhmm("18:30", 100), "20:10");
  assert.equal(addMinutesToHhmm("22:29", 90), "23:59");
  assert.equal(addMinutesToHhmm("22:30", 90), "");
  assert.equal(addMinutesToHhmm("23:30", 90), "");

  assert.equal(subtractMinutesFromHhmm("20:15", 90), "18:45");
  assert.equal(subtractMinutesFromHhmm("01:30", 90), "00:00");
  assert.equal(subtractMinutesFromHhmm("01:00", 90), "");

  assert.deepEqual(computeSameDayTimeBounds(90), {
    startMin: 0,
    startMax: 1349,
    endMin: 90,
    endMax: 1439,
  });

  const overflowDraft = createInitialWizardDraft();
  overflowDraft.sessionMinutes = "90";
  overflowDraft.scheduleType = "fixed";
  overflowDraft.fixedSlots = {
    monday: { start_time: "23:00", end_time: "" },
  };
  const step2Err = validateStep2(overflowDraft);
  assert.ok(step2Err.schedule);
  assert.match(step2Err.schedule, /00:00–23:59/);
});

test("F2 calculateFourWeekMonthlyTuition computes uniform 4-week tuition (sessions_per_week × 4) for session & hourly classes", () => {
  const sessionClass = calculateFourWeekMonthlyTuition({
    budget: 250000,
    price_unit: "session",
    sessions_per_week: 2,
    session_minutes: 90,
  });
  assert.equal(sessionClass.status, "determined");
  if (sessionClass.status === "determined") {
    assert.equal(sessionClass.sessionCount, 8);
    assert.equal(sessionClass.estimatedVnd, 2000000);
    assert.equal(sessionClass.isLegacyHourly, false);
  }

  const hourlyClass = calculateFourWeekMonthlyTuition({
    budget: 200000,
    price_unit: "hour",
    sessions_per_week: 2,
    session_minutes: 90,
  });
  assert.equal(hourlyClass.status, "determined");
  if (hourlyClass.status === "determined") {
    assert.equal(hourlyClass.sessionCount, 8);
    assert.equal(hourlyClass.estimatedVnd, 2400000);
    assert.equal(hourlyClass.isLegacyHourly, true);
  }

  const invalidBudget = calculateFourWeekMonthlyTuition({
    budget: 0,
    price_unit: "session",
    sessions_per_week: 2,
    session_minutes: 90,
  });
  assert.equal(invalidBudget.status, "undetermined");
});

test("FR-040 & FR-041: formatDetailedAddress composes street/district/city without duplication and Đang tuyển uses blue info tone", () => {
  assert.equal(CITY_OPTIONS[0], "TP. Hồ Chí Minh");
  assert.equal(
    formatDetailedAddress({
      learning_mode: "in_person",
      full_address: "số 9",
      public_street: "đường bình hưng hòa",
      district: "Quận 10",
      public_area: "",
    }),
    "số 9, đường bình hưng hòa, Quận 10, TP. Hồ Chí Minh",
  );
  assert.equal(
    formatDetailedAddress({
      learning_mode: "in_person",
      full_address: "Số 12 ngõ 4",
      public_street: "Phố Huế",
      district: "Hai Bà Trưng",
      public_area: "Hà Nội",
    }),
    "Số 12 ngõ 4, Phố Huế, Hai Bà Trưng, Hà Nội",
  );
  assert.equal(
    formatDetailedAddress({
      learning_mode: "in_person",
      full_address: "123 Nguyễn Văn Cừ, Quận 5, TP.HCM",
      public_street: "Đường Nguyễn Văn Cừ",
      district: "Quận 5",
      public_area: "TP. Hồ Chí Minh",
    }),
    "123 Nguyễn Văn Cừ, Quận 5, TP.HCM",
  );
  assert.equal(
    formatDetailedAddress({
      learning_mode: "online",
      full_address: "số 9",
      public_street: "đường bình hưng hòa",
      district: "Quận 10",
      public_area: "TP. Hồ Chí Minh",
    }),
    "",
  );
  assert.equal(TUITION_STATUS_META.available.tone, "info");
  assert.equal(TUITION_STATUS_META.assigned.tone, "success");
});
