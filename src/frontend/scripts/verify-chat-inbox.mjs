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
   if(p==="/api/ai/assistant"){sent.ai++;return respond({status:"success",reply:"**AI reply**\n- assistant bullet <em>example</em>",criteria:{},tutors:[]});}
   if(p==="/api/messages/threads"){listCalls++;return respond({role:principals,items:threads.filter(t=>!persisted[t.engagement_id].hidden).map(decorated).sort((a,b)=>Number(b.is_pinned)-Number(a.is_pinned)),total_unread_count:total()})}
   if(p.startsWith("/api/messages/threads/")){
    const key=p.split("/")[4], t=threads.find(x=>x.engagement_id===key);if(!t)return respond({},404);
    const pref=persisted[key];
    if(method==="PATCH"){
      const {action,last_read_message_id}=q.postDataJSON();
      if(action==="mark_read"){assert.ok(messages[key].some(m=>m.id===last_read_message_id));readWrites++;pref.unread_count=0;}
      if(action==="mark_unread")pref.unread_count=1;
      if(action==="pin"||action==="unpin")pref.is_pinned=action==="pin";
      if(action==="mute"||action==="unmute")pref.is_muted=action==="mute";
      if(action==="hide"){pref.hidden=true;pref.unread_count=0;}
      return respond({thread:pref.hidden?null:decorated(t),total_unread_count:total()})
    }
    if(method==="DELETE"){const messageId=p.split("/").at(-1);assert.ok(messages[key].some(m=>m.id===messageId&&m.is_mine));messages[key]=messages[key].filter(m=>m.id!==messageId);return r.fulfill({status:204,headers,body:""})}
    if(method==="POST"){const v=q.postDataJSON();const m={...initial(1,true),id:"sent-"+(++sent.human),body:v.body,client_message_id:v.client_message_id};messages[key].push(m);return respond({message:m,idempotent_replay:false},201)}
    return respond({thread:decorated(t),messages:messages[key]});
   }
   if(p==="/api/tutors")return respond({items:[],total:0});
   if(p.startsWith("/api/"))return respond({items:[],total:0,unread_count:0});
   return r.abort();
 });
 await page.goto(base+"/");
 await page.locator(".tb-chat-launcher").click();
 let field=page.locator("#tutor-assistant-input");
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
 await page.getByTestId("dock-thread-item-eng-1").click();
 field=page.locator("#dock-direct-message-input");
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
 let profileLink=page.getByRole("link",{name:"Xem hồ sơ gia sư",exact:true});
 await page.getByLabel("Xem thông tin Tutor Audit 1").click();
 assert.equal(await profileLink.getAttribute("href"),"/tutors/tutor-public-id");
 await snapshot(page,"chat-desktop-profile");
 let menu=page.getByLabel("Tùy chọn cuộc trò chuyện với Tutor Audit 1");
 await menu.click();
 await snapshot(page,"chat-desktop-actions");
 await page.getByRole("button",{name:"Ghim",exact:true}).click();
 await menu.click(); await page.getByRole("button",{name:"Tắt thông báo",exact:true}).click();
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
 await page.getByTestId("dock-thread-item-eng-2").click();
 await page.locator("#dock-direct-message-input").waitFor();
 await snapshot(page,"chat-mobile-dock");
 await page.getByRole("button",{name:"Thu gọn khung chat"}).click();
 await page.goto(base+"/messages?thread=eng-1");
 field=page.locator("#direct-message-input");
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
 await page.getByLabel("Tùy chọn cuộc trò chuyện với Tutor Audit 2").click();
 await page.getByRole("button",{name:"Xóa cuộc trò chuyện",exact:true}).click();
 await page.getByRole("button",{name:"Xóa khỏi hộp thư",exact:true}).click();
 await page.getByRole("button",{name:/Tutor Audit 2/}).waitFor({state:"hidden"});
 assert.equal(persisted["eng-2"].hidden,true);
 await page.locator(".tb-chat-launcher").getByText(/tin nhắn chưa đọc/).waitFor({state:"hidden"});
 await snapshot(page,"chat-mobile-full");
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 console.log("PASS: mobile dock and full-page Enter, formatted sent message, own hide leaves peer copy, conversation confirmation and no horizontal overflow.");
 principals="tutor";
 await page.reload();
 const header=page.getByRole("region",{name:"Nội dung cuộc trò chuyện"});
 await header.getByLabel("Xem thông tin Tutor Audit 1").click();
 assert.equal(await header.getByText("Người học").count(),1);
 assert.equal(await header.getByRole("link",{name:"Xem hồ sơ gia sư",exact:true}).count(),0);
 console.log("PASS: tutor sees minimal Learner identity, no public learner account link.");
 principals="admin";const prior=listCalls;
 await page.reload();
 await page.getByRole("heading",{name:/quyền|quản trị|được phép|không thể/i}).waitFor({timeout:7500});
 assert.equal(await launcher.count(),0);
 assert.equal(listCalls,prior);
 console.log("PASS: admin has neither launcher nor message API access.");
}finally {await browser?.close();server.kill();fake.close()}
