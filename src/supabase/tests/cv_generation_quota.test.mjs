import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import fs from "node:fs";
const require=createRequire(import.meta.url);
const {PGlite}=require("@electric-sql/pglite");
test("Atomic CV reservations enforce three unique templates per account and deny unauthorized callers",async()=>{
 const db=new PGlite();
 try {
 await db.exec(`create role anon; create role authenticated;
 create schema auth; grant usage on schema auth to public;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create table public.profiles(id uuid primary key,is_tutor boolean,active_role text);
 create table public.tutor_profiles(id uuid primary key,account_id uuid,verification_status text);
 create table public.tutor_ai_cv_generations(id uuid primary key default gen_random_uuid(),account_id uuid,tutor_profile_id uuid,source_context text,raw_notes text,input_context jsonb,model_name text,prompt_version text,status text default 'pending');`);
 await db.exec(fs.readFileSync(new URL('../migrations/20261201090000_limit_tutor_cv_generations.sql',import.meta.url),'utf8'));
 const u='00000000-0000-4000-8000-000000000005',p='11111111-1111-4111-8111-111111111111';
 await db.query("insert into profiles values($1,true,'tutor')",[u]);
 await db.query("insert into tutor_profiles values($1,$2,'verified')",[p,u]);
 const query="select public.reserve_tutor_cv_generation($1,'test-model','test-prompt','test source notes','{}') as slot";
 await db.exec('set role anon');
 await assert.rejects(db.query(query,[p]),/permission denied/);
 await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[u]);
 await db.exec('set role authenticated');
 await assert.rejects(db.query(query,['22222222-2222-4222-8222-222222222222']),/Verified Tutor/);
 const slots=[];
 for(let i=0;i<3;i++)slots.push((await db.query(query,[p])).rows[0].slot);
 assert.equal(new Set(slots.map(s=>s.layout_id)).size,3);
 assert.deepEqual(slots.map(s=>s.remaining),[2,1,0]);
 await assert.rejects(db.query(query,[p]),/limit reached/);
 await db.exec('reset role');
 // Even marking a consumed attempt failed must not restore its token budget.
 await db.exec("update tutor_ai_cv_generations set status='failed'");
 await db.exec('set role authenticated');await assert.rejects(db.query(query,[p]),/limit reached/);
 await db.exec('reset role');
 const count=await db.query('select count(*)::int as n from tutor_ai_cv_generations');assert.equal(count.rows[0].n,3);
 await db.exec("update profiles set active_role='learner'");await db.exec('set role authenticated');await assert.rejects(db.query(query,[p]),/Verified Tutor/);
 }finally{await db.close();}
});
