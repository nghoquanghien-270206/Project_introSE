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
  profile_id: "44444444-4444-4444-8444-444444444444",
  applicant_group: "professional",
  experience_workplace: "Real School",
  experience_period: "2025–2026",
  verified_at: "2026-11-28T00:00:00Z",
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
  page.setDefaultTimeout(10000);
  await page.goto(base + "/");
  await page.getByRole("button", {name:"Đăng yêu cầu học", exact:true}).click();
  await page.getByRole("dialog").waitFor();
  assert.equal(new URL(page.url()).pathname, "/");
  await page.getByRole("button", {name:"Quay lại", exact:true}).click();
  await page.getByRole("button", {name:"Đặt học thử", exact:true}).first().click();
  const homeNext = await page.getByRole("dialog").getByRole("link", {name:"Đăng nhập",exact:true}).getAttribute("href");
  assert.ok(decodeURIComponent(homeNext).includes("tutorId=tutor-1"));
  await page.getByRole("button", {name:"Quay lại",exact:true}).click();
  console.log("PASS HOME guest actions keep page and preserve tutor return context"); passed++;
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
  await page.waitForURL(url => url.pathname === `/tutors/${tutor.profile_id}`);
  await page.getByRole("heading", { name: tutor.display_name }).waitFor();
  assert.ok(page.url().includes(tutor.profile_id));
  await page.getByText("Real School", {exact:true}).waitFor();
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
  await page.getByText("Không có lớp phù hợp với bộ lọc hiện tại.").waitFor();
  await page.getByRole("link", {name:"Xóa bộ lọc để tìm lại"}).waitFor();
  console.log("PASS empty response is explicit");
  passed++;
  state = "error";
  await page.goto(base + "/classes");
  await page.getByRole("alert").filter({ hasText: "Máy chủ" }).waitFor();
  await page.getByRole("button", { name: "Thử lại" }).waitFor();
  console.log("PASS backend failure shows retry, no fake empty success");
  passed++;
  state = "data";
  await page.setViewportSize({ width:1440, height:1000 });
  await page.goto(base + "/classes?subject=English&grade=other&learning_mode=online");
  await page.getByRole("heading", {name:row.title}).waitFor();
  assert.equal(await page.getByRole("link", {name:"Bảng tin lớp",exact:true}).getAttribute("aria-current"), "page");
  await page.getByRole("button", {name:"Trực tuyến · Xóa",exact:true}).click();
  await page.waitForURL(url => !url.searchParams.has("learning_mode"));
  assert.equal(new URL(page.url()).searchParams.get("grade"), "other");
  console.log("PASS board URL filters remove independently and keep navigation active"); passed++;
  await page.setViewportSize({ width:390, height:844 });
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
  await page.getByRole("button", {name:"Quay lại sửa",exact:true}).click();
  const title = page.locator("#field-title");
  await title.fill("abc"); await title.blur();
  await page.locator("#error-title").waitFor();
  await page.locator("#field-subject").fill("x"); await page.locator("#field-subject").blur();
  await page.locator("#error-subject").waitFor();
  await title.fill("Adult English lessons");
  assert.equal(await page.locator("#error-title").count(), 0);
  assert.equal(await page.locator("#error-subject").count(), 1);
  await page.locator("#field-subject").fill("English");
  await page.getByLabel("Hình thức").selectOption("in_person");
  for (const [id,value] of Object.entries({public_street:"Example street",district:"District 5",full_address:"PRIVATE-101"})) await page.locator(`#field-${id}`).fill(value);
  await page.getByLabel("Hình thức").selectOption("online");
  await page.waitForFunction(() => {const saved = JSON.parse(sessionStorage.getItem("tb_tuition_draft_11111111-1111-4111-8111-111111111111") || "null");return saved && ["full_address","district","public_street","public_area"].every(k => saved.draft[k] === "");});
  console.log("PASS field blur errors remain independent and online transition clears private address"); passed++;
  await page.getByLabel("Môn bổ sung, cách nhau bằng dấu phẩy").fill("Math, Science");
  await page.reload();
  await page.getByLabel("Môn bổ sung, cách nhau bằng dấu phẩy").waitFor();
  assert.equal(await page.getByLabel("Môn bổ sung, cách nhau bằng dấu phẩy").inputValue(), "Math, Science");
  await page.getByLabel("Thời gian mong muốn").selectOption("flexible");
  for (let i=0;i<7;i++) await page.getByRole("button",{name:"Thêm khoảng",exact:true}).click();
  assert.equal(await page.getByRole("button", {name:"Xóa khoảng",exact:true}).count(),8);
  await page.locator("#field-session_minutes").fill("60"); await page.locator("#field-session_minutes").fill("");
  assert.equal(await page.locator("#field-session_minutes").inputValue(), "");
  console.log("PASS controlled subjects restore with draft and flexible schedule permits eight windows"); passed++;
  console.log(
    `PASS ${passed} browser fixture checks; no live database changes.`,
  );
} finally {
  await browser.close();
}
