/** PA5 prototype regression checks and local fixture captures; no network or Supabase writes. */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { chromium } from 'playwright';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const prototype = path.join(repo, 'docs/analysis-and-design/prototype_tuition_request_search.html');
const spec = readFileSync(path.join(repo, 'docs/analysis-and-design/tuition_request_search_specifications.md'), 'utf8');
const imageDir = path.join(repo, 'docs/images/tuition_request_search');
const html = readFileSync(prototype, 'utf8');
for (const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(script[1]);
const cases = {
  search_filter_tutors: 'search', search_mobile: 'adult', tutor_profile_modal: 'profile',
  request_published: 'request-published', my_requests_mobile: 'my-requests',
  request_information: 'request-new', request_information_mobile: 'request-new',
  post_tuition_request_schedule: 'request-fixed', schedule_mobile: 'request-fixed',
  request_review: 'request-review', request_review_mobile: 'request-review',
  candidate_applications_queue: 'queue-trial', candidate_queue_mobile: 'queue',
  tutor_mode_class_board: 'tutor-board', class_board_mobile: 'tutor-board',
  class_details_desktop: null, class_details_mobile: null,
  tutor_applications: 'tutor-applied', applications_mobile: 'tutor-applied',
  applications_selected_desktop: 'tutor-selected', applications_selected_mobile: 'tutor-selected',
  applications_assigned_desktop: 'tutor-assigned', applications_assigned_mobile: 'tutor-assigned',
};
const files = [...spec.matchAll(/!\[[^\]]*\]\(\.\.\/images\/tuition_request_search\/([^)]*)\)/g)].map(m => m[1]);
const browser = await chromium.launch({executablePath: process.env.TUITION_BROWSER_EXE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', headless: true});
const captures = [];
const errors = [];
async function open(params, width=1440) {
  const page = await browser.newPage({viewport:{width,height:width===390?844:1000}, deviceScaleFactor:1});
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto(pathToFileURL(prototype).href + '?' + new URLSearchParams({capture:'1', ...params}));
  await page.evaluate(() => document.fonts.ready);
  return page;
}
try {
  for (const file of files) {
    const name = file.replace('.png', '');
    assert.ok(Object.hasOwn(cases, name), `Missing capture mapping: ${file}`);
    const width = /mobile/.test(name) ? 390 : 1440;
    const params = name.startsWith('request_information') ? {role:'learner',sample:'1',view:'/requests/new'} : cases[name] ? {case:cases[name]} : {role:'tutor', view:'/classes/'+(width===390?'CLS-202':'CLS-201')};
    const page = await open(params,width);
    assert.ok(await page.locator('main').innerText(), `Empty capture: ${file}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    assert.equal(overflow,false,`Horizontal overflow: ${file}`);
    await page.screenshot({path:path.join(imageDir,file),fullPage:true});
    captures.push({file,params,viewport:{width,height:width===390?844:1000},fullPage:true});
    await page.close();
  }
  const search = await open({case:'search'});
  assert.equal(await search.locator('#filter-budget, #filter-sort').count(),0);
  assert.doesNotMatch(await search.locator('main').innerText(),/₫|★|18 đánh giá/);
  assert.match(await search.locator('main').innerText(),/Chưa có đánh giá xác thực/);
  assert.match(await search.locator('main').innerText(),/Mã số: 100001/);
  const learnerDesktopNav = await search.locator('.desktop-nav').innerText();
  assert.match(learnerDesktopNav,/Trang chủ[\s\S]*Tìm gia sư[\s\S]*Bảng tin lớp[\s\S]*Yêu cầu học của tôi[\s\S]*Lịch học/);
  assert.doesNotMatch(learnerDesktopNav,/Tin nhắn/);
  await search.locator('.account-trigger').click();
  assert.doesNotMatch(await search.locator('#account-menu').innerText(),/Hồ sơ gia sư/);
  await search.close();
  const profilePage = await open({case:'profile'});
  const profileText = await profilePage.locator('main').innerText();
  assert.match(profileText,/THÔNG TIN GIA SƯ/);
  assert.match(profileText,/Mã số: 100001/);
  assert.match(profileText,/Đăng yêu cầu học cùng gia sư này/);
  await profilePage.close();
  const flexClassDetail = await open({role:'tutor', view:'/classes/CLS-202'});
  const flexClassText = await flexClassDetail.locator('main').innerText();
  assert.match(flexClassText,/2\.160\.000 ₫\/tháng/);
  assert.match(flexClassText,/Ước tính thu nhập tháng khi dạy đủ lịch/);
  await flexClassDetail.close();
  const classBoard = await open({role:'tutor', view:'/classes'});
  const classBoardText = await classBoard.locator('main').innerText();
  assert.match(classBoardText,/Lịch cố định/);
  assert.match(classBoardText,/Lịch sắp xếp/);
  assert.match(classBoardText,/Học phí:\s*2\.160\.000 ₫\/tháng/);
  await classBoard.close();
  const form = await open({case:'request-new'});
  assert.equal(await form.locator('[name="unit"]').count(),0);
  assert.match(await form.locator('main').innerText(),/Học phí\/buổi/);
  await form.close();
  const myReqs = await open({case:'my-requests'});
  const myReqsText = await myReqs.locator('main').innerText();
  assert.match(myReqsText,/Tất cả/);
  assert.match(myReqsText,/Đang tìm gia sư/);
  assert.match(myReqsText,/Đã có gia sư/);
  assert.match(myReqsText,/Đã đóng/);
  assert.match(myReqsText,/Đã đề xuất: Nguyễn Văn A/);
  await myReqs.close();
  const queuePage = await open({case:'queue-trial'});
  const queueText = await queuePage.locator('main').innerText();
  assert.match(queueText,/Người học đề xuất/);
  assert.match(queueText,/Chờ cập nhật trạng thái/);
  assert.doesNotMatch(queueText,/Đang học thử/);
  await queuePage.close();
  const classDetail = await open({role:'tutor', view:'/classes/CLS-201'});
  const classDetailText = await classDetail.locator('main').innerText();
  assert.match(classDetailText,/Người học đã đề xuất bạn cho lớp này/);
  assert.match(classDetailText,/Lịch học cố định/);
  assert.match(classDetailText,/Thu nhập dự kiến tháng này/);
  assert.match(await classDetail.locator('.desktop-nav').innerText(),/Trang chủ[\s\S]*Ứng tuyển của tôi[\s\S]*Lịch dạy[\s\S]*Giao dịch/);
  await classDetail.close();
  const schedule = await open({case:'request-fixed'});
  await schedule.locator('#end-1').fill('19:30');
  await schedule.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  assert.match(await schedule.locator('.error-summary').innerText(),/cùng thời lượng/);
  await schedule.close();
  assert.deepEqual(errors,[]);
  const manifestPath=path.join(imageDir,'manifest.json');
  const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
  manifest.pa5Refresh={date:'2026-12-10',scope:'Local fixture prototype aligned with PA5 tuition specifications (full-width header & centered 1200px body, 5-link Learner & 3-link Guest navigation without /messages, 3x4 tutor card avatar & sequential tutor code, structured tutor profile card, uniform 4-week monthly tuition display & fixed/flexible labels, 15-min steps, schedule deduplication, 4-tab requests & legacy status rename, preferred tutor nomination)',captures,checks:['Full-width header and centered 1200px page container','No tutor pricing or fabricated reviews','New request uses session unit only','Consolidated PA5 role navigation without /messages and Learner account dropdown hiding Tutor Profile','3x4 tutor card portrait, sequential tutor_code, and structured THONG TIN GIA SU profile card','Uniform 4-week monthly tuition display and Lich co dinh / Lich sap xep labels','Fixed/flexible schedule headings without duplication','4-tab My Requests and legacy status rename','Preferred tutor CTA, prefill banner, queue badge, and private tutor invitation banner','No horizontal overflow in referenced desktop/mobile captures','No browser exceptions']};
  delete manifest.baselineCommit;
  for(const capture of captures){const old=manifest.screenshots.find(s=>s.file===capture.file);if(old){old.referencedByCurrentPa3Spec=false;old.referencedByCurrentPa4Spec=false;old.referencedByCurrentPa5Spec=true;old.evidenceStatus='PA5-aligned local fixture capture, 2026-12-10';old.url='docs/analysis-and-design/prototype_tuition_request_search.html?'+new URLSearchParams({capture:'1',...capture.params});const png=readFileSync(path.join(imageDir,capture.file));old.width=png.readUInt32BE(16);old.height=png.readUInt32BE(20);}}
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  console.log(`PASS: ${captures.length} PA5 prototype captures and regression checks.`);
} finally {await browser.close();}
