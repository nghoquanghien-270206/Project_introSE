import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const { PGlite } = require("@electric-sql/pglite");

test("Atomic CV reservations enforce three successful generations and do not deduct failed attempts", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      grant usage on schema auth to public;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      create table public.profiles(id uuid primary key, is_tutor boolean, active_role text);
      create table public.tutor_profiles(id uuid primary key, account_id uuid, verification_status text);
      create table public.tutor_ai_cv_generations(
        id uuid primary key default gen_random_uuid(),
        account_id uuid,
        tutor_profile_id uuid,
        application_id uuid,
        revision_id uuid,
        source_context text,
        raw_notes text,
        input_context jsonb,
        generated_output jsonb,
        model_name text,
        prompt_version text,
        status text default 'pending',
        error_code text,
        error_message text,
        latency_ms integer,
        token_usage jsonb,
        applied_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      alter table public.tutor_ai_cv_generations enable row level security;
      grant select on public.profiles, public.tutor_profiles to authenticated;
      grant select on public.tutor_ai_cv_generations to authenticated;
      grant insert (account_id, tutor_profile_id, application_id, revision_id,
        source_context, raw_notes, input_context, model_name, prompt_version),
        update (generated_output, status, error_code, error_message,
        latency_ms, token_usage, applied_at, updated_at)
        on public.tutor_ai_cv_generations to authenticated;
      create policy tutor_ai_cv_owner_select on public.tutor_ai_cv_generations
        for select to authenticated using (account_id = auth.uid());
      create policy tutor_ai_cv_owner_insert on public.tutor_ai_cv_generations
        for insert to authenticated with check (account_id = auth.uid());
      create policy tutor_ai_cv_owner_update on public.tutor_ai_cv_generations
        for update to authenticated using (account_id = auth.uid()) with check (account_id = auth.uid());
    `);

    await db.exec(fs.readFileSync(new URL("../migrations/20261201090000_limit_tutor_cv_generations.sql", import.meta.url), "utf8"));
    await db.exec(fs.readFileSync(new URL("../migrations/20261204120000_count_only_succeeded_cv_generations.sql", import.meta.url), "utf8"));

    const u = "00000000-0000-4000-8000-000000000005";
    const p = "11111111-1111-4111-8111-111111111111";
    await db.query("insert into profiles values ($1, true, 'tutor')", [u]);
    await db.query("insert into tutor_profiles values ($1, $2, 'verified')", [p, u]);

    const query = "select public.reserve_tutor_cv_generation($1, 'test-model', 'test-prompt', 'test source notes', '{}') as slot";

    await db.exec("set role anon");
    await assert.rejects(db.query(query, [p]), /permission denied/);
    await db.exec("reset role");

    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u]);
    await db.exec("set role authenticated");
    await assert.rejects(db.query(query, ["22222222-2222-4222-8222-222222222222"]), /Verified Tutor/);

    // 1. Reserve attempt #1, simulate concurrent request blocked, then mark attempt #1 FAILED
    const failedSlot = (await db.query(query, [p])).rows[0].slot;
    assert.equal(failedSlot.used, 1);
    assert.equal(failedSlot.remaining, 2);
    await assert.rejects(db.query(query, [p]), /already in progress/);
    await assert.rejects(db.query("update tutor_ai_cv_generations set status='failed' where id=$1", [failedSlot.generation_id]), /permission denied/);
    await assert.rejects(db.query("insert into tutor_ai_cv_generations(account_id,raw_notes,source_context,model_name,prompt_version) values ($1,'test notes','profile_edit','m','p')", [u]), /permission denied/);

    await db.exec("reset role");
    await db.query("update tutor_ai_cv_generations set status = 'failed', error_code = '504' where id = $1", [failedSlot.generation_id]);

    // 2. Failed attempt must NOT consume quota or lock out layouts; user still gets 3 successful slots
    const succeededSlots = [];
    for (let i = 0; i < 3; i++) {
      await db.exec("set role authenticated");
      const slot = (await db.query(query, [p])).rows[0].slot;
      succeededSlots.push(slot);
      await db.exec("reset role");
      await db.query("update tutor_ai_cv_generations set status = 'succeeded', generated_output='{}'::jsonb where id = $1", [slot.generation_id]);
    }

    assert.equal(new Set(succeededSlots.map((s) => s.layout_id)).size, 3);
    assert.deepEqual(succeededSlots.map((s) => s.used), [1, 2, 3]);
    assert.deepEqual(succeededSlots.map((s) => s.remaining), [2, 1, 0]);
    // Existing applied rows still consume quota (fixture bypasses immutable audit trigger).
    await db.exec("alter table tutor_ai_cv_generations disable trigger guard_tutor_cv_generation_transition");
    await db.query("update tutor_ai_cv_generations set status='applied' where id=$1", [succeededSlots[0].generation_id]);
    await db.exec("alter table tutor_ai_cv_generations enable trigger guard_tutor_cv_generation_transition");
    await db.exec("set role authenticated");
    await assert.rejects(db.query("update tutor_ai_cv_generations set status='failed' where id=$1", [succeededSlots[0].generation_id]), /permission denied/);
    await db.exec("reset role");
    await assert.rejects(db.query("update tutor_ai_cv_generations set status='failed' where id=$1", [succeededSlots[0].generation_id]), /immutable/);

    // 3. 4th attempt after 3 succeeded generations is rejected
    await db.exec("set role authenticated");
    await assert.rejects(db.query(query, [p]), /limit reached/);

    // 4. Stale pending rows (>150s) are auto-marked failed without consuming quota on a fresh account
    await db.exec("reset role");
    const u2 = "00000000-0000-4000-8000-000000000006";
    const p2 = "11111111-1111-4111-8111-111111111112";
    await db.query("insert into profiles values ($1, true, 'tutor')", [u2]);
    await db.query("insert into tutor_profiles values ($1, $2, 'verified')", [p2, u2]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u2]);
    await db.exec("set role authenticated");
    const staleSlot = (await db.query(query, [p2])).rows[0].slot;
    await db.exec("reset role");
    // Backdate fixture as the database owner; ordinary updates cannot alter created_at.
    await db.exec("alter table tutor_ai_cv_generations disable trigger guard_tutor_cv_generation_transition");
    await db.query("update tutor_ai_cv_generations set created_at = now() - interval '151 seconds' where id = $1", [staleSlot.generation_id]);
    await db.exec("alter table tutor_ai_cv_generations enable trigger guard_tutor_cv_generation_transition");
    await db.exec("set role authenticated");
    const retried = (await db.query(query, [p2])).rows[0].slot;
    assert.equal(retried.used, 1);
    assert.equal(retried.remaining, 2);
    await db.exec("reset role");
    const stale = (await db.query("select status,error_code from tutor_ai_cv_generations where id=$1", [staleSlot.generation_id])).rows[0];
    assert.equal(stale.status, 'failed');
    assert.equal(stale.error_code, '504');
    await db.query("update tutor_ai_cv_generations set status='failed' where id=$1", [retried.generation_id]);
    await db.exec("set role authenticated");
    const arraySlot = (await db.query("select public.reserve_tutor_cv_generation($1,'m','p','test source notes','[]'::jsonb) as slot", [p2])).rows[0].slot;
    await db.exec("reset role");
    const context = (await db.query("select input_context from tutor_ai_cv_generations where id=$1", [arraySlot.generation_id])).rows[0].input_context;
    assert.equal(context.quota_policy, 'three-templates-v1');
    assert.equal(typeof context.layout_id, 'string');
    await db.query("update tutor_ai_cv_generations set status='failed' where id=$1", [arraySlot.generation_id]);
    await db.query("update tutor_profiles set verification_status='suspended' where id=$1", [p2]);
    await db.exec("set role authenticated");
    await assert.rejects(db.query(query, [p2]), /Verified Tutor/);
    await db.exec("reset role");
    await db.query("update tutor_profiles set verification_status='verified' where id=$1", [p2]);

    await db.exec("reset role");
    await db.query("update profiles set active_role = 'learner' where id = $1", [u2]);
    await db.exec("set role authenticated");
    await assert.rejects(db.query(query, [p2]), /Verified Tutor/);
  } finally {
    await db.close();
  }
});

test("All 14 migrations replay with CV browser writes revoked", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create role service_role nologin bypassrls;
      grant usage on schema public to anon, authenticated, service_role;
      create schema auth;
      grant usage on schema auth to anon, authenticated, service_role;
      create table auth.users (
        id uuid primary key default gen_random_uuid(), email text,
        email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}'::jsonb
      );
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant execute on function auth.uid() to anon, authenticated, service_role;
      create schema storage;
      grant usage on schema storage to anon, authenticated, service_role;
      create table storage.buckets (
        id text primary key, name text not null, public boolean not null default false,
        file_size_limit bigint, allowed_mime_types text[]
      );
      create table storage.objects (
        id uuid primary key default gen_random_uuid(),
        bucket_id text references storage.buckets(id), name text not null, metadata jsonb
      );
      alter table storage.objects enable row level security;
      grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
      grant select on storage.buckets to anon, authenticated, service_role;
    `);
    const dir = new URL("../migrations/", import.meta.url);
    const files = fs.readdirSync(dir).filter(name => name.endsWith(".sql")).sort();
    assert.ok(files.length >= 14);
    assert.ok(files.includes("20261204120000_count_only_succeeded_cv_generations.sql"));
    for (const file of files) await db.exec(fs.readFileSync(new URL(file, dir), "utf8"));
    const privileges = (await db.query(`
      select has_table_privilege('authenticated','public.tutor_ai_cv_generations','SELECT') as can_read,
        has_table_privilege('authenticated','public.tutor_ai_cv_generations','INSERT') as can_insert,
        has_table_privilege('authenticated','public.tutor_ai_cv_generations','UPDATE') as can_update,
        has_column_privilege('authenticated','public.tutor_ai_cv_generations','status','UPDATE') as can_update_status,
        has_table_privilege('service_role','public.tutor_ai_cv_generations','UPDATE') as server_can_update
    `)).rows[0];
    assert.deepEqual(privileges, {
      can_read: true, can_insert: false, can_update: false,
      can_update_status: false, server_can_update: true,
    });
  } finally { await db.close(); }
});
