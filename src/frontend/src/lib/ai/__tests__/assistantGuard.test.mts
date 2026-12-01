import test from "node:test";
import assert from "node:assert/strict";
import {
  buildFilterHandoffUrl,
  buildLoginHandoffUrl,
  formatAssistantApplicantGroup,
  formatAssistantGender,
  getInitials,
  validateAssistantMessage,
  type AssistantTutorCard,
} from "../types.ts";
import { createLatestRequestController } from "../../tutors/requestRace.ts";

test("validateAssistantMessage rejects empty, 1-char, >500-char, and specific PII types", () => {
  assert.ok(validateAssistantMessage("").error);
  assert.ok(validateAssistantMessage("a").error);
  assert.ok(validateAssistantMessage("x".repeat(501)).error);

  const phoneErr = validateAssistantMessage("Gọi 0901234567 tìm gia sư").error || "";
  assert.match(phoneErr, /số điện thoại/);

  const emailErr = validateAssistantMessage("Email a@b.com tìm gia sư").error || "";
  assert.match(emailErr, /email/);

  const cccdErr = validateAssistantMessage("CCCD 079123456789").error || "";
  assert.match(cccdErr, /CCCD/);

  const followUp = validateAssistantMessage("  lớp 9  ");
  assert.equal(followUp.error, null);
  assert.equal(followUp.trimmed, "lớp 9");
});

test("post-migration tutor display dataset formats 4 required fields and caps at 2 tiles", () => {
  const dataset: AssistantTutorCard[] = [
    {
      profile_id: "11111111-1111-4111-8111-111111111111",
      display_name: "Nguyễn Minh Khôi",
      avatar_url: "https://cdn.example.test/khoi.jpg",
      gender: "male",
      applicant_group: "student",
      profile_url: "/tutors/11111111-1111-4111-8111-111111111111",
    },
    {
      profile_id: "22222222-2222-4222-8222-222222222222",
      display_name: "Trần Ngọc Hà",
      avatar_url: null,
      gender: "female",
      applicant_group: "professional",
      profile_url: "/tutors/22222222-2222-4222-8222-222222222222",
    },
    {
      profile_id: "33333333-3333-4333-8333-333333333333",
      display_name: "Phạm Gia Huy",
      avatar_url: null,
      gender: null,
      applicant_group: "student",
      profile_url: "/tutors/33333333-3333-4333-8333-333333333333",
    },
  ];
  const visible = dataset.slice(0, 2);
  assert.equal(visible.length, 2);
  assert.equal(getInitials(visible[1].display_name), "TH");
  assert.equal(formatAssistantGender(visible[0].gender), "Nam");
  assert.equal(formatAssistantApplicantGroup(visible[0].applicant_group), "Sinh viên");
});

test("formatAssistantApplicantGroup and formatAssistantGender match Vietnamese labels", () => {
  assert.equal(formatAssistantApplicantGroup("student"), "Sinh viên");
  assert.equal(formatAssistantApplicantGroup("professional"), "Giáo viên");
  assert.equal(formatAssistantGender("male"), "Nam");
  assert.equal(formatAssistantGender("female"), "Nữ");
  assert.equal(formatAssistantGender("other"), "Khác");
  assert.equal(formatAssistantGender("prefer_not_to_say"), "Không muốn chia sẻ");
  assert.equal(formatAssistantGender(null), "Chưa cung cấp");
});

test("buildFilterHandoffUrl and buildLoginHandoffUrl encode query params safely", () => {
  assert.equal(
    buildFilterHandoffUrl({ subject: "Toán", grade_level: "grade_9" }),
    "/tutors?subject=To%C3%A1n&grade_level=grade_9"
  );
  assert.equal(buildLoginHandoffUrl("/tutors/abc"), "/sign-in?next=%2Ftutors%2Fabc");
  assert.equal(buildLoginHandoffUrl("https://evil.example"), "/sign-in?next=%2F");
});

test("createLatestRequestController aborts superseded requests", () => {
  const ctrl = createLatestRequestController();
  const first = ctrl.begin();
  const second = ctrl.begin();
  assert.equal(first.signal.aborted, true);
  assert.equal(ctrl.isCurrent(first.requestId), false);
  assert.equal(ctrl.isCurrent(second.requestId), true);
});
