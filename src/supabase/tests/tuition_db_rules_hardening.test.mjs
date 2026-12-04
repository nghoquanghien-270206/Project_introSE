import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "../migrations");
const require = createRequire(import.meta.url);
const { PGlite } = require("@electric-sql/pglite");

const ALL_MIGRATIONS = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const MIGRATION_13 = "20261202150000_harden_tuition_schedule_and_unit_rules.sql";
const PRE_M13_MIGRATIONS = ALL_MIGRATIONS.filter((f) => f < MIGRATION_13);

const LEARNER = "00000000-0000-4000-8000-000000000101";
const TUTOR_1 = "00000000-0000-4000-8000-000000000102";
const TUTOR_2 = "00000000-0000-4000-8000-000000000103";

async function asRole(db, role, userId, fn) {
  await db.exec("begin");
  try {
    if (userId) {
      await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    } else {
      await db.query("select set_config('request.jwt.claim.sub', '', true)");
    }
    await db.exec(`set local role ${role}`);
    const out = await fn();
    await db.exec("commit");
    return out;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

async function bootstrapDatabase(migrationFiles) {
  const db = new PGlite();
  await db.exec(`
    do $$ begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
    end $$;
    grant usage on schema public to anon, authenticated, service_role;

    create schema if not exists auth;
    grant usage on schema auth to anon, authenticated, service_role;
    create table auth.users (
      id uuid primary key default gen_random_uuid(),
      email text,
      email_confirmed_at timestamptz,
      raw_user_meta_data jsonb default '{}'::jsonb
    );
    create or replace function auth.uid() returns uuid
    language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant execute on function auth.uid() to anon, authenticated, service_role;

    create schema if not exists storage;
    grant usage on schema storage to anon, authenticated, service_role;
    create table storage.buckets (
      id text primary key,
      name text not null,
      public boolean not null default false,
      file_size_limit bigint,
      allowed_mime_types text[]
    );
    create table storage.objects (
      id uuid primary key default gen_random_uuid(),
      bucket_id text references storage.buckets(id),
      name text not null
    );
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
    grant select on storage.buckets to anon, authenticated, service_role;
  `);

  for (const file of migrationFiles) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  await db.query(
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
      ($1, 'learner@test.local', now(), '{"full_name":"Learner One"}'),
      ($2, 'tutor1@test.local', now(), '{"full_name":"Tutor One"}'),
      ($3, 'tutor2@test.local', now(), '{"full_name":"Tutor Two"}')`,
    [LEARNER, TUTOR_1, TUTOR_2],
  );
  await db.query("update public.profiles set is_tutor = true, active_role = 'tutor' where id in ($1, $2)", [
    TUTOR_1,
    TUTOR_2,
  ]);
  return db;
}

test("Migration 13: Tuition DB rules hardening (fixed equal duration, session defaults/fallback, unit match, legacy hour preserved)", async (t) => {
  // 1. Apply migrations BEFORE Migration 13 and seed legacy 'hour' request + application
  const db = await bootstrapDatabase(PRE_M13_MIGRATIONS);
  t.after(() => db.close());

  let legacyReqId;
  await db.exec("begin");
  const legacyReq = await db.query(
    `insert into public.tuition_requests (
      user_id, title, subject, grade, budget, price_unit, learning_mode, schedule_type, sessions_per_week
    ) values ($1, 'Legacy Hour Class', 'Toan', 'grade_9', 200000, 'hour', 'online', 'fixed', 2) returning id`,
    [LEARNER],
  );
  legacyReqId = legacyReq.rows[0].id;
  await db.query(
    `insert into public.availability_slots (request_id, day_of_week, start_time, end_time) values
      ($1, 'tuesday', '18:00', '19:30'),
      ($1, 'thursday', '18:00', '19:30')`,
    [legacyReqId],
  );
  await db.exec("commit");

  const legacyApp = await asRole(db, "authenticated", TUTOR_1, () =>
    db.query(
      `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit)
       values ($1, $2, 200000, 'hour') returning id, proposed_rate_unit`,
      [legacyReqId, TUTOR_1],
    ),
  );
  assert.equal(legacyApp.rows[0].proposed_rate_unit, "hour");

  // 2. Apply Migration 13 on top of existing legacy 'hour' data
  await db.exec(fs.readFileSync(path.join(migrationsDir, MIGRATION_13), "utf8"));

  await t.test("Legacy 'hour' request & application remain intact; matching 'hour' allowed, mismatched 'session' blocked", async () => {
    const reqCheck = await db.query("select price_unit from public.tuition_requests where id = $1", [legacyReqId]);
    assert.equal(reqCheck.rows[0].price_unit, "hour");

    // Tutor 2 omitting proposed_rate_unit defaults to 'session' -> MUST be rejected on legacy 'hour' request!
    await assert.rejects(
      asRole(db, "authenticated", TUTOR_2, () =>
        db.query(
          `insert into public.class_applications (request_id, tutor_id, proposed_rate)
           values ($1, $2, 210000)`,
          [legacyReqId, TUTOR_2],
        ),
      ),
      /must match request price_unit/i,
    );

    // Tutor 2 explicitly passing 'hour' on legacy 'hour' request -> ALLOWED
    const okLegacy = await asRole(db, "authenticated", TUTOR_2, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit)
         values ($1, $2, 210000, 'hour') returning proposed_rate_unit`,
        [legacyReqId, TUTOR_2],
      ),
    );
    assert.equal(okLegacy.rows[0].proposed_rate_unit, "hour");
  });

  await t.test("Direct INSERT omitting price_unit defaults to 'session'", async () => {
    await db.exec("begin");
    const r = await db.query(
      `insert into public.tuition_requests (
        user_id, title, subject, grade, budget, learning_mode, schedule_type, sessions_per_week
      ) values ($1, 'Direct Insert Default Session', 'Toan', 'grade_10', 250000, 'online', 'fixed', 1)
      returning id, price_unit, session_minutes`,
      [LEARNER],
    );
    await db.query(
      `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
       values ($1, 'monday', '18:00', '19:30')`,
      [r.rows[0].id],
    );
    await db.exec("commit");
    assert.equal(r.rows[0].price_unit, "session");
    // Evidence limit for T009: equal slot durations do not require a non-null
    // fixed session_minutes. Record the remaining constraint gap; do not claim
    // this success proves the full duration requirement or shared live state.
    assert.equal(r.rows[0].session_minutes, null);
  });

  await t.test("publish_tuition_request RPC omitting price_unit (and blank string) falls back to 'session'", async () => {
    const pub1 = await asRole(db, "authenticated", LEARNER, () =>
      db.query(
        `select public.publish_tuition_request(
          '11111111-1111-4111-8111-111111111111'::uuid,
          $1::jsonb,
          $2::jsonb,
          ''
        ) as id`,
        [
          JSON.stringify({
            title: "RPC Missing Unit Request",
            subject: "Toan",
            grade: "grade_9",
            budget: 250000,
            schedule_type: "fixed",
            sessions_per_week: 2,
            learning_mode: "online",
          }),
          JSON.stringify([
            { day_of_week: "monday", start_time: "18:00", end_time: "19:30" },
            { day_of_week: "wednesday", start_time: "18:00", end_time: "19:30" },
          ]),
        ],
      ),
    );
    const check1 = await db.query("select price_unit, session_minutes from public.tuition_requests where id = $1", [pub1.rows[0].id]);
    assert.equal(check1.rows[0].price_unit, "session");
    // The authenticated direct RPC also accepts omitted fixed session_minutes.
    assert.equal(check1.rows[0].session_minutes, null);

    const pub2 = await asRole(db, "authenticated", LEARNER, () =>
      db.query(
        `select public.publish_tuition_request(
          '22222222-2222-4222-8222-222222222222'::uuid,
          $1::jsonb,
          $2::jsonb,
          ''
        ) as id`,
        [
          JSON.stringify({
            title: "RPC Blank Unit Request",
            subject: "Ly",
            grade: "grade_10",
            budget: 300000,
            price_unit: "   ",
            schedule_type: "fixed",
            sessions_per_week: 1,
            learning_mode: "online",
          }),
          JSON.stringify([{ day_of_week: "friday", start_time: "19:00", end_time: "20:30" }]),
        ],
      ),
    );
    const check2 = await db.query("select price_unit from public.tuition_requests where id = $1", [pub2.rows[0].id]);
    assert.equal(check2.rows[0].price_unit, "session");
  });

  await t.test("Fixed schedule rejects unequal lesson durations (90m vs 120m) and accepts equal durations", async () => {
    await assert.rejects(
      asRole(db, "authenticated", LEARNER, () =>
        db.query(
          `select public.publish_tuition_request(
            '33333333-3333-4333-8333-333333333333'::uuid,
            $1::jsonb,
            $2::jsonb,
            ''
          )`,
          [
            JSON.stringify({
              title: "Fixed Unequal Durations",
              subject: "Hoa",
              grade: "grade_11",
              budget: 250000,
              price_unit: "session",
              schedule_type: "fixed",
              sessions_per_week: 2,
              learning_mode: "online",
            }),
            JSON.stringify([
              { day_of_week: "tuesday", start_time: "18:00", end_time: "19:30" },
              { day_of_week: "saturday", start_time: "09:00", end_time: "11:00" },
            ]),
          ],
        ),
      ),
      /equal duration/i,
    );
  });

  await t.test("class_applications blocks mismatched proposed_rate_unit on INSERT & UPDATE", async () => {
    const pub = await asRole(db, "authenticated", LEARNER, () =>
      db.query(
        `select public.publish_tuition_request(
          '44444444-4444-4444-8444-444444444444'::uuid,
          $1::jsonb,
          $2::jsonb,
          ''
        ) as id`,
        [
          JSON.stringify({
            title: "Session Request For App Test",
            subject: "Anh",
            grade: "grade_12",
            budget: 280000,
            price_unit: "session",
            schedule_type: "fixed",
            sessions_per_week: 1,
            learning_mode: "online",
          }),
          JSON.stringify([{ day_of_week: "sunday", start_time: "14:00", end_time: "15:30" }]),
        ],
      ),
    );
    const sessionReqId = pub.rows[0].id;

    // Mismatched 'hour' on 'session' request -> REJECTED
    await assert.rejects(
      asRole(db, "authenticated", TUTOR_1, () =>
        db.query(
          `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit)
           values ($1, $2, 280000, 'hour')`,
          [sessionReqId, TUTOR_1],
        ),
      ),
      /must match request price_unit/i,
    );

    // Omitted proposed_rate_unit defaults to 'session' -> PASSES
    const okApp = await asRole(db, "authenticated", TUTOR_1, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate)
         values ($1, $2, 280000) returning id, proposed_rate_unit`,
        [sessionReqId, TUTOR_1],
      ),
    );
    assert.equal(okApp.rows[0].proposed_rate_unit, "session");

    // UPDATE trying to switch to 'hour' -> REJECTED
    await assert.rejects(
      asRole(db, "authenticated", TUTOR_1, () =>
        db.query(
          `update public.class_applications set proposed_rate_unit = 'hour' where id = $1`,
          [okApp.rows[0].id],
        ),
      ),
      /must match request price_unit/i,
    );

    // P2 regression: Learner cannot change tuition_requests.price_unit once an application exists with another unit
    await assert.rejects(
      asRole(db, "authenticated", LEARNER, () =>
        db.query(
          `update public.tuition_requests set price_unit = 'hour' where id = $1`,
          [sessionReqId],
        ),
      ),
      /Cannot change tuition request price_unit/i,
    );
  });

  await t.test("P1 regression: controlled reopen transitions (assigned -> closed_unselected, closed_unselected -> pending) preserved", async () => {
    const pub = await asRole(db, "authenticated", LEARNER, () =>
      db.query(
        `select public.publish_tuition_request(
          '55555555-5555-4555-8555-555555555555'::uuid,
          $1::jsonb,
          $2::jsonb,
          ''
        ) as id`,
        [
          JSON.stringify({
            title: "Reopen Flow Regression Request",
            subject: "Toan",
            grade: "grade_9",
            budget: 250000,
            price_unit: "session",
            schedule_type: "fixed",
            sessions_per_week: 1,
            learning_mode: "online",
          }),
          JSON.stringify([{ day_of_week: "monday", start_time: "18:00", end_time: "19:30" }]),
        ],
      ),
    );
    const reqId = pub.rows[0].id;

    const app1 = await asRole(db, "authenticated", TUTOR_1, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit)
         values ($1, $2, 250000, 'session') returning id`,
        [reqId, TUTOR_1],
      ),
    );
    const app2 = await asRole(db, "authenticated", TUTOR_2, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit)
         values ($1, $2, 250000, 'session') returning id`,
        [reqId, TUTOR_2],
      ),
    );

    // Move app1 pending -> selected -> assigned (which marks app2 closed_unselected)
    await db.query("update public.class_applications set status = 'selected', selected_at = now() where id = $1", [app1.rows[0].id]);
    await db.query("update public.class_applications set status = 'assigned' where id = $1", [app1.rows[0].id]);

    // Without app.tb_allow_assignment_reopen = '1', assigned -> closed_unselected MUST fail
    await assert.rejects(
      db.query("update public.class_applications set status = 'closed_unselected' where id = $1", [app1.rows[0].id]),
      /Invalid application transition/i,
    );

    // With app.tb_allow_assignment_reopen = '1', both controlled transitions MUST succeed
    await db.exec("begin");
    await db.query("select set_config('app.tb_allow_assignment_reopen', '1', true)");
    await db.query("update public.class_applications set status = 'closed_unselected' where id = $1", [app1.rows[0].id]);
    await db.query("update public.class_applications set status = 'pending' where id = $1", [app2.rows[0].id]);
    await db.exec("commit");

    const statuses = await db.query(
      "select id, status from public.class_applications where id in ($1, $2) order by tutor_id",
      [app1.rows[0].id, app2.rows[0].id],
    );
    assert.equal(statuses.rows[0].status, "closed_unselected");
    assert.equal(statuses.rows[1].status, "pending");
  });
});
