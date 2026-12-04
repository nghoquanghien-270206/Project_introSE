import { mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../../..");
const localPackage = path.join(root, "src/frontend/package.json");
const require = createRequire(existsSync(path.join(root, "src/frontend/node_modules/playwright")) ? localPackage : path.join(root, "../src/frontend/package.json"));
const { chromium } = require("playwright");
const output = path.join(root, "docs/images/ai-tutor-cv");
const prototype = `file:///${path.join(root, "docs/analysis-and-design/prototype-ai-tutor-cv.html").replaceAll("\\", "/")}`;
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
try {
  for (const [name, fixture, mobile, count] of [
    ["initial-desktop", "", false, 0], ["initial-mobile", "", true, 0],
    ["draft-desktop", "", false, 1], ["draft-mobile", "", true, 1],
    ["layout-2-desktop", "", false, 2], ["layout-3-desktop", "", false, 3],
    ["previous-from-3-desktop", "", false, 3], ["previous-from-3-mobile", "", true, 3],
    ["previous-to-1-desktop", "", false, 3], ["forward-to-3-desktop", "", false, 3],
    ["applied-desktop", "", false, 1], ["missing-desktop", "missing", false, 0],
    ["unverified-desktop", "unverified", false, 0], ["timeout-desktop", "timeout", false, 0],
    ["learner-desktop", "learner", false, 0],
  ]) {
    const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    page.on("pageerror", (error) => process.stderr.write(`${name}: ${error.message}\n`));
    await page.goto(`${prototype}${fixture ? `?case=${fixture}` : ""}`);
    for (let i = 0; i < count; i++) {
      await page.locator("#generate").click();
      await page.waitForTimeout(700);
      const state = await page.locator("#attempts-left").textContent();
      if (!state?.includes(`Còn ${2 - i} lượt tạo ảnh CV.`)) throw new Error(`${name}: generation ${i + 1} did not finish: ${state}; ${await page.locator("#input-status").textContent()}`);
    }
    if (fixture === "timeout") {
      await page.locator("#generate").click();
      await page.waitForFunction(() => document.querySelector("#input-status")?.textContent?.includes("Chưa tạo được ảnh CV"));
    }
    if (name.startsWith("previous-") || name.startsWith("forward-")) {
      const remainingBefore = await page.locator("#attempts-left").textContent();
      const latestImage = await page.locator("#cv-preview-img").getAttribute("src");
      await page.locator("#previous-cv").click();
      if (name === "previous-to-1-desktop") await page.locator("#previous-cv").click();
      if (name === "forward-to-3-desktop") await page.locator("#next-cv").click();
      const version = await page.locator("#version-label").textContent();
      const expected = name === "previous-to-1-desktop" ? "1/3" : name === "forward-to-3-desktop" ? "3/3" : "2/3";
      if (!version?.includes(expected)) throw new Error(`${name}: expected ${expected}, got ${version}`);
      if (name.startsWith("previous-") && await page.locator("#cv-preview-img").getAttribute("src") === latestImage) throw new Error(`${name}: previous button did not change the image`);
      if ((await page.locator("#attempts-left").textContent()) !== remainingBefore) throw new Error(`${name}: navigation consumed a generation attempt`);
    }
    if (name === "applied-desktop") await page.locator("#download").click();
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
    await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true });
    await page.close();
  }
} finally {
  await browser.close();
}
