import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, "../migrations");
const require = createRequire(import.meta.url);
const { PGlite } = require("@electric-sql/pglite");

export const ACTORS = {
  admin: "00000000-0000-4000-8000-000000000601",
  learner: "00000000-0000-4000-8000-000000000602",
  learner2: "00000000-0000-4000-8000-000000000603",
  tutor: "00000000-0000-4000-8000-000000000604",
  outsider: "00000000-0000-4000-8000-000000000605",
};

export async function asRole(db, role, userId, fn) {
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

export async function bootDb() {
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
    .filter((f) => f.endsWith(".sql") && f <= "20261212120000_add_direct_messaging_and_ratings.sql")
    .sort();
  assert.equal(allSql.length, 23, `Expected 23 migrations up to #23, got ${allSql.length}`);

  for (const file of allSql) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }
  return db;
}

export async function seedEngagement(db, { reqId, appId, engId, learnerId, tutorId, status, assignedAt = null }) {
  await db.exec("begin");
  try {
    await db.query(
      `insert into public.tuition_requests
         (id, user_id, title, subject, grade, budget, price_unit, learning_mode, schedule_type,
          sessions_per_week, session_minutes, status)
       values ($1, $2, 'Lớp Toán 9', 'Toán', 'grade_9', 250000, 'session', 'online', 'flexible', 2, 90, 'available')`,
      [reqId, learnerId],
    );
    await db.query(
      `insert into public.availability_slots (request_id, day_of_week, start_time, end_time)
       values ($1, 'monday', '18:00', '20:00'), ($1, 'wednesday', '18:00', '20:00')`,
      [reqId],
    );
    await db.query(
      `insert into public.class_applications
         (id, request_id, tutor_id, status, proposed_rate, proposed_rate_unit)
       values ($1, $2, $3, 'pending', 250000, 'session')`,
      [appId, reqId, tutorId],
    );
    await db.query(`update public.class_applications set status = 'selected' where id = $1`, [appId]);
    await db.query(`update public.tuition_requests set status = 'assigned' where id = $1`, [reqId]);
    await db.query(
      `insert into public.class_engagements
         (id, tuition_request_id, selected_application_id, learner_id, tutor_id, selected_at,
          payment_plan, commission_rate, tuition_amount_vnd, tuition_unit, sessions_per_week,
          session_duration_minutes, monthly_tuition_vnd, fee_due_vnd, status, assigned_at)
       values ($1, $2, $3, $4, $5, now(), 'prepaid', 0.35, 250000, 'session', 2, 90, 2000000, 700000, $6, $7)`,
      [engId, reqId, appId, learnerId, tutorId, status, assignedAt],
    );
    await db.exec("commit");
  } catch (err) {
    await db.exec("rollback");
    throw err;
  }
}

export async function seedChatAccounts(db) {
  // Seed 5 accounts
  for (const [key, id] of Object.entries(ACTORS)) {
    await db.query("insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())", [
      id,
      `${key}@example.com`,
    ]);
  }
  await db.query(
    `insert into public.profiles (id, display_name, active_role, is_tutor, is_admin) values
      ($1, 'Admin System', 'learner', false, true),
      ($2, 'Nguyễn Minh Anh', 'learner', false, false),
      ($3, 'Lê Hoàng', 'learner', false, false),
      ($4, 'Trần Hoàng Nam', 'tutor', true, false),
      ($5, 'Người Ngoài', 'learner', false, false)
     on conflict (id) do update set
      display_name = excluded.display_name,
      active_role = excluded.active_role,
      is_tutor = excluded.is_tutor,
      is_admin = excluded.is_admin`,
    [ACTORS.admin, ACTORS.learner, ACTORS.learner2, ACTORS.tutor, ACTORS.outsider],
  );

  const tutorProfileId = "30000000-0000-4000-8000-000000000001";
  await db.query(
    `insert into public.tutor_profiles
       (id, account_id, verification_status, is_public, teaching_formats, teaching_areas,
        approved_applicant_group, approved_institution, approved_academic_details,
        approved_subjects, approved_grade_levels, approved_bio, approved_teaching_methods,
        approved_strengths, approved_has_experience, verified_at)
     values
       ($1, $2, 'verified', true, array['online'], array[]::text[],
        'professional', 'ĐH Sư phạm TP.HCM', 'Cử nhân Toán',
        array['Toán'], array['grade_9'], 'Bio đủ dài để hiển thị.', 'Phương pháp rõ ràng.',
        'Kiên nhẫn', true, now())`,
    [tutorProfileId, ACTORS.tutor],
  );
  return tutorProfileId;
}
