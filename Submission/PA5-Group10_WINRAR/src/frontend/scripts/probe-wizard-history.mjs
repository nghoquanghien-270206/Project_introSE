import assert from 'node:assert/strict';
import http from 'node:http';
import {chromium} from 'playwright';
const server=http.createServer((req,res)=>res.end('<!doctype html><title>Local history capability proof</title><input id="draft" value="keep me">'));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,executablePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
try{
 const page=await browser.newPage();await page.goto(base+'/before');
 const result=await page.evaluate(async()=>{
  history.pushState({privateNextState:'preserved'},'','/wizard');
  const original=navigation.currentEntry;
  history.pushState({},'','/after');history.back();
  await new Promise(r=>addEventListener('popstate',r,{once:true}));
  const length=history.length;
  let events=[];
  const block=e=>{if(e.navigationType==='traverse'){events.push({cancelable:e.cancelable,canIntercept:e.canIntercept});if(e.cancelable)e.preventDefault();}};
  navigation.addEventListener('navigate',block);
  history.back();await new Promise(r=>setTimeout(r,100));
  const backStayed=location.pathname==='/wizard';
  if(!backStayed)await navigation.traverseTo(original.key).finished;
  history.forward();await new Promise(r=>setTimeout(r,100));
  const forwardStayed=location.pathname==='/wizard';
  navigation.removeEventListener('navigate',block);
  return {events,backStayed,forwardStayed,lengthBefore:length,lengthAfter:history.length,draft:document.querySelector('#draft').value,entries:navigation.entries().map(e=>({key:!!e.key,index:e.index}))};
 });
 console.log(JSON.stringify(result,null,2));
 assert.equal(result.backStayed,true);assert.equal(result.forwardStayed,true);assert.equal(result.lengthAfter,result.lengthBefore);
 console.log('PASS: native navigate traversal cancellation preserves original entry and forward history.');
}finally{await browser.close();server.close();}
