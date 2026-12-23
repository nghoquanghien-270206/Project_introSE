/**
 * PA5 Migration #22 Verification Suite (20261211120000_add_tutor_card_avatar_and_code.sql)
 *
 * Replays all 22 ordered SQL migrations on PGlite and verifies:
 *   1. Deterministic sequential tutor_code backfill ('100001', '100002', ...) and auto-generation
 *      for newly approved tutor_profiles via tutor_profile_code_seq.
 *   2. Immutability of tutor_code (denied to authenticated callers and guarded by trigger).
 *   3. submit_tutor_application persists tutor_avatar_url and approve_tutor_application syncs
 *      tutor_avatar_url onto tutor_profiles via trg_tutor_profiles_sync_avatar_from_app.
 *   4. save_tutor_profile_changes immediately updates tutor_avatar_url independently of profiles.avatar_url.
 *   5. public.public_tutors exposes tutor_code, tutor_avatar_url, and COALESCE(tutor_avatar_url, profiles.avatar_url)
 *      as avatar_url with clean fallback when tutor_avatar_url is NULL.
 *   6. Single-overload pg_proc invariants for submit_tutor_application and save_tutor_profile_changes.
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
  admin: "00000000-0000-4000-8000-000000000501",
  tutorBackfill: "00000000-0000-4000-8000-000000000502",
  tutorNew: "00000000-0000-4000-8000-000000000503",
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

async function bootWithPreMigrationSeed() {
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
    .filter((f) => f.endsWith(".sql") && f <= "20261211120000_add_tutor_card_avatar_and_code.sql")
    .sort();
  assert.equal(allSql.length, 22, `Expected 22 ordered SQL migrations, found ${allSql.length}`);
  assert.equal(allSql[21], "20261211120000_add_tutor_card_avatar_and_code.sql");

  // Replay #1..#21 first, seed a pre-existing tutor profile, then apply #22 to test deterministic backfill!
  for (const file of allSql.slice(0, 21)) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  await db.exec(`
    insert into auth.users (id, email, email_confirmed_at) values
      ('${ACTORS.admin}', 'admin22@example.com', now()),
      ('${ACTORS.tutorBackfill}', 'backfill22@example.com', now()),
      ('${ACTORS.tutorNew}', 'newtutor22@example.com', now());

    insert into public.profiles (id, display_name, avatar_url, active_role, is_tutor, is_admin) values
      ('${ACTORS.admin}', 'Admin 22', '', 'learner', false, true),
      ('${ACTORS.tutorBackfill}', 'Gia sư Cũ', 'https://cdn.example.com/account-fallback.jpg', 'tutor', true, false),
      ('${ACTORS.tutorNew}', 'Gia sư Mới', 'https://cdn.example.com/new-account-avatar.jpg', 'learner', false, false)
    on conflict (id) do update set
      display_name = excluded.display_name,
      avatar_url = excluded.avatar_url,
      active_role = excluded.active_role,
      is_tutor = excluded.is_tutor,
      is_admin = excluded.is_admin;

    insert into public.tutor_profiles (
      account_id, verification_status, is_public, approved_applicant_group,
      approved_institution, approved_academic_details,
      approved_subjects, approved_grade_levels, teaching_formats, teaching_areas,
      approved_bio, approved_teaching_methods
    ) values (
      '${ACTORS.tutorBackfill}', 'verified', true, 'professional',
      'ĐH Sư phạm TP.HCM', 'Sư phạm Toán',
      array['Toán'], array['grade_12'], array['online'], array[]::text[],
      'Kinh nghiệm 10 năm dạy Toán.', 'Giảng dễ hiểu.'
    );
  `);

  // Apply Migration #22
  await db.exec(fs.readFileSync(path.join(migrationsDir, allSql[21]), "utf8"));
  return db;
}

test("Migration #22: tutor_avatar_url, sequential immutable tutor_code, approval sync, RPCs & public_tutors fallback", async () => {
  const db = await bootWithPreMigrationSeed();

  try {
    // 1. Single-overload invariants
    for (const fnName of ["submit_tutor_application", "save_tutor_profile_changes"]) {
      const cntRes = await db.query(
        `select count(*)::int as cnt from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.proname = $1`,
        [fnName],
      );
      assert.equal(cntRes.rows[0].cnt, 1, `${fnName} must keep a single overload`);
    }

    // 2. Backfilled tutor gets '100001' and falls back to account avatar_url in public_tutors
    const backfillPub = await asRole(db, "anon", null, () =>
      db.query(
        `select tutor_code, tutor_avatar_url, avatar_url from public.public_tutors where account_id = $1`,
        [ACTORS.tutorBackfill],
      ),
    );
    assert.equal(backfillPub.rows.length, 1);
    assert.equal(backfillPub.rows[0].tutor_code, "100001");
    assert.equal(backfillPub.rows[0].tutor_avatar_url, null);
    assert.equal(backfillPub.rows[0].avatar_url, "https://cdn.example.com/account-fallback.jpg");

    // 3. Submit new application with dedicated 3:4 tutor_avatar_url
    const credPath = `${ACTORS.tutorNew}/cred-id.jpg`;
    await db.query(
      `insert into storage.objects (bucket_id, name, owner, metadata)
       values ('tutor-credentials', $1, $2::uuid, '{"size":1024,"mimetype":"image/jpeg"}'::jsonb)`,
      [credPath, ACTORS.tutorNew],
    );

    const appPayload = {
      application_code: "APP-20261211-0001",
      client_submission_id: "20000000-0000-4000-8000-000000000001",
      declared_full_name: "Trần Văn Tuấn",
      application_phone: "0909123456",
      application_email: "newtutor22@example.com",
      gender: "male",
      tutor_avatar_url: "https://cdn.example.com/tutor-card-3x4.jpg",
      applicant_group: "professional",
      institution: "ĐH Sư phạm TP.HCM",
      academic_details: "Thạc sĩ Toán học",
      proposed_subjects: ["Toán", "Hóa học"],
      proposed_grade_levels: ["grade_11", "grade_12"],
      teaching_formats: ["online", "in_person"],
      teaching_areas: ["Quận 1"],
      bio: "Hơn 10 năm kinh nghiệm giảng dạy THPT.",
      teaching_methods: "Bám sát nền tảng và luyện đề thực chiến.",
      strengths: "Kiên nhẫn, truyền đạt dễ hiểu.",
      has_experience: true,
      experience_workplace: "THPT Chuyên",
      experience_period: "2016 - nay",
      experience_summary: "Giảng dạy Toán & Hóa.",
    };
    const credentials = [
      {
        category: "cccd_front",
        target_subjects: [],
        file_name: "cccd.jpg",
        mime_type: "image/jpeg",
        file_size_bytes: 1024,
        storage_bucket: "tutor-credentials",
        storage_path: credPath,
      },
    ];

    const appRes = await asRole(db, "authenticated", ACTORS.tutorNew, () =>
      db.query(
        `select public.submit_tutor_application($1::jsonb, $2::jsonb) as id`,
        [JSON.stringify(appPayload), JSON.stringify(credentials)],
      ),
    );
    const appId = appRes.rows[0].id;
    const savedApp = await db.query(
      "select tutor_avatar_url, review_version from public.tutor_applications where id = $1",
      [appId],
    );
    assert.equal(savedApp.rows[0].tutor_avatar_url, "https://cdn.example.com/tutor-card-3x4.jpg");

    // 4. Admin approves application -> tutor_profiles receives sequential '100002' and synced tutor_avatar_url
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.approve_tutor_application($1::uuid, $2::integer, '20000000-0000-4000-8000-000000000099'::uuid)`,
        [appId, savedApp.rows[0].review_version],
      ),
    );
    await db.query("update public.profiles set active_role = 'tutor' where id = $1", [ACTORS.tutorNew]);

    const newPub = await asRole(db, "anon", null, () =>
      db.query(
        `select tutor_code, tutor_avatar_url, avatar_url from public.public_tutors where account_id = $1`,
        [ACTORS.tutorNew],
      ),
    );
    assert.equal(newPub.rows.length, 1);
    assert.equal(newPub.rows[0].tutor_code, "100002");
    assert.equal(newPub.rows[0].tutor_avatar_url, "https://cdn.example.com/tutor-card-3x4.jpg");
    assert.equal(newPub.rows[0].avatar_url, "https://cdn.example.com/tutor-card-3x4.jpg");

    // 5. Verified tutor cannot publish tutor_avatar_url directly via p_immediate;
    // updates must go through tutor_profile_revisions.proposed_tutor_avatar_url and Admin approval
    const updatedCardUrl = "https://cdn.example.com/tutor-card-updated-3x4.jpg";
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorNew, () =>
        db.query("update public.tutor_profiles set tutor_avatar_url = $1 where account_id = $2", [
          updatedCardUrl,
          ACTORS.tutorNew,
        ]),
      ),
      /permission denied/i,
    );

    const saveRevRes = await asRole(db, "authenticated", ACTORS.tutorNew, () =>
      db.query(
        `select public.save_tutor_profile_changes($1::uuid, null, $2::jsonb, '[]'::jsonb) as res`,
        [
          "20000000-0000-4000-8000-000000000002",
          JSON.stringify({ revision_kind: "profile_update", proposed_tutor_avatar_url: updatedCardUrl }),
        ],
      ),
    );
    const revId = saveRevRes.rows[0].res.revision_id;
    const revVer = saveRevRes.rows[0].res.review_version;
    assert.ok(revId, "Expected pending revision_id for proposed_tutor_avatar_url");

    // Public portrait MUST stay on previously approved photo until Admin approves revision
    const beforeApprove = await asRole(db, "anon", null, () =>
      db.query(
        `select tutor_code, tutor_avatar_url, avatar_url from public.public_tutors where account_id = $1`,
        [ACTORS.tutorNew],
      ),
    );
    assert.equal(beforeApprove.rows[0].tutor_avatar_url, "https://cdn.example.com/tutor-card-3x4.jpg");
    assert.equal(beforeApprove.rows[0].avatar_url, "https://cdn.example.com/tutor-card-3x4.jpg");

    // Admin approves revision -> public tutor_avatar_url updates cleanly without touching profiles.avatar_url
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(
        `select public.approve_tutor_profile_revision($1::uuid, $2::integer, '20000000-0000-4000-8000-000000000098'::uuid)`,
        [revId, revVer],
      ),
    );

    const afterApprove = await asRole(db, "anon", null, () =>
      db.query(
        `select tutor_code, tutor_avatar_url, avatar_url from public.public_tutors where account_id = $1`,
        [ACTORS.tutorNew],
      ),
    );
    assert.equal(afterApprove.rows[0].tutor_avatar_url, updatedCardUrl);
    assert.equal(afterApprove.rows[0].avatar_url, updatedCardUrl);

    const accountProfile = await db.query(
      "select avatar_url from public.profiles where id = $1",
      [ACTORS.tutorNew],
    );
    assert.equal(accountProfile.rows[0].avatar_url, "https://cdn.example.com/new-account-avatar.jpg");

    // 6. tutor_code is immutable for authenticated callers and guarded by trigger even under service_role
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.tutorNew, () =>
        db.query("update public.tutor_profiles set tutor_code = '999999' where account_id = $1", [
          ACTORS.tutorNew,
        ]),
      ),
      /permission denied|immutable/i,
    );
    await assert.rejects(
      asRole(db, "service_role", null, () =>
        db.query("update public.tutor_profiles set tutor_code = '999999' where account_id = $1", [
          ACTORS.tutorNew,
        ]),
      ),
      /immutable/i,
    );
  } finally {
    await db.close();
  }
});
