import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../../..");
const localPackage = path.join(root, "src/frontend/package.json");
const require = createRequire(existsSync(path.join(root, "src/frontend/node_modules/playwright")) ? localPackage : path.join(root, "../src/frontend/package.json"));
const { chromium } = require("playwright");
const prototype = `file:///${path.join(root, "docs/analysis-and-design/prototype-insurance.html").replaceAll("\\", "/")}`;
const browser = await chromium.launch({ headless: true, executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe" });
try {
  for (const [caseId, stem] of [["18-B1", "uc18-b1"], ["18-A12a", "uc18-a12a"]]) for (const [label, width, height] of [["desktop", 1440, 1000], ["mobile", 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    await page.goto(`${prototype}?case=${caseId}`);
    await page.locator(".tx-tools").evaluate((element) => element.hidden = true);
    await page.evaluate(() => document.fonts.ready);
    const quote = await page.locator("#main").innerText();
    if (quote.includes("UTC+7") || quote.includes("Kiểm tra khoản phải đóng") || quote.includes("/giờ")) throw new Error(`Invalid quote in ${caseId} ${label} preview: ${quote.slice(0, 700)}`);
    if (caseId === "18-A12a" && !quote.includes("400.000")) throw new Error("Per-session quote missing");
    await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
    await page.screenshot({ path: path.join(root, `docs/images/insurance/${stem}-${label}.png`), fullPage: true });
    await page.close();
  }
} finally {
  await browser.close();
}
