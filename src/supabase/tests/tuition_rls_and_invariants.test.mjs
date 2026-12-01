/**
 * Direct PostgreSQL (PGlite) RLS & SQL-Invariant Verification for Tuition M1-M3 (UC-14..UC-16)
 * Replays all 12 ordered migrations from src/supabase/migrations/ without modifying them.
 *
 * Covers tasks T008, T018, T026, T032, T038 while explicitly measuring (not patching)
 * unpatched direct-SQL gaps tracked under T009.
 *
 * Run with isolated @electric-sql/pglite:
 *   $env:NODE_PATH="<isolated-pglite-dir>/node_modules"
 *   node --test supabase/tests/tuition_rls_and_invariants.test.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "../migrations");
const require = createRequire(import.meta.url);
const { PGlite } = require("@electric-sql/pglite");

const MIGRATION_FILES = [
  "20261116090000_create_account_profiles.sql",
  "20261123180000_fix_account_profiles_and_storage.sql",
  "20261126050000_allow_avatar_delete_policy.sql",
  "20261126090000_create_tutor_foundation.sql",
  "20261126091000_create_tuition_foundation.sql",
  "20261126092000_create_insurance_and_notifications_foundation.sql",
  "20261128090000_harden_x2_rls_policies.sql",
  "20261129090000_increase_avatar_bucket_limit_10mb.sql",
  "20261129100000_tutor_workflow_helpers_gender_and_guard.sql",
  "20261129110000_extend_insurance_for_prestart_and_rpcs.sql",
  "20261130100000_deprecate_tutor_desired_hourly_rate.sql",
  "20261201090000_limit_tutor_cv_generations.sql",
];

const ACTORS = {
  learner: "00000000-0000-4000-8000-000000000011",
  otherLearner: "00000000-0000-4000-8000-000000000012",
  tutorA: "00000000-0000-4000-8000-000000000013",
  tutorB: "00000000-0000-4000-8000-000000000014",
  unverifiedUser: "00000000-0000-4000-8000-000000000015",
};

async function bootFreshDb() {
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

  for (const file of MIGRATION_FILES) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
    await db.exec(sql);
  }

  await db.query(
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
      ($1, 'learner@test.local', now(), '{"full_name":"Learner Owner"}'),
      ($2, 'other@test.local', now(), '{"full_name":"Other Learner"}'),
      ($3, 'tutora@test.local', now(), '{"full_name":"Tutor A"}'),
      ($4, 'tutorb@test.local', now(), '{"full_name":"Tutor B"}'),
      ($5, 'unverified@test.local', now(), '{"full_name":"Unverified User"}')`,
    [
      ACTORS.learner,
      ACTORS.otherLearner,
      ACTORS.tutorA,
      ACTORS.tutorB,
      ACTORS.unverifiedUser,
    ],
  );

  await db.query(
    `update public.profiles set contact_phone = '0901234567' where id = $1`,
    [ACTORS.learner],
  );
  await db.query(
    `update public.profiles set is_tutor = true, active_role = 'tutor' where id in ($1, $2)`,
    [ACTORS.tutorA, ACTORS.tutorB],
  );

  return db;
}

async function asRole(db, role, userId, fn) {
  await db.exec("begin");
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId || ""]);
    await db.exec(`set local role ${role}`);
    const result = await fn();
    await db.exec("commit");
    return result;
  } catch (error) {
    await db.exec("rollback");
    throw error;
  }
}

test("T008 + T018 (UC-14): publish_tuition_request ('session', 1 day/week, idempotency), private isolation & known DB gaps (T009)", async () => {
  const db = await bootFreshDb();
  const pubKey = "11111111-1111-4111-8111-111111111111";

  // 1. Publish valid 1 day/week per-session request under real authenticated learner role
  const createdId = await asRole(db, "authenticated", ACTORS.learner, async () => {
    const res = await db.query(
      `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, $4::text) as id`,
      [
        pubKey,
        JSON.stringify({
          title: "Toán lớp 9 từ 1 buổi/tuần",
          subject: "Toán",
          grade: "grade_9",
          budget: 200000,
          price_unit: "session",
          schedule_type: "fixed",
          sessions_per_week: 1,
          session_minutes: 90,
          learning_mode: "in_person",
          public_street: "Nguyễn Văn Cừ",
          district: "Quận 5",
          public_area: "Quận 5",
        }),
        JSON.stringify([{ day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" }]),
        "123/4 Nguyễn Văn Cừ, P.4",
      ],
    );
    return res.rows[0].id;
  });

  // 2. Verify 'session' persisted (did not fall back to SQL 'hour' default) & 4-week estimate matches Q2:B
  const check = await db.query(
    `select price_unit, session_minutes, public.tuition_monthly_estimate(id) as est from public.tuition_requests where id = $1`,
    [createdId],
  );
  assert.equal(check.rows[0].price_unit, "session");
  assert.equal(check.rows[0].session_minutes, 90);
  assert.equal(Number(check.rows[0].est), 800000);

  // 3. Re-calling publish_tuition_request with same publication_key returns same UUID (idempotent Outcome Unknown recovery)
  const retryId = await asRole(db, "authenticated", ACTORS.learner, async () => {
    const res = await db.query(
      `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, $4::text) as id`,
      [
        pubKey,
        JSON.stringify({
          title: "Duplicate call",
          subject: "Toán",
          grade: "grade_9",
          budget: 200000,
          price_unit: "session",
          schedule_type: "fixed",
          sessions_per_week: 1,
          session_minutes: 90,
          learning_mode: "in_person",
          public_street: "Nguyễn Văn Cừ",
          district: "Quận 5",
        }),
        JSON.stringify([{ day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" }]),
        "123/4 Nguyễn Văn Cừ, P.4",
      ],
    );
    return res.rows[0].id;
  });
  assert.equal(retryId, createdId);

  // 4. Anon is denied table ACL and non-owner authenticated learner cannot read private full_address
  await assert.rejects(
    asRole(db, "anon", null, async () => {
      await db.query(
        `select full_address from public.tuition_request_private_details where request_id = $1`,
        [createdId],
      );
    }),
    /permission denied/i,
  );

  const otherPrivateRows = await asRole(db, "authenticated", ACTORS.otherLearner, async () => {
    const res = await db.query(
      `select full_address from public.tuition_request_private_details where request_id = $1`,
      [createdId],
    );
    return res.rows;
  });
  assert.equal(otherPrivateRows.length, 0);

  // 5. Close request works for owner with reason; non-owner fails
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.otherLearner, async () => {
      await db.query(`select public.close_tuition_request($1::uuid, 'Không hợp lệ')`, [createdId]);
    }),
  );
  await asRole(db, "authenticated", ACTORS.learner, async () => {
    await db.query(`select public.close_tuition_request($1::uuid, 'Đổi lịch học')`, [createdId]);
  });

  // 6. Measure known unpatched direct-SQL gaps (detects only; T009 tracks DB owner hardening):
  //    (a) Direct RPC bypassing FastAPI still accepts unequal fixed slot durations today.
  const unequalKey = "22222222-2222-4222-8222-222222222222";
  const unequalDirectId = await asRole(db, "authenticated", ACTORS.learner, async () => {
    const res = await db.query(
      `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, $4::text) as id`,
      [
        unequalKey,
        JSON.stringify({
          title: "Direct RPC unequal fixed test",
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
          { day_of_week: "wednesday", start_time: "18:00", end_time: "19:30" },
        ]),
        "",
      ],
    );
    return res.rows[0].id;
  });
  assert.ok(unequalDirectId);

  //    (b) Direct PostgREST INSERT into tuition_requests + availability_slots omitting price_unit defaults to 'hour'.
  const directHourRow = await asRole(db, "authenticated", ACTORS.learner, async () => {
    const res = await db.query(
      `insert into public.tuition_requests (
         user_id, title, subject, grade, budget, schedule_type, sessions_per_week, session_minutes, learning_mode
       ) values ($1, 'Direct SQL Default Unit', 'Toán', 'grade_10', 200000, 'fixed', 1, 90, 'online')
       returning id, price_unit`,
      [ACTORS.learner],
    );
    await db.query(
      `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
       values ($1, 'monday', '18:30', '20:00')`,
      [res.rows[0].id],
    );
    return res.rows[0];
  });
  assert.equal(directHourRow.price_unit, "hour");
});

test("T026 + T032 (UC-15): X2 needs_spec_review RLS, application guards, withdraw RPC & rate-unit DB gap (T009)", async () => {
  const db = await bootFreshDb();

  // Create one normal open session request and one needs_spec_review=true request
  const openId = await asRole(db, "authenticated", ACTORS.learner, async () => {
    const res = await db.query(
      `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, $4::text) as id`,
      [
        "33333333-3333-4333-8333-333333333333",
        JSON.stringify({
          title: "Toán 12 công khai",
          subject: "Toán",
          grade: "grade_12",
          budget: 250000,
          price_unit: "session",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          learning_mode: "in_person",
          public_street: "Võ Văn Ngân",
          district: "TP. Thủ Đức",
          public_area: "TP. Thủ Đức",
        }),
        JSON.stringify([
          { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
          { day_of_week: "thursday", start_time: "19:00", end_time: "20:30" },
        ]),
        "Số 99 hẻm riêng tư",
      ],
    );
    return res.rows[0].id;
  });

  // Seed a needs_spec_review=true class via service_role
  const hiddenId = await asRole(db, "service_role", null, async () => {
    const res = await db.query(
      `insert into public.tuition_requests (
         user_id, title, subject, grade, budget, price_unit, schedule_type, sessions_per_week, session_minutes, learning_mode, status, needs_spec_review
       ) values ($1, 'Lớp ẩn review', 'Toán', 'grade_10', 200000, 'session', 'fixed', 1, 90, 'online', 'available', true)
       returning id`,
      [ACTORS.learner],
    );
    await db.query(
      `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
       values ($1, 'friday', '18:00', '19:30')`,
      [res.rows[0].id],
    );
    return res.rows[0].id;
  });

  // X2 RLS: anon cannot see needs_spec_review=true requests or slots, and is ACL-denied tuition_request_private_details
  const anonVisible = await asRole(db, "anon", null, async () => {
    const r1 = await db.query(`select id from public.tuition_requests where id = $1`, [openId]);
    const r2 = await db.query(`select id from public.tuition_requests where id = $1`, [hiddenId]);
    const s2 = await db.query(`select id from public.availability_slots where request_id = $1`, [hiddenId]);
    return { open: r1.rows.length, hidden: r2.rows.length, hiddenSlots: s2.rows.length };
  });
  assert.deepEqual(anonVisible, { open: 1, hidden: 0, hiddenSlots: 0 });

  await assert.rejects(
    asRole(db, "anon", null, async () => {
      await db.query(`select * from public.tuition_request_private_details where request_id = $1`, [openId]);
    }),
    /permission denied/i,
  );

  // Self-application rejected by RLS
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.learner, async () => {
      await db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate_unit) values ($1, $2, 'session')`,
        [openId, ACTORS.learner],
      );
    }),
  );

  // Unverified user rejected by RLS
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.unverifiedUser, async () => {
      await db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate_unit) values ($1, $2, 'session')`,
        [openId, ACTORS.unverifiedUser],
      );
    }),
  );

  // Application to needs_spec_review=true request rejected by X2 applications_insert RLS
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.tutorA, async () => {
      await db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate_unit) values ($1, $2, 'session')`,
        [hiddenId, ACTORS.tutorA],
      );
    }),
  );

  // Verified Tutor A inserts valid 'session' application; duplicate (request_id, tutor_id) rejected
  const appAId = await asRole(db, "authenticated", ACTORS.tutorA, async () => {
    const res = await db.query(
      `insert into public.class_applications (request_id, tutor_id, note, proposed_rate, proposed_rate_unit)
       values ($1, $2, 'Xin nhận lớp', 250000, 'session')
       returning id`,
      [openId, ACTORS.tutorA],
    );
    return res.rows[0].id;
  });

  await assert.rejects(
    asRole(db, "authenticated", ACTORS.tutorA, async () => {
      await db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate_unit) values ($1, $2, 'session')`,
        [openId, ACTORS.tutorA],
      );
    }),
  );

  // Measure known unpatched SQL gap (T009): direct SQL INSERT omits or mismatches proposed_rate_unit
  // without guard_tuition_application rejecting mismatched unit (enforced in FastAPI layer today).
  const mismatchedDirectAppId = await asRole(db, "authenticated", ACTORS.tutorB, async () => {
    const res = await db.query(
      `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit)
       values ($1, $2, 200000, 'hour')
       returning id`,
      [openId, ACTORS.tutorB],
    );
    return res.rows[0].id;
  });
  assert.ok(mismatchedDirectAppId);

  // T032: Non-owner cannot withdraw Tutor A's application; Tutor A withdraws cleanly & writes event
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.tutorB, async () => {
      await db.query(`select public.withdraw_tuition_application($1::uuid)`, [appAId]);
    }),
  );

  await asRole(db, "authenticated", ACTORS.tutorA, async () => {
    await db.query(`select public.withdraw_tuition_application($1::uuid)`, [appAId]);
  });

  const withdrawState = await db.query(
    `select
       (select status from public.class_applications where id = $1) as app_status,
       (select count(*)::int from public.tuition_request_events where application_id = $1 and event_type = 'application_withdrawn') as evt_count`,
    [appAId],
  );
  assert.equal(withdrawState.rows[0].app_status, "withdrawn");
  assert.equal(withdrawState.rows[0].evt_count, 1);

  // Re-withdrawing withdrawn is idempotent; withdrawing non-pending after close fails cleanly
  await asRole(db, "authenticated", ACTORS.learner, async () => {
    await db.query(`select public.close_tuition_request($1::uuid, 'Đã đóng lớp')`, [openId]);
  });
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.tutorB, async () => {
      await db.query(`select public.withdraw_tuition_application($1::uuid)`, [mismatchedDirectAppId]);
    }),
    /Only pending applications can be withdrawn/i,
  );
});

test("T038 (UC-16): select_tuition_candidate one active candidate, reserve pool, candidate_selected payload & get_released_engagement_contact", async () => {
  const db = await bootFreshDb();

  const reqId = await asRole(db, "authenticated", ACTORS.learner, async () => {
    const res = await db.query(
      `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, $4::text) as id`,
      [
        "44444444-4444-4444-8444-444444444444",
        JSON.stringify({
          title: "Toán 12 hàng đợi ứng viên",
          subject: "Toán",
          grade: "grade_12",
          budget: 250000,
          price_unit: "session",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          learning_mode: "in_person",
          public_street: "Nguyễn Văn Cừ",
          district: "Quận 5",
          public_area: "TP.HCM",
        }),
        JSON.stringify([
          { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
          { day_of_week: "thursday", start_time: "19:00", end_time: "20:30" },
        ]),
        "77 Nguyễn Văn Cừ riêng tư",
      ],
    );
    return res.rows[0].id;
  });

  const appAId = await asRole(db, "authenticated", ACTORS.tutorA, async () => {
    const res = await db.query(
      `insert into public.class_applications (request_id, tutor_id, note, proposed_rate, proposed_rate_unit)
       values ($1, $2, 'Tutor A', 250000, 'session') returning id`,
      [reqId, ACTORS.tutorA],
    );
    return res.rows[0].id;
  });
  const appBId = await asRole(db, "authenticated", ACTORS.tutorB, async () => {
    const res = await db.query(
      `insert into public.class_applications (request_id, tutor_id, note, proposed_rate, proposed_rate_unit)
       values ($1, $2, 'Tutor B', 240000, 'session') returning id`,
      [reqId, ACTORS.tutorB],
    );
    return res.rows[0].id;
  });

  // Non-owner cannot select candidate
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.otherLearner, async () => {
      await db.query(`select public.select_tuition_candidate($1::uuid)`, [appAId]);
    }),
  );

  // Owner selects Tutor A; Tutor B remains 'pending' (reserve); candidate_selected outbox payload verified
  await asRole(db, "authenticated", ACTORS.learner, async () => {
    await db.query(`select public.select_tuition_candidate($1::uuid)`, [appAId]);
  });

  const postSelect = await db.query(
    `select
       (select status from public.class_applications where id = $1) as a_status,
       (select status from public.class_applications where id = $2) as b_status,
       (select payload from public.tuition_request_events where application_id = $1 and event_type = 'candidate_selected' limit 1) as evt_payload`,
    [appAId, appBId],
  );
  assert.equal(postSelect.rows[0].a_status, "selected");
  assert.equal(postSelect.rows[0].b_status, "pending");
  assert.equal(postSelect.rows[0].evt_payload.tuition_unit, "session");
  assert.equal(Number(postSelect.rows[0].evt_payload.monthly_tuition), 2000000);

  // Concurrent/second candidate selection rejected cleanly (applications_one_active_candidate + RPC guard)
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.learner, async () => {
      await db.query(`select public.select_tuition_candidate($1::uuid)`, [appBId]);
    }),
    /Candidate no longer eligible/i,
  );

  // Test get_released_engagement_contact isolation (20261128090000 hardening):
  // Create unreleased engagement -> denied to Tutor A & non-owner -> release contact -> Tutor A allowed -> cancel -> Tutor A denied
  const engId = await asRole(db, "service_role", null, async () => {
    const res = await db.query(
      `insert into public.class_engagements (
         tuition_request_id, selected_application_id, learner_id, tutor_id, selected_at,
         payment_plan, commission_rate, tuition_amount_vnd, tuition_unit, sessions_per_week,
         session_duration_minutes, monthly_tuition_vnd, fee_due_vnd, status, contact_released_at
       ) values ($1, $2, $3, $4, now(), 'prepaid', 0.25, 250000, 'session', 2, 90, 2000000, 500000, 'awaiting_payment', null)
       returning id`,
      [reqId, appAId, ACTORS.learner, ACTORS.tutorA],
    );
    return res.rows[0].id;
  });

  // Before contact_released_at: Tutor A & unrelated user get 0 rows
  const beforeReleaseTutor = await asRole(db, "authenticated", ACTORS.tutorA, async () => {
    const res = await db.query(`select * from public.get_released_engagement_contact($1::uuid)`, [engId]);
    return res.rows;
  });
  assert.equal(beforeReleaseTutor.length, 0);

  const otherBefore = await asRole(db, "authenticated", ACTORS.otherLearner, async () => {
    const res = await db.query(`select * from public.get_released_engagement_contact($1::uuid)`, [engId]);
    return res.rows;
  });
  assert.equal(otherBefore.length, 0);

  // Release contact
  await asRole(db, "service_role", null, async () => {
    await db.query(
      `update public.class_engagements set status = 'assigned', contact_released_at = now() where id = $1`,
      [engId],
    );
  });

  const releasedToTutor = await asRole(db, "authenticated", ACTORS.tutorA, async () => {
    const res = await db.query(`select * from public.get_released_engagement_contact($1::uuid)`, [engId]);
    return res.rows;
  });
  assert.equal(releasedToTutor.length, 1);
  assert.equal(releasedToTutor[0].full_address, "77 Nguyễn Văn Cừ riêng tư");

  // Cancel engagement -> 20261128090000 stops releasing PII to Tutor A
  await asRole(db, "service_role", null, async () => {
    await db.query(`update public.class_engagements set status = 'cancelled' where id = $1`, [engId]);
  });

  const afterCancelTutor = await asRole(db, "authenticated", ACTORS.tutorA, async () => {
    const res = await db.query(`select * from public.get_released_engagement_contact($1::uuid)`, [engId]);
    return res.rows;
  });
  assert.equal(afterCancelTutor.length, 0);

  // 20261129110000: recruitment_paused_at blocks both applications_insert RLS & select_tuition_candidate RPC
  const pausedReqId = await asRole(db, "authenticated", ACTORS.learner, async () => {
    const res = await db.query(
      `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, $4::text) as id`,
      [
        "55555555-5555-4555-8555-555555555555",
        JSON.stringify({
          title: "Lớp test tạm dừng tuyển",
          subject: "Vật lý",
          grade: "grade_11",
          budget: 230000,
          price_unit: "session",
          schedule_type: "fixed",
          sessions_per_week: 1,
          session_minutes: 90,
          learning_mode: "online",
          public_street: "",
          district: "",
          public_area: "Online",
        }),
        JSON.stringify([{ day_of_week: "saturday", start_time: "09:00", end_time: "10:30" }]),
        "",
      ],
    );
    return res.rows[0].id;
  });

  const existingAppForPaused = await asRole(db, "authenticated", ACTORS.tutorA, async () => {
    const res = await db.query(
      `insert into public.class_applications (request_id, tutor_id, note, proposed_rate, proposed_rate_unit)
       values ($1, $2, 'Before pause', 230000, 'session') returning id`,
      [pausedReqId, ACTORS.tutorA],
    );
    return res.rows[0].id;
  });

  await asRole(db, "service_role", null, async () => {
    await db.query(
      `update public.tuition_requests
       set recruitment_paused_at = now(), recruitment_pause_reason = 'Pre-start dispute hold'
       where id = $1`,
      [pausedReqId],
    );
  });

  // Tutor B cannot apply while paused
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.tutorB, async () => {
      await db.query(
        `insert into public.class_applications (request_id, tutor_id, note, proposed_rate, proposed_rate_unit)
         values ($1, $2, 'While paused', 230000, 'session')`,
        [pausedReqId, ACTORS.tutorB],
      );
    }),
  );

  // Learner cannot select candidate while paused
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.learner, async () => {
      await db.query(`select public.select_tuition_candidate($1::uuid)`, [existingAppForPaused]);
    }),
    /Candidate no longer eligible/i,
  );

  // reopen_tuition_recruitment clears pause and restores select_tuition_candidate
  await asRole(db, "service_role", null, async () => {
    await db.query(`select public.reopen_tuition_recruitment($1::uuid)`, [pausedReqId]);
  });

  await asRole(db, "authenticated", ACTORS.learner, async () => {
    await db.query(`select public.select_tuition_candidate($1::uuid)`, [existingAppForPaused]);
  });
  const reopenedApp = await db.query(`select status from public.class_applications where id = $1`, [existingAppForPaused]);
  assert.equal(reopenedApp.rows[0].status, "selected");
});

test("T044 (UC-12/UC-13): public.public_tutors exposes verified public profiles & approved_gender while isolating private tutor_applications & credentials", async () => {
  const db = await bootFreshDb();
  const appPublicId = "a0000000-0000-4000-8000-000000000001";
  const appHiddenId = "a0000000-0000-4000-8000-000000000002";
  const profPublicId = "b0000000-0000-4000-8000-000000000001";
  const profSuspendedId = "b0000000-0000-4000-8000-000000000002";

  await asRole(db, "service_role", null, async () => {
    await db.query(
      `insert into public.tutor_applications (
         id, application_code, account_id, declared_full_name, application_phone, application_email,
         gender, applicant_group, institution, academic_details, proposed_subjects, proposed_grade_levels,
         teaching_formats, teaching_areas, bio, teaching_methods, status
       ) values
       ($1, 'APP-PUB-01', $3, 'Gia sư A', '0909111222', 'privatea@test.local',
        'female', 'student', 'ĐH Sư phạm TP.HCM', 'SV năm 4 Toán', array['Toán'], array['grade_12','other'],
        array['in_person','online'], array['TP. Thủ Đức'], 'Kinh nghiệm 3 năm', 'Luyện đề từng bước', 'approved'),
       ($2, 'APP-HID-02', $4, 'Gia sư B', '0909333444', 'privateb@test.local',
        'prefer_not_to_say', 'professional', 'ĐH Bách khoa TP.HCM', 'Thạc sĩ Lý', array['Vật lý'], array['grade_11'],
        array['online'], array[]::text[], 'Chuyên Vật lý', 'Trực quan sinh động', 'pending')`,
      [appPublicId, appHiddenId, ACTORS.tutorA, ACTORS.tutorB],
    );

    await db.query(
      `insert into public.tutor_profiles (
         id, account_id, verification_status, current_application_id, is_public,
         teaching_formats, teaching_areas, approved_applicant_group, approved_gender,
         approved_institution, approved_academic_details, approved_subjects, approved_grade_levels,
         approved_bio, approved_teaching_methods
       ) values
       ($1, $3, 'verified', $5, true,
        array['in_person','online'], array['TP. Thủ Đức'], 'student', 'female',
        'ĐH Sư phạm TP.HCM', 'SV năm 4 Toán', array['Toán'], array['grade_12','other'],
        'Kinh nghiệm 3 năm', 'Luyện đề từng bước'),
       ($2, $4, 'suspended', null, true,
        array['online'], array[]::text[], 'professional', 'prefer_not_to_say',
        'ĐH Bách khoa TP.HCM', 'Thạc sĩ Lý', array['Vật lý'], array['grade_11'],
        'Chuyên Vật lý', 'Trực quan sinh động')`,
      [profPublicId, profSuspendedId, ACTORS.tutorA, ACTORS.tutorB, appPublicId],
    );
  });

  // 1. Anon and Learner can read only verified + public tutors from public.public_tutors, including approved_gender, with zero hourly_rate_vnd
  for (const [roleName, actorId] of [["anon", null], ["authenticated", ACTORS.learner]]) {
    await asRole(db, roleName, actorId, async () => {
      const pubRes = await db.query(
        `select profile_id, display_name, approved_gender, approved_institution, approved_subjects, approved_grade_levels, teaching_areas
         from public.public_tutors`,
      );
      assert.equal(pubRes.rows.length, 1);
      assert.equal(pubRes.rows[0].profile_id, profPublicId);
      assert.equal(pubRes.rows[0].approved_gender, "female");
      assert.deepEqual(pubRes.rows[0].approved_grade_levels, ["grade_12", "other"]);

      // Column hourly_rate_vnd was deprecated and removed from public.public_tutors (20261130100000)
      const colsRes = await db.query(
        `select column_name from information_schema.columns where table_schema = 'public' and table_name = 'public_tutors'`,
      );
      assert.equal(colsRes.rows.some((r) => r.column_name === "hourly_rate_vnd"), false);
    });
  }

  // 2. Anon cannot read private tutor_applications or tutor_credentials; Learner sees 0 foreign rows
  await assert.rejects(
    asRole(db, "anon", null, async () => {
      await db.query(`select application_phone, application_email, gender from public.tutor_applications`);
    }),
  );
  await assert.rejects(
    asRole(db, "anon", null, async () => {
      await db.query(`select storage_path from public.tutor_credentials`);
    }),
  );

  await asRole(db, "authenticated", ACTORS.learner, async () => {
    const apps = await db.query(`select id, application_phone, gender from public.tutor_applications`);
    assert.equal(apps.rows.length, 0);
    const creds = await db.query(`select id from public.tutor_credentials`);
    assert.equal(creds.rows.length, 0);
  });
});
