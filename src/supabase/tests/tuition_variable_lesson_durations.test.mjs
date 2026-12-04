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

const MIGRATION_14 = "20261204120000_support_variable_lesson_durations.sql";
const PRE_M14_MIGRATIONS = ALL_MIGRATIONS.filter((f) => f < MIGRATION_14);

const LEARNER = "00000000-0000-4000-8000-000000000201";
const TUTOR_1 = "00000000-0000-4000-8000-000000000202";
const TUTOR_2 = "00000000-0000-4000-8000-000000000203";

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
  await db.query(
    `insert into public.tutor_payout_accounts
      (account_id, bank_code, bank_name, account_number_last4, account_number_ref, account_holder_name, verification_status, is_default)
     values ($1, '970436', 'VCB', '1234', 'ref-1234', 'TUTOR ONE', 'verified', true)`,
    [TUTOR_1],
  );
  return db;
}

test("Migration 14: rollback on injected failure restores pre-upgrade schema and legacy hourly rows cleanly", async (t) => {
  const db = await bootstrapDatabase(PRE_M14_MIGRATIONS);
  t.after(() => db.close());

  // Seed legacy hourly row BEFORE migration 14
  await db.exec("begin");
  const { rows: [legacy] } = await db.query(
    `insert into public.tuition_requests
      (user_id, publication_key, title, subject, grade, budget, price_unit, schedule_type, sessions_per_week, session_minutes, learning_mode)
     values ($1, gen_random_uuid(), 'Legacy Hourly Class', 'Toán', 'grade_9', 200000, 'hour', 'fixed', 2, 90, 'online')
     returning id`,
    [LEARNER],
  );
  await db.query(
    `insert into public.availability_slots (request_id, day_of_week, start_time, end_time) values
      ($1, 'monday', '18:00', '19:30'),
      ($1, 'thursday', '18:00', '19:30')`,
    [legacy.id],
  );
  await db.exec("commit");

  const m14Sql = fs.readFileSync(path.join(migrationsDir, MIGRATION_14), "utf8");

  // Run Migration 14 inside a transaction with an injected failure -> rollback
  await db.exec("begin");
  await assert.rejects(async () => {
    await db.exec(m14Sql);
    await db.exec("do $$ begin raise exception 'Injected migration failure'; end $$;");
  }, /Injected migration failure/);
  await db.exec("rollback");

  // Verify pre-upgrade state is completely intact
  const { rows: cols } = await db.query(
    `select column_name from information_schema.columns
     where table_schema = 'public' and table_name = 'tuition_requests' and column_name = 'lesson_durations_minutes'`,
  );
  assert.equal(cols.length, 0);

  // Now apply Migration 14 cleanly
  await db.exec(m14Sql);

  // Legacy hourly row untouched (no silent backfill) & hourly estimate intact
  const { rows: [afterLegacy] } = await db.query(
    `select price_unit, session_minutes, lesson_durations_minutes, public.tuition_monthly_estimate(id) as est
     from public.tuition_requests where id = $1`,
    [legacy.id],
  );
  assert.equal(afterLegacy.price_unit, "hour");
  assert.equal(afterLegacy.session_minutes, 90);
  assert.equal(afterLegacy.lesson_durations_minutes, null);
  assert.equal(Number(afterLegacy.est), 2400000);
});

test("Migration 14: variable fixed/flexible normalization, exact packing, snapshots, stale-term rejection, reporting & grants", async (t) => {
  const db = await bootstrapDatabase(ALL_MIGRATIONS);
  t.after(() => db.close());

  // 1. Fixed variable 60 + 90 accepted with truthful null session_minutes & count-based 4-week estimate
  const fixedVarId = await asRole(db, "authenticated", LEARNER, async () => {
    const { rows: [r] } = await db.query(
      `select public.publish_tuition_request(
        gen_random_uuid(),
        $1::jsonb,
        $2::jsonb,
        ''
      ) as id`,
      [
        JSON.stringify({
          title: "Toán 9 biến thiên cố định",
          subject: "Toán",
          grade: "grade_9",
          budget: 200000,
          price_unit: "session",
          schedule_type: "fixed",
          sessions_per_week: 2,
          learning_mode: "online",
        }),
        JSON.stringify([
          { day_of_week: "thursday", start_time: "18:00", end_time: "19:30" },
          { day_of_week: "monday", start_time: "18:00", end_time: "19:00" },
        ]),
      ],
    );
    return r.id;
  });

  const { rows: [fixedRow] } = await db.query(
    `select session_minutes, lesson_durations_minutes, public.tuition_monthly_estimate(id) as est,
            public.tuition_lesson_terms(id) as terms
     from public.tuition_requests where id = $1`,
    [fixedVarId],
  );
  assert.equal(fixedRow.session_minutes, null);
  assert.equal(fixedRow.lesson_durations_minutes, null);
  assert.equal(Number(fixedRow.est), 1600000);
  assert.deepEqual(fixedRow.terms.lesson_durations_minutes, [60, 90]);

  // 2. Fixed variable with conflicting non-null scalar rejected
  await assert.rejects(
    () =>
      asRole(db, "authenticated", LEARNER, () =>
        db.query(
          `select public.publish_tuition_request(gen_random_uuid(), $1::jsonb, $2::jsonb, '')`,
          [
            JSON.stringify({
              title: "Toán 9 lệch scalar",
              subject: "Toán",
              grade: "grade_9",
              budget: 200000,
              price_unit: "session",
              schedule_type: "fixed",
              sessions_per_week: 2,
              session_minutes: 90,
              learning_mode: "online",
            }),
            JSON.stringify([
              { day_of_week: "monday", start_time: "18:00", end_time: "19:00" },
              { day_of_week: "thursday", start_time: "18:00", end_time: "19:30" },
            ]),
          ],
        ),
      ),
    /Fixed schedule lesson duration must match session_minutes/,
  );

  // 3. Exact flexible packing: 90+90 into separated 120+60 REJECTED
  await assert.rejects(
    () =>
      asRole(db, "authenticated", LEARNER, () =>
        db.query(
          `select public.publish_tuition_request(gen_random_uuid(), $1::jsonb, $2::jsonb, '')`,
          [
            JSON.stringify({
              title: "Lý 10 linh hoạt không đủ chỗ",
              subject: "Vật lý",
              grade: "grade_10",
              budget: 200000,
              price_unit: "session",
              schedule_type: "flexible",
              sessions_per_week: 2,
              lesson_durations_minutes: [90, 90],
              learning_mode: "online",
            }),
            JSON.stringify([
              { day_of_week: "monday", start_time: "18:00", end_time: "20:00" },
              { day_of_week: "wednesday", start_time: "18:00", end_time: "19:00" },
            ]),
          ],
        ),
      ),
    /Flexible windows cannot fit intended lessons/,
  );

  // 4. Exact flexible packing: 90,75,45,30,30,30 into 150+150 SUCCEEDS
  const flexExactId = await asRole(db, "authenticated", LEARNER, async () => {
    const { rows: [r] } = await db.query(
      `select public.publish_tuition_request(gen_random_uuid(), $1::jsonb, $2::jsonb, '') as id`,
      [
        JSON.stringify({
          title: "Lý 10 linh hoạt xếp khít",
          subject: "Vật lý",
          grade: "grade_10",
          budget: 200000,
          price_unit: "session",
          schedule_type: "flexible",
          sessions_per_week: 6,
          lesson_durations_minutes: [90, 75, 45, 30, 30, 30],
          learning_mode: "online",
        }),
        JSON.stringify([
          { day_of_week: "tuesday", start_time: "18:00", end_time: "20:30" },
          { day_of_week: "thursday", start_time: "18:00", end_time: "20:30" },
        ]),
      ],
    );
    return r.id;
  });
  const { rows: [flexRow] } = await db.query(
    `select session_minutes, lesson_durations_minutes from public.tuition_requests where id = $1`,
    [flexExactId],
  );
  assert.equal(flexRow.session_minutes, null);
  assert.deepEqual(flexRow.lesson_durations_minutes, [90, 75, 45, 30, 30, 30]);

  // 5. Apply (2 tutors), select TUTOR_1 (TUTOR_2 stays pending), ensure engagement -> truthful null scalar & version-1 terms
  const app1Id = await asRole(db, "authenticated", TUTOR_1, async () => {
    const { rows: [a] } = await db.query(
      `insert into public.class_applications (request_id, tutor_id, note, proposed_rate, proposed_rate_unit)
       values ($1, $2, 'Nhận dạy', 200000, 'session') returning id`,
      [fixedVarId, TUTOR_1],
    );
    return a.id;
  });
  await asRole(db, "authenticated", TUTOR_2, () =>
    db.query(
      `insert into public.class_applications (request_id, tutor_id, note, proposed_rate, proposed_rate_unit)
       values ($1, $2, 'Dự phòng', 200000, 'session')`,
      [fixedVarId, TUTOR_2],
    ),
  );
  await asRole(db, "authenticated", LEARNER, () =>
    db.query("select public.select_tuition_candidate($1)", [app1Id]),
  );

  const engId = await asRole(db, "authenticated", TUTOR_1, async () => {
    const { rows: [e] } = await db.query(
      "select public.ensure_engagement_for_application($1) as id",
      [app1Id],
    );
    return e.id;
  });

  const { rows: [ce] } = await db.query(
    "select session_duration_minutes, lesson_terms, monthly_tuition_vnd from public.class_engagements where id = $1",
    [engId],
  );
  assert.equal(ce.session_duration_minutes, null);
  assert.deepEqual(ce.lesson_terms.lesson_durations_minutes, [60, 90]);
  assert.equal(Number(ce.monthly_tuition_vnd), 1600000);

  // 6. Old 5-arg commit rejects variable per-session terms without expected_lesson_terms
  await assert.rejects(
    () =>
      asRole(db, "authenticated", TUTOR_1, () =>
        db.query(
          "select public.commit_engagement_plan($1, gen_random_uuid(), 'postpaid', 1600000, 560000)",
          [engId],
        ),
      ),
    /18-A12/,
  );

  // 7. 6-arg commit rejects stale duration-only terms even when fee/monthly are unchanged
  const staleTerms = { ...ce.lesson_terms, lesson_durations_minutes: [60, 120] };
  await assert.rejects(
    () =>
      asRole(db, "authenticated", TUTOR_1, () =>
        db.query(
          "select public.commit_engagement_plan_with_terms($1, gen_random_uuid(), 'postpaid', 1600000, 560000, $2::jsonb)",
          [engId, JSON.stringify(staleTerms)],
        ),
      ),
    /18-A12/,
  );

  // 8. 6-arg commit succeeds with matching terms & writes plan_snapshot.lesson_terms atomically
  const opId = "00000000-0000-4000-8000-000000000999";
  const commitOut = await asRole(db, "authenticated", TUTOR_1, async () => {
    const { rows: [r] } = await db.query(
      "select public.commit_engagement_plan_with_terms($1, $2, 'postpaid', 1600000, 560000, $3::jsonb) as res",
      [engId, opId, JSON.stringify(ce.lesson_terms)],
    );
    return r.res;
  });
  assert.equal(commitOut.status, "awaiting_payment");
  assert.equal(commitOut.deduplicated, false);

  const { rows: [ob] } = await db.query(
    "select plan_snapshot from public.payment_obligations where id = $1",
    [commitOut.obligation_id],
  );
  assert.deepEqual(ob.plan_snapshot.lesson_terms.lesson_durations_minutes, [60, 90]);
  assert.equal(ob.plan_snapshot.session_duration_minutes, null);

  // Idempotent replay with same operation_id returns deduplicated=true
  const replayOut = await asRole(db, "authenticated", TUTOR_1, async () => {
    const { rows: [r] } = await db.query(
      "select public.commit_engagement_plan_with_terms($1, $2, 'postpaid', 1600000, 560000, $3::jsonb) as res",
      [engId, opId, JSON.stringify(ce.lesson_terms)],
    );
    return r.res;
  });
  assert.equal(replayOut.deduplicated, true);

  // 9. Direct schedule_reports guard for variable postpaid: release contact, reject missing index, accept valid index
  await db.query(
    "update public.class_engagements set status = 'trial_pending', contact_released_at = now() where id = $1",
    [engId],
  );
  await assert.rejects(
    () =>
      asRole(db, "authenticated", TUTOR_1, () =>
        db.query(
          `insert into public.schedule_reports
            (engagement_id, reported_by, report_kind, first_trial_start_at, first_trial_end_at, due_at)
           values ($1, $2, 'first_trial', '2026-12-07T18:00:00+07:00', '2026-12-07T19:30:00+07:00', now() + interval '24 hours')`,
          [engId, TUTOR_1],
        ),
      ),
    /Variable postpaid report requires valid first_trial_lesson_index/,
  );

  await asRole(db, "authenticated", TUTOR_1, () =>
    db.query(
      `insert into public.schedule_reports
        (engagement_id, reported_by, report_kind, first_trial_lesson_index, first_trial_start_at, first_trial_end_at, due_at)
       values ($1, $2, 'first_trial', 1, '2026-12-07T18:00:00+07:00', '2026-12-07T19:30:00+07:00', now() + interval '24 hours')`,
      [engId, TUTOR_1],
    ),
  );

  // tutor_schedule_overview preserves null scalar & exposes lesson_terms
  const overview = await asRole(db, "authenticated", TUTOR_1, async () => {
    const { rows } = await db.query(
      "select session_minutes, lesson_terms from public.tutor_schedule_overview where engagement_id = $1",
      [engId],
    );
    return rows;
  });
  assert.equal(overview.length, 1);
  assert.equal(overview[0].session_minutes, null);
  assert.deepEqual(overview[0].lesson_terms.lesson_durations_minutes, [60, 90]);

  // 10. Internal helpers remain revoked from authenticated role
  await assert.rejects(
    () => asRole(db, "authenticated", TUTOR_1, () => db.query("select public.tuition_lesson_terms($1)", [fixedVarId])),
    /permission denied/i,
  );
  await assert.rejects(
    () =>
      asRole(db, "authenticated", TUTOR_1, () =>
        db.query("select public.tuition_windows_fit_lessons(array[60], '[]'::jsonb)"),
      ),
    /permission denied/i,
  );
});
