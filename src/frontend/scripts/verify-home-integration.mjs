/** Public homepage and read-only application handoff; local fixture only. */
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { createWriteStream, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { captureNextConfig, stopFixture } from "./home-integration-lifecycle.mjs";
const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const base = "http://127.0.0.1:3117";
const output = path.join(frontend, ".next", "home-integration-results");
mkdirSync(output, { recursive: true });
const log = createWriteStream(path.join(output, "fixture.log"));
const distDir = ".next/home-integration";
// Snapshot bytes before Next starts, preserving any existing local config edits.
const configSnapshot = captureNextConfig(frontend, distDir);
let fixture;
let browser;
let groups = 0;
try {
  fixture = fork(path.join(frontend, "scripts/verify-tuition-m1-m3.mjs"), ["--serve-only"], {
    cwd: frontend, stdio: ["ignore", "pipe", "pipe", "ipc"], windowsHide: true,
    env: { ...process.env, TUITION_WEB_PORT: "3117", TUITION_API_PORT: "8022", TUITION_STUB_PORT: "54444", TUITION_NEXT_DIST_DIR: distDir },
  });
  fixture.stdout.pipe(log); fixture.stderr.pipe(log);
  const deadline = Date.now() + 90000;
  while (true) {
    try { if ((await fetch(base + "/sign-in")).ok) break; } catch {}
    if (Date.now() > deadline || fixture.exitCode !== null) throw Error("Local fixture startup failed: " + output);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  browser = await chromium.launch({ headless: true, chromiumSandbox: true, executablePath: process.env.TUITION_BROWSER_EXE || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" });
  const context = await browser.newContext();
  // No page request can reach a shared service, payment provider or external AI API.
  await context.route("**/*", (route) => ["127.0.0.1", "localhost"].includes(new URL(route.request().url()).hostname) ? route.continue() : route.abort());
  const page = await context.newPage();
  const errors = []; page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(base);
  await page.getByRole("region", { name: "Gia sư đã xác minh" }).getByRole("link", { name: "Gia sư Lan", exact: true }).waitFor();
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.locator("main").count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `Home overflow at ${width}`);
    const controls = await page.locator("main a, main button").evaluateAll((nodes) => nodes.map((el) => ({ width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height, font: parseFloat(getComputedStyle(el).fontSize) })));
    assert.ok(controls.every((control) => control.width >= 44 && control.height >= 44 && control.font >= 14), `Home control dimensions at ${width}`);
    const trust = page.getByRole("region", { name: "Cam kết của TutorBridge" });
    assert.equal(await trust.getByRole("listitem").count(), 4);
    assert.equal(await trust.locator("a, button, input, [tabindex]").count(), 0);
    assert.ok((await trust.locator("h3, p").evaluateAll((nodes) => nodes.map((el) => parseFloat(getComputedStyle(el).fontSize)))).every((size) => size >= 14));
    await page.screenshot({ path: path.join(output, `home-${width}.png`), fullPage: true }); groups++;
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, "Home 200% text overflow");
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; }); groups++;
  const onboarding = page.getByRole("button", { name: "Trở thành gia sư", exact: true });
  await onboarding.click();
  await page.getByRole("dialog").waitFor();
  assert.equal(await page.getByRole("link", { name: "Đăng nhập", exact: true }).getAttribute("href"), "/sign-in?next=%2Ftutor%2Fprofile");
  await page.keyboard.press("Escape"); await page.getByRole("dialog").waitFor({ state: "detached" });
  assert.equal(await onboarding.evaluate((el) => el === document.activeElement), true); groups++;
  const tutorHref = await page.getByRole("region", { name: "Gia sư đã xác minh" }).getByRole("link", { name: "Gia sư Lan", exact: true }).getAttribute("href");
  assert.ok(tutorHref.startsWith("/tutors/33333333"));
  await page.goto(base + "/?view=classes&action=apply-class&classId=class-1#market");
  await page.waitForURL((url) => url.pathname === "/classes"); groups++;

  await page.goto(base + "/sign-in");
  await page.locator("#email").fill("tutor@example.test");
  await page.locator("#password").fill("local-test-pass-123");
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL((url) => url.pathname !== "/sign-in");
  // Return a public application DTO at the existing read endpoint. No fixture mutation.
  const appId = "aaaaaaaa-1234-4123-8123-111111111111";
  const engagementId = "bbbbbbbb-1234-4123-8123-111111111111";
  const item = { id: appId, request_id: "cccccccc-1234-4123-8123-111111111111", tutor_id: "22222222-1234-4123-8123-222222222222", tutor_profile_id: null, tutor_display_name: null,
    note: "", proposed_rate: null, proposed_rate_unit: null, status: "selected", applied_at: "2026-12-01", updated_at: "2026-12-01", selected_at: "2026-12-01", can_withdraw: false,
    engagement_id: engagementId, engagement_status: "awaiting_payment", class_summary: { title: "Read-only handoff fixture", subject: "Toán", additional_subjects: [], grade: "grade_12", learning_mode: "online", public_street: "", district: "", public_area: "", schedule_type: "fixed", sessions_per_week: 1, session_minutes: 90, budget: 200000, price_unit: "session", four_week_estimate_vnd: 800000, status: "available" } };
  await page.route("**/api/applications/mine", (route) => route.fulfill({ json: { items: [item] } }));
  const mutations = [];
  page.on("request", (request) => { if (new URL(request.url()).pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method())) mutations.push(request.url()); });
  await page.goto(base + "/applications");
  const link = page.getByRole("link", { name: "Xem kết nối lớp học", exact: true });
  await link.waitFor(); assert.equal(await link.getAttribute("href"), `/transactions/${engagementId}`);
  await link.click(); await page.waitForURL((url) => url.pathname === `/transactions/${engagementId}`);
  // The local backend may return not-found; the real guard and read path still run.
  await page.getByRole("link", { name: /Về danh sách|Quay lại Giao dịch/ }).first().waitFor();
  assert.deepEqual(mutations, []); groups++;
  item.engagement_status = "cancelled";
  await page.goto(base + "/applications"); await page.getByText("Read-only handoff fixture", { exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Xem kết nối lớp học", exact: true }).count(), 0);
  assert.deepEqual(mutations, []); groups++;
  assert.deepEqual(errors, []);
  console.log(`PASS: ${groups} Edge homepage/handoff groups; local fixtures only; screenshots: ${output}`);
} finally {
  try { await browser?.close(); }
  finally {
    try {
      await stopFixture(fixture);
      // Next can still write config during teardown: restore only after exit.
      configSnapshot.restore();
    } finally { log.end(); }
  }
}
