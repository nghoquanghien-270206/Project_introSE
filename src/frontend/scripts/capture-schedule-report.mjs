import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../../..");
const localPackage = path.join(root, "src/frontend/package.json");
const require = createRequire(existsSync(path.join(root, "src/frontend/node_modules/playwright")) ? localPackage : path.join(root, "../src/frontend/package.json"));
const { chromium } = require("playwright");
const output = path.join(root, "docs/images/schedule-report");
const prototype = `file:///${path.join(root, "docs/analysis-and-design/prototype-schedule-report.html").replaceAll("\\", "/")}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_EXECUTABLE_PATH ? { executablePath: process.env.CHROME_EXECUTABLE_PATH } : {}),
});
try {
  async function open({ plan = "postpaid", mode = "flexible", sessions = 2 } = {}, mobile = false) {
    const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    await page.goto(`${prototype}?plan=${plan}&mode=${mode}&sessions=${sessions}`);
    const invalidChoices = await page.locator('select[id="start"], select[id="end"], select[id^="weekly-"]').evaluateAll((selects) => selects.flatMap((select) => [...select.options].filter((option) => option.value && (!/^\d{2}:(00|15|30|45)$/.test(option.value) || Number(option.value.slice(0, 2)) > 23)).map((option) => `${select.id}=${option.value}`)));
    if (invalidChoices.length) throw new Error(`Invalid time choices: ${invalidChoices.join(", ")}`);
    await page.locator(".preview-controls").evaluate((element) => element.hidden = true);
    await page.evaluate(() => document.fonts.ready);
    return page;
  }
  async function capture(page, name) {
    await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
    await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true });
  }
  async function chooseDay(page, index, optionIndex) {
    await page.locator(`#day-trigger-${index}`).click();
    await page.locator(`#day-options-${index} button`).nth(optionIndex).click();
  }
  async function fill(page, sessions = 2) {
    for (let i = 0; i < sessions; i++) {
      await chooseDay(page, i, i);
      if (await page.locator(`#weekly-start-${i}`).count()) {
        await page.locator(`#weekly-start-${i}`).selectOption(i === 0 ? "18:15" : "19:30");
        await page.locator(`#weekly-end-${i}`).selectOption(i === 0 ? "19:45" : "21:00");
      }
    }
    if (await page.locator("#trial:visible").count()) {
      await page.locator("#trial-date").fill("2026-12-06");
      await page.locator("#start").selectOption("18:15");
      await page.locator("#end").selectOption("19:45");
    }
  }
  for (const [plan, mode, sessions, stem] of [
    ["postpaid", "flexible", 2, "postpaid-flexible-2"],
    ["postpaid", "flexible", 3, "postpaid-flexible-3"],
    ["prepaid", "flexible", 2, "prepaid-flexible"],
    ["postpaid", "fixed", 2, "postpaid-fixed"],
    ["prepaid", "fixed", 2, "prepaid-fixed"],
  ]) {
    for (const mobile of [false, true]) {
      const page = await open({ plan, mode, sessions }, mobile);
      if (mode === "flexible") await fill(page, sessions);
      else if (plan === "postpaid") {
        await page.locator("#trial-date").fill("2026-12-06");
        await page.locator("#start").selectOption("18:15");
        await page.locator("#end").selectOption("19:45");
      }
      await capture(page, `${stem}-${mobile ? "mobile" : "desktop"}`);
      await page.close();
    }
  }
  for (const mobile of [false, true]) {
    const page = await open({ sessions: 3 }, mobile);
    for (let i = 0; i < 3; i++) {
      await page.locator(`#day-trigger-${i}`).click();
      await capture(page, `choose-day-${i + 1}-${mobile ? "mobile" : "desktop"}`);
      await page.locator(`#day-options-${i} button`).nth(i).click();
    }
    await fillWeeklyTimes(page, 3);
    await page.locator("#trial-date").fill("2026-12-06");
    await page.locator("#start").selectOption("18:15");
    await page.locator("#end").selectOption("19:45");
    await capture(page, `weekly-days-selected-${mobile ? "mobile" : "desktop"}`);
    if (!mobile) {
      await page.locator("#day-trigger-0").click();
      await capture(page, "weekday-picker-detail");
      await page.locator("#day-trigger-0").click();
      await page.locator('#schedule-form button[type="submit"]').click();
      await capture(page, "review-desktop");
      await page.locator("#send").click();
      await capture(page, "submitted-desktop");
    }
    await page.close();
  }
  async function fillWeeklyTimes(page, sessions) {
    for (let i = 0; i < sessions; i++) {
      await page.locator(`#weekly-start-${i}`).selectOption(i === 0 ? "18:15" : "19:30");
      await page.locator(`#weekly-end-${i}`).selectOption(i === 0 ? "19:45" : "21:00");
    }
  }
} finally {
  await browser.close();
}
