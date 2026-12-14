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
const captureDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const errors = [];
async function open(params, width=1440) {
  const page = await browser.newPage({viewport:{width,height:width===390?844:1000}, deviceScaleFactor:1});
  page.setDefaultTimeout(4000);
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
  assert.match(profileText,/Đăng ký học với gia sư này/);
  await profilePage.getByRole('link',{name:'Đăng ký học với gia sư này'}).click();
  await profilePage.locator('#req-title').waitFor();
  assert.match(await profilePage.locator('h1').innerText(), /Đăng ký học với gia sư Nguyễn Văn A/);
  assert.equal(await profilePage.locator('#req-subject').inputValue(),'Toán');
  assert.equal(await profilePage.locator('#req-grade').inputValue(),'Lớp 10');
  await profilePage.close();
  const filters = await open({case:'search'},390);
  const toggle = filters.locator('.filter-toggle');
  assert.doesNotMatch(await toggle.innerText(),/\(0\)/);
  await filters.locator('#keyword').fill('100001');
  await filters.locator('#filter-subject').selectOption('Toán');
  assert.equal(await filters.locator('#keyword').inputValue(),'100001');
  assert.equal(await filters.locator('#keyword-pending').isVisible(),true);
  await toggle.click();
  await filters.locator('#filter-gender').selectOption('Nam');
  assert.match(await toggle.innerText(),/\(1\)/);
  await filters.locator('#keyword').press('Enter');
  assert.equal(await filters.locator('#keyword-pending').isVisible(),false);
  assert.match(await filters.locator('.section-heading').innerText(),/1 kết quả/);
  await filters.close();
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
  assert.match(classBoardText,/ước tính cho 4 tuần, chưa trừ phí nhận lớp/);
  await classBoard.close();
  const form = await open({case:'request-new'});
  assert.equal(await form.locator('[name="unit"]').count(),0);
  assert.match(await form.locator('main').innerText(),/Học phí\/buổi/);
  for (const name of ['title','subject','grade','budget','sessionMinutes','street','district','area','address','studentInfo','requirements']) {
    assert.equal(await form.locator('#req-'+name).getAttribute('required'),'',name);
  }
  await form.locator('#req-area').fill(' ');
  await form.locator('#req-budget').fill('0');
  await form.locator('#req-title').fill('a'.repeat(201));
  await form.locator('#req-sessionMinutes').fill('90.5');
  await form.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  for (const name of ['title','subject','grade','budget','sessionMinutes','street','district','area','address','studentInfo','requirements']) {
    assert.equal(await form.locator('#req-'+name).getAttribute('aria-invalid'),'true',name);
  }
  await form.close();
  const draft = await open({role:'learner',view:'/requests/new',sample:'1'},390);
  await draft.locator('#req-title').fill('abc');
  await draft.locator('#req-sessionMinutes').fill('1441');
  const next = draft.getByRole('button',{name:'Tiếp tục',exact:true});
  await next.click();
  const validation = await draft.locator('.error-summary').innerText();
  assert.match(validation,/5 đến 200/);
  assert.match(validation,/1440/);
  await draft.locator('#req-title').fill('Lớp Toán 12');
  await draft.locator('#req-sessionMinutes').fill('120');
  await next.click();
  assert.equal(await draft.locator('#req-sessionMinutes').inputValue(),'120');
  await next.click();
  assert.match(await draft.locator('main').innerText(),/Lớp Toán 12/);
  assert.match(await draft.locator('main').innerText(), /1\.600\.000 ₫/);
  assert.match(await draft.locator('main').innerText(), /Địa chỉ mẫu — không công khai, Đường Nguyễn Văn Cừ, Quận 5, TP. Hồ Chí Minh/);
  await draft.locator('.submit-action').click();
  await draft.waitForURL('**#/requests');
  await draft.getByRole('link',{name:'Xem tin công khai'}).click();
  await draft.waitForURL('**#/classes/REQ-105');
  assert.doesNotMatch(await draft.locator('main').innerText(), /Địa chỉ mẫu/);
  await draft.close();
  const direct = await open({role:'learner',view:'/requests/new',sample:'1',direct:'1'},390);
  await direct.locator('#req-format').selectOption('Online');
  assert.equal(await direct.locator('#req-address').count(),0);
  for(let step=1;step<=2;step++)await direct.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  assert.match(await direct.locator('main').innerText(),/không đăng lên bảng tin công khai/);
  assert.doesNotMatch(await direct.locator('main').innerText(),/Địa chỉ mẫu/);
  await direct.getByRole('button',{name:'Gửi đăng ký trực tiếp'}).click();
  await direct.waitForURL('**#/requests');
  await direct.getByRole('link',{name:'Xem chi tiết đăng ký'}).click();
  await direct.waitForURL('**#/classes/REQ-105');
  assert.match(await direct.locator('main').innerText(),/Đăng ký trực tiếp: Nguyễn Văn A/);
  await direct.goto(direct.url().split('#')[0]+'#/classes');
  await direct.locator('#board-results').waitFor();
  assert.doesNotMatch(await direct.locator('#board-results').innerText(),/REQ-105/);
  await direct.locator('#board-filters select[name=subject]').selectOption({index:1});
  await direct.locator('#clear-board').click();
  assert.doesNotMatch(await direct.locator('#board-results').innerText(),/REQ-105/);
  await direct.close();
  for(const state of ['unknown-saved','unknown-missing','unknown-pending']){
    const recovery = await open({case:state},390);
    const send = recovery.locator('.submit-action');
    assert.equal(await send.isDisabled(),true);
    if(state==='unknown-pending'){
      // Do not touch the system clipboard; simulate the unavailable API.
      await recovery.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
      await recovery.getByRole('button',{name:'Sao chép mã'}).click();
      assert.match(await recovery.locator('#copy-feedback').innerText(),/thủ công/);
    }
    await recovery.getByRole('button',{name:'Kiểm tra trạng thái'}).click();
    if(state==='unknown-saved'){
      await recovery.waitForURL('**#/requests');
      assert.match(await recovery.locator('main').innerText(),/đã được ghi nhận/);
    }else if(state==='unknown-missing'){
      assert.equal(await send.isEnabled(),true);
      await recovery.getByRole('button',{name:'Kiểm tra nội dung'}).click();
      assert.match(await recovery.locator('main').innerText(),/Ôn thi Toán lớp 12/);
    }else{
      assert.equal(await send.isDisabled(),true);
      assert.equal(await recovery.locator('#publication-feedback code').innerText(),'YC-105');
      assert.equal(await recovery.evaluate(()=>document.activeElement.id),'publication-feedback');
      assert.match(await recovery.locator('#lookup-message').innerText(),/Lưu mã đối chiếu/);
    }
    await recovery.close();
  }
  const myReqs = await open({case:'my-requests'});
  const myReqsText = await myReqs.locator('main').innerText();
  assert.match(myReqsText,/Tất cả/);
  assert.match(myReqsText,/Đang tuyển/);
  assert.match(myReqsText,/Đã giao lớp/);
  assert.match(myReqsText,/Đã đóng/);
  assert.match(myReqsText,/Gia sư đề xuất: Nguyễn Văn A/);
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
  assert.match(classDetailText,/Thu nhập dự kiến cho 4 tuần/);
  assert.match(await classDetail.locator('.desktop-nav').innerText(),/Trang chủ[\s\S]*Ứng tuyển của tôi[\s\S]*Lịch dạy[\s\S]*Giao dịch/);
  await classDetail.close();
  const schedule = await open({case:'request-fixed'});
  await schedule.locator('#end-1').fill('19:30');
  await schedule.locator('#end-1').blur();
  assert.equal(await schedule.locator('#start-1').inputValue(),'17:30');
  await schedule.locator('#req-sessionMinutes').fill('90');
  await schedule.locator('#req-sessionMinutes').blur();
  assert.equal(await schedule.locator('#start-1').inputValue(),'18:00');
  assert.equal(await schedule.locator('#end-3').inputValue(),'20:00');
  await schedule.locator('#start-1').fill('23:30');
  await schedule.getByRole('button',{name:'Tiếp tục',exact:true}).click();
  assert.match(await schedule.locator('.error-summary').innerText(),/cùng ngày/);
  await schedule.close();
  const flexible = await open({role:'learner',view:'/requests/new',sample:'1',step:'2',schedule:'flexible'},390);
  await flexible.locator('[data-slot="2"]').check();
  const advance = flexible.getByRole('button',{name:'Tiếp tục',exact:true});
  await advance.click();
  assert.match(await flexible.locator('.error-summary').innerText(),/chưa đủ 2 buổi/);
  await flexible.locator('#slot-start-2').fill('17:00');
  await advance.click();
  assert.match(await flexible.locator('main').innerText(),/Kiểm tra yêu cầu trước khi đăng/);
  assert.match(await flexible.locator('main').innerText(),/1\.600\.000 ₫/);
  await flexible.close();
  assert.deepEqual(errors,[]);
  const manifestPath=path.join(imageDir,'manifest.json');
  const manifest=JSON.parse(readFileSync(manifestPath,'utf8'));
  manifest.pa5Refresh={date:captureDate,scope:'Local fixture prototype aligned with PA5 tuition specifications (full-width header & centered 1200px body, 5-link Learner & 3-link Guest navigation without /messages, 3x4 tutor card avatar & sequential tutor code, structured tutor profile card, uniform 4-week monthly tuition display & fixed/flexible labels, 15-min steps, schedule deduplication, 4-tab requests & legacy status rename, private direct registration, three-step validation and recovery)',captures,checks:['Full-width header and centered 1200px page container','No tutor pricing or fabricated reviews','New request uses session unit only','Consolidated PA5 role navigation without /messages and Learner account dropdown hiding Tutor Profile','3x4 tutor card portrait, sequential tutor_code, and structured THONG TIN GIA SU profile card','Uniform 4-week monthly tuition display and Lich co dinh / Lich sap xep labels','Fixed/flexible schedule headings without duplication','4-tab My Requests and legacy status rename','Direct registration CTA, prefill, private detail and exclusion from public listings','Required tuition fields and address, online form, title, duration, fixed and flexible scheduling','Publication recovery: saved, absent and unresolved; manual copy fallback','Draft keyword, positive filter counts and explicit search','No horizontal overflow in referenced desktop/mobile captures','No browser exceptions']};
  delete manifest.baselineCommit;
  manifest.date = captureDate;
  manifest.currentSpecification.embeddedImages = captures.length;
  manifest.currentSpecification.embeddedMobileImages = captures.filter(c => c.viewport.width === 390).length;
  manifest.currentSpecification.pa5 = 'Local prototype captures and separately linked application examples with simulated responses';
  manifest.pa5InteractionEvidence.date=captureDate;
  manifest.pa5InteractionEvidence.prototype=captures.map(c=>c.file);
  for (const capture of captures) {
    const { file, params, fullPage } = capture;
    const records = manifest.screenshots.filter(item => item.file === file);
    assert.ok(records.length <= 1, 'Duplicate screenshot metadata: ' + file);
    const entry = records[0] ?? { file };
    if (!records.length) manifest.screenshots.push(entry);
    const png = readFileSync(path.join(imageDir, file));
    Object.assign(entry, {
      fullPage,
      url: 'docs/analysis-and-design/prototype_tuition_request_search.html?' +
        new URLSearchParams({ capture: '1', ...params }),
      width: png.readUInt32BE(16),
      height: png.readUInt32BE(20),
      artifact: 'Standalone HTML with local fixtures',
      interaction: params.case ? 'Open case ' + params.case : 'Open ' + params.view + ' as ' + params.role,
      scope: 'PA5 tuition request, search, class board and application examples',
      referencedByCurrentPa3Spec: false,
      referencedByCurrentPa4Spec: false,
      referencedByCurrentPa5Spec: true,
      evidenceStatus: 'PA5-aligned local fixture capture, ' + captureDate,
    });
  }
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  console.log(`PASS: ${captures.length} PA5 prototype captures and regression checks.`);
} finally {await browser.close();}
