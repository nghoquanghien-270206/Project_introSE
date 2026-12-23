import assert from "node:assert/strict";
import test from "node:test";
import { clearAllTutorRecoveryState } from "../recovery.ts";
import {
  COMMON_TEACHING_AREAS,
  COMMON_TUTOR_INSTITUTIONS,
  CREDENTIAL_CATEGORY_LABELS,
  formatFileSizeBytes,
  formatGenderLabel,
  resolveProfileExperienceItems,
  step2Schema,
  validateStep4Credentials,
} from "../types.ts";

test("step2Schema allows empty areas for online-only and requires area for in_person", () => {
  const onlineOnly = step2Schema.safeParse({
    proposed_subjects: ["Toán"],
    proposed_grade_levels: ["grade_9"],
    teaching_formats: ["online"],
    teaching_areas: [],
  });
  assert.equal(onlineOnly.success, true);

  const inPersonMissing = step2Schema.safeParse({
    proposed_subjects: ["Toán"],
    proposed_grade_levels: ["grade_9"],
    teaching_formats: ["in_person"],
    teaching_areas: [],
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

test("formatGenderLabel formats all gender options and falls back to Chưa cung cấp", () => {
  assert.equal(formatGenderLabel(null), "Chưa cung cấp");
  assert.equal(formatGenderLabel(undefined), "Chưa cung cấp");
  assert.equal(formatGenderLabel("male"), "Nam");
  assert.equal(formatGenderLabel("female"), "Nữ");
  assert.equal(formatGenderLabel("other"), "Khác");
  assert.equal(formatGenderLabel("prefer_not_to_say"), "Không muốn chia sẻ");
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

test("COMMON_TEACHING_AREAS lists 17 HCMC districts and includes teaching_proof label", () => {
  assert.equal(COMMON_TEACHING_AREAS.length, 17);
  assert.equal(COMMON_TEACHING_AREAS.includes("Quận 12"), true);
  assert.equal(COMMON_TEACHING_AREAS.includes("TP. Thủ Đức"), true);
  assert.equal(
    CREDENTIAL_CATEGORY_LABELS.teaching_proof,
    "Bằng chứng dạy học / chứng nhận giảng dạy"
  );
});

test("resolveProfileExperienceItems prefers approved_experience_items and falls back to legacy fields", () => {
  const multi = resolveProfileExperienceItems({
    approved_has_experience: true,
    approved_experience_items: [
      { workplace: "Trung tâm A", period: "2023 - 2024", summary: "Dạy Toán" },
      { workplace: "Gia sư 1-1", period: "2024 - nay", summary: "Luyện thi lớp 10" },
    ],
    approved_experience_workplace: "Legacy",
  });
  assert.equal(multi.length, 2);
  assert.equal(multi[1].workplace, "Gia sư 1-1");

  const fallback = resolveProfileExperienceItems({
    approved_has_experience: true,
    approved_experience_items: null,
    approved_experience_workplace: "Trung tâm Cũ",
    approved_experience_period: "2022 - 2023",
    approved_experience_summary: "Ôn Toán 9",
  });
  assert.deepEqual(fallback, [
    { workplace: "Trung tâm Cũ", period: "2022 - 2023", summary: "Ôn Toán 9" },
  ]);

  assert.deepEqual(
    resolveProfileExperienceItems({ approved_has_experience: false, approved_experience_items: [] }),
    []
  );
});

test("formatFileSizeBytes formats B, KB, MB and falls back to Chưa rõ", () => {
  assert.equal(formatFileSizeBytes(null), "Chưa rõ");
  assert.equal(formatFileSizeBytes(0), "Chưa rõ");
  assert.equal(formatFileSizeBytes(512), "512 B");
  assert.equal(formatFileSizeBytes(2048), "2 KB");
  assert.equal(formatFileSizeBytes(1572864), "1.5 MB");
});

test("COMMON_TUTOR_INSTITUTIONS is deduplicated and includes ĐH Sư phạm TP.HCM", () => {
  assert.equal(new Set(COMMON_TUTOR_INSTITUTIONS).size, COMMON_TUTOR_INSTITUTIONS.length);
  assert.equal(COMMON_TUTOR_INSTITUTIONS.includes("ĐH Sư phạm TP.HCM"), true);
});
