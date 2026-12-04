// Local prototype checks and screenshot capture for UC-23 (Verified Rating & Review).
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
const outDir = path.join(repoRoot, 'docs/images/rating-and-review');
const capture = process.argv.includes('--capture');

(async () => {
  const browserPath = process.env.QA_BROWSER || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  const browser = await chromium.launch({ executablePath: browserPath, headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, locale: 'vi-VN', reducedMotion: 'reduce' });
    page.on('pageerror', err => errors.push(err.message));

    async function openCase(caseName, width = 1440, height = 960) {
      await page.setViewportSize({ width, height });
      const url = pathToFileURL(path.join(docDir, 'prototype-rating-and-review.html')).href + `?case=${caseName}`;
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

    // 1. Eligible submit within 30 days (interactive star selection + submit)
    await openCase('submit', 1440, 960);
    await page.locator('.star-btn[data-star="5"]').click();
    await page.locator('#review-comment').fill('Thầy dạy dễ hiểu, đúng giờ.');
    await snap('01-eligible-submit-desktop.png');
    await page.locator('#review-form button[type="submit"]').click();
    assert.match(await page.locator('#main').innerText(), /Còn hạn sửa|Sửa được đến/);

    // 2. Validation missing star
    await openCase('validation', 1440, 960);
    assert.match(await page.locator('#main').innerText(), /Vui lòng chọn số sao/);
    await snap('02-validation-missing-star-desktop.png');

    // 3. Submitted & editable within 7 days
    await openCase('submitted', 1440, 960);
    assert.equal(await page.locator('#open-edit').isVisible(), true);
    await snap('03-submitted-editable-7days-desktop.png');

    // 4. Editing review within 7 days
    await openCase('editing', 1440, 960);
    assert.match(await page.locator('#main').innerText(), /Chỉnh sửa đánh giá gia sư/);
    await snap('04-editing-review-desktop.png');

    // 5. Locked after 7 days
    await openCase('locked-7d', 1440, 960);
    assert.equal(await page.locator('#open-edit').count(), 0);
    assert.match(await page.locator('#main').innerText(), /Đã hết thời hạn 7 ngày chỉnh sửa/);
    await snap('05-locked-after-7days-desktop.png');

    // 6. Revoked on class cancellation
    await openCase('revoked', 1440, 960);
    assert.match(await page.locator('#main').innerText(), /tước quyền đánh giá|bị thu hồi/i);
    await snap('06-revoked-cancelled-desktop.png');

    // 7. Expired after 30 days
    await openCase('expired-30d', 1440, 960);
    assert.match(await page.locator('#main').innerText(), /30 ngày/);
    await snap('07-expired-30days-desktop.png');

    // 8. Public Tutor profile (>= 4.0 Featured Tutor badge & masked learner names)
    await openCase('public-profile', 1440, 960);
    const pubText = await page.locator('#main').innerText();
    assert.match(pubText, /Gia sư nổi bật/);
    assert.match(pubText, /Nguyễn M\*\*\* A\*\*\*/);
    assert.doesNotMatch(pubText, /Nguyễn Minh Anh/);
    await snap('08-public-profile-featured-desktop.png');

    // 9. Mobile 390px captures
    await openCase('submit', 390, 844);
    await snap('09-submit-mobile.png');
    await openCase('public-profile', 390, 844);
    await snap('10-public-profile-mobile.png');

    assert.deepEqual(errors, []);
    console.log('UC-23 prototype checks passed.');
  } finally {
    await browser.close();
  }
})();
