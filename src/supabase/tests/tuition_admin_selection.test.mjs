/**
 * Direct PostgreSQL (PGlite) verification for Migration 15:
 *   20261205120000_transfer_candidate_selection_to_admin.sql
 *
 * Replays all 15 ordered migrations from src/supabase/migrations/ without modifying
 * any historical migration.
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
  "20261202150000_harden_tuition_schedule_and_unit_rules.sql",
  "20261204120000_count_only_succeeded_cv_generations.sql",
  "20261205120000_transfer_candidate_selection_to_admin.sql",
];

const ACTORS = {
  admin: "00000000-0000-4000-8000-000000000001",
  learner: "00000000-0000-4000-8000-000000000011",
  tutorA: "00000000-0000-4000-8000-000000000013",
  tutorB: "00000000-0000-4000-8000-000000000014",
  suspendedTutor: "00000000-0000-4000-8000-000000000015",
};

async function bootDb15() {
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
      ($1, 'admin@test.local', now(), '{"full_name":"Admin Operator"}'),
      ($2, 'learner@test.local', now(), '{"full_name":"Learner Owner"}'),
      ($3, 'tutora@test.local', now(), '{"full_name":"Tutor A"}'),
      ($4, 'tutorb@test.local', now(), '{"full_name":"Tutor B"}'),
      ($5, 'suspended@test.local', now(), '{"full_name":"Suspended Tutor"}')`,
    [ACTORS.admin, ACTORS.learner, ACTORS.tutorA, ACTORS.tutorB, ACTORS.suspendedTutor],
  );

  await db.query(`update public.profiles set is_admin = true where id = $1`, [ACTORS.admin]);
  await db.query(
    `update public.profiles set is_tutor = true, active_role = 'tutor' where id in ($1, $2, $3)`,
    [ACTORS.tutorA, ACTORS.tutorB, ACTORS.suspendedTutor],
  );

  for (const [accountId, status] of [
    [ACTORS.tutorA, "verified"],
    [ACTORS.tutorB, "verified"],
    [ACTORS.suspendedTutor, "suspended"],
  ]) {
    await db.query(
      `insert into public.tutor_profiles (
        account_id, verification_status, is_public,
        approved_applicant_group, approved_institution, approved_academic_details,
        approved_subjects, approved_grade_levels, teaching_formats, teaching_areas,
        approved_bio, approved_teaching_methods
      ) values (
        $1, $2, true,
        'student', 'ĐH KHTN', 'Sinh viên năm 4',
        array['Toán'], array['grade_12'], array['in_person'], array['Quận 5'],
        'Kinh nghiệm ôn thi', 'Luyện đề trọng tâm'
      )`,
      [accountId, status],
    );
  }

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

test("Migration 15: Only Admin can select verified candidate; Guest/Learner/Tutor blocked; reserve & ownership preserved", async () => {
  const db = await bootDb15();

  // 1. Learner publishes a valid request
  const requestId = await asRole(db, "authenticated", ACTORS.learner, async () => {
    const res = await db.query(
      `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, $4::text) as id`,
      [
        "aaaa1111-1111-4111-8111-111111111111",
        JSON.stringify({
          title: "Toán 12 ôn thi THPT",
          subject: "Toán",
          grade: "grade_12",
          budget: 250000,
          price_unit: "session",
          learning_mode: "in_person",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          public_street: "Nguyễn Văn Cừ",
          district: "Quận 5",
          public_area: "TP.HCM",
        }),
        JSON.stringify([
          { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
          { day_of_week: "thursday", start_time: "18:30", end_time: "20:00" },
        ]),
        "123 Nguyễn Văn Cừ, Quận 5",
      ],
    );
    return res.rows[0].id;
  });

  // 2. Two verified Tutors apply
  const appA = await asRole(db, "authenticated", ACTORS.tutorA, async () => {
    const res = await db.query(
      `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
       values ($1, $2, 250000, 'session', 'Gia sư A') returning id`,
      [requestId, ACTORS.tutorA],
    );
    return res.rows[0].id;
  });
  const appB = await asRole(db, "authenticated", ACTORS.tutorB, async () => {
    const res = await db.query(
      `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
       values ($1, $2, 250000, 'session', 'Gia sư B') returning id`,
      [requestId, ACTORS.tutorB],
    );
    return res.rows[0].id;
  });

  // 2b. Admin can SELECT tuition_requests and class_applications via X2 RLS
  const adminVisibleReqs = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(`select id, user_id from public.tuition_requests where id = $1`, [requestId]),
  );
  assert.equal(adminVisibleReqs.rows.length, 1);
  assert.equal(adminVisibleReqs.rows[0].user_id, ACTORS.learner);

  const adminVisibleApps = await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(`select id, status from public.class_applications where request_id = $1`, [requestId]),
  );
  assert.equal(adminVisibleApps.rows.length, 2);

  // 3. Guest (anon), Learner owner, and Tutor CANNOT call select_tuition_candidate
  await assert.rejects(
    asRole(db, "anon", "", () =>
      db.query(`select public.select_tuition_candidate($1::uuid)`, [appA]),
    ),
    /permission denied/i,
  );
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(`select public.select_tuition_candidate($1::uuid)`, [appA]),
    ),
    /Administrator privileges required/i,
  );
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.tutorA, () =>
      db.query(`select public.select_tuition_candidate($1::uuid)`, [appA]),
    ),
    /Administrator privileges required/i,
  );

  // 4. Admin CANNOT select on a paused request
  await db.query(
    `update public.tuition_requests set recruitment_paused_at = now(), recruitment_pause_reason = 'Dispute' where id = $1`,
    [requestId],
  );
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(`select public.select_tuition_candidate($1::uuid)`, [appA]),
    ),
    /Recruitment is paused/i,
  );
  await db.query(
    `update public.tuition_requests set recruitment_paused_at = null, recruitment_pause_reason = '' where id = $1`,
    [requestId],
  );

  // 5. Admin selects Tutor A -> succeeds, Tutor B stays pending, Learner remains owner
  await asRole(db, "authenticated", ACTORS.admin, () =>
    db.query(`select public.select_tuition_candidate($1::uuid)`, [appA]),
  );

  const states = await db.query(
    `select id, status from public.class_applications where request_id = $1 order by id`,
    [requestId],
  );
  const byId = Object.fromEntries(states.rows.map((r) => [r.id, r.status]));
  assert.equal(byId[appA], "selected");
  assert.equal(byId[appB], "pending");

  const reqRow = await db.query(`select user_id, status from public.tuition_requests where id = $1`, [requestId]);
  assert.equal(reqRow.rows[0].user_id, ACTORS.learner);
  assert.equal(reqRow.rows[0].status, "available");

  const evRow = await db.query(
    `select event_type, payload from public.tuition_request_events where application_id = $1 and event_type = 'candidate_selected'`,
    [appA],
  );
  assert.equal(evRow.rows.length, 1);
  assert.equal(evRow.rows[0].payload.selected_by_admin_id, ACTORS.admin);
  assert.equal(evRow.rows[0].payload.tutor_id, ACTORS.tutorA);

  // 6. Admin CANNOT select a second candidate concurrently
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(`select public.select_tuition_candidate($1::uuid)`, [appB]),
    ),
    /Candidate no longer eligible/i,
  );

  // 7. Admin CANNOT select a suspended tutor
  const suspendedApp = (
    await db.query(
      `insert into public.class_applications (request_id, tutor_id, proposed_rate, proposed_rate_unit, note)
       values ($1, $2, 250000, 'session', 'Suspended') returning id`,
      [requestId, ACTORS.suspendedTutor],
    )
  ).rows[0].id;
  await db.query(`update public.class_applications set status = 'closed_unselected' where id = $1`, [appA]);
  await assert.rejects(
    asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(`select public.select_tuition_candidate($1::uuid)`, [suspendedApp]),
    ),
    /Tutor approval required/i,
  );
});
