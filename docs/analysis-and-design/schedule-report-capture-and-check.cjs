// Capture the local UC-17a prototype. Requires SCHEDULE_QA_BROWSER and SCHEDULE_QA_MODULES.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(path.join(process.env.SCHEDULE_QA_MODULES || '', 'playwright-core'));

const browserPath = process.env.SCHEDULE_QA_BROWSER;
assert.ok(browserPath && fs.existsSync(browserPath), 'Set SCHEDULE_QA_BROWSER to Chrome or Edge.');
const output = path.resolve(__dirname, '../images/schedule-report');
const prototype = pathToFileURL(path.join(__dirname, 'prototype-schedule-report.html')).href;
const capture = process.argv.includes('--capture');

(async () => {
  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--lang=en-GB'] });
  const errors = [];
  try {
    const page = await browser.newPage({ locale: 'en-GB', reducedMotion: 'reduce', viewport: { width: 1440, height: 1000 } });
    page.on('pageerror', error => errors.push(error.message));
    async function open(query, size) {
      await page.setViewportSize(size === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 1000 });
      await page.goto(prototype + '?' + query);
      await page.evaluate(() => document.fonts.ready);
      await page.locator('.preview-controls').evaluate(element => element.hidden = true);
    }
    async function shot(name) {
      if (capture) {
        await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
        await page.screenshot({ path: path.join(output, name + '.png'), fullPage: true, animations: 'disabled' });
      }
    }
    async function choose(index, day) {
      await page.locator(`#day-trigger-${index}`).click();
      await page.locator(`#day-options-${index} button`).filter({ hasText: day }).click();
    }
    async function fillWeekly(days) {
      const times = [['08:00','09:30'], ['13:30','15:00'], ['09:00','10:30']];
      for (let i = 0; i < days.length; i++) {
        await choose(i, days[i]);
        await page.locator(`#weekly-start-${i}`).fill(times[i][0]);
        await page.locator(`#weekly-end-${i}`).fill(times[i][1]);
      }
    }
    async function fillTrial() {
      // Monday differs from every recurring day; UC-17a allows the actual first lesson to differ.
      await page.locator('#trial-date').fill('2026-12-07');
      await page.locator('#start').fill('18:00');
      await page.locator('#end').fill('19:30');
    }

    for (const size of ['desktop', 'mobile']) {
      for (const fixture of [
        ['prepaid-flexible', 'plan=prepaid&mode=flexible', 2],
        ['postpaid-flexible-2', 'plan=postpaid&mode=flexible', 2],
        ['postpaid-flexible-3', 'plan=postpaid&mode=flexible&sessions=3', 3],
        ['prepaid-fixed', 'plan=prepaid&mode=fixed', 0],
        ['postpaid-fixed', 'plan=postpaid&mode=fixed', 0],
      ]) {
        const [name, query, count] = fixture;
        await open(query, size);
        assert.equal(await page.locator('.session-card:visible').count(), count);
        if (count) assert.equal(await page.locator('.session-card input[id^=weekly-]').count(), count * 2);
        if (!count) assert.match(await page.locator('#fixed-days').innerText(), /08:00–09:30/);
        await shot(`${name}-${size}`);
      }

      await open('plan=postpaid&mode=flexible&sessions=3', size);
      await page.locator('#day-trigger-0').click();
      await shot(`choose-day-1-${size}`);
      if (size === 'desktop' && capture) {
        const box = await page.locator('#day-trigger-0').boundingBox();
        await page.screenshot({ path: path.join(output, 'weekday-picker-detail.png'), clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 190 }, animations: 'disabled' });
      }
      await page.locator('#day-options-0 button').filter({ hasText: 'Thứ Ba' }).click();
      await page.locator('#weekly-start-0').fill('08:00');
      await page.locator('#weekly-end-0').fill('09:30');
      await page.locator('#day-trigger-1').click();
      assert.equal(await page.locator('#day-options-1 button').filter({ hasText: 'Thứ Ba' }).isDisabled(), true);
      await shot(`choose-day-2-${size}`);
      await page.locator('#day-options-1 button').filter({ hasText: 'Thứ Năm' }).click();
      await page.locator('#weekly-start-1').fill('13:30');
      await page.locator('#weekly-end-1').fill('15:00');
      await page.locator('#day-trigger-2').click();
      assert.equal(await page.locator('#day-options-2 button').filter({ hasText: 'Thứ Năm' }).isDisabled(), true);
      await shot(`choose-day-3-${size}`);
      await page.locator('#day-options-2 button').filter({ hasText: 'Thứ Bảy' }).click();
      await page.locator('#weekly-start-2').fill('09:00');
      await page.locator('#weekly-end-2').fill('10:30');
      await fillTrial();
      await shot(`weekly-days-selected-${size}`);
    }

    await open('plan=postpaid&mode=flexible&sessions=3', 'desktop');
    await fillWeekly(['Thứ Ba', 'Thứ Năm', 'Thứ Bảy']);
    await fillTrial();
    await page.locator('#weekly-start-0').fill('07:00');
    await page.locator('#weekly-end-0').fill('08:30');
    await page.locator('#schedule-form button[type=submit]').click();
    assert.match(await page.locator('#error').innerText(), /khung giờ rảnh/);
    await page.locator('#weekly-start-0').fill('08:00');
    await page.locator('#weekly-end-0').fill('09:30');
    await page.locator('#schedule-form button[type=submit]').click();
    assert.equal(await page.locator('#review').isVisible(), true);
    assert.match(await page.locator('#review-text').innerText(), /Thứ Ba · 08:00–09:30/);
    assert.match(await page.locator('#review-text').innerText(), /07\/12\/2026, 18:00–19:30/);
    await shot('review-desktop');
    await page.locator('#edit').click();
    assert.equal(await page.locator('#weekly-start-0').inputValue(), '08:00');
    await page.locator('#schedule-form button[type=submit]').click();
    await page.locator('#send').click();
    assert.equal(await page.locator('#result').isVisible(), true);
    await shot('submitted-desktop');
    assert.deepEqual(errors, []);
    console.log(`UC-17a checks passed${capture ? '; 21 screenshots refreshed' : ''}.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
