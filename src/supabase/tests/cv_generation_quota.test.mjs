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
        source_context text,
        raw_notes text,
        input_context jsonb,
        model_name text,
        prompt_version text,
        status text default 'pending',
        error_code text,
        error_message text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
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

    await db.exec("reset role");
    await db.query("update tutor_ai_cv_generations set status = 'failed', error_code = '504' where id = $1", [failedSlot.generation_id]);

    // 2. Failed attempt must NOT consume quota or lock out layouts; user still gets 3 successful slots
    const succeededSlots = [];
    for (let i = 0; i < 3; i++) {
      await db.exec("set role authenticated");
      const slot = (await db.query(query, [p])).rows[0].slot;
      succeededSlots.push(slot);
      await db.exec("reset role");
      await db.query("update tutor_ai_cv_generations set status = 'succeeded' where id = $1", [slot.generation_id]);
    }

    assert.equal(new Set(succeededSlots.map((s) => s.layout_id)).size, 3);
    assert.deepEqual(succeededSlots.map((s) => s.used), [1, 2, 3]);
    assert.deepEqual(succeededSlots.map((s) => s.remaining), [2, 1, 0]);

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
    await db.query("update tutor_ai_cv_generations set created_at = now() - interval '151 seconds' where id = $1", [staleSlot.generation_id]);
    await db.exec("set role authenticated");
    const retried = (await db.query(query, [p2])).rows[0].slot;
    assert.equal(retried.used, 1);
    assert.equal(retried.remaining, 2);

    await db.exec("reset role");
    await db.query("update profiles set active_role = 'learner' where id = $1", [u2]);
    await db.exec("set role authenticated");
    await assert.rejects(db.query(query, [p2]), /Verified Tutor/);
  } finally {
    await db.close();
  }
});
