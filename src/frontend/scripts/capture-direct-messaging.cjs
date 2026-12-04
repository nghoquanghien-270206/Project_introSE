// Local prototype checks and screenshot capture for UC-20 (Direct In-App Messaging).
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

const repoRoot = path.resolve(__dirname, '../../..');
const localPlaywright = path.resolve(__dirname, '../node_modules/playwright-core');
const playwrightPath = process.env.QA_MODULES
  ? path.join(process.env.QA_MODULES, 'playwright-core')
  : localPlaywright;
const { chromium } = require(playwrightPath);

const docDir = path.join(repoRoot, 'docs/analysis-and-design');
const outDir = path.join(repoRoot, 'docs/images/direct-messaging');
const capture = process.argv.includes('--capture');

(async () => {
  const browserPath = process.env.QA_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, locale: 'vi-VN', reducedMotion: 'reduce' });
    page.on('pageerror', err => errors.push(err.message));

    async function openCase(caseName, role = 'learner', width = 1440, height = 960) {
      await page.setViewportSize({ width, height });
      const url = pathToFileURL(path.join(docDir, 'prototype-direct-messaging.html')).href + `?case=${caseName}&role=${role}`;
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => {
        const rev = document.querySelector('#prototype-review');
        if (rev) rev.hidden = true;
      });
      await page.evaluate(() => new Promise(requestAnimationFrame));
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      assert.equal(overflow, false, `Horizontal overflow in ${caseName} (${width}px)`);
    }

    async function snap(filename) {
      if (!capture) return;
      fs.mkdirSync(outDir, { recursive: true });
      await page.screenshot({ path: path.join(outDir, filename), fullPage: true, animations: 'disabled' });
    }

    // 1. Active Learner chat (post fee settlement) + live text send test
    await openCase('active', 'learner', 1440, 960);
    assert.equal(await page.locator('#composer-wrap').isVisible(), true);
    assert.equal(await page.locator('input[type="file"]').count(), 0, 'Only-text chat must not have file upload');
    await page.locator('#msg-input').fill('Dạ tối thứ 4 lúc 19:00 nhà em sẵn sàng học ạ.');
    await page.locator('#send-btn').click();
    assert.match(await page.locator('#chat-body').innerText(), /nhà em sẵn sàng học ạ/);
    await snap('01-active-chat-learner-desktop.png');

    // 2. Active Tutor view
    await openCase('active', 'tutor', 1440, 960);
    assert.match(await page.locator('#header-fullname').textContent(), /Trần Hoàng Nam/);
    assert.match(await page.locator('#chat-top').innerText(), /Nguyễn Minh Anh/);
    await snap('02-active-chat-tutor-desktop.png');

    // 3. Mobile 390px
    await openCase('active', 'learner', 390, 844);
    await snap('03-active-chat-mobile.png');

    // 4. Locked before fee settlement
    await openCase('locked', 'learner', 1440, 960);
    assert.equal(await page.locator('#composer-wrap').isVisible(), false);
    assert.match(await page.locator('#chat-state-panel').innerText(), /chỉ mở sau khi gia sư hoàn tất thủ tục đóng phí/);
    await snap('04-locked-before-fee-desktop.png');

    // 5. Validation error (empty/text-only constraint)
    await openCase('validation', 'learner', 1440, 960);
    assert.equal(await page.locator('#composer-alert').isVisible(), true);
    await snap('05-text-only-validation-desktop.png');

    // 6. Cancelled engagement -> deleted chat & DB cleanup notice
    await openCase('cancelled', 'learner', 1440, 960);
    assert.equal(await page.locator('#composer-wrap').isVisible(), false);
    assert.match(await page.locator('#chat-state-panel').innerText(), /đã được xóa khỏi cơ sở dữ liệu/);
    await snap('06-cancelled-deleted-desktop.png');

    // 7. Empty conversations state
    await openCase('empty', 'learner', 1440, 960);
    assert.equal(await page.locator('#empty-root').isVisible(), true);
    await snap('07-empty-threads-desktop.png');

    assert.deepEqual(errors, []);
    console.log('UC-20 prototype checks passed.');
  } finally {
    await browser.close();
  }
})();
