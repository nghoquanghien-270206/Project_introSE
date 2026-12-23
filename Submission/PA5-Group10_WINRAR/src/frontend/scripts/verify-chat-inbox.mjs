/** Production-start Edge/Chromium verification against local synthetic chat endpoints.
 * Build frontend normally first. Start with: node scripts/verify-chat-inbox.mjs
 * Covers UI/API wiring; migrations and RLS are verified in the database test suite.
 */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import {chromium} from "playwright";
import {spawn} from "node:child_process";
import http from "node:http";
const port = process.env.CHAT_QA_PORT || "3512";
const supabasePort = Number(process.env.CHAT_QA_SUPABASE_PORT || 54498);
const base = "http://127.0.0.1:" + port;
const screenshotDir = process.env.CHAT_QA_SCREENSHOTS;
if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
const snapshot = async (page, name) => {
  if (screenshotDir) await page.screenshot({ path: resolve(screenshotDir, name + ".png"), animations: "disabled" });
};
// Measure all user-facing composers through the same style and behavior checks.
async function inspectComposer(field) {
  await field.waitFor();
  const sizes = () => field.evaluate((input) => {
    const form = input.form;
    const button = form.querySelector("button[type=submit]");
    const style = getComputedStyle(input);
    const bounds = input.getBoundingClientRect();
    const send = button.getBoundingClientRect();
    return {
      radius: style.borderTopLeftRadius, color: style.backgroundColor,
      resize: style.resize, font: style.fontSize,
      height: bounds.height, sendWidth: send.width, sendHeight: send.height,
      fits: send.right <= form.getBoundingClientRect().right + 1,
      hint: input.getAttribute("enterkeyhint"), placeholder: input.placeholder,
      scrollable: style.overflowY === "auto"
    };
  });
  await field.fill("");
  const idle = await sizes();
  assert.ok(idle.radius === "14px" && idle.resize === "none" && idle.fits);
  assert.ok(idle.sendWidth >= 44 && idle.sendHeight >= 44 && idle.height >= 44);
  assert.equal(idle.hint, "send");
  assert.equal(idle.placeholder, "Nhắn…");
  await field.fill(Array.from({ length: 10 }, (_, i) => "Dòng " + i).join("\n"));
  const expanded = await sizes();
  assert.ok(expanded.height > idle.height && expanded.height <= 110 && expanded.scrollable && expanded.fits);
  await field.fill("");
  assert.equal((await sizes()).height, idle.height);
  return idle;
}

async function checkCompactComposer(page, field, { restoreWidth, restoreHeight }) {
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 760 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await field.scrollIntoViewIfNeeded();
    const fit = await field.evaluate((input) => {
      const send = input.form.querySelector("button[type=submit]").getBoundingClientRect();
      const text = input.getBoundingClientRect();
      const frame = input.closest(".tb-chat-panel")?.getBoundingClientRect();
      return { input: [text.left, text.right], send: [send.left, send.right], frame: frame ? [frame.left, frame.right] : null, scroll: document.documentElement.scrollWidth, viewport: innerWidth };
    });
    assert.ok(fit.input[0] >= 0 && fit.send[1] <= width && fit.scroll === fit.viewport, JSON.stringify({ width, fit }));
    if (fit.frame) assert.ok(fit.frame[0] >= 0 && fit.frame[1] <= width, JSON.stringify({ width, fit }));
  }
  await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
  await page.setViewportSize({ width: restoreWidth, height: restoreHeight });
}

async function verifyFloatingMenu(page, trigger, stableElement, maxWidth) {
  await trigger.scrollIntoViewIfNeeded();
  await trigger.focus();
  const before = await stableElement.boundingBox();
  await page.keyboard.press("Enter");
  const popup = page.locator("[data-chat-popover]");
  await popup.waitFor();
  const after = await stableElement.boundingBox();
  for (const key of ["x", "y", "width", "height"]) assert.ok(Math.abs(before[key] - after[key]) <= 1, JSON.stringify({ before, after }));
  const bounds = await popup.boundingBox();
  const viewport = page.viewportSize();
  assert.ok(bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= viewport.width
    && bounds.y + bounds.height <= viewport.height && bounds.width <= maxWidth, JSON.stringify({ bounds, viewport }));
  assert.equal(await popup.evaluate((element) => element.parentElement === document.body && element.contains(document.activeElement)), true);
  await page.keyboard.press("Escape");
  await popup.waitFor({state:"hidden"});
  assert.equal(await trigger.evaluate((element) => element === document.activeElement), true);
}

const id="11111111-1234-4123-8123-111111111111", other="22222222-1234-4123-8123-222222222222", email="chat-audit@local.test";
const actor={id,email,email_confirmed_at:"2026-12-08T00:00:00Z",app_metadata:{provider:"email"},user_metadata:{},aud:"authenticated",role:"authenticated",created_at:"2026-12-08T00:00:00Z"};
const profile={id,email,display_name:"Learner Audit",contact_phone:"",avatar_url:"",is_parent:true,is_tutor:false,is_admin:false,active_role:"learner"};
const token=[{alg:"HS256",typ:"JWT"},{sub:id,exp:Math.floor(Date.now()/1000)+3600,aud:"authenticated",role:"authenticated"}].map(x=>Buffer.from(JSON.stringify(x)).toString("base64url")).join(".")+".mock";
const session={access_token:token,refresh_token:"local-only",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:"bearer",user:actor};
const t0=new Date().toISOString(), thread=i=>({engagement_id:"eng-"+i,conversation_id:"cv-"+i,class_code:"L-"+i,class_title:"Lop Audit "+i,subject:"Toan",engagement_status:"assigned",chat_state:"active",status_label:"Audit Active",counterpart_name:"Tutor Audit "+i,counterpart_role_label:"Tutor",last_message_preview:"Hello",last_message_at:t0,updated_at:t0});
const threads=[thread(1),thread(2)], incoming="**Human incoming**\n- literal bullet <em>example</em>";
const initial=(i,mine=false)=>({id:"msg-"+i+"-"+mine,conversation_id:"cv-"+i,sender_id:mine?id:other,is_mine:mine,sender_name:mine?"Learner Audit":"Tutor Audit "+i,body:mine?"**Human outgoing**":incoming,client_message_id:"msg-"+i,created_at:t0});
const messages={"eng-1":[initial(1),initial(1,true)],"eng-2":[initial(2)]};const sent={ai:0,human:0};
let principals="learner";
let readWrites=0, listCalls=0;
let delayPreferences = false;
const persisted=Object.fromEntries(threads.map((t,i)=>[t.engagement_id,{unread_count:i+1,is_pinned:false,is_muted:false,hidden:false}]));
const total=()=>Object.values(persisted).filter(p=>!p.hidden).reduce((n,p)=>n+p.unread_count,0);
const decorated=t=>({...t,...persisted[t.engagement_id],counterpart_public_tutor_profile_id:principals==="learner"?"tutor-public-id":null,counterpart_role_label:principals==="learner"?"Gia sư":"Người học"});
const headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET, POST, PATCH, DELETE, OPTIONS","access-control-allow-headers":"*","content-type":"application/json"};
const fake=http.createServer((q,r)=>{const content=q.url.startsWith("/auth/v1/user")?actor:profile;r.writeHead(200,headers);r.end(JSON.stringify(content))});
await new Promise((ok,bad)=>fake.listen(supabasePort,"127.0.0.1",ok).once("error",bad));
const server=spawn(process.execPath,["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port], {
  stdio: "inherit", windowsHide: true,
  env: {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + supabasePort,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-stub-anon-key",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-stub-anon-key",
    NEXT_PUBLIC_API_BASE_URL: "http://127.0.0.1:8023",
  },
});
let browser;
try {
 browser=await chromium.launch({headless:true,executablePath:process.env.TUITION_BROWSER_EXE || undefined,chromiumSandbox:true});
 for(let i=0;i<24;i++){try{if((await fetch(base+"/")).ok)break}catch{await new Promise(r=>setTimeout(r,250))}}
 const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:"reduce"});
 const page=await context.newPage();
 page.setDefaultTimeout(7500);
 await page.route("**/*",async r=>{
   const q=r.request(), u=new URL(q.url()), p=u.pathname, method=q.method(), respond=(json,status=200)=>r.fulfill({status,headers,body:JSON.stringify(json)});
   if(u.origin===base)return r.continue();
   if(method==="OPTIONS")return r.fulfill({status:204,headers,body:""});
   if(p==="/auth/v1/token")return respond(session);
   if(p==="/auth/v1/user")return respond(actor);
   if(p==="/rest/v1/profiles"||p==="/api/auth/me")return respond({...profile,active_role:principals==="tutor"?"tutor":"learner",is_tutor:principals==="tutor",is_admin:principals==="admin"});
   if(p==="/api/bookings/overview")return respond({role:principals,items:[threads[1]],paused_reopen_items:[],tickets:[]});
   if(p==="/api/transactions/eng-2")return respond({
     engagement:{id:"eng-2",status:"assigned",payment_plan:"prepaid"},tuition_request:{title:threads[1].class_title},
     obligations:[],sessions:[],ledger:[],deposit_refunds:[],payouts:[],payment_exception_dispositions:[],tickets:[],
   });
   if(p==="/api/ai/assistant"){sent.ai++;return respond({status:"success",reply:"**AI reply**\n- assistant bullet <em>example</em>",criteria:{},tutors:[]});}
   if(p==="/api/messages/threads"){listCalls++;return respond({role:principals,items:threads.filter(t=>!persisted[t.engagement_id].hidden).map(decorated).sort((a,b)=>Number(b.is_pinned)-Number(a.is_pinned)),total_unread_count:total()})}
   if(p.startsWith("/api/messages/threads/")){
    const key=p.split("/")[4], t=threads.find(x=>x.engagement_id===key);if(!t)return respond({},404);
    const pref=persisted[key];
    if(method==="PATCH"){
      const {action,last_read_message_id}=q.postDataJSON();
      if (delayPreferences && ["pin","unpin","mute","unmute"].includes(action)) {
        await new Promise(resolve => setTimeout(resolve, 700));
      }
      if(action==="mark_read"){assert.ok(messages[key].some(m=>m.id===last_read_message_id));readWrites++;pref.unread_count=0;}
      if(action==="mark_unread")pref.unread_count=1;
      if(action==="pin"||action==="unpin")pref.is_pinned=action==="pin";
      if(action==="mute"||action==="unmute")pref.is_muted=action==="mute";
      if(action==="hide"){pref.hidden=true;pref.unread_count=0;}
      return respond({thread:pref.hidden?null:decorated(t),total_unread_count:total()})
    }
    if(method==="DELETE"){const messageId=p.split("/").at(-1);assert.ok(messages[key].some(m=>m.id===messageId&&m.is_mine));messages[key]=messages[key].filter(m=>m.id!==messageId);return r.fulfill({status:204,headers,body:""})}
    if(method==="POST"){
      const v=q.postDataJSON();
      const m={...initial(1,true),conversation_id:t.conversation_id,id:"sent-"+(++sent.human),body:v.body,client_message_id:v.client_message_id};
      if(pref.hidden)messages[key]=[];
      pref.hidden=false;
      messages[key].push(m);
      return respond({message:m,idempotent_replay:false},201);
    }
    return respond({thread:decorated(t),messages:pref.hidden?[]:messages[key]});
   }
   if(p==="/api/tutors")return respond({items:[],total:0});
   if(p.startsWith("/api/"))return respond({items:[],total:0,unread_count:0});
   return r.abort();
 });
 await page.goto(base+"/");
 await page.locator(".tb-chat-launcher").click();
 let field=page.locator("#tutor-assistant-input");
 const aiDesktop = await inspectComposer(field);
 await page.setViewportSize({width:390,height:844});
 const aiMobile = await inspectComposer(field);
 await snapshot(page,"chat-mobile-ai");
 await page.setViewportSize({width:1440,height:900});
 await snapshot(page,"chat-desktop-ai");
 await checkCompactComposer(page, field, { restoreWidth: 1440, restoreHeight: 900 });
 await field.fill("**AI user**");
 await field.press("Shift+Enter");
 assert.ok((await field.inputValue()).endsWith("\n"));
 assert.equal(sent.ai,0);
 await field.dispatchEvent("keydown",{key:"Enter",isComposing:true,cancelable:true,bubbles:true});
 assert.equal(sent.ai,0);
 await field.press("Enter");
 await page.locator("[role=log] strong",{hasText:"AI reply"}).waitFor();
 assert.equal(sent.ai,1);
 assert.equal(await page.locator("[role=log] strong",{hasText:"AI user"}).count(),1);
 assert.equal(await page.locator("[role=log] em").count(),0);
 console.log("PASS: AI Enter sends once, Shift+Enter inserts a newline, composing Enter does not send, user/assistant bubbles render Markdown without executing HTML.");
 await page.goto(base+"/sign-in");
 await page.locator("input[type=email]").fill(email);
 await page.locator("input[type=password]").fill("LocalOnlyMockPassword2026!");
 await page.locator("form button[type=submit]").first().click();
 await page.waitForURL(u=>u.pathname!=="/sign-in");
 const launcher=page.locator(".tb-chat-launcher");
 await launcher.getByText("3",{exact:true}).waitFor();
 // Compare in the same layout frame; the launcher can finish a transition between reads.
 await page.waitForFunction(() => {
   const control = document.querySelector(".tb-chat-launcher");
   const badge = control?.querySelector("span.absolute");
   if (!badge) return false;
   const outer = control.getBoundingClientRect(), dot = badge.getBoundingClientRect();
   return dot.top < outer.top && dot.right > outer.right;
 });
 await snapshot(page,"chat-launcher-unread");
 assert.equal(readWrites,0);
 await launcher.click();
 await page.getByTestId("dock-thread-item-eng-1").getByText("1",{exact:true}).waitFor();
 await page.getByTestId("dock-thread-item-eng-2").getByText("2",{exact:true}).waitFor();
 await page.getByText("Chọn một cuộc trò chuyện",{exact:true}).waitFor();
 assert.equal(readWrites,0);
 await snapshot(page,"chat-desktop-empty");
 await page.getByTestId("dock-thread-item-eng-1").click();
 field=page.locator("#dock-direct-message-input");
 assert.deepEqual(await inspectComposer(field), aiDesktop);
 await field.fill("**Human keyboard**");
 await field.press("Shift+Enter");
 assert.equal(await field.inputValue(),"**Human keyboard**\n");
 await field.dispatchEvent("keydown",{key:"Enter",isComposing:true,cancelable:true,bubbles:true});
 assert.equal(sent.human,0);
 await field.press("Enter");
 await page.locator("[role=log] strong",{hasText:"Human keyboard"}).waitFor();
 assert.equal(sent.human,1);
 assert.equal(await page.locator("[role=log] em").count(),0);
 await page.getByTestId("dock-thread-item-eng-1").getByText("1",{exact:true}).waitFor({state:"hidden"});
 assert.equal(readWrites,1);
 const dock = page.getByTestId("floating-chat-dock");
 const participantHeader = dock.locator("[data-chat-participant-header]");
 assert.equal((await participantHeader.innerText()).trim(),"Tutor Audit 1");
 assert.equal(await page.getByRole("link",{name:"Xem hồ sơ",exact:true}).count(),0);
 const nameTrigger=page.getByRole("button",{name:"Tùy chọn với Tutor Audit 1",exact:true});
 await verifyFloatingMenu(page,nameTrigger,participantHeader,246);
 assert.equal(await dock.isVisible(),true);
 await nameTrigger.click();
 const profileLink=page.getByRole("link",{name:"Xem hồ sơ",exact:true});
 assert.equal(await profileLink.getAttribute("href"),"/tutors/tutor-public-id");
 const muteSwitch=page.getByRole("switch",{name:"Tắt thông báo"});
 assert.equal(await muteSwitch.getAttribute("aria-checked"),"false");
 await muteSwitch.click();
 await page.waitForFunction(()=>document.querySelector('[role=switch][aria-checked=true][aria-disabled=false]'));
 await snapshot(page,"chat-desktop-profile");
 await muteSwitch.click();
 await page.waitForFunction(()=>document.querySelector('[role=switch][aria-checked=false][aria-disabled=false]'));
 await dock.getByRole("heading",{name:"Chat",exact:true}).click();
 await page.locator("[data-chat-popover]").waitFor({state:"hidden"});
 const menu=page.getByRole("button",{name:"Tùy chọn cuộc trò chuyện với Tutor Audit 1",exact:true});
 const firstThread = page.getByTestId("dock-thread-item-eng-1");
 const list = firstThread.locator("xpath=ancestor::ul[1]");
 const captureList = async name => {
   if (screenshotDir) await list.screenshot({path:resolve(screenshotDir, name + ".png")});
 };
 await page.mouse.move(0,0);
 assert.equal(await menu.evaluate(el => getComputedStyle(el).opacity),"0");
 await captureList("threads-idle");
 await firstThread.hover();
 assert.equal(await menu.evaluate(el => getComputedStyle(el).opacity),"1");
 await captureList("threads-hover");
 await page.mouse.move(0,0);
 await verifyFloatingMenu(page,menu,page.getByTestId("dock-thread-item-eng-2"),218);
 assert.equal(await menu.evaluate(el => getComputedStyle(el).opacity),"1");
 await firstThread.hover();
 await menu.click();
 await snapshot(page,"chat-desktop-actions");
 delayPreferences = true;
 for (const [label, icon, enabled] of [
   ["Ghim","Đã ghim",true], ["Bỏ ghim","Đã ghim",false],
   ["Tắt thông báo","Đã tắt thông báo",true], ["Bật thông báo","Đã tắt thông báo",false],
   ["Ghim","Đã ghim",true], ["Tắt thông báo","Đã tắt thông báo",true],
 ]) {
   if (!await page.locator("[data-chat-popover]").count()) {
     await firstThread.hover();
     await menu.click();
   }
   const button = page.getByRole("button",{name:label,exact:true});
   await button.click({trial:true});
   const elapsed = await button.evaluate((el, {icon, enabled}) => {
     const start = performance.now();
     el.click();
     return new Promise(resolve => {
       const check = () => {
         const row = document.querySelector('[data-testid="dock-thread-item-eng-1"]');
         const visible = Boolean(row.querySelector('[aria-label="' + icon + '"]'));
         const ms = performance.now() - start;
         if (ms >= 700 || (visible === enabled && !el.isConnected)) resolve(ms);
         else requestAnimationFrame(check);
       };
       requestAnimationFrame(check);
     });
   }, {icon, enabled});
   assert.ok(elapsed < 700, label + " waited for the server");
   console.log(label, Math.round(elapsed), "ms with 700 ms simulated latency");
 }
 delayPreferences = false;
 await dock.getByRole("heading",{name:"Chat",exact:true}).click();
 assert.equal(await menu.evaluate(el => getComputedStyle(el).opacity),"0");
 await captureList("threads-preferences");
 await firstThread.hover();
 await menu.click(); await page.getByRole("button",{name:"Đánh dấu chưa đọc",exact:true}).click();
 await page.getByTestId("dock-thread-item-eng-1").getByText("1",{exact:true}).waitFor();
 assert.equal(persisted["eng-1"].is_pinned,true);assert.equal(persisted["eng-1"].is_muted,true);
 await page.getByRole("button",{name:"Thu gọn khung chat"}).click();
 await launcher.getByText("3",{exact:true}).waitFor();
 await page.reload();
 await launcher.getByText("3",{exact:true}).waitFor();
 console.log("PASS: desktop exact unread counts, no auto-read while closed, read receipt, pin/mute, mark unread and persisted refresh, tutor profile link.");
 await page.setViewportSize({width:390,height:844});
 await launcher.click();
 const back=page.getByRole("button",{name:"Quay lại danh sách trò chuyện"});
 if(await back.isVisible())await back.click();
 const mobileOptions = page.getByRole("button",{name:"Tùy chọn cuộc trò chuyện với Tutor Audit 2",exact:true});
 const touch = await context.newCDPSession(page);
 await touch.send("Emulation.setTouchEmulationEnabled",{enabled:true});
 await page.waitForFunction(() => matchMedia("(pointer: coarse)").matches);
 assert.equal(await mobileOptions.evaluate(el => getComputedStyle(el).opacity),"1");
 await captureList("threads-touch");
 await touch.send("Emulation.setTouchEmulationEnabled",{enabled:false});
 await touch.detach();
 await verifyFloatingMenu(page,mobileOptions,page.getByTestId("dock-thread-item-eng-1"),218);
 await page.setViewportSize({width:320,height:560});
 await page.evaluate(()=>{document.documentElement.style.fontSize="200%";});
 await verifyFloatingMenu(page,mobileOptions,page.getByTestId("dock-thread-item-eng-2"),218);
 await mobileOptions.click();
 const finalOption = page.getByRole("button",{name:"Xóa cuộc trò chuyện",exact:true});
 await finalOption.scrollIntoViewIfNeeded();
 const optionBounds = await finalOption.boundingBox();
 assert.ok(optionBounds && optionBounds.y >= 0 && optionBounds.y + optionBounds.height <= 560);
 await page.keyboard.press("Escape");
 await page.evaluate(()=>document.documentElement.style.removeProperty("font-size"));
 await page.setViewportSize({width:390,height:844});
 await page.getByTestId("dock-thread-item-eng-2").click();
 await verifyFloatingMenu(page,page.getByRole("button",{name:"Tùy chọn với Tutor Audit 2",exact:true}),page.locator("[data-chat-participant-header]"),246);
 const dockMobile = page.locator("#dock-direct-message-input");
 assert.deepEqual(await inspectComposer(dockMobile), aiMobile);
 await checkCompactComposer(page, dockMobile, { restoreWidth: 390, restoreHeight: 844 });
 await page.locator("[role=log] strong",{hasText:"Human incoming"}).waitFor();
 await snapshot(page,"chat-mobile-dock");
 await page.getByRole("button",{name:"Thu gọn khung chat"}).click();
 await page.goto(base+"/messages?thread=eng-1");
 field=page.locator("#direct-message-input");
 assert.deepEqual(await inspectComposer(field), aiMobile);
 await snapshot(page,"chat-mobile-full-composer");
 await page.setViewportSize({width:1440,height:900});
 assert.deepEqual(await inspectComposer(field), aiDesktop);
 await snapshot(page,"chat-desktop-full-composer");
 await checkCompactComposer(page, field, { restoreWidth: 390, restoreHeight: 844 });
 console.log("PASS: the three composers match on desktop and mobile, auto-grow, cap at 110 px, and remain within the viewport at 200% text.");
 await field.fill("**From full page**");
 await field.press("Shift+Enter");
 await field.press("Enter");
 await page.getByTestId("messages-chat-log").locator("strong",{hasText:"From full page"}).waitFor();
 assert.equal(sent.human,2);
 const bubble=page.getByTestId("messages-chat-log").getByText("From full page",{exact:true}).locator("xpath=ancestor::div[contains(@class, \"tb-msg-in\")][1]");
 await bubble.getByRole("button",{name:"Xóa tin nhắn ở phía bạn"}).click();
 await bubble.getByRole("button",{name:"Xóa tin",exact:true}).click();
 await bubble.waitFor({state:"hidden"});
 assert.equal(messages["eng-1"].some(m=>m.body==="**From full page**"),false);
 assert.equal(messages["eng-1"].some(m=>!m.is_mine),true);
 const fullHeader = page.locator("[data-chat-participant-header]");
 assert.equal((await fullHeader.innerText()).trim(),"Tutor Audit 1");
 await verifyFloatingMenu(page,page.getByRole("button",{name:"Tùy chọn với Tutor Audit 1",exact:true}),fullHeader,246);
 await page.getByRole("button",{name:"Quay lại danh sách trò chuyện",exact:true}).click();
 await page.waitForURL(base+"/messages");
 const fullList = page.getByTestId("messages-thread-list");
 const fullActions = fullList.getByRole("button",{name:"Tùy chọn cuộc trò chuyện với Tutor Audit 2",exact:true});
 await verifyFloatingMenu(page,fullActions,fullList,218);
 await fullActions.click();
 await page.getByRole("button",{name:"Xóa cuộc trò chuyện",exact:true}).click();
 await page.getByRole("button",{name:"Xóa khỏi hộp thư",exact:true}).click();
 await fullList.getByRole("button",{name:/^Tutor Audit 2/}).waitFor({state:"hidden"});
 assert.equal(persisted["eng-2"].hidden,true);
 await page.locator(".tb-chat-launcher").getByText(/tin nhắn chưa đọc/).waitFor({state:"hidden"});
 await snapshot(page,"chat-mobile-full");
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log("PASS: mobile dock and full-page Enter, formatted sent message, own hide leaves peer copy, conversation confirmation and no horizontal overflow.");
 for (const [role, path] of [["learner","/bookings"],["tutor","/transactions/eng-2"]]) {
   principals=role;
   persisted["eng-2"].hidden=true;
   await page.goto(base+path);
   await page.getByRole("button",{name:"Nhắn tin",exact:true}).click();
   await dockMobile.fill("Tin sau khi ẩn");
   assert.equal(await page.getByTestId("dock-thread-item-eng-2").count(),0);
   assert.equal(await page.getByTestId("dock-messages-log").getByText("Human incoming").count(),0);
   await page.waitForResponse(r=>r.url().endsWith("/api/messages/threads") && r.request().method()==="GET",{timeout:12000});
   assert.equal(await dockMobile.inputValue(),"Tin sau khi ẩn");
   await dockMobile.press("Enter");
   await page.getByTestId("dock-messages-log").getByText("Tin sau khi ẩn").waitFor();
   await page.getByRole("button",{name:"Quay lại danh sách trò chuyện"}).click();
   await page.getByTestId("dock-thread-item-eng-2").waitFor();
   assert.equal(persisted["eng-2"].hidden,false);
   console.log("PASS: hidden chat survives inbox refresh and returns after sending from",path);
 }
 await page.goto(base+"/messages?thread=eng-1");
 await page.getByRole("button",{name:"Tùy chọn với Tutor Audit 1",exact:true}).click();
 const learnerView=page.getByRole("link",{name:"Xem hồ sơ",exact:true});
 assert.equal(await learnerView.getAttribute("href"),"/messages?thread=eng-1&view=profile");
 assert.equal(await page.getByRole("heading",{name:"Hồ sơ trong cuộc trò chuyện"}).count(),0);
 await learnerView.click();
 await page.getByRole("heading",{name:"Hồ sơ trong cuộc trò chuyện"}).waitFor();
 await page.getByRole("heading",{name:"Tutor Audit 1",exact:true}).waitFor();
 assert.equal(await page.getByText("Người học",{exact:true}).count() >= 1,true);
 assert.equal(await page.getByTestId("messages-chat-log").count(),0);
 await snapshot(page,"chat-learner-profile-view");
 await page.goto(base+"/messages?thread=unrelated&view=profile");
 await page.getByText("Không có hồ sơ trong cuộc trò chuyện này.",{exact:true}).waitFor();
 assert.equal(await page.getByRole("heading",{name:"Tutor Audit 1",exact:true}).count(),0);
 console.log("PASS: compact anchored menus preserve row/header geometry on desktop and mobile; keyboard focus and Escape work. Private Learner profile is separate and an unrelated conversation shows nothing.");
 principals="admin";const prior=listCalls;
 await page.reload();
 await page.getByRole("heading",{name:/quyền|quản trị|được phép|không thể/i}).waitFor({timeout:7500});
 assert.equal(await launcher.count(),0);
 assert.equal(listCalls,prior);
 console.log("PASS: admin has neither launcher nor message API access.");
}finally {await browser?.close();server.kill();fake.close()}
