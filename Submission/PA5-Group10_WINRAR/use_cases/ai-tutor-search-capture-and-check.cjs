// Local prototype checks only. Images are written only with --capture, inside ai-tutor-search.
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.AI_SEARCH_QA_MODULES
  ? path.join(process.env.AI_SEARCH_QA_MODULES, 'playwright-core') : 'playwright-core');
const doc = __dirname;
const output = path.resolve(doc, '../images/ai-tutor-search');
const capture = process.argv.includes('--capture');
const screenshots = [];

(async () => {
  assert.ok(process.env.AI_SEARCH_BROWSER, 'Set AI_SEARCH_BROWSER to an installed Chrome/Chromium executable.');
  const browser = await chromium.launch({ executablePath: process.env.AI_SEARCH_BROWSER, headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: 'vi-VN', reducedMotion: 'reduce' });
    page.on('pageerror', error => errors.push(error.message));
    async function fixture(scenario = '', width = 1440, height = 1000) {
      await page.setViewportSize({ width, height });
      await page.goto(pathToFileURL(path.join(doc, 'prototype-ai-tutor-search-chatbot.html')).href + (scenario ? '?case=' + scenario : ''));
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => !document.querySelector('#send').disabled);
      await page.evaluate(() => { document.querySelector('#prototype-review').hidden = true; });
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    async function send(text) {
      await page.locator('#message').fill(text);
      await page.locator('#send').click();
      await page.waitForFunction(() => !document.querySelector('#send').disabled);
    }
    const latest = () => page.locator('#chat-log .chat-bubble').last();
    async function checkCount(count) {
      const links = await latest().locator('.tutor-line').evaluateAll(nodes => nodes.map(node => node.href));
      assert.equal(links.length, count);
      assert.equal(new Set(links).size, count, 'no repeated profile in a turn');
    }
    async function snap(name) {
      if (!capture) return;
      fs.mkdirSync(output, { recursive: true });
      await page.screenshot({ path: path.join(output, name + '.png'), fullPage: true, animations: 'disabled' });
      screenshots.push(name);
    }

    await fixture('initial');
    assert.equal(await page.locator('#message').evaluate(node => node === document.activeElement), true);
    assert.equal(await page.locator('#assistant-launcher').isVisible(), false);
    assert.equal(await page.locator('#resize-handle').count(), 0);
    await send('Tìm gia sư Toán');
    assert.match(await latest().innerText(), /lớp mấy/);
    await checkCount(0);
    await send('lớp 9');
    assert.match(await latest().innerText(), /sinh viên, giáo viên hay cả hai/);
    await checkCount(0);
    await send('cả hai');
    await checkCount(3);
    assert.match(await latest().locator('p').first().innerText(), /Mình gợi ý cho bạn 3 gia sư dạy Toán lớp 9/);
    assert.doesNotMatch(await latest().innerText(), /ngẫu nhiên|không xếp hạng|Toán · Lớp/);
    for (const [text, label] of [['Giáo viên', 'Giáo viên'], ['Sinh viên', 'Sinh viên']]) {
      await send(text);
      await checkCount(3);
      const groups = await latest().locator('.tutor-group').allTextContents();
      assert.ok(groups.every(group => group.includes(label)), 'group replacement: ' + text);
    }
    await send('Tìm sinh viên dạy Tiếng Anh lớp 6');
    await checkCount(1);
    await send('Giáo viên');
    await checkCount(0);
    assert.match(await latest().innerText(), /chưa tìm thấy/);
    await page.locator('#reset-chat').click();
    assert.deepEqual(await page.evaluate(() => context), { subject: null, grade: null, applicant_groups: [], teaching_area: null });
    await send('Sinh viên');
    assert.match(await latest().innerText(), /môn nào/);
    await checkCount(0);

    await fixture('initial');
    await send('Tìm gia sư Toán lớp 9 tại District 5');
    await checkCount(0);
    assert.equal(await page.evaluate(() => context.teaching_area), 'Quận 5');
    await send('cả hai');
    await checkCount(3);
    assert.match(await latest().innerText(), /Quận 5/);
    assert.deepEqual(await latest().locator('.tutor-name').allTextContents().then(names => names.sort()), ['Nguyễn Minh Khôi', 'Trần Ngọc Hà', 'Võ Thu Trang'].sort());
    await send('Quận 3');
    await checkCount(2);
    await send('Giáo viên');
    await checkCount(1);
    await send('Bỏ lọc khu vực');
    await checkCount(3);
    assert.equal(await page.evaluate(() => context.teaching_area), null);
    await send('Q.5');
    await checkCount(1);
    await send('Quận 3 hoặc Quận 5');
    await checkCount(0);
    assert.match(await latest().innerText(), /một quận cụ thể/);
    await send('Quận 3');
    await checkCount(1);
    await send('Quận 7');
    await checkCount(0);
    assert.match(await latest().innerText(), /chưa tìm thấy.*Quận 7/);
    await page.locator('#reset-chat').click();
    assert.equal(await page.evaluate(() => context.teaching_area), null);

    // Deterministic sampling checks, including an eligible record after position 60.
    const sampling = await page.evaluate(() => {
      const originalRecords = sampleTutors.slice(), originalRandom = Math.random;
      const counts = [], seen = new Set();
      let seed = 92;
      Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      const criteria = { subject: 'Toán', grade: 9, applicant_groups: ['student', 'professional'] };
      try {
        for (let turn = 0; turn < 100; turn++) {
          const selected = selectTutors(criteria);
          if (selected.length !== 3 || new Set(selected.map(tutor => tutor.profileId)).size !== 3) throw Error('invalid sample');
          selected.forEach(tutor => seen.add(tutor.profileId));
        }
        const pool = originalRecords.filter(tutor => tutor.subject === 'Toán');
        for (let count = 0; count <= pool.length; count++) {
          sampleTutors.splice(0, sampleTutors.length, ...pool.slice(0, count));
          counts.push(selectTutors(criteria).length);
        }
        const nonmatch = { ...pool[0], subject: 'Vật lý' };
        sampleTutors.splice(0, sampleTutors.length, ...Array.from({ length: 60 }, (_, i) => ({ ...nonmatch, profileId: 'nonmatch-' + i })), pool[0]);
        return { counts, seen: seen.size, after60: selectTutors(criteria).map(tutor => tutor.profileId), expected: pool[0].profileId };
      } finally {
        sampleTutors.splice(0, sampleTutors.length, ...originalRecords);
        Math.random = originalRandom;
      }
    });
    assert.deepEqual(sampling.counts, [0, 1, 2, 3, 3, 3, 3]);
    assert.equal(sampling.seen, 6, 'all matching sample records are candidates');
    assert.deepEqual(sampling.after60, [sampling.expected]);

    await fixture('initial');
    await page.locator('[data-prompt]').first().click();
    await page.waitForFunction(() => !document.querySelector('#send').disabled);
    assert.equal(await page.locator('.chat-bubble.user p').last().textContent(), 'Toán lớp 9');
    await checkCount(0);
    await page.locator('#message').fill('Sinh viên');
    await page.locator('#message').press('Enter');
    await page.waitForFunction(() => !document.querySelector('#send').disabled);
    await checkCount(3);
    await page.locator('#message').fill('Một dòng');
    await page.locator('#message').press('Shift+Enter');
    assert.match(await page.locator('#message').inputValue(), /\n/);
    await page.locator('#message').fill(Array(10).fill('Một dòng dài').join('\n'));
    assert.deepEqual(await page.locator('#message').evaluate(node => ({ height: node.offsetHeight, overflow: getComputedStyle(node).overflowY })), { height: 110, overflow: 'auto' });
    await page.locator('#close-assistant').click();
    assert.equal(await page.locator('#assistant-launcher').evaluate(node => node === document.activeElement), true);

    await fixture('error');
    await checkCount(0);
    assert.match(await page.locator('#chat-status').innerText(), /chưa sẵn sàng/);
    assert.equal(await page.locator('#message').inputValue(), 'Tìm sinh viên dạy Toán lớp 9');
    const errorLog = await page.locator('#chat-log').boundingBox(), errorReply = await latest().boundingBox();
    assert.ok(errorReply.y + errorReply.height <= errorLog.y + errorLog.height, 'latest error reply remains visible');
    await page.getByRole('button', { name: 'Thử lại', exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('#send').disabled);
    await checkCount(3);
    for (const scenario of ['invalid', 'private']) {
      await fixture(scenario);
      assert.equal(await page.locator('#message').getAttribute('aria-invalid'), 'true');
      assert.equal(await page.locator('.chat-bubble.user').count(), 0);
    }
    for (const width of [390, 768, 1024, 1440]) {
      await fixture('results', width);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'page overflow at ' + width);
      const bounds = await page.locator('#assistant-widget').boundingBox();
      assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width && bounds.y + bounds.height <= 1000);
      assert.equal(bounds.width, width < 768 ? width - 20 : 420);
      assert.equal(bounds.height, 580);
      assert.equal(await page.locator('#assistant-widget').evaluate(node => getComputedStyle(node).animationName), 'none');
      assert.equal(await page.evaluate(() => document.fonts.check('14px "Bridge Sans"', 'Sinh viên · Giáo viên · Tiếng Việt')), true);
      await checkCount(3);
    }
    await fixture('results', 390, 500);
    const shortBounds = await page.locator('#assistant-widget').boundingBox();
    assert.ok(shortBounds.y >= 0 && shortBounds.y + shortBounds.height <= 500);

    await fixture('policy');
    const policyText = await page.locator('#chat-log').innerText();
    assert.match(policyText, /30%/);
    assert.match(policyText, /35%/);
    assert.match(policyText, /100\.000/);
    assert.doesNotMatch(policyText, /Nguồn:|Vision|§|\.md|phiên bản|source/i);
    assert.equal(await page.locator('#chat-log a').count(), 0, 'no internal source links in policy replies');
    assert.doesNotMatch(await page.locator('#chat-status').innerText(), /nguồn|source/i);

    // Every randomly selectable record has a working local profile destination.
    const profiles = await page.evaluate(() => sampleTutors.map(tutor => ({ id: tutor.profileId, name: tutor.name })));
    for (const profile of profiles) {
      await page.goto(pathToFileURL(path.join(doc, 'prototype-ai-tutor-public-profile.html')).href + '?tutor=' + profile.id);
      assert.equal(await page.locator('#tutor-name').innerText(), profile.name);
    }
    const evidence = [
      ['', '01-launcher-desktop'], ['initial', '02-open-initial-desktop'], ['results', '03-results-desktop'],
      ['results', '04-results-mobile', 390], ['no-results', '05-no-results-desktop'], ['clarify', '06-clarification-desktop'],
      ['invalid', '07-invalid-input-desktop'], ['policy', '08-policy-answer-desktop'], ['error', '09-service-error-desktop'],
      ['private', '10-private-input-desktop'], ['students', '12-students-desktop'], ['teachers', '13-teachers-desktop'], ['fewer', '14-fewer-results-desktop'],
      ['area', '15-area-results-desktop']
    ];
    for (const [scenario, name, width] of evidence) {
      await fixture(scenario, width || 1440);
      await snap(name);
    }
    await page.goto(pathToFileURL(path.join(doc, 'prototype-ai-tutor-public-profile.html')).href + '?tutor=minh-khoi');
    await page.evaluate(() => document.fonts.ready);
    await snap('11-public-profile-desktop');
    const spec = fs.readFileSync(path.join(doc, 'ai_tutor_search_specifications.md'), 'utf8');
    for (const match of spec.matchAll(/!?\[[^\]]*\]\(([^)]+)\)/g)) {
      if (!/^[a-z]+:|^#/i.test(match[1])) assert.ok(fs.existsSync(path.resolve(doc, match[1].split('#')[0])), 'broken reference: ' + match[1]);
    }
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({ result: 'PASS', scope: 'local prototype only', viewports: [390, 768, 1024, 1440], screenshots, runtimeErrors: errors }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
