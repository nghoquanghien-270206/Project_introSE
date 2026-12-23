/** Real Next App Router/Header regressions against an isolated in-memory backend. */
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {captureNextConfig, stopFixture} from './home-integration-lifecycle.mjs';
import {mkdirSync,createWriteStream} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
const frontend=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const base='http://127.0.0.1:3116';
const logDir=path.join(frontend,'.next','wizard-navigation-results');
mkdirSync(logDir,{recursive:true});
const log=createWriteStream(path.join(logDir,'fixture.log'));
const configSnapshot=captureNextConfig(frontend,'.next/wizard-navigation');
const fixture=fork(path.join(frontend,'scripts/verify-tuition-m1-m3.mjs'),['--serve-only'],{
  cwd:frontend,stdio:['ignore','pipe','pipe','ipc'],env:{...process.env,TUITION_WEB_PORT:'3116',TUITION_API_PORT:'8021',TUITION_STUB_PORT:'54443',TUITION_NEXT_DIST_DIR:'.next/wizard-navigation'},
});
fixture.stdout.pipe(log);fixture.stderr.pipe(log);
let browser;
let activePage;
let count=0;
try{
 const deadline=Date.now()+90000;
 while(true){try{if((await fetch(base+'/sign-in')).ok)break;}catch{}if(Date.now()>deadline||fixture.exitCode!==null||fixture.signalCode!==null)throw Error('Fixture startup failed; inspect '+logDir);await new Promise(r=>setTimeout(r,500));}
 browser=await chromium.launch({headless:true,executablePath:process.env.TUITION_BROWSER_EXE||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 activePage=page;
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 let nativeWarnings=0;page.on('dialog',async d=>{if(d.type()==='beforeunload')nativeWarnings++;await d.dismiss();});
 await page.goto(base+'/sign-in');
 await page.locator('#email').fill('learner@example.test');
 await page.locator('#password').fill('local-test-pass-123');
 await page.locator('form button[type="submit"]').click();
 await page.waitForURL(u=>u.pathname!=='/sign-in');
 const pathNow=()=>new URL(page.url()).pathname;
 const wizard=async()=>{await page.goto(base+'/requests/new');await page.locator('#req-title').waitFor();};
 const dirty=async()=>{await page.locator('#req-title').click();await page.locator('#req-title').fill('Navigation draft retained');};
 const dialog=()=>page.getByRole('dialog');
 const cancel=async()=>{await page.getByRole('button',{name:'Tiếp tục chỉnh sửa',exact:true}).click();await dialog().waitFor({state:'detached'});};
 const confirm=async()=>{await page.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();};
 const openMenu=async(kind)=>{if(await page.locator('.compact-menu-trigger').isVisible())await page.locator('.compact-menu-trigger').click();else if(kind==='account')await page.locator('.account-trigger').click();};
 // Actual desktop/mobile Header, brand and account links, not synthetic form buttons.
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  for(const [kind,href]of [['navigation','/tutors'],['brand','/'],['account','/account/settings']]){
   await wizard();await dirty();
   const click=async()=>{if(kind!=='brand')await openMenu(kind);await page.locator('header a[href="'+href+'"]:visible').first().click();};
   await click();await dialog().waitFor();assert.equal(pathNow(),'/requests/new');
   await cancel();assert.equal(await page.locator('#req-title').inputValue(),'Navigation draft retained');
   await click();await confirm();await page.waitForURL(u=>u.pathname===href);
   await wizard();assert.equal(await page.locator('#req-title').inputValue(),'');count++;
  }
 }
 await page.setViewportSize({width:1440,height:900});
 // Back and Forward from a middle entry, retaining the forward stack.
 for(const [overrideCancelableMetadata,width]of [[false,1440],[true,1440],[false,390]]){
  console.log(`History regression: cancelability metadata override=${overrideCancelableMetadata}, viewport=${width}`);
  await page.setViewportSize({width,height:900});
  await page.goto(base+'/tutors');
  await page.locator('main a[href="/requests/new"]').first().click();await page.locator('#req-title').waitFor();
  if(width===390)await openMenu('navigation');
  await page.locator('header a[href="/requests"]:visible').click();await page.waitForURL(u=>u.pathname==='/requests');
  await page.goBack();await page.locator('#req-title').waitFor();await dirty();
  if(overrideCancelableMetadata)await page.evaluate(()=>{
   const force=e=>{if(e.navigationType==='traverse')Object.defineProperty(e,'cancelable',{value:false});};
   navigation.addEventListener('navigate',force,{capture:true});window.__removeForce=()=>navigation.removeEventListener('navigate',force,{capture:true});
  });
  const length=await page.evaluate(()=>history.length);
  await page.evaluate(()=>history.back());await dialog().waitFor();assert.equal(pathNow(),'/requests/new');await cancel();
  assert.equal(await page.locator('#req-title').inputValue(),'Navigation draft retained');
  await page.evaluate(()=>history.forward());await dialog().waitFor();assert.equal(pathNow(),'/requests/new');await cancel();
  assert.equal(await page.evaluate(()=>history.length),length);
  // Repeated attempts produce one dialog and do not replace the pending intent.
  await page.evaluate(()=>{history.back();setTimeout(()=>history.back(),30);});await dialog().waitFor();
  assert.equal(await dialog().count(),1);await confirm();await page.waitForURL(u=>u.pathname==='/tutors');
  assert.equal(await page.evaluate(()=>history.length),length);
  await page.goForward();await page.locator('#req-title').waitFor();assert.equal(await page.locator('#req-title').inputValue(),'');
  await dirty();
  await page.evaluate(()=>history.forward());await dialog().waitFor();await confirm();await page.waitForURL(u=>u.pathname==='/requests');
  assert.equal(await page.evaluate(()=>history.length),length);
  await page.goBack();await page.locator('#req-title').waitFor();assert.equal(await page.locator('#req-title').inputValue(),'');
  if(overrideCancelableMetadata)await page.evaluate(()=>window.__removeForce());
  count++;
 }
 await page.setViewportSize({width:1440,height:900});
 // Internal step navigation preserves input; canceling a native reload keeps the draft.
 await wizard();await dirty();
 await page.reload({timeout:3000}).catch(()=>{});
 assert.equal(pathNow(),'/requests/new');assert.equal(await page.locator('#req-title').inputValue(),'Navigation draft retained');
 assert.ok(nativeWarnings>0,'Native reload warning should be raised after input');count++;
 await page.locator('header a[href="/tutors"]:visible').click();await dialog().waitFor();
 await page.keyboard.press('Escape');await dialog().waitFor({state:'detached'});
 assert.equal(await page.locator('#req-title').inputValue(),'Navigation draft retained');count++;
 await page.locator('#req-title').fill('');
 // Busy and unknown publication must not resend or later override confirmed navigation.
 await wizard();await dirty();await page.locator('#req-subject').fill('Toán');await page.locator('#req-grade').selectOption('grade_12');
 await page.locator('#req-learningMode').selectOption('online');await page.locator('#req-budget').fill('250000');
 await page.locator('#req-studentInformation').fill('Học sinh lớp 12');
 await page.locator('#req-tutorRequirements').fill('Có kinh nghiệm ôn thi');
 await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
 await page.getByRole('checkbox',{name:'Thứ 3',exact:true}).check();
 await page.getByRole('button',{name:'Tiếp tục',exact:true}).click();
 let publishCount=0,held;
 await page.route('**/api/requests',async route=>{if(route.request().method()!=='POST')return route.continue();publishCount++;held=route;});
 await page.getByRole('button',{name:'Đăng lên bảng tin',exact:true}).click();
 await page.waitForFunction(()=>document.body.innerText.includes('Đang đăng...'));
 await page.locator('header a[href="/tutors"]:visible').click();await dialog().waitFor();await cancel();
 assert.equal(publishCount,1);
 await held.fulfill({status:503,contentType:'application/json',body:JSON.stringify({detail:'Uncertain fixture publication'})});
 await page.getByText('Chưa xác định được kết quả gửi',{exact:false}).first().waitFor();
 await page.locator('header a[href="/tutors"]:visible').click();await dialog().waitFor();await cancel();
 assert.equal(publishCount,1);await page.getByRole('button',{name:'Kiểm tra trạng thái',exact:true}).waitFor();
 await page.locator('header a[href="/tutors"]:visible').click();await dialog().waitFor();await confirm();await page.waitForURL(u=>u.pathname==='/tutors');
 assert.equal(publishCount,1);count++;
 await page.unroute('**/api/requests');
 assert.deepEqual(errors,[]);
 await page.screenshot({path:path.join(logDir,'navigation-regression-complete.png')});
 console.log('PASS: '+count+' real App Router/Header/history/publication regression groups; local fixture only.');
}catch(error){
 if(activePage&&!activePage.isClosed())console.log('Failure browser state',await activePage.evaluate(()=>({url:location.pathname,title:document.querySelector('#req-title')?.value,dialog:document.querySelector('dialog')?.innerText,entry:navigation.currentEntry.index,entries:navigation.entries().map(e=>({index:e.index,path:new URL(e.url).pathname}))})));
 throw error;
}finally{
 try { await browser?.close(); }
 finally {
   try { await stopFixture(fixture); configSnapshot.restore(); }
   finally { log.end(); }
 }
}
