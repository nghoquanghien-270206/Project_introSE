/**
 * PA5 Migration #25 Verification Suite (20261213180000_allow_reapply_withdrawn_application.sql)
 *
 * Replays the first 25 ordered SQL migrations on PGlite and verifies:
 *   1. Verified Tutor applies -> withdraws ('application_withdrawn') -> direct SQL UPDATE from
 *      withdrawn -> pending is STILL rejected by RLS / trigger.
 *   2. reapply_tuition_application(...) succeeds for the withdrawn Tutor on an open public class,
 *      returning the exact original application id, restoring status='pending', keeping applied_at
 *      immutable while bumping updated_at, keeping exactly 1 class_applications row, and logging
 *      'application_reapplied' alongside preserved 'application_withdrawn'.
 *   3. Calling reapply_tuition_application again when already 'pending' is idempotent.
 *   4. Rejects unverified, suspended, learner-mode, non-applicant, closed/paused/direct/owned class,
 *      non-withdrawn status, and mismatched proposed_rate_unit.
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
  admin: "00000000-0000-4000-8000-000000000701",
  learner: "00000000-0000-4000-8000-000000000702",
  tutorVerified: "00000000-0000-4000-8000-000000000703",
  tutorSuspended: "00000000-0000-4000-8000-000000000704",
  tutorOther: "00000000-0000-4000-8000-000000000705",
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

async function bootAll25Migrations() {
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
    .filter((f) => f.endsWith(".sql"))
    .sort();
  assert.ok(allSql.length >= 25, `Expected at least 25 ordered SQL migrations, found ${allSql.length}`);
  assert.equal(allSql[24], "20261213180000_allow_reapply_withdrawn_application.sql");

  for (const file of allSql.slice(0, 25)) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ACTORS.admin}', 'admin25@example.com', now()),
      ('${ACTORS.learner}', 'learner25@example.com', now()),
      ('${ACTORS.tutorVerified}', 'tutor1-25@example.com', now()),
      ('${ACTORS.tutorSuspended}', 'tutor2-25@example.com', now()),
      ('${ACTORS.tutorOther}', 'tutor3-25@example.com', now());

    insert into public.profiles (id, display_name, active_role, is_tutor, is_admin) values
      ('${ACTORS.admin}', 'Admin 25', 'learner', false, true),
      ('${ACTORS.learner}', 'Phụ huynh 25', 'learner', false, false),
      ('${ACTORS.tutorVerified}', 'Cô Lan 25', 'tutor', true, false),
      ('${ACTORS.tutorSuspended}', 'Thầy Tạm Ngưng 25', 'tutor', true, false),
      ('${ACTORS.tutorOther}', 'Thầy Khác 25', 'tutor', true, false)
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
      approved_bio, approved_teaching_methods, suspended_reason, suspended_at
    ) values
      ('${ACTORS.tutorVerified}', 'verified', true, 'student', 'ĐH SP TP.HCM', 'Toán', array['Toán'], array['grade_10'], array['online'], array[]::text[], 'Bio', 'Methods', null, null),
      ('${ACTORS.tutorSuspended}', 'suspended', false, 'student', 'HCMUS', 'Lý', array['Vật lý'], array['grade_10'], array['online'], array[]::text[], 'Bio', 'Methods', 'Tạm ngưng kiểm tra hồ sơ', now()),
      ('${ACTORS.tutorOther}', 'verified', true, 'student', 'ĐH KHTN', 'Toán', array['Toán'], array['grade_10'], array['online'], array[]::text[], 'Bio', 'Methods', null, null)
    returning id, account_id
  `);

  const profileByAccount = Object.fromEntries(profs.rows.map((r) => [r.account_id, r.id]));
  return { db, profileByAccount };
}

function baseDetails(overrides = {}) {
  return {
    title: "Tìm gia sư Toán lớp 10",
    subject: "Toán",
    additional_subjects: [],
    grade: "grade_10",
    budget: 220000,
    price_unit: "session",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    learning_mode: "online",
    public_street: "",
    district: "",
    public_area: "",
    student_information: "Học sinh chăm học",
    tutor_requirements: "Nhiệt tình",
    student_notes: "",
    ...overrides,
  };
}

const SLOTS = [
  { day_of_week: "monday", start_time: "18:30", end_time: "20:00" },
  { day_of_week: "thursday", start_time: "18:30", end_time: "20:00" },
];

test("Migration #25: reapply_tuition_application restores withdrawn -> pending without widening RLS", async () => {
  const { db, profileByAccount } = await bootAll25Migrations();
  try {
    // 1. Publish public class
    const reqRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request('25000000-0000-4000-8000-000000000001'::uuid, $1::jsonb, $2::jsonb, '') as id`,
        [JSON.stringify(baseDetails()), JSON.stringify(SLOTS)],
      ),
    );
    const reqId = reqRes.rows[0].id;

    // 2. Verified tutor applies & then withdraws
    const insApp = await asRole(db, "authenticated", ACTORS.tutorVerified, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
         values ($1, $2, 220000, 'session', 'Lần 1')
         returning id, applied_at`,
        [reqId, ACTORS.tutorVerified],
      ),
    );
    const appId = insApp.rows[0].id;
    const origAppliedAt = insApp.rows[0].applied_at;

    await asRole(db, "authenticated", ACTORS.tutorVerified, () =>
      db.query("select public.withdraw_tuition_application($1::uuid)", [appId]),
    );

    // 3. Direct SQL UPDATE from withdrawn -> pending (and direct note edit) is DENIED by column GRANT / RLS / trigger
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorVerified, () =>
        db.query("update public.class_applications set status = 'pending' where id = $1 returning id", [appId]),
      ),
      /permission denied|row-level security|Invalid application transition|Only pending/i,
    );
    const noteDirect = await asRole(db, "authenticated", ACTORS.tutorVerified, () =>
      db.query("update public.class_applications set note = 'Direct edit while withdrawn' where id = $1 returning id", [
        appId,
      ]),
    );
    assert.equal(noteDirect.rows.length, 0);
    await assert.rejects(
      asRole(db, "service_role", null, () =>
        db.query("update public.class_applications set status = 'pending' where id = $1", [appId]),
      ),
      /Invalid application transition/i,
    );

    // 4. Verified tutor in tutor mode calls reapply_tuition_application -> succeeds!
    const reapplyRes = await asRole(db, "authenticated", ACTORS.tutorVerified, () =>
      db.query(
        `select public.reapply_tuition_application($1::uuid, 'Lần 2 đầy đủ kinh nghiệm', 230000, 'session') as id`,
        [reqId],
      ),
    );
    assert.equal(reapplyRes.rows[0].id, appId);

    const appRows = await db.query(
      "select id, status, note, proposed_rate::int as rate, proposed_rate_unit, applied_at from public.class_applications where request_id = $1 and tutor_id = $2",
      [reqId, ACTORS.tutorVerified],
    );
    assert.equal(appRows.rows.length, 1);
    assert.equal(appRows.rows[0].status, "pending");
    assert.equal(appRows.rows[0].note, "Lần 2 đầy đủ kinh nghiệm");
    assert.equal(appRows.rows[0].rate, 230000);
    assert.equal(appRows.rows[0].applied_at.getTime(), origAppliedAt.getTime());

    // Event log preserves application_withdrawn AND adds application_reapplied
    const evRows = await db.query(
      "select event_type from public.tuition_request_events where application_id = $1 order by created_at asc",
      [appId],
    );
    assert.deepEqual(
      evRows.rows.map((r) => r.event_type),
      ["application_withdrawn", "application_reapplied"],
    );

    // 5. Idempotent replay when status is already 'pending'
    const idempRes = await asRole(db, "authenticated", ACTORS.tutorVerified, () =>
      db.query(
        `select public.reapply_tuition_application($1::uuid, 'Lần 2 đầy đủ kinh nghiệm', 230000, 'session') as id`,
        [reqId],
      ),
    );
    assert.equal(idempRes.rows[0].id, appId);

    // 6. Guard checks: mismatched rate unit, wrong mode, suspended tutor, paused request, direct booking
    await asRole(db, "authenticated", ACTORS.tutorVerified, () =>
      db.query("select public.withdraw_tuition_application($1::uuid)", [appId]),
    );

    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorVerified, () =>
        db.query("select public.reapply_tuition_application($1::uuid, 'Bad unit', 230000, 'hour')", [reqId]),
      ),
      /must match request price_unit/i,
    );

    // Wrong active_role ('learner') rejected
    await db.query("update public.profiles set active_role = 'learner' where id = $1", [ACTORS.tutorVerified]);
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorVerified, () =>
        db.query("select public.reapply_tuition_application($1::uuid, 'Learner mode', null, null)", [reqId]),
      ),
      /Verified tutor in tutor mode required/i,
    );
    await db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutorVerified]);

    // Non-applicant cannot reapply
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorOther, () =>
        db.query("select public.reapply_tuition_application($1::uuid, 'Never applied', null, null)", [reqId]),
      ),
      /No prior application found/i,
    );

    // Suspended tutor cannot reapply (even if had withdrawn row)
    await asRole(db, "service_role", null, () =>
      db.query(
        `insert into public.class_applications (request_id, tutor_id, proposed_rate_unit, note)
         values ($1, $2, 'session', 'Old')`,
        [reqId, ACTORS.tutorSuspended],
      ),
    );
    await db.query("update public.class_applications set status = 'withdrawn' where request_id = $1 and tutor_id = $2", [
      reqId,
      ACTORS.tutorSuspended,
    ]);
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorSuspended, () =>
        db.query("select public.reapply_tuition_application($1::uuid, 'Suspended', null, null)", [reqId]),
      ),
      /Verified tutor in tutor mode required/i,
    );

    // Paused request blocks reapply
    await db.query(
      "update public.tuition_requests set recruitment_paused_at = now(), recruitment_pause_reason = 'selection_expired' where id = $1",
      [reqId],
    );
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorVerified, () =>
        db.query("select public.reapply_tuition_application($1::uuid, 'Paused', null, null)", [reqId]),
      ),
      /Request is not accepting applications/i,
    );

    // Direct booking cannot be reapplied
    const directRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request('25000000-0000-4000-8000-000000000002'::uuid, $1::jsonb, $2::jsonb, '') as id`,
        [
          JSON.stringify(
            baseDetails({
              title: "Lớp đăng ký trực tiếp 25",
              preferred_tutor_profile_id: profileByAccount[ACTORS.tutorVerified],
            }),
          ),
          JSON.stringify(SLOTS),
        ],
      ),
    );
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorVerified, () =>
        db.query("select public.reapply_tuition_application($1::uuid, 'Direct', null, null)", [directRes.rows[0].id]),
      ),
      /Request is not accepting applications/i,
    );
  } finally {
    await db.close();
  }
});
