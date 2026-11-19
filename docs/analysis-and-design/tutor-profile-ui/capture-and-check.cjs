const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.TUTOR_UI_QA_MODULES ? path.join(process.env.TUTOR_UI_QA_MODULES,'playwright-core') : 'playwright-core');

const workspace = process.argv[2] && !process.argv[2].startsWith('--') ? path.resolve(process.argv[2]) : path.resolve(__dirname,'../../..');
const output = path.join(workspace, 'docs', 'images', 'tutor-profile-and-schedule');
const prototype = path.join(workspace, 'docs', 'analysis-and-design', 'prototype-tutor-profile-and-schedule.html');
const baseUrl = pathToFileURL(prototype).href;
const screenshots = [];
const errors = [];

function samplePdf() {
  const stream = 'BT /F1 20 Tf 55 730 Td (PROTOTYPE EVIDENCE SAMPLE) Tj 0 -35 Td /F1 12 Tf (Tutor Bridge - demonstration file only) Tj 0 -30 Td (Applicant: Nguyen Minh Anh) Tj 0 -25 Td (Supporting evidence for tutor verification.) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + Buffer.byteLength(stream) + ' >>\nstream\n' + stream + '\nendstream'
  ];
  let result = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(result));
    result += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
  }
  const xref = Buffer.byteLength(result);
  result += 'xref\n0 6\n0000000000 65535 f \n';
  result += offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  result += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
  return Buffer.from(result);
}

(async () => {
  await fs.mkdir(output, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.TUTOR_UI_BROWSER,
    headless: true
  });
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      locale: 'vi-VN',
      timezoneId: 'Asia/Ho_Chi_Minh',
      reducedMotion: 'reduce'
    });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());

    async function fresh() {
      await page.goto('about:blank');
      await page.goto(baseUrl + '#/application');
      await page.evaluate(() => document.fonts.ready);
    }
    async function choose(id, value) {
      await page.evaluate(()=>{if(document.querySelector('#dialog').open)closeDialog();});
      await page.locator('#demo-tools').evaluate(element => { element.open = true; });
      await page.locator(id).selectOption(value);
      await page.locator('#demo-tools').evaluate(element => { element.open = false; });
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    const persona = value => choose('#demo-persona', value);
    const scenario = value => choose('#demo-scenario', value);
    async function route(value) {
      await page.evaluate(value => navigate(value), value);
    }
    async function clickAction(action) {
      if (action === 'sample-pending') await page.locator('#demo-tools').evaluate(element => { element.open = true; });
      await page.locator('[data-action="' + action + '"]').filter({ visible: true }).first().click();
    }
    async function saved() {
      await page.waitForFunction(() => !state.busy);
    }
    async function snap(name, description) {
      if(name.includes('sign-in-required'))await page.evaluate(()=>{if(document.querySelector('#dialog').open)closeDialog();state.persona='guest';history.replaceState(null,'','#/application');render();});
      await page.locator('#toast').evaluate(e=>e.hidden=true);
      await page.evaluate(async () => {
        await document.fonts.ready;
        document.getElementById('demo-tools').open = false;
        if (!document.getElementById('dialog').open) document.activeElement?.blur();
        window.scrollTo(0, 0);
      });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      assert.equal(overflow, false, name + ' has horizontal overflow');
      assert.ok(!name.startsWith('uc17-'),'UC-17 assets are outside this task');
      const destination = path.join(output, name + '.png');
      await page.screenshot({ path: destination, fullPage: !await page.locator('#dialog').evaluate(element => element.open), animations: 'disabled' });
      screenshots.push({ file: name + '.png', description });
      console.log('Captured ' + name);
    }
    async function fillPersonal() {
      await page.locator('#name').fill('Nguyễn Minh Anh');
      await page.locator('#phone').fill('0900000000');
      await page.locator('#email').fill('minhanh@example.com');
      await page.locator('#background').selectOption('student_group');
    }
    async function evidenceDetails() {
      await page.locator('#institution').fill('Đại học Khoa học Tự nhiên, ĐHQG-HCM');
      await page.locator('#detail').fill('Sinh viên ngành Công nghệ thông tin');
    }
    const applicationNext=async()=>{if(await page.locator('#name').count()&&await page.locator('#name').inputValue()){await evidenceDetails();}await page.locator('#application-form button[type="submit"]').click();if(await page.evaluate(()=>state.step===2)){await page.locator('#subjects').fill('Toán');await page.locator('#levels').fill('Lớp 9');await page.locator('#rate').fill('200000');await page.locator('#application-form button[type=submit]').click();await page.locator('#introduction').fill('Giới thiệu gia sư');await page.locator('#methods').fill('Giải thích và luyện tập');await page.locator('#strengths').fill('Kiên nhẫn');await page.locator('#application-form button[type=submit]').click();}};

    async function captureRegistrationSteps(){
      await fresh();await fillPersonal();await evidenceDetails();
      const next=()=>page.locator('#application-form button[type=submit]').click();
      async function stepShot(number){assert.equal(await page.evaluate(()=>state.step),number);for(const width of [1440,390]){await page.setViewportSize({width,height:1000});await snap('uc07-step-'+String(number).padStart(2,'0')+(width===390?'-mobile':'-desktop'),'Registration step '+number+' of 5, '+width+' px; same sample application.');}await page.setViewportSize({width:1440,height:1000});}
      await stepShot(1);await next();
      await page.locator('#subjects').fill('Toán, Tin học');await page.locator('#levels').fill('Lớp 8, Lớp 9');await page.locator('#formats').selectOption('Trực tuyến và trực tiếp');await page.locator('#areas').fill('Quận 5, Quận 10');await page.locator('#rate').fill('200000');await stepShot(2);await next();
      await page.locator('#introduction').fill('Sinh viên Công nghệ thông tin, đồng hành cùng học sinh THCS.');await page.locator('#methods').fill('Kiểm tra kiến thức nền, giải thích từng bước và luyện bài theo mục tiêu học tập.');await page.locator('#strengths').fill('Kiên nhẫn, giải thích dễ hiểu và theo sát tiến bộ của học viên.');await stepShot(3);await next();
      for(const id of ['id_front','id_back','enrollment','academic']){await page.locator('#doc-'+id).setInputFiles({name:id+'-mau.pdf',mimeType:'application/pdf',buffer:samplePdf()});await page.waitForFunction(()=>!state.uploading);}await stepShot(4);await next();await stepShot(5);
      assert.equal(await page.evaluate(()=>state.application),null,'Capture must not submit the sample application');
    }
    await captureRegistrationSteps();
    if(process.argv.includes('--registration-only')){
      assert.deepEqual(errors,[]);const manifest=path.join(__dirname,'screenshots.json');const previous=JSON.parse(await fs.readFile(manifest,'utf8'));await fs.writeFile(manifest,JSON.stringify([...new Map([...previous,...screenshots].map(x=>[x.file,x])).values()],null,2)+'\n');console.log(JSON.stringify({captured:screenshots.length,runtimeErrors:errors,result:'PASS'},null,2));return;
    }
    await fresh();
    await fillPersonal();
    await snap('uc07-personal-information', 'UC-07 basic flow, step 1: personal information in the five-step application.');
    await applicationNext();
    await evidenceDetails();
    for (const id of ['id_front','id_back','enrollment','academic']) {
      await page.locator('#doc-' + id).setInputFiles({name:id + '-mau.pdf',mimeType:'application/pdf',buffer:samplePdf()});
      await page.waitForFunction(() => !state.uploading);
    }
    await snap('uc07-1-student-evidence','Student group with both CCCD sides and required academic documents.');
    await page.evaluate(() => { state.draft.personal.background='professional_group';state.draft.experienceClaim=true;state.draft.teachingPlace='Nhóm học tập cộng đồng';state.draft.teachingPeriod='09/2024 – hiện tại';render(); });
    await evidenceDetails();
    await snap('uc07-1-teaching-evidence','Professional group with conditional teaching experience.');
    await page.evaluate(() => {state.draft.personal.background='student_group';state.draft.experienceClaim=false;render();});
    await applicationNext();
    await snap('uc07-review-application', 'UC-07 basic flow, step 3: review information and credentials before submitting.');
    await scenario('save-error');
    await applicationNext();
    await saved();
    await snap('uc07-submit-error', 'UC-07 alternative flow 3a: failed submission retains the in-page draft and offers retry.');
    await clickAction('retry-save');
    await saved();
    await snap('uc08-verification-pending', 'UC-07 success and UC-08 basic flow: recorded pending application and the next reviewer.');

    await fresh();
    await applicationNext();
    await snap('uc07-personal-validation', 'UC-07 alternative flow 2a: error summary and field-level validation.');
    await fillPersonal();
    await applicationNext();
    await applicationNext();
    await snap('uc07-1-evidence-validation', 'UC-07.1 alternative flow 2a: missing details and attachment errors.');
    await route('/verification');
    await snap('uc07-discard-changes', 'UC-07 alternative flow 2b: continue editing or discard unsaved changes.');
    await clickAction('discard');
    await snap('uc08-verification-none', 'UC-08 alternative flow 2a: no submitted application and a registration action.');
    await scenario('loading');
    await snap('uc08-verification-loading', 'UC-08 step 1: loading state while retrieving verification information.');
    await scenario('load-error');
    await snap('uc08-verification-load-error', 'UC-08 alternative flow 1a: load failure with retry.');
    await scenario('expired');
    await snap('shared-session-expired', 'Expired session requires signing in before showing protected records.');
    await scenario('normal');

    await persona('admin');
    await snap('uc09-verification-queue', 'UC-09 basic flow, step 1: pending application queue, filters and status.');
    await route('/admin/review');
    await snap('uc09-application-detail', 'UC-09 basic flow, step 2: application details, private evidence and review actions.');
    await page.locator('[data-action="preview-file"]').first().click();
    await snap('uc09-credential-preview', 'UC-09 basic flow, step 2: private sample credential preview.');
    await page.locator('#dialog .close').click();
    await scenario('document-error');
    await snap('uc09-credential-load-error', 'UC-09 alternative flow 2a: the affected credential cannot load and offers retry.');
    await clickAction('retry-document');
    await clickAction('approve');
    await snap('uc09-approve-confirmation', 'UC-09 basic flow, step 3: confirm approval and Tutor Mode eligibility.');
    await clickAction('confirm-approve');
    await saved();
    await snap('uc09-approved-decision', 'UC-09 basic flow, step 4: recorded decision with reviewer and decision time.');
    await persona('applicant');
    await snap('uc08-verification-approved', 'UC-08 alternative flow 2b: approved application and access to Tutor Mode.');
    await scenario('forbidden');
    await snap('shared-access-denied', 'Access denied hides restricted records and offers an accessible page.');
    await scenario('normal');
    await persona('admin');
    await route('/admin');
    await scenario('empty');
    await snap('uc09-empty-queue', 'UC-09 alternative flow 1a: empty verification queue.');
    await scenario('normal');
    await clickAction('sample-pending');
    await route('/admin/review');
    await clickAction('reject');
    await snap('uc09-1-rejection-form', 'UC-09.1 basic flow: required applicant-facing rejection feedback.');
    await page.locator('#reject-form button[type="submit"]').click();
    await snap('uc09-1-feedback-validation', 'UC-09.1 alternative flow 2a: blank feedback is rejected inline.');
    await page.locator('#feedback').fill('Ảnh minh chứng chưa rõ thông tin. Vui lòng bổ sung ảnh đầy đủ họ tên và đơn vị cấp.');
    await page.locator('#reject-form button[type="submit"]').click();
    await saved();
    await persona('applicant');
    await snap('uc08-verification-rejected', 'UC-08 alternative flow 2c: recorded rejection feedback and correction action.');
    await clickAction('resubmit');
    await applicationNext();
    await page.locator('[data-action="preview-file"]').first().click();
    await snap('uc07-1-owner-credential-preview', 'UC-07.1 step 3: applicant previews the previously submitted credential.');
    await page.locator('#dialog .close').click();

    await fresh();
    await persona('admin');
    await scenario('conflict');
    await route('/admin/review');
    await clickAction('approve');
    await clickAction('confirm-approve');
    await saved();
    await snap('uc09-decision-conflict', 'UC-09 alternative flow 3b: the current decision made by another Administrator.');
    await persona('tutor');
    await snap('uc10-teaching-profile', 'UC-10 basic flow, step 1: saved teaching profile, verified status and hourly rate.');
    await route('/profile/edit');
    await snap('uc10-edit-teaching-details', 'UC-10 basic flow, step 2: subjects, levels, formats and teaching areas.');
    await clickAction('avatar');
    await snap('uc10-avatar-dialog', 'UC-10 alternative flow 2a: shared account-avatar flow.');
    await page.locator('#dialog .close').click();
    await page.locator('#subjects').fill('Toán, Vật lý, Tiếng Anh');
    await page.locator('#profile-form button[type="submit"]').click();
    await snap('uc10-edit-rate-experience', 'UC-10 basic flow, step 3: hourly rate, introduction and experience.');
    await page.locator('#rate').fill('0');
    await page.locator('#profile-form button[type="submit"]').click();
    await snap('uc10-profile-validation', 'UC-10 alternative flow 3a: invalid hourly rate with the remaining edits preserved.');
    await page.locator('#rate').fill('220000');
    await page.locator('#profile-form button[type="submit"]').click();
    await scenario('save-error');
    await page.locator('#profile-form button[type="submit"]').click();
    await saved();
    await snap('uc10-profile-save-error', 'UC-10 alternative flow 3c: save failure preserves profile edits for retry.');
    await clickAction('retry-save');
    await saved();
    await snap('uc10-profile-saved', 'UC-10 basic flow, step 4: updated profile with saved confirmation.');
    await page.evaluate(() => { state.persona = 'admin'; navigate('/admin/review', true); });
    await snap('uc10-update-admin-review', 'Administrator compares the pending revision and the approved public profile.');
    await page.evaluate(() => {state.persona='tutor';state.role='tutor';navigate('/verification',true);});
    await snap('uc08-update-pending','Current verification separate from a pending update.');
    await page.evaluate(() => {state.application.status='rejected';state.application.feedback='Bổ sung tài liệu rõ thông tin chuyên môn.';state.application.decidedAt=nowLabel();render();});
    await snap('uc08-update-rejected','Current verification survives a rejected update.');
    await page.evaluate(() => {state.application.status='pending';state.application.feedback='';state.application.decidedAt='';});

    await page.evaluate(() => { state.persona = 'tutor'; state.role = 'tutor'; navigate('/profile', true); });
    await route('/profile/edit');
    await page.locator('#subjects').fill('Toán, Tiếng Anh');
    await route('/profile');
    await snap('uc10-discard-profile-changes', 'UC-10 alternative flow 3b: confirm before discarding unsaved profile edits.');
    await page.locator('#dialog-body [data-action="close-dialog"]').click();
    await route('/profile');
    await clickAction('discard');


    // Read-only calendar/availability presentation; UC-17 is not edited or captured.
    await route('/calendar');await snap('uc11-trial-calendar','Read-only calendar with shared presentation.');
    await clickAction('view-list');await snap('uc11-trial-list','Recorded appointment list.');
    await route('/applications');await snap('uc11-accepted-applications','Eligible trial selection uses the existing UC-11 rules.');
    await route('/availability/class-3');await snap('uc11-learner-availability','Published availability before UC-17 handoff.');
    await page.evaluate(()=>{state.lessons=[];navigate('/calendar',true);});await snap('uc11-empty-calendar','Empty Tutor calendar.');
    await page.evaluate(()=>{const app=classApplications.find(x=>x.id==='class-3');app.windows=[{date:futureDay(5),start:'09:00',end:'10:00'},{date:futureDay(5),start:'18:00',end:'19:00'}];navigate('/availability/class-3',true);});await snap('uc11-no-availability','Two same-day slots do not meet the existing distinct-day requirement.');
    await page.evaluate(()=>{state.role='learner';navigate('/calendar',true);});await snap('uc11-study-mode','Same account in Learner Mode.');

    // Current public entry and the shared sign-in prompt, not a redesigned Auth feature.
    await fresh();await persona('guest');
    await page.locator('main a[href="#/application"]').click();assert.equal(await page.locator('#application-form').count(),0);assert.equal(await page.locator('#dialog-title').innerText(),'Yêu cầu đăng nhập');await snap('uc07-sign-in-required','Sign-in-required modal preserves the public source page.');
    await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>state.route),'/home');
    await page.locator('main a[href="#/application"]').click();await clickAction('auth-signin');await page.locator('#login-email').fill('minhanh@example.com');await page.locator('#login-password').fill('Demo123456');await page.locator('#prototype-sign-in button[type=submit]').click();assert.equal(await page.locator('#application-form').count(),1);assert.equal(await page.evaluate(()=>state.application),null);await snap('uc07-after-sign-in','Authentication returns for explicit application review, not automatic submission.');
    await page.evaluate(()=>{state.scenario='loading';render();});assert.equal(await page.locator('header .nav-link').count(),0);assert.equal(await page.locator('#application-form').count(),0);await snap('uc07-session-loading','Session placeholder with no private form or guest flash.');

    await page.setViewportSize({width:390,height:1000});await fresh();await snap('uc07-shared-mobile','Compact feature form uses shared typography and controls.');await persona('guest');await page.locator('main a[href="#/application"]').click();await snap('uc07-sign-in-required-mobile','Compact sign-in-required prompt.');await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>state.route),'/home');
    await page.setViewportSize({width:1440,height:1000});await persona('admin');await clickAction('toggle-account');await snap('uc09-account-menu','Admin entry is in the account menu, not an area switch.');await page.keyboard.press('Escape');
    // Mixed-save business behavior stays the existing Tutor contract.
    await page.evaluate(()=>{state.persona='tutor';state.role='tutor';state.application=sampleApplication('pending');state.application.purpose='update';state.application.subjectEvidenceRequired=true;state.application.subjectEvidence=[];state.activeVerification=true;state.approvedVerification=sampleApplication('approved');state.profile={...sampleProfile,subjects:'Toán',rate:'250000'};state.pendingProfile={...state.profile,subjects:'Toán, Vật lý'};navigate('/profile',true);});await snap('uc10-mixed-save-pending','New rate is public while the approved subject remains unchanged.');
    await page.locator('#subject-evidence').setInputFiles({name:'vat-ly-mau.pdf',mimeType:'application/pdf',buffer:samplePdf()});await page.waitForFunction(()=>!state.uploading);await snap('uc10-subject-evidence','Private new-subject evidence belongs to the existing update revision.');
    await page.evaluate(()=>{state.persona='admin';navigate('/admin/review',true);});await clickAction('approve');await clickAction('confirm-approve');await saved();await page.evaluate(()=>{state.persona='tutor';state.role='tutor';navigate('/profile',true);});assert.equal(await page.evaluate(()=>state.profile.rate),'250000');assert.ok((await page.evaluate(()=>state.profile.subjects)).includes('Vật lý'));await snap('uc10-mixed-save-approved','Approval publishes the reviewed subject without reverting the new rate.');

    // State fixtures keep the actual applicant-group/category contract.
    async function reviewFixture(phase='normal'){
      await fresh();await page.evaluate(phase=>{const app=sampleApplication('pending');state.persona='applicant';state.scenario=phase;state.application=null;state.draft=initialDraft();state.draft.personal={...app.personal};state.draft.personal.background='student_group';state.draft.documents=structuredClone(app.documents);state.draft.evidence[state.draft.evidenceType]={institution:app.institution,detail:app.detail};state.step=5;state.draft.teaching={subjects:'Toán',levels:'Lớp 9',formats:'Trực tuyến',areas:'',rate:'200000',introduction:'Giới thiệu',methods:'Luyện tập',strengths:'Kiên nhẫn'};state.dirty=true;collectDocuments();render();},phase);
    }
    const act=a=>page.locator('[data-action="'+a+'"]').filter({visible:true}).first().click();
    for(const [phase,file]of [['unknown-saved','uc07-outcome-unknown'],['unknown-missing','uc07-outcome-not-recorded'],['unknown-unresolved','uc07-outcome-still-unknown']]){
      await reviewFixture(phase);await applicationNext();await saved();assert.ok(await page.evaluate(()=>state.pendingSubmission));const ref=await page.evaluate(()=>state.pendingSubmission.ref);
      if(phase==='unknown-saved')await snap(file,'Lost response keeps the operation reference and blocks duplicate send.');
      await page.locator('header .brand').click();assert.equal(await page.evaluate(()=>state.route),'/home');await act('toggle-account');await page.locator('#account-menu a[href="#/account"]').click();assert.equal(await page.locator('main h1').innerText(),'Thông tin tài khoản');assert.equal(await page.locator('header [aria-current=page]').count(),0);await page.locator('.recovery-notice a[href="#/application"]').click();assert.equal(await page.evaluate(()=>state.pendingSubmission.ref),ref);await act('check-submission');await page.waitForFunction(()=>!state.pendingSubmission?.checking);
      if(phase==='unknown-saved')assert.equal(await page.evaluate(()=>state.application.status),'pending');
      else if(phase==='unknown-missing'){assert.equal(await page.locator('#application-form').count(),1);assert.equal(await page.evaluate(()=>state.operationRef),ref);await snap(file,'Confirmed absence permits explicit retry with the same reference.');await applicationNext();await saved();assert.equal(await page.evaluate(()=>state.application.status),'pending');}
      else{assert.equal(await page.locator('#application-form').count(),0);await snap(file,'An inconclusive lookup does not enable another send.');}
    }
    for(const width of [1440,390]){await page.setViewportSize({width,height:1000});await reviewFixture();const target=page.locator('#application-form button[type=submit]'),before=await target.boundingBox();await target.click();const during=await target.boundingBox();assert.equal(await target.getAttribute('aria-busy'),'true');assert.ok(Math.abs(before.width-during.width)<1);assert.ok(Math.abs(before.height-during.height)<1);await saved();}

    await fresh();await fillPersonal();await evidenceDetails();await page.locator('#application-form button[type=submit]').click();await page.locator('#subjects').fill('Toán, Tin học');await page.locator('#levels').fill('Lớp 8, Lớp 9');await page.locator('#rate').fill('200000');assert.equal(await page.locator('#areas').isDisabled(),true);await snap('uc07-teaching-online','Online disables the area control.');await page.locator('#formats').selectOption('Trực tiếp');await page.locator('#areas').fill('Quận 5');await snap('uc07-teaching-offline','Offline enables a required area.');await page.locator('#formats').selectOption('Trực tuyến');assert.equal(await page.locator('#areas').inputValue(),'Quận 5');await page.locator('#formats').selectOption('Trực tuyến và trực tiếp');assert.equal(await page.locator('#areas').isDisabled(),false);assert.equal(await page.locator('#areas').inputValue(),'Quận 5');await page.locator('#application-form button[type=submit]').click();await page.locator('#introduction').fill('Đồng hành học tập');await page.locator('#methods').fill('Củng cố nền tảng và luyện bài');await snap('uc07-teaching-methods','Introduction and teaching strengths.');
    await page.evaluate(()=>{state.dirty=false;state.persona='tutor';state.role='tutor';state.application=sampleApplication('approved');state.activeVerification=true;navigate('/profile',true);});assert.ok(await page.locator('main [data-action=avatar]').count());await clickAction('avatar');assert.ok((await page.locator('#dialog-body').innerText()).includes('Ảnh hiện tại'));await snap('uc10-avatar-dialog','Current avatar and replacement preview.');await page.keyboard.press('Escape');
    // Header/menu and font checks across the required viewport sizes.
    for(const width of [390,768,1024,1440])for(const [who,routeName]of [['applicant','/application'],['tutor','/profile'],['admin','/admin']]){
      await page.setViewportSize({width,height:1000});await page.evaluate(({who,routeName})=>{state.dirty=false;state.profileDirty=false;state.pendingSubmission=null;state.persona=who;state.role=who==='tutor'?'tutor':'learner';state.application=who==='tutor'?sampleApplication('approved'):who==='admin'?sampleApplication('pending'):null;state.scenario='normal';navigate(routeName,true);},{who,routeName});await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.locator('header').count(),1);assert.equal(await page.locator('main').count(),1);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,who+' at '+width);
      if(width<1024)assert.equal(await page.locator('.desktop-nav').isVisible(),false);
      if(who==='admin')assert.equal(await page.locator('header .segment').count(),0);
      if(who==='applicant')assert.ok((await page.locator('.steps button').evaluateAll(es=>es.map(e=>parseFloat(getComputedStyle(e).fontSize)))).every(n=>n>=14));
      assert.ok((await page.locator('.badge').evaluateAll(es=>es.map(e=>getComputedStyle(e).fontSize))).every(n=>n==='14px'));
    }
    // Direct private URL, modal focus/viewport and disclosure keyboard behavior.
    await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>{state.persona='guest';state.scenario='normal';state.dirty=false;state.pendingSubmission=null;history.replaceState(null,'','#/application');render();});assert.equal(await page.locator('#application-form').count(),0);assert.equal(await page.locator('#dialog-title').innerText(),'Yêu cầu đăng nhập');assert.equal(await page.locator('#dialog').evaluate(e=>getComputedStyle(e,'::backdrop').backgroundColor),'rgba(29, 41, 67, 0.6)');assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).overflowY),'hidden');await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>state.route),'/home');
    await page.locator('main a[href="#/application"]').click();await page.keyboard.press('Escape');assert.equal(await page.locator('main a[href="#/application"]').evaluate(e=>e===document.activeElement),true);
    await page.evaluate(()=>{state.persona='admin';state.application=sampleApplication('pending');navigate('/admin',true);});
    await page.setViewportSize({width:390,height:1000});await page.evaluate(()=>{state.persona='applicant';state.role='learner';state.activeVerification=false;state.application=null;navigate('/application',true);});await act('toggle-menu');await page.locator('#mobile-menu [data-action=role-tutor]').click();assert.equal(await page.locator('#dialog').evaluate(e=>e.open),true);await page.keyboard.press('Escape');assert.equal(await page.locator('.menu-trigger').evaluate(e=>e===document.activeElement),true);await page.setViewportSize({width:1440,height:1000});
    const cdp=await context.newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');const tree=await cdp.send('DOM.getDocument'),node=await cdp.send('DOM.querySelector',{nodeId:tree.root.nodeId,selector:'main h1'});const fonts=await cdp.send('CSS.getPlatformFontsForNode',{nodeId:node.nodeId});assert.ok(fonts.fonts.some(f=>f.isCustomFont&&f.familyName==='DejaVu Sans'));
    for(const width of [1440,390]){await page.setViewportSize({width,height:1000});await page.evaluate(()=>{state.persona='admin';navigate('/admin',true);});await act(width===1440?'toggle-account':'toggle-menu');const selector=width===1440?'.account-trigger':'.menu-trigger';assert.equal(await page.locator(selector).getAttribute('aria-expanded'),'true');await page.keyboard.press('Tab');assert.equal(await page.locator(selector).getAttribute('aria-expanded'),'true');await page.keyboard.press('Escape');assert.equal(await page.locator(selector).evaluate(e=>e===document.activeElement),true);await page.locator('header .brand').click();assert.equal(await page.evaluate(()=>state.persona),'admin');}
    await page.setViewportSize({width:1024,height:1000});await page.evaluate(()=>{const sizes=[...document.querySelectorAll('body,body *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);for(const [e,size]of sizes)e.style.fontSize=(size*2)+'px';fitHeader();});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'200% text enlargement');
    assert.deepEqual(errors,[],'Browser runtime errors');
    await fs.writeFile(path.join(__dirname,'screenshots.json'),JSON.stringify([...new Map(screenshots.map(x=>[x.file,x])).values()],null,2)+'\n');
    console.log(JSON.stringify({captured:screenshots.length,requiredViewports:[390,768,1024,1440],runtimeErrors:errors,result:'PASS'},null,2));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
