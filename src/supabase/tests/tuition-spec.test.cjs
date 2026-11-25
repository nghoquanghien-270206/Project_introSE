/* npm install --prefix <scratch-directory> @electric-sql/pglite@0.3.14
 * PGLITE_MODULE may point to that installation; no Supabase/network credentials.
 * This runs PostgreSQL in WASM: not a replacement for live multi-session tests.
 */
const { PGlite } = require(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const learner='a1111111-1111-4111-8111-111111111111';
const other='a2222222-2222-4222-8222-222222222222';
const tutor='b1111111-1111-4111-8111-111111111111';
const tutorB='b2222222-2222-4222-8222-222222222222';
const applicant='b3333333-3333-4333-8333-333333333333';
const request='c1111111-1111-4111-8111-111111111111';
const fixed='c3333333-3333-4333-8333-333333333333';
const flex='c2222222-2222-4222-8222-222222222222';
let passed=0;
(async()=>{
 const db=new PGlite();
 try {
 const bootstrap=`create role anon; create role authenticated; create role service_role bypassrls;
 create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to anon,authenticated,service_role;
 grant execute on function auth.uid() to public;`;
 await db.exec(bootstrap);
 for(const f of fs.readdirSync(root+'/migrations').filter(f=>f.endsWith('.sql')).sort())
   await db.exec(fs.readFileSync(root+'/migrations/'+f,'utf8'));
 const seed=fs.readFileSync(root+'/seed.sql','utf8');await db.exec(seed);await db.exec(seed);
 async function as(role,uid,sql){
   await db.exec('begin');
   try {await db.exec(`set local role ${role};`);await db.query("select set_config('request.jwt.claim.sub',$1,true)",[uid||'']);
     const result=await db.exec(sql);await db.exec('commit');return result.at(-1)?.rows||[];
   }catch(e){await db.exec('rollback');throw e;}
 }
 async function check(name,f){await f();console.log('PASS '+name);passed++;}
 async function rejects(role,uid,sql,pattern){await assert.rejects(()=>as(role,uid,sql),pattern);}
 const first=await db.query(`select id from public.class_applications where request_id=$1 and tutor_id=$2`,[request,tutor]);
 const reserve=await db.query(`select id from public.class_applications where request_id=$1 and tutor_id=$2`,[request,tutorB]);
 const a=first.rows[0].id,b=reserve.rows[0].id;
 await check('seed replay is duplicate-safe',async()=>assert.equal((await db.query('select count(*)::int n from public.tuition_request_events')).rows[0].n,1));
 await check('one-day request and sub-100k price accepted',async()=>assert.equal((await as('anon','',`select budget from public.tuition_requests where id='${request}'`))[0].budget,'80000.00'));
 const publish=`select public.publish_tuition_request('d1111111-1111-4111-8111-111111111111',
 '{"title":"Yêu cầu online một ngày","subject":"Toán","grade":"grade_1","budget":50000,"price_unit":"hour","schedule_type":"fixed","sessions_per_week":1,"learning_mode":"online"}',
 '[{"day_of_week":"monday","start_time":"10:00","end_time":"11:00"}]') id`;
 await check('authenticated publication atomically creates request and slots',async()=>assert.equal((await as('authenticated',other,publish)).length,1));
 await check('same publication key returns original request',async()=>{const r=await as('authenticated',other,publish);assert.equal((await db.query(`select count(*)::int n from public.tuition_requests where publication_key='d1111111-1111-4111-8111-111111111111'`)).rows[0].n,1);assert.ok(r[0].id);});
 await check('overlapping windows rejected at commit',()=>rejects('authenticated',other,`insert into public.availability_slots(request_id,day_of_week,start_time,end_time) values('${flex}','monday','19:00','20:00')`,/must not overlap/));
 await check('monthly hourly estimate 3.2m',async()=>assert.equal((await as('anon','',`select public.tuition_monthly_estimate('${fixed}') m`))[0].m,'3200000.00'));
 await check('monthly per-session estimate 1.6m',async()=>assert.equal((await as('anon','',"select public.tuition_monthly_estimate('c4444444-4444-4444-8444-444444444444') m"))[0].m,'1600000.00'));
 await check('unequal fixed durations total 3.5h/week',async()=>assert.equal((await as('anon','',"select public.tuition_monthly_estimate('c5555555-5555-4555-8555-555555555555') m"))[0].m,'2800000.00'));
 await check('flexible windows do not inflate purchased lessons',async()=>assert.equal((await as('anon','',`select public.tuition_monthly_estimate('${flex}') m`))[0].m,'1800000.00'));
 await check('private data denied to anonymous',()=>rejects('anon','',`select * from public.tuition_request_private_details`,/permission denied/));
 await check('private data invisible to another Learner',async()=>assert.equal((await as('authenticated',other,`select * from public.tuition_request_private_details where request_id='${request}'`)).length,0));
 await check('private data invisible to Tutor before contact release',async()=>assert.equal((await as('authenticated',tutor,`select * from public.tuition_request_private_details where request_id='${request}'`)).length,0));
 await check('owner can read private address',async()=>assert.match((await as('authenticated',learner,`select full_address from public.tuition_request_private_details where request_id='${request}'`))[0].full_address,/PRIVATE-101/));
 await check('client cannot hard-delete own request',()=>rejects('authenticated',learner,`delete from public.tuition_requests where id='${request}'`,/permission denied/));
 await check('client cannot hard-delete own application',()=>rejects('authenticated',tutor,`delete from public.class_applications where id='${a}'`,/permission denied/));
 await check('public projection contains no full_address/location',async()=>{const r=await as('anon','',`select * from public.tuition_requests where id='${request}'`);assert.equal('full_address' in r[0],false);assert.equal('location' in r[0],false);assert.doesNotMatch(JSON.stringify(r),/PRIVATE-/);});
 await check('Learner cannot set Assigned directly',()=>rejects('authenticated',learner,`update public.class_applications set status='assigned' where id='${a}'`,/permission denied/));
 await check('Learner cannot forge request status',()=>rejects('authenticated',learner,`update public.tuition_requests set status='assigned' where id='${fixed}'`,/permission denied/));
 await check('cannot forge application insert status',()=>rejects('authenticated',tutor,`insert into public.class_applications(request_id,tutor_id,status) values('${fixed}','${tutor}','assigned')`,/permission denied/));
 await check('unapproved applicant cannot apply',()=>rejects('authenticated',applicant,`insert into public.class_applications(request_id,tutor_id) values('${fixed}','${applicant}')`,/row-level security/));
 await check('application IDs cannot be retargeted',()=>rejects('authenticated',tutorB,`update public.class_applications set request_id='${fixed}' where id='${b}'`,/permission denied/));
 await check('owner cannot edit Tutor proposal',async()=>assert.equal((await as('authenticated',learner,`update public.class_applications set note='tampered' where id='${b}' returning id`)).length,0));
 await check('Tutor can edit pending proposal',async()=>assert.equal((await as('authenticated',tutorB,`update public.class_applications set proposed_rate=50000 where id='${b}' returning id`)).length,1));
 await check('selection keeps request available and reserve pending',async()=>{const r=await db.query(`select status from public.tuition_requests where id='${request}'`);assert.equal(r.rows[0].status,'available');assert.equal((await db.query(`select status from public.class_applications where id='${b}'`)).rows[0].status,'pending');});
 await check('selection retry creates no duplicate event',async()=>{await as('authenticated',learner,`select public.select_tuition_candidate('${a}')`);assert.equal((await db.query('select count(*)::int n from public.tuition_request_events')).rows[0].n,1);});
 await check('second active candidate blocked',()=>rejects('authenticated',learner,`select public.select_tuition_candidate('${b}')`,/no longer eligible/));
 await check('wrong owner cannot select candidate',()=>rejects('authenticated',other,`select public.select_tuition_candidate('${b}')`,/Learner owner/));
 await check('pending withdrawal recorded once',async()=>{await as('authenticated',tutorB,`select public.withdraw_tuition_application('${b}');select public.withdraw_tuition_application('${b}')`);assert.equal((await db.query(`select count(*)::int n from public.tuition_request_events where event_type='application_withdrawn'`)).rows[0].n,1);});
 await check('withdrawn application cannot return pending',()=>rejects('authenticated',tutorB,`update public.class_applications set status='pending' where id='${b}'`,/permission denied/));
 await check('selected application cannot be withdrawn by Tutor',()=>rejects('authenticated',tutor,`select public.withdraw_tuition_application('${a}')`,/Only pending/));
 await check('last slot deletion rejected at commit',()=>rejects('authenticated',other,`delete from public.availability_slots where request_id='${flex}'`,/At least one/));
 await check('slot-only mutation validates duration capacity',()=>rejects('authenticated',other,`update public.availability_slots set end_time='18:10' where request_id='${flex}'`,/cannot fit/));
 await check('invalid end-before-start rejected',()=>rejects('authenticated',other,`update public.availability_slots set end_time='17:00' where request_id='${flex}'`,/check constraint/));
 await check('fixed frequency mismatch rejected',()=>rejects('authenticated',learner,`update public.tuition_requests set sessions_per_week=1 where id='${fixed}'`,/frequency/));
 await check('non-positive tuition rejected',()=>rejects('authenticated',learner,`update public.tuition_requests set budget=0 where id='${fixed}'`,/check constraint/));
 await check('closure requires reason',()=>rejects('authenticated',learner,`select public.close_tuition_request('${fixed}',' ')`,/Closure reason/));
 await check('selected class cannot be closed via recruitment action',()=>rejects('authenticated',learner,`select public.close_tuition_request('${request}','Đổi nhu cầu')`,/owning class workflow/));
 await check('close open recruitment stores reason and event',async()=>{
   await as('authenticated',learner,`insert into public.tuition_request_private_details(request_id,full_address) values('${fixed}','PRIVATE-CLOSURE')`);
   await as('authenticated',tutor,`insert into public.class_applications(request_id,tutor_id) values('${fixed}','${tutor}')`);
   await as('authenticated',learner,`select public.close_tuition_request('${fixed}','Đã tìm được gia sư')`);
   assert.equal((await db.query(`select status from public.tuition_requests where id='${fixed}'`)).rows[0].status,'cancelled');
 });
 await check('logical closure preserves request schedule private details and application',async()=>{
   assert.equal((await as('authenticated',learner,`select * from public.tuition_requests where id='${fixed}'`)).length,1);
   assert.equal((await as('authenticated',learner,`select * from public.availability_slots where request_id='${fixed}'`)).length,2);
   assert.equal((await as('authenticated',learner,`select * from public.tuition_request_private_details where request_id='${fixed}'`)).length,1);
   assert.equal((await as('authenticated',learner,`select status from public.class_applications where request_id='${fixed}'`))[0].status,'closed_unselected');
 });
 await check('anonymous cannot invoke selection RPC',()=>rejects('anon','',`select public.select_tuition_candidate('${b}')`,/permission denied/));
 await check('client cannot reopen a trial workflow',()=>rejects('authenticated',learner,`select public.reopen_tuition_recruitment('${request}')`,/permission denied/));
 await check('service records trial without closing reserves',async()=>{await as('service_role','',`update public.class_applications set status='trial_scheduled' where id='${a}'`);assert.equal((await db.query(`select status from public.tuition_requests where id='${request}'`)).rows[0].status,'in_trial');});
 await check('service reopens cancelled trial and preserves pending reserves',async()=>{
   await db.exec(`update public.profiles set is_tutor=true,active_role='tutor' where id='${applicant}'`);
   await rejects('authenticated',applicant,`insert into public.class_applications(request_id,tutor_id) values('${request}','${applicant}')`,/not accepting|row-level security/);
   await as('service_role','',`select public.reopen_tuition_recruitment('${request}')`);
   await as('authenticated',applicant,`insert into public.class_applications(request_id,tutor_id) values('${request}','${applicant}')`);
   // Keep a genuine pending reserve, then select it after reopening.
   await as('service_role','',`select public.reopen_tuition_recruitment('${request}')`);
   const r=await db.query(`select status from public.class_applications where request_id='${request}' and tutor_id='${applicant}'`);
   assert.equal(r.rows[0].status,'pending');
 });
 const c=(await db.query(`select id from public.class_applications where request_id='${request}' and tutor_id='${applicant}'`)).rows[0].id;
 await check('owner can select next reserve after reopening',async()=>{await as('authenticated',learner,`select public.select_tuition_candidate('${c}')`);assert.equal((await db.query(`select status from public.class_applications where id='${c}'`)).rows[0].status,'selected');});
 await check('trusted assignment closes remaining pending applications',async()=>{
   await db.exec(`insert into public.class_applications(request_id,tutor_id,note) values('${request}','${other}','Trusted test reserve')`);
   await as('service_role','',`update public.class_applications set status='assigned' where id='${c}'`);
   assert.equal((await db.query(`select status from public.tuition_requests where id='${request}'`)).rows[0].status,'assigned');
   assert.equal((await db.query(`select status from public.class_applications where request_id='${request}' and tutor_id='${other}'`)).rows[0].status,'closed_unselected');
   assert.equal((await db.query(`select count(*)::int n from public.tuition_request_events where event_type='class_assigned'`)).rows[0].n,1);
 });
 await check('applicant retains public request and schedule after assignment',async()=>{
   assert.equal((await as('authenticated',applicant,`select * from public.tuition_requests where id='${request}'`)).length,1);
   assert.equal((await as('authenticated',applicant,`select * from public.availability_slots where request_id='${request}'`)).length,1);
 });
 // No contact-release policy/RPC exists until X1/X2. Assignment alone must
 // never expose the full address or the unclassified legacy_payload.
 await check('assigned Tutor still cannot directly read private details',async()=>assert.equal((await as('authenticated',applicant,`select * from public.tuition_request_private_details where request_id='${request}'`)).length,0));
 await check('assigned class cannot use recruitment closure as financial cancellation',()=>rejects('authenticated',learner,`select public.close_tuition_request('${request}','Đóng lớp đã giao')`,/owning class workflow/));
 await check('selection event captures immutable tuition basis',async()=>{
   const r=await db.query(`select payload from public.tuition_request_events where event_type='candidate_selected' order by created_at limit 1`);
   assert.equal(r.rows[0].payload.monthly_tuition,320000);assert.equal(r.rows[0].payload.tuition_unit,'session');
 });
 const upgraded=new PGlite();
 try {
   await upgraded.exec(bootstrap);
   const migrations=fs.readdirSync(root+'/migrations').filter(f=>f.endsWith('.sql')).sort();
   for(const f of migrations.slice(0,2))await upgraded.exec(fs.readFileSync(root+'/migrations/'+f,'utf8'));
   await upgraded.exec(`begin;
    insert into auth.users(id,email) values('${learner}','legacy@example.test'),('${tutor}','legacy-tutor@example.test');
    insert into public.tuition_requests(id,user_id,title,subject,grade,budget,sessions_per_week,location)
      values('${request}','${learner}','Legacy request','Toán','Lớp 6',200000,2,'PRIVATE-LEGACY');
    insert into public.availability_slots(request_id,day_of_week,shift,start_time,end_time) values
      ('${request}','monday','evening','18:00','20:00'),('${request}','tuesday','evening','18:00','20:00');
    insert into public.availability_slots(tutor_id,day_of_week,shift,start_time,end_time)
      values('${tutor}','sunday','morning','09:00','10:00');commit;`);
   await upgraded.exec(fs.readFileSync(root+'/migrations/'+migrations[2],'utf8'));
   await check('forward upgrade moves legacy address into private table',async()=>assert.equal((await upgraded.query(`select full_address from public.tuition_request_private_details where request_id='${request}'`)).rows[0].full_address,'PRIVATE-LEGACY'));
   await check('forward upgrade preserves legacy Tutor slots in restricted archive',async()=>assert.equal((await upgraded.query('select count(*)::int n from public.legacy_tutor_availability_slots')).rows[0].n,1));
   await check('forward upgrade normalizes exact legacy grade',async()=>assert.equal((await upgraded.query(`select grade from public.tuition_requests where id='${request}'`)).rows[0].grade,'grade_6'));
   await check('unreviewed legacy rows stay off public board',async()=>{
     await upgraded.exec('set role anon');
     assert.equal((await upgraded.query('select * from public.tuition_requests')).rows.length,0);
     await upgraded.exec('reset role');
   });
   await check('republishing legacy in-person row without classification fails',async()=>{
     await assert.rejects(()=>upgraded.exec(`update public.tuition_requests set needs_spec_review=false where id='${request}'`),/requires public street/);
   });
   await check('reviewed legacy row validates then becomes public',async()=>{
     await upgraded.exec(`update public.tuition_requests set public_street='Đường mẫu',district='Quận 5',needs_spec_review=false where id='${request}'`);
     await upgraded.exec('set role anon');
     assert.equal((await upgraded.query('select * from public.tuition_requests')).rows.length,1);
     await upgraded.exec('reset role');
   });
 } finally {await upgraded.close();}
 console.log(`PASS ${passed} database assertions (PGlite). No live Supabase changed.`);
 } finally {await db.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
