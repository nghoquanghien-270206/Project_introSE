import assert from "node:assert/strict";
import test from "node:test";
import { clearAllTutorRecoveryState } from "../recovery.ts";
import { formatGenderLabel, step2Schema, validateStep4Credentials } from "../types.ts";

test("step2Schema allows empty areas for online-only and requires area for in_person", () => {
  const onlineOnly = step2Schema.safeParse({
    proposed_subjects: ["Toán"],
    proposed_grade_levels: ["grade_9"],
    teaching_formats: ["online"],
    teaching_areas: [],
    proposed_hourly_rate_vnd: 200000,
  });
  assert.equal(onlineOnly.success, true);

  const inPersonMissing = step2Schema.safeParse({
    proposed_subjects: ["Toán"],
    proposed_grade_levels: ["grade_9"],
    teaching_formats: ["in_person"],
    teaching_areas: [],
    proposed_hourly_rate_vnd: 200000,
  });
  assert.equal(inPersonMissing.success, false);
});

test("validateStep4Credentials enforces group categories and conditional professional experience", () => {
  const studentMissingTranscript = validateStep4Credentials("student", false, "", "", [
    { category: "cccd_front" },
    { category: "cccd_back" },
    { category: "student_card" },
  ]);
  assert.ok(studentMissingTranscript.academic_proof);

  const proWithExp = validateStep4Credentials("professional", true, "", "", [
    { category: "cccd_front" },
    { category: "cccd_back" },
    { category: "degree_cert" },
  ]);
  assert.ok(proWithExp.experience_workplace);
  assert.ok(proWithExp.experience_period);
  assert.ok(proWithExp.experience_proof);
});

test("formatGenderLabel returns Chưa cung cấp when empty", () => {
  assert.equal(formatGenderLabel(null), "Chưa cung cấp");
  assert.equal(formatGenderLabel("female"), "Nữ");
});

test("clearAllTutorRecoveryState purges only tutor recovery keys", () => {
  const store = new Map<string, string>([
    ["tb_tutor_op_recovery_v1:acc1:tutor_application", "{}"],
    ["other_key", "keep"],
  ]);
  const mockStorage = {
    get length() {
      return store.size;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(k: string) {
      store.delete(k);
    },
  } as unknown as Storage;

  clearAllTutorRecoveryState(mockStorage);
  assert.equal(store.has("tb_tutor_op_recovery_v1:acc1:tutor_application"), false);
  assert.equal(store.get("other_key"), "keep");
});
