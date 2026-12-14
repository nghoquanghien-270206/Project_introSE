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
    env: {
      ...process.env,
      HTTP_PROXY: "", HTTPS_PROXY: "", ALL_PROXY: "",
      http_proxy: "", https_proxy: "", all_proxy: "",
      NO_PROXY: "127.0.0.1,localhost", no_proxy: "127.0.0.1,localhost",
      TUITION_WEB_PORT: "3117", TUITION_API_PORT: "8022", TUITION_STUB_PORT: "54444", TUITION_NEXT_DIST_DIR: distDir,
    },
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
  await page.getByTestId("home-featured-tutors-strip").getByRole("link").first().waitFor();
  for (const width of [390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.locator("main").count(), 1);
    const overflowInfo = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > innerWidth;
      if (!overflow) return null;
      const offenders = [...document.querySelectorAll("*")]
        .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
        .slice(0, 8)
        .map((el) => ({
          tag: el.tagName,
          cls: String(el.className || "").slice(0, 80),
          right: Math.round(el.getBoundingClientRect().right),
          text: (el.textContent || "").trim().slice(0, 50),
        }));
      return { scrollWidth: document.documentElement.scrollWidth, innerWidth, offenders };
    });
    assert.equal(overflowInfo, null, `Home overflow at ${width}: ${JSON.stringify(overflowInfo)}`);
    if (width === 1440) {
      const heroWidth = await page.getByTestId("home-hero-banner").evaluate((el) => el.getBoundingClientRect().width);
      assert.ok(heroWidth >= 1400, `Expected full-bleed Hero (>=1400px) at 1440px, got ${heroWidth}`);
      const contentWidth = await page.getByTestId("home-content-container").evaluate((el) => el.getBoundingClientRect().width);
      assert.ok(contentWidth <= 1205, `Expected centered content container (<=1200px) at 1440px, got ${contentWidth}`);
    }
    const moreFilters = page.locator('button[aria-controls="tutor-extra-filters"]');
    assert.equal(await moreFilters.isVisible(), width < 640);
    assert.equal(await page.locator("main select:visible").count(), width < 640 ? 2 : 6);
    const controls = await page.locator("main button:visible, main a.shared-button:visible").evaluateAll((nodes) => nodes.map((el) => ({ text: (el.textContent || "").trim().slice(0, 40), width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height, font: parseFloat(getComputedStyle(el).fontSize) })));
    const minHeight = width < 768 ? 44 : 36;
    assert.ok(controls.every((control) => control.width >= 44 && control.height >= minHeight && control.font >= 14), `Home control dimensions at ${width}: ${JSON.stringify(controls.filter((c) => !(c.width >= 44 && c.height >= minHeight && c.font >= 14)))}`);
    assert.equal(await page.getByTestId("home-featured-tutors-strip").count(), 1, `Featured tutors avatar strip missing at ${width}`);
    assert.equal(await page.getByTestId("home-tutor-directory").count(), 1, `Embedded tutor directory missing at ${width}`);
    assert.equal(await page.getByRole("heading", { name: "Tìm kiếm gia sư đầy đủ" }).count(), 0, `Embedded tutor directory heading should be omitted at ${width}`);
    assert.equal(await page.locator('section[aria-label="Cam kết nền tảng TutorBridge"]').count(), 0, `Trust bar should be removed at ${width}`);
    assert.equal(await page.getByRole("tab", { name: /Bảng tin lớp/ }).count(), 0, `Redundant homepage class tab should be removed at ${width}`);
    assert.equal(await page.locator('section[aria-labelledby="hero-title"] form').count(), 0, `Hero should not embed inline search form at ${width}`);
    assert.doesNotMatch(await page.locator("main").innerText(), /học thử/i, `Homepage should omit trial wording at ${width}`);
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
  const tutorHref = await page.getByTestId("home-featured-tutors-strip").getByRole("link").first().getAttribute("href");
  assert.ok(tutorHref && tutorHref.startsWith("/tutors/33333333"));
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
