/** Fixture browser smoke tests. Start Next locally, then run node scripts/test-tuition-browser.mjs.
 * No real Supabase session or database write is used.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
if (process.env.TUITION_SNAPSHOT_DIR)
  fs.mkdirSync(process.env.TUITION_SNAPSHOT_DIR, { recursive: true });
import { chromium } from "@playwright/test";
const base = process.env.TUITION_TEST_BASE_URL || "http://127.0.0.1:3107";
if (!["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw Error("Use a local test server");
const id = "33333333-3333-4333-8333-333333333333";
const tutorId = "22222222-2222-4222-8222-222222222222";
const row = {
  id,
  title: "English for working adults",
  subject: "English",
  additional_subjects: ["Math"],
  grade: "other",
  budget: "80000",
  price_unit: "session",
  learning_mode: "in_person",
  public_street: "Example street",
  district: "District 5",
  public_area: "",
  student_information: "Adult learner",
  tutor_requirements: "Patient tutor",
  student_notes: "Workplace communication",
  schedule_type: "fixed",
  sessions_per_week: 1,
  session_minutes: null,
  status: "available",
  monthly_estimate: "320000",
  slots: [{ day_of_week: "monday", start_time: "18:00", end_time: "19:30" }],
  full_address: "PRIVATE-DO-NOT-SHOW",
};
const tutor = {
  id: tutorId,
  display_name: "Verified Tutor",
  university: "Real University",
  academic_details: "Approved qualification",
  hourly_rate: "80000",
  subjects: ["English"],
  grade_levels: ["other"],
  districts: ["District 5"],
  teaching_formats: ["online"],
  bio: "Approved biography",
  rating: null,
  review_count: null,
};
const browser = await chromium.launch({
  channel: process.env.TUITION_TEST_BROWSER || "msedge",
  headless: true,
});
let passed = 0;
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  let state = "data";
  let posts = 0;
  await context.route("http://localhost:8000/**", async (route) => {
    const req = route.request();
    if (req.method() === "POST") posts++;
    assert.equal(req.headers().authorization, undefined);
    const path = new URL(req.url()).pathname;
    let data = path === "/api/tutor-search"
      ? { items: [tutor], total: 1, page: 1, limit: 10 }
      : path.startsWith("/api/tutor-search/")
        ? tutor
        : path.endsWith(id)
          ? row
          : [row];
    if (state === "empty") data = [];
    await route.fulfill({
      status: state === "error" ? 503 : 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(data),
    });
  });
  const page = await context.newPage();
  await page.goto(base + "/classes");
  await page.getByRole("heading", { name: row.title }).waitFor();
  assert.ok(
    !(await page.locator("body").innerText()).includes("PRIVATE-DO-NOT-SHOW"),
  );
  console.log("PASS public board exact fields, no private address");
  passed++;
  await page.getByRole("link", { name: "Xem lớp và ứng tuyển" }).click();
  await page.getByRole("button", { name: "Ứng tuyển lớp này" }).click();
  await page.getByRole("dialog").waitFor();
  const href = await page
    .getByRole("dialog")
    .getByRole("link", { name: "Đăng nhập", exact: true })
    .getAttribute("href");
  assert.ok(href.includes(encodeURIComponent("/classes/" + id)));
  await page.getByRole("button", { name: "Quay lại", exact: true }).click();
  console.log("PASS guest protected action preserves exact destination");
  passed++;
  await page.goto(base + "/tutors?subject=English&grade=other");
  await page.getByRole("heading", { name: tutor.display_name }).waitFor();
  await page
    .getByRole("link", { name: /Xem hồ sơ|Xem gia sư/ })
    .first()
    .click();
  await page.getByRole("heading", { name: tutor.display_name }).waitFor();
  const back = page.getByRole("link", { name: /Quay lại|Trở lại/ }).first();
  assert.ok((await back.getAttribute("href")).includes("subject=English"));
  console.log("PASS tutor details preserve search context");
  passed++;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/classes");
  await page.getByRole("heading", { name: row.title }).waitFor();
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  );
  if (process.env.TUITION_SNAPSHOT_DIR)
    await page.screenshot({
      path: process.env.TUITION_SNAPSHOT_DIR + "/board-mobile.png",
      fullPage: true,
    });
  console.log("PASS mobile board without horizontal overflow");
  passed++;
  state = "empty";
  await page.goto(base + "/classes");
  await page.getByText("Chưa có dữ liệu phù hợp.").waitFor();
  console.log("PASS empty response is explicit");
  passed++;
  state = "error";
  await page.goto(base + "/classes");
  await page.getByRole("alert").filter({ hasText: "Máy chủ" }).waitFor();
  await page.getByRole("button", { name: "Thử lại" }).waitFor();
  console.log("PASS backend failure shows retry, no fake empty success");
  passed++;
  state = "data";
  await context.addInitScript(() =>
    localStorage.setItem(
      "tb_simulated_user",
      JSON.stringify({
        id: "11111111-1111-4111-8111-111111111111",
        email: "learner@example.test",
        display_name: "Test Learner",
        is_parent: true,
        is_tutor: false,
        is_admin: false,
        active_role: "learner",
        avatar_url: "",
        contact_phone: "",
      }),
    ),
  );
  await page.goto(base + "/requests/new");
  await page
    .getByLabel("Tiêu đề", { exact: true })
    .fill("Adult English lessons");
  await page.getByLabel("Môn chính", { exact: true }).fill("English");
  await page.getByLabel("Học phí", { exact: true }).fill("80000");
  await page.getByRole("button", { name: "Xem lại yêu cầu" }).click();
  await page.getByRole("heading", { name: "Xem lại trước khi đăng" }).waitFor();
  assert.equal(posts, 0);
  if (process.env.TUITION_SNAPSHOT_DIR)
    await page.screenshot({
      path: process.env.TUITION_SNAPSHOT_DIR + "/form-review-mobile.png",
      fullPage: true,
    });
  console.log("PASS one-day sub100k form reaches review without submitting");
  passed++;
  console.log(
    `PASS ${passed} browser fixture checks; no live database changes.`,
  );
} finally {
  await browser.close();
}
