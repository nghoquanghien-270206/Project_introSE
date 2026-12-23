/**
 * PA5 Migration #21 Verification Suite (20261210120000_add_preferred_tutor_nomination.sql)
 *
 * Replays all 21 ordered SQL migrations on PGlite and verifies:
 *   1. Single-overload pg_proc invariant for publish_tuition_request(uuid, jsonb, jsonb, text)
 *      and partial index tuition_requests_preferred_tutor_idx.
 *   2. Valid nomination of a verified, public, non-self tutor via publish_tuition_request().
 *   3. Backward-compatible publication with omitted/null preferred_tutor_profile_id.
 *   4. Self-nomination rejection ('Cannot prefer your own tutor profile').
 *   5. Rejection of suspended, hidden (is_public = false), missing, or malformed tutor profile IDs
 *      ('Preferred tutor must be a verified public tutor').
 *   6. Post-publication immutability on direct UPDATE by authenticated callers (missing column grant
 *      and trigger guard).
 *   7. ON DELETE SET NULL preserves tuition_requests rows when a tutor_profiles row is removed.
 *   8. Idempotent replay on (user_id, publication_key) returns the original request ID without error.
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
  learner: "00000000-0000-4000-8000-000000000401",
  tutorVerifiedPublic: "00000000-0000-4000-8000-000000000402",
  tutorSuspended: "00000000-0000-4000-8000-000000000403",
  tutorHidden: "00000000-0000-4000-8000-000000000404",
  dualRoleLearner: "00000000-0000-4000-8000-000000000405",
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

async function bootAll21Migrations() {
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
    .filter((f) => f.endsWith(".sql") && f <= "20261210120000_add_preferred_tutor_nomination.sql")
    .sort();
  assert.equal(allSql.length, 21, `Expected 21 ordered SQL migrations, found ${allSql.length}`);
  assert.equal(allSql[20], "20261210120000_add_preferred_tutor_nomination.sql");

  for (const file of allSql) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ACTORS.learner}', 'learner21@example.com', now()),
      ('${ACTORS.tutorVerifiedPublic}', 'tutor-ok@example.com', now()),
      ('${ACTORS.tutorSuspended}', 'tutor-susp@example.com', now()),
      ('${ACTORS.tutorHidden}', 'tutor-hidden@example.com', now()),
      ('${ACTORS.dualRoleLearner}', 'dual-role@example.com', now());

    insert into public.profiles (id, display_name, active_role, is_tutor, is_admin) values
      ('${ACTORS.learner}', 'Phụ huynh 21', 'learner', false, false),
      ('${ACTORS.tutorVerifiedPublic}', 'Gia sư Đã Duyệt', 'tutor', true, false),
      ('${ACTORS.tutorSuspended}', 'Gia sư Tạm Ngưng', 'learner', false, false),
      ('${ACTORS.tutorHidden}', 'Gia sư Ẩn Hồ Sơ', 'tutor', true, false),
      ('${ACTORS.dualRoleLearner}', 'Gia sư Tự Mời', 'learner', true, false)
    on conflict (id) do update set
      display_name = excluded.display_name,
      active_role = excluded.active_role,
      is_tutor = excluded.is_tutor,
      is_admin = excluded.is_admin;
  `);

  const seedProfiles = await db.query(`
    insert into public.tutor_profiles (
      account_id, verification_status, is_public, suspended_reason, approved_applicant_group,
      approved_institution, approved_academic_details,
      approved_subjects, approved_grade_levels, teaching_formats, teaching_areas,
      approved_bio, approved_teaching_methods
    ) values
      ('${ACTORS.tutorVerifiedPublic}', 'verified', true, null, 'student', 'HCMUS', 'CNTT', array['Toán'], array['grade_12'], array['online','in_person'], array['Quận 1'], 'Bio', 'Methods'),
      ('${ACTORS.tutorSuspended}', 'suspended', false, 'Vi phạm quy định giảng dạy', 'student', 'HCMUS', 'CNTT', array['Toán'], array['grade_12'], array['online'], array[]::text[], 'Bio', 'Methods'),
      ('${ACTORS.tutorHidden}', 'verified', false, null, 'student', 'HCMUS', 'CNTT', array['Toán'], array['grade_12'], array['online'], array[]::text[], 'Bio', 'Methods'),
      ('${ACTORS.dualRoleLearner}', 'verified', true, null, 'student', 'HCMUS', 'CNTT', array['Toán'], array['grade_12'], array['online'], array[]::text[], 'Bio', 'Methods')
    returning id, account_id
  `);

  const profileByAccount = Object.fromEntries(
    seedProfiles.rows.map((row) => [row.account_id, row.id]),
  );

  return { db, profileByAccount };
}

function baseDetails(overrides = {}) {
  return {
    title: "Tìm gia sư Toán lớp 12 luyện thi",
    subject: "Toán",
    additional_subjects: [],
    grade: "grade_12",
    budget: 250000,
    price_unit: "session",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    learning_mode: "online",
    public_street: "",
    district: "",
    public_area: "",
    student_information: "Học sinh lớp 12",
    tutor_requirements: "Nhiệt tình",
    student_notes: "",
    ...overrides,
  };
}

const DEFAULT_SLOTS = [
  { day_of_week: "monday", start_time: "18:30", end_time: "20:00" },
  { day_of_week: "wednesday", start_time: "18:30", end_time: "20:00" },
];

test("Migration #21: preferred_tutor_profile_id guards, RPC, immutability & ON DELETE SET NULL", async () => {
  const { db, profileByAccount } = await bootAll21Migrations();

  try {
    // 1. Single-overload RPC & partial index exist
    const rpcCount = await db.query(
      `select count(*)::int as cnt from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'publish_tuition_request'`,
    );
    assert.equal(rpcCount.rows[0].cnt, 1, "publish_tuition_request must keep a single 4-arg overload");

    const idxRes = await db.query(
      `select indexname from pg_indexes
       where schemaname = 'public' and tablename = 'tuition_requests'
         and indexname = 'tuition_requests_preferred_tutor_idx'`,
    );
    assert.equal(idxRes.rows.length, 1, "tuition_requests_preferred_tutor_idx must exist");

    // 2. Valid preferred tutor nomination succeeds & persists preferred_tutor_profile_id
    const keyValid = "10000000-0000-4000-8000-000000000001";
    const okProfileId = profileByAccount[ACTORS.tutorVerifiedPublic];
    const reqValidRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, '') as id`,
        [keyValid, JSON.stringify(baseDetails({ preferred_tutor_profile_id: okProfileId })), JSON.stringify(DEFAULT_SLOTS)],
      ),
    );
    const reqValidId = reqValidRes.rows[0].id;
    const savedValid = await db.query(
      "select preferred_tutor_profile_id from public.tuition_requests where id = $1",
      [reqValidId],
    );
    assert.equal(savedValid.rows[0].preferred_tutor_profile_id, okProfileId);

    // Idempotent replay with same publication_key returns same ID without error
    const replayRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, '') as id`,
        [keyValid, JSON.stringify(baseDetails({ preferred_tutor_profile_id: okProfileId })), JSON.stringify(DEFAULT_SLOTS)],
      ),
    );
    assert.equal(replayRes.rows[0].id, reqValidId);

    // 3. Omitting preferred_tutor_profile_id remains backward-compatible (NULL)
    const keyNull = "10000000-0000-4000-8000-000000000002";
    const reqNullRes = await asRole(db, "authenticated", ACTORS.learner, () =>
      db.query(
        `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, '') as id`,
        [keyNull, JSON.stringify(baseDetails()), JSON.stringify(DEFAULT_SLOTS)],
      ),
    );
    const savedNull = await db.query(
      "select preferred_tutor_profile_id from public.tuition_requests where id = $1",
      [reqNullRes.rows[0].id],
    );
    assert.equal(savedNull.rows[0].preferred_tutor_profile_id, null);

    // 4. Self-nomination rejected cleanly
    const ownProfileId = profileByAccount[ACTORS.dualRoleLearner];
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.dualRoleLearner, () =>
        db.query(
          `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, '')`,
          [
            "10000000-0000-4000-8000-000000000003",
            JSON.stringify(baseDetails({ preferred_tutor_profile_id: ownProfileId })),
            JSON.stringify(DEFAULT_SLOTS),
          ],
        ),
      ),
      /Cannot prefer your own tutor profile/i,
    );

    // 5. Suspended, hidden, missing, and malformed preferred_tutor_profile_id rejected
    for (const [idx, badId] of [
      profileByAccount[ACTORS.tutorSuspended],
      profileByAccount[ACTORS.tutorHidden],
      "99999999-9999-4999-8999-999999999999",
      "not-a-uuid",
    ].entries()) {
      await assert.rejects(
        asRole(db, "authenticated", ACTORS.learner, () =>
          db.query(
            `select public.publish_tuition_request($1::uuid, $2::jsonb, $3::jsonb, '')`,
            [
              `10000000-0000-4000-8000-00000000001${idx}`,
              JSON.stringify(baseDetails({ preferred_tutor_profile_id: badId })),
              JSON.stringify(DEFAULT_SLOTS),
            ],
          ),
        ),
        /Preferred tutor must be a verified public tutor/i,
      );
    }

    // 6. Post-publication immutability for authenticated callers
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.learner, () =>
        db.query(
          "update public.tuition_requests set preferred_tutor_profile_id = null where id = $1",
          [reqValidId],
        ),
      ),
      /permission denied|immutable/i,
    );

    // Even direct trigger check under service_role blocks changing to another profile
    await assert.rejects(
      asRole(db, "service_role", null, () =>
        db.query(
          "update public.tuition_requests set preferred_tutor_profile_id = $2 where id = $1",
          [reqValidId, ownProfileId],
        ),
      ),
      /immutable/i,
    );

    // 7. ON DELETE SET NULL keeps tuition_requests intact when tutor_profiles row is deleted
    await db.query("delete from public.tutor_profiles where id = $1", [okProfileId]);
    const afterDelete = await db.query(
      "select id, preferred_tutor_profile_id from public.tuition_requests where id = $1",
      [reqValidId],
    );
    assert.equal(afterDelete.rows.length, 1);
    assert.equal(afterDelete.rows[0].preferred_tutor_profile_id, null);
  } finally {
    await db.close();
  }
});
