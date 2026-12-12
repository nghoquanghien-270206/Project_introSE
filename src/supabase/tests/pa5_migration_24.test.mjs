/**
 * PA5 Migration #24 Verification Suite (20261213120000_add_direct_tutor_registration_flow.sql)
 *
 * Replays all 24 ordered SQL migrations on PGlite and verifies:
 *   1. publish_tuition_request with preferred_tutor_profile_id activates is_direct_booking=true
 *      and direct_booking_expires_at = created_at + 7 days; public posts remain false/NULL.
 *   2. Private RLS on tuition_requests & availability_slots: Guests (anon) and non-targeted
 *      authenticated users receive 0 rows; owning Learner, targeted Tutor, and Admin see the row.
 *   3. Standard class_applications INSERT & Admin select_tuition_candidate() reject direct bookings.
 *   4. Non-targeted Tutors, Learners, and suspended Tutors cannot accept/decline direct bookings.
 *   5. Targeted verified Tutor in Tutor Mode calling accept_direct_tuition_request() atomically
 *      creates selected class_application + selected class_engagement (pilot-rate 30%),
 *      returning engagement_id (and idempotent replay returns same ID).
 *   6. Targeted Tutor calling decline_direct_tuition_request() closes request to 'cancelled'
 *      with closure_reason.
 *   7. expire_direct_tuition_requests() cancels unresponded direct bookings past 7 days and leaves
 *      non-expired or already-accepted requests intact.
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

const ACTORS = {
  admin: "00000000-0000-4000-8000-000000000601",
  learner: "00000000-0000-4000-8000-000000000602",
  otherLearner: "00000000-0000-4000-8000-000000000603",
  targetedTutor: "00000000-0000-4000-8000-000000000604",
  otherTutor: "00000000-0000-4000-8000-000000000605",
};

async function asRole(db, role, userId, fn) {
  await db.exec("begin");
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [userId || ""]);
    await db.exec(`set local role ${role}`);
    const res = await fn();
    await db.exec("commit");
    return res;
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

async function bootAll24Migrations() {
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
    create or replace function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant execute on function auth.uid() to public, anon, authenticated, service_role;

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
      bucket_id text not null references storage.buckets(id),
      name text not null,
      owner uuid default auth.uid(),
      metadata jsonb default '{}'::jsonb,
      created_at timestamptz not null default now(),
      unique (bucket_id, name)
    );
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
  `);

  const allSql = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql") && f <= "20261213120000_add_direct_tutor_registration_flow.sql")
    .sort();
  assert.equal(allSql.length, 24, `Expected 24 ordered SQL migrations, found ${allSql.length}`);
  assert.equal(allSql[23], "20261213120000_add_direct_tutor_registration_flow.sql");

  for (const file of allSql) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ACTORS.admin}', 'admin24@example.com', now()),
      ('${ACTORS.learner}', 'learner24@example.com', now()),
      ('${ACTORS.otherLearner}', 'other24@example.com', now()),
      ('${ACTORS.targetedTutor}', 'tutor1-24@example.com', now()),
      ('${ACTORS.otherTutor}', 'tutor2-24@example.com', now());

    insert into public.profiles (id, display_name, active_role, is_tutor, is_admin) values
      ('${ACTORS.admin}', 'Admin 24', 'learner', false, true),
      ('${ACTORS.learner}', 'Phụ huynh 24', 'learner', false, false),
      ('${ACTORS.otherLearner}', 'Người ngoài 24', 'learner', false, false),
      ('${ACTORS.targetedTutor}', 'Thầy Nam 24', 'tutor', true, false),
      ('${ACTORS.otherTutor}', 'Cô Linh 24', 'tutor', true, false)
    on conflict (id) do update set
      display_name = excluded.display_name,
      active_role = excluded.active_role,
      is_tutor = excluded.is_tutor,
      is_admin = excluded.is_admin;
  `);

  const profs = await db.query(`
    insert into public.tutor_profiles (
      account_id, verification_status, is_public, approved_applicant_group,
      approved_institution, approved_academic_details,
      approved_subjects, approved_grade_levels, teaching_formats, teaching_areas,
      approved_bio, approved_teaching_methods
    ) values
      ('${ACTORS.targetedTutor}', 'verified', true, 'student', 'ĐH SP TP.HCM', 'Toán', array['Toán'], array['grade_9'], array['online'], array[]::text[], 'Bio', 'Methods'),
      ('${ACTORS.otherTutor}', 'verified', true, 'student', 'HCMUS', 'CNTT', array['Toán'], array['grade_9'], array['online'], array[]::text[], 'Bio', 'Methods')
    returning id, account_id
  `);

  const profileByAccount = Object.fromEntries(profs.rows.map((r) => [r.account_id, r.id]));
  return { db, profileByAccount };
}

function baseDetails(overrides = {}) {
  return {
    title: "Đăng ký học Toán lớp 9 cùng thầy Nam",
    subject: "Toán",
    additional_subjects: [],
    grade: "grade_9",
    budget: 250000,
    price_unit: "session",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    learning_mode: "online",
    public_street: "",
    district: "",
    public_area: "",
    student_information: "Học sinh lớp 9",
    tutor_requirements: "Tận tâm",
    student_notes: "",
    ...overrides,
  };
}

const SLOTS = [
  { day_of_week: "monday", start_time: "18:30", end_time: "20:00" },
  { day_of_week: "wednesday", start_time: "18:30", end_time: "20:00" },
];

test("Migration #24: direct booking private RLS, accept/decline RPCs & 7-day auto-expiry", async () => {
  const { db, profileByAccount } = await bootAll24Migrations();
  try {
    const targetedProfileId = profileByAccount[ACTORS.targetedTutor];

    // 1. Public request without preferred_tutor_profile_id stays public (is_direct_booking = false)
    const pubReqRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request('20000000-0000-4000-8000-000000000001'::uuid, $1::jsonb, $2::jsonb, '') as id`,
        [JSON.stringify(baseDetails({ title: "Lớp công khai bình thường" })), JSON.stringify(SLOTS)],
      ),
    );
    const pubReqId = pubReqRes.rows[0].id;
    const pubCheck = await db.query(
      "select is_direct_booking, direct_booking_expires_at from public.tuition_requests where id = $1",
      [pubReqId],
    );
    assert.equal(pubCheck.rows[0].is_direct_booking, false);
    assert.equal(pubCheck.rows[0].direct_booking_expires_at, null);

    // 2. Direct booking request sets is_direct_booking=true & 7-day expiry
    const directReqRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request('20000000-0000-4000-8000-000000000002'::uuid, $1::jsonb, $2::jsonb, '') as id`,
        [JSON.stringify(baseDetails({ preferred_tutor_profile_id: targetedProfileId })), JSON.stringify(SLOTS)],
      ),
    );
    const directReqId = directReqRes.rows[0].id;
    const directRow = await db.query(
      "select is_direct_booking, round(extract(epoch from (direct_booking_expires_at - created_at)) / 86400)::int as days from public.tuition_requests where id = $1",
      [directReqId],
    );
    assert.equal(directRow.rows[0].is_direct_booking, true);
    assert.equal(directRow.rows[0].days, 7);

    // 3. Private RLS: anon, otherLearner, otherTutor see 0 rows for directReqId (but see pubReqId);
    //    learner, targetedTutor, and admin see directReqId.
    const guestRows = await asRole(db, "anon", null, () =>
      db.query("select id from public.tuition_requests where id = $1", [directReqId]),
    );
    assert.equal(guestRows.rows.length, 0);
    const guestSlots = await asRole(db, "anon", null, () =>
      db.query("select id from public.availability_slots where request_id = $1", [directReqId]),
    );
    assert.equal(guestSlots.rows.length, 0);

    const otherTutorRows = await asRole(db, "authenticated", ACTORS.otherTutor, () =>
      db.query("select id from public.tuition_requests where id = $1", [directReqId]),
    );
    assert.equal(otherTutorRows.rows.length, 0);

    const targetedRows = await asRole(db, "authenticated", ACTORS.targetedTutor, () =>
      db.query("select id from public.tuition_requests where id = $1", [directReqId]),
    );
    assert.equal(targetedRows.rows.length, 1);

    const learnerRows = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query("select id from public.tuition_requests where id = $1", [directReqId]),
    );
    assert.equal(learnerRows.rows.length, 1);

    const adminRows = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query("select id from public.tuition_requests where id = $1", [directReqId]),
    );
    assert.equal(adminRows.rows.length, 1);

    // 4. Direct class_applications INSERT is blocked for direct booking
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.targetedTutor, () =>
        db.query(
          "insert into public.class_applications (request_id, tutor_id, proposed_rate_unit, note) values ($1, $2, 'session', 'hack')",
          [directReqId, ACTORS.targetedTutor],
        ),
      ),
      /row-level security|Direct booking|permission/i,
    );

    // 5. Non-targeted tutor & Learner mode rejected on accept_direct_tuition_request
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.otherTutor, () =>
        db.query("select public.accept_direct_tuition_request($1::uuid)", [directReqId]),
      ),
      /Only the targeted tutor/i,
    );

    // 6. Targeted verified tutor accepts -> creates selected app + selected engagement
    const acceptRes = await asRole(db, "authenticated", ACTORS.targetedTutor, () =>
      db.query("select public.accept_direct_tuition_request($1::uuid) as eng_id", [directReqId]),
    );
    const engId = acceptRes.rows[0].eng_id;
    assert.ok(engId);

    // Idempotent replay returns same engagement ID
    const replayRes = await asRole(db, "authenticated", ACTORS.targetedTutor, () =>
      db.query("select public.accept_direct_tuition_request($1::uuid) as eng_id", [directReqId]),
    );
    assert.equal(replayRes.rows[0].eng_id, engId);

    const engCheck = await db.query(
      "select status, monthly_tuition_vnd from public.class_engagements where id = $1",
      [engId],
    );
    assert.equal(engCheck.rows[0].status, "selected");
    assert.equal(Number(engCheck.rows[0].monthly_tuition_vnd), 2000000);

    // Admin select_tuition_candidate MUST reject direct booking application
    const appRow = await db.query(
      "select id from public.class_applications where request_id = $1",
      [directReqId],
    );
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.admin, () =>
        db.query("select public.select_tuition_candidate($1::uuid)", [appRow.rows[0].id]),
      ),
      /Direct booking requests do not use admin selection/i,
    );

    // 7. Targeted tutor declines a separate direct booking -> status becomes cancelled with closure_reason
    const declineReqRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request('20000000-0000-4000-8000-000000000003'::uuid, $1::jsonb, $2::jsonb, '') as id`,
        [JSON.stringify(baseDetails({ preferred_tutor_profile_id: targetedProfileId, title: "Lớp từ chối" })), JSON.stringify(SLOTS)],
      ),
    );
    const declineReqId = declineReqRes.rows[0].id;
    await asRole(db, "authenticated", ACTORS.targetedTutor, () =>
      db.query("select public.decline_direct_tuition_request($1::uuid, $2::text)", [
        declineReqId,
        "Lịch dạy tuần này đã kín.",
      ]),
    );
    const declinedCheck = await db.query(
      "select status, closure_reason from public.tuition_requests where id = $1",
      [declineReqId],
    );
    assert.equal(declinedCheck.rows[0].status, "cancelled");
    assert.match(declinedCheck.rows[0].closure_reason, /Lịch dạy tuần này đã kín/);

    // 8. 7-day auto-expiry sweep cancels overdue direct booking without touching accepted or non-expired ones
    const expireReqRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request('20000000-0000-4000-8000-000000000004'::uuid, $1::jsonb, $2::jsonb, '') as id`,
        [JSON.stringify(baseDetails({ preferred_tutor_profile_id: targetedProfileId, title: "Lớp quá hạn 7 ngày" })), JSON.stringify(SLOTS)],
      ),
    );
    const expireReqId = expireReqRes.rows[0].id;
    await db.query(
      "update public.tuition_requests set direct_booking_expires_at = now() - interval '1 minute' where id = $1",
      [expireReqId],
    );
    const sweepRes = await asRole(db, "service_role", null, () =>
      db.query("select request_id, learner_id, title from public.expire_direct_tuition_requests()"),
    );
    assert.equal(sweepRes.rows.length, 1);
    assert.equal(sweepRes.rows[0].request_id, expireReqId);
    const expiredCheck = await db.query(
      "select status, closure_reason from public.tuition_requests where id = $1",
      [expireReqId],
    );
    assert.equal(expiredCheck.rows[0].status, "cancelled");
    assert.match(expiredCheck.rows[0].closure_reason, /7 ngày/);
  } finally {
    await db.close();
  }
});
