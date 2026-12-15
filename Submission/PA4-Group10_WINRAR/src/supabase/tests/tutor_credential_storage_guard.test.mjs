/**
 * DB-Level Regression Test Suite: Tutor Credential Storage Guard & Public Gender Sync
 *
 * Replays X1 migrations (+ optional X2 migration when present) + PR #68 consolidated
 * migration on a real PostgreSQL engine (PGlite) under `SET LOCAL ROLE authenticated`
 * (with JWT sub claims) to verify:
 *   1. Direct RPC calls (`submit_tutor_application`, `save_tutor_profile_changes`,
 *      `supplement_tutor_revision_credentials`) and direct `INSERT INTO public.tutor_credentials`
 *      with nonexistent `storage_path`, unsupported `storage_provider`, or mismatched
 *      `storage.objects.metadata` (`size` / `mimetype`) are REJECTED atomically with
 *      full transaction rollback (zero partial applications, revisions, or credentials).
 *   2. Valid objects in `storage.objects` succeed and sync `approved_gender` onto
 *      `public.public_tutors` after Admin approval (both initial application and revision).
 *   3. Unreferenced Storage orphan objects can be deleted while referenced credentials cannot.
 *
 * Run:
 *   NODE_PATH=<path-to-pglite-node_modules> node --test src/supabase/tests/tutor_credential_storage_guard.test.mjs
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

const BASE_MIGRATIONS = [
  "20261116090000_create_account_profiles.sql",
  "20261123180000_fix_account_profiles_and_storage.sql",
  "20261126050000_allow_avatar_delete_policy.sql",
  "20261126090000_create_tutor_foundation.sql",
  "20261126091000_create_tuition_foundation.sql",
  "20261126092000_create_insurance_and_notifications_foundation.sql",
  "20261128090000_harden_x2_rls_policies.sql",
  "20261129090000_increase_avatar_bucket_limit_10mb.sql",
];

const TUTOR_CONSOLIDATED_MIGRATION = "20261129100000_tutor_workflow_helpers_gender_and_guard.sql";
const FOLLOWUP_MIGRATIONS = [
  "20261129110000_extend_insurance_for_prestart_and_rpcs.sql",
  "20261130100000_deprecate_tutor_desired_hourly_rate.sql",
];

const ACTORS = {
  admin: "00000000-0000-4000-8000-000000000001",
  applicant: "00000000-0000-4000-8000-000000000004",
  tutor: "00000000-0000-4000-8000-000000000005",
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

async function bootstrapDatabase({ includeMetadataCol = true, extraMigrationSql = null } = {}) {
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
      name text not null${includeMetadataCol ? ",\n      metadata jsonb" : ""}
    );
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
    grant select on storage.buckets to anon, authenticated, service_role;
  `);

  for (const file of BASE_MIGRATIONS) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  if (extraMigrationSql) {
    await db.exec(extraMigrationSql);
  }

  await db.exec(fs.readFileSync(path.join(migrationsDir, TUTOR_CONSOLIDATED_MIGRATION), "utf8"));
  for (const file of FOLLOWUP_MIGRATIONS) {
    await db.exec(fs.readFileSync(path.join(migrationsDir, file), "utf8"));
  }

  await db.query(
    `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
      ($1, 'admin@tutorbridge.test', now(), '{"full_name":"System Admin"}'),
      ($2, 'applicant@tutorbridge.test', now(), '{"full_name":"Tutor Applicant"}'),
      ($3, 'tutor@tutorbridge.test', now(), '{"full_name":"Verified Tutor"}')`,
    [ACTORS.admin, ACTORS.applicant, ACTORS.tutor],
  );
  await db.query(`update public.profiles set is_admin = true where id = $1`, [ACTORS.admin]);

  return db;
}

function makeAppPayload(code, gender = "female") {
  return {
    application_code: code,
    client_submission_id: "11111111-1111-4111-8111-111111111111",
    declared_full_name: "Nguyen Thi B",
    application_phone: "0901234567",
    application_email: "applicant@tutorbridge.test",
    gender,
    applicant_group: "student",
    institution: "DH Khoa hoc Tu nhien",
    academic_details: "Sinh vien nam 3",
    proposed_subjects: ["Toan"],
    proposed_grade_levels: ["grade_12"],
    teaching_formats: ["online"],
    teaching_areas: [],
    bio: "Gioi thieu chi tiet kinh nghiem giang day.",
    teaching_methods: "Phuong phap giang day truc quan.",
    strengths: "",
    has_experience: false,
  };
}

function makeCredential(uid, name, overrides = {}) {
  return {
    category: "cccd_front",
    target_subjects: [],
    file_name: "doc.pdf",
    mime_type: "application/pdf",
    file_size_bytes: 2048,
    checksum_sha256: "a".repeat(64),
    storage_provider: "supabase",
    storage_bucket: "tutor-credentials",
    storage_path: `${uid}/staging/op-1/cccd_front/${name}`,
    ...overrides,
  };
}

test("direct submit_tutor_application under authenticated rejects missing object, r2 bypass, and metadata mismatch with full rollback", async () => {
  const db = await bootstrapDatabase({ includeMetadataCol: true });
  try {
    // 1. Nonexistent object in storage.objects -> rejected & 0 rows saved
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.applicant, () =>
        db.query(`select public.submit_tutor_application($1::jsonb, $2::jsonb)`, [
          JSON.stringify(makeAppPayload("APP-FAKE-01")),
          JSON.stringify([makeCredential(ACTORS.applicant, "ghost.pdf")]),
        ]),
      ),
      /Credential storage object not found/i,
    );

    const afterGhost = await db.query(
      `select (select count(*) from public.tutor_applications) as apps,
              (select count(*) from public.tutor_credentials) as creds`,
    );
    assert.equal(Number(afterGhost.rows[0].apps), 0);
    assert.equal(Number(afterGhost.rows[0].creds), 0);

    // 2. Bypass attempt via storage_provider = 'cloudflare_r2' -> rejected & 0 rows saved
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.applicant, () =>
        db.query(`select public.submit_tutor_application($1::jsonb, $2::jsonb)`, [
          JSON.stringify(makeAppPayload("APP-R2-01")),
          JSON.stringify([
            makeCredential(ACTORS.applicant, "r2.pdf", { storage_provider: "cloudflare_r2" }),
          ]),
        ]),
      ),
      /Unsupported credential storage provider/i,
    );

    // 3. Existing storage object with mismatched size or mimetype in metadata -> rejected & 0 rows saved
    const realPath = `${ACTORS.applicant}/staging/op-1/cccd_front/real.pdf`;
    await db.query(
      `insert into storage.objects (bucket_id, name, metadata) values ('tutor-credentials', $1, $2::jsonb)`,
      [realPath, JSON.stringify({ size: 2048, mimetype: "application/pdf" })],
    );

    await assert.rejects(
      asRole(db, "authenticated", ACTORS.applicant, () =>
        db.query(`select public.submit_tutor_application($1::jsonb, $2::jsonb)`, [
          JSON.stringify(makeAppPayload("APP-SIZE-01")),
          JSON.stringify([
            makeCredential(ACTORS.applicant, "real.pdf", {
              storage_path: realPath,
              file_size_bytes: 9999,
            }),
          ]),
        ]),
      ),
      /size mismatch/i,
    );

    await assert.rejects(
      asRole(db, "authenticated", ACTORS.applicant, () =>
        db.query(`select public.submit_tutor_application($1::jsonb, $2::jsonb)`, [
          JSON.stringify(makeAppPayload("APP-MIME-01")),
          JSON.stringify([
            makeCredential(ACTORS.applicant, "real.pdf", {
              storage_path: realPath,
              mime_type: "image/png",
            }),
          ]),
        ]),
      ),
      /mime_type mismatch/i,
    );

    const afterMismatch = await db.query(
      `select (select count(*) from public.tutor_applications) as apps,
              (select count(*) from public.tutor_credentials) as creds`,
    );
    assert.equal(Number(afterMismatch.rows[0].apps), 0);
    assert.equal(Number(afterMismatch.rows[0].creds), 0);
  } finally {
    await db.close();
  }
});

test("direct INSERT, save_tutor_profile_changes, and supplement_tutor_revision_credentials reject missing objects and rollback atomically; valid objects publish approved_gender", async () => {
  const db = await bootstrapDatabase({ includeMetadataCol: true });
  try {
    // Seed real Storage object & submit valid application
    const appFilePath = `${ACTORS.applicant}/staging/op-1/cccd_front/valid.pdf`;
    await db.query(
      `insert into storage.objects (bucket_id, name, metadata) values ('tutor-credentials', $1, $2::jsonb)`,
      [appFilePath, JSON.stringify({ size: 2048, mimetype: "application/pdf" })],
    );

    const subRes = await asRole(db, "authenticated", ACTORS.applicant, () =>
      db.query(`select public.submit_tutor_application($1::jsonb, $2::jsonb) as app_id`, [
        JSON.stringify(makeAppPayload("APP-VALID-01", "female")),
        JSON.stringify([makeCredential(ACTORS.applicant, "valid.pdf", { storage_path: appFilePath })]),
      ]),
    );
    const appId = subRes.rows[0].app_id;

    // Direct INSERT into public.tutor_credentials with nonexistent path -> rejected
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.applicant, () =>
        db.query(
          `insert into public.tutor_credentials (
            account_id, application_id, category, file_name, mime_type,
            file_size_bytes, storage_bucket, storage_path
          ) values ($1, $2, 'cccd_back', 'ghost.pdf', 'application/pdf', 1024, 'tutor-credentials', $3)`,
          [ACTORS.applicant, appId, `${ACTORS.applicant}/staging/op-2/cccd_back/ghost.pdf`],
        ),
      ),
      /Credential storage object not found/i,
    );

    // Referenced object cannot be deleted from Storage, while unreferenced orphan can
    const orphanPath = `${ACTORS.applicant}/resubmit/op-9/cccd_front/orphan.pdf`;
    await db.query(
      `insert into storage.objects (bucket_id, name, metadata) values ('tutor-credentials', $1, $2::jsonb)`,
      [orphanPath, JSON.stringify({ size: 1024, mimetype: "application/pdf" })],
    );

    const delRef = await asRole(db, "authenticated", ACTORS.applicant, () =>
      db.query(`delete from storage.objects where bucket_id = 'tutor-credentials' and name = $1 returning name`, [
        appFilePath,
      ]),
    );
    assert.equal(delRef.rows.length, 0);

    const delOrphan = await asRole(db, "authenticated", ACTORS.applicant, () =>
      db.query(`delete from storage.objects where bucket_id = 'tutor-credentials' and name = $1 returning name`, [
        orphanPath,
      ]),
    );
    assert.equal(delOrphan.rows.length, 1);

    // Admin approves initial application (review_version bumped 1 -> 2 by X2 credential trigger) -> approved_gender synced to public.public_tutors
    const appVersionRes = await db.query(`select review_version from public.tutor_applications where id = $1`, [appId]);
    assert.equal(appVersionRes.rows[0].review_version, 2);
    const approveRes = await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(`select public.approve_tutor_application($1::uuid, $2::integer, null) as profile_id`, [
        appId,
        appVersionRes.rows[0].review_version,
      ]),
    );
    const profileId = approveRes.rows[0].profile_id;

    const pubInitial = await asRole(db, "anon", null, () =>
      db.query(`select * from public.public_tutors where profile_id = $1`, [profileId]),
    );
    assert.equal(pubInitial.rows.length, 1);
    assert.equal(pubInitial.rows[0].approved_gender, "female");
    assert.equal(Object.prototype.hasOwnProperty.call(pubInitial.rows[0], "hourly_rate_vnd"), false);

    // Switch to tutor mode for UC-10 operations
    await db.query(`update public.profiles set active_role = 'tutor' where id = $1`, [ACTORS.applicant]);

    // Mixed save_tutor_profile_changes with nonexistent credential -> rejected AND immediate formats/areas rolled back
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.applicant, () =>
        db.query(`select public.save_tutor_profile_changes($1::uuid, $2::jsonb, $3::jsonb, $4::jsonb)`, [
          "22222222-2222-4222-8222-222222222222",
          JSON.stringify({ teaching_formats: ["online", "in_person"], teaching_areas: ["Quan 1"] }),
          JSON.stringify({ revision_kind: "combined", proposed_gender: "other" }),
          JSON.stringify([makeCredential(ACTORS.applicant, "missing-proof.pdf", { category: "new_subject_proof" })]),
        ]),
      ),
      /Credential storage object not found/i,
    );

    const afterFailedSave = await db.query(
      `select teaching_formats, teaching_areas, (select count(*) from public.tutor_profile_revisions) as revs
       from public.tutor_profiles where id = $1`,
      [profileId],
    );
    assert.deepEqual(afterFailedSave.rows[0].teaching_formats, ["online"]);
    assert.deepEqual(afterFailedSave.rows[0].teaching_areas, []);
    assert.equal(Number(afterFailedSave.rows[0].revs), 0);

    // Valid revision save updating proposed_gender -> 'other'
    const validSave = await asRole(db, "authenticated", ACTORS.applicant, () =>
      db.query(`select public.save_tutor_profile_changes($1::uuid, null, $2::jsonb, '[]'::jsonb) as res`, [
        "33333333-3333-4333-8333-333333333333",
        JSON.stringify({ revision_kind: "profile_update", proposed_gender: "other" }),
      ]),
    );
    const revId = validSave.rows[0].res.revision_id;
    const revVersion = validSave.rows[0].res.review_version;

    // supplement_tutor_revision_credentials with nonexistent path -> rejected & review_version unchanged
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.applicant, () =>
        db.query(`select public.supplement_tutor_revision_credentials($1::uuid, $2::uuid, $3::jsonb)`, [
          revId,
          "44444444-4444-4444-8444-444444444444",
          JSON.stringify([makeCredential(ACTORS.applicant, "ghost-supp.pdf", { category: "new_subject_proof" })]),
        ]),
      ),
      /Credential storage object not found/i,
    );

    const revAfterFailedSupp = await db.query(
      `select review_version from public.tutor_profile_revisions where id = $1`,
      [revId],
    );
    assert.equal(Number(revAfterFailedSupp.rows[0].review_version), revVersion);

    // Admin approves revision -> public.public_tutors reflects updated approved_gender = 'other'
    await asRole(db, "authenticated", ACTORS.admin, () =>
      db.query(`select public.approve_tutor_profile_revision($1::uuid, $2::integer, null)`, [revId, revVersion]),
    );

    const pubUpdated = await asRole(db, "anon", null, () =>
      db.query(`select approved_gender from public.public_tutors where profile_id = $1`, [profileId]),
    );
    assert.equal(pubUpdated.rows[0].approved_gender, "other");
  } finally {
    await db.close();
  }
});

test("replay compatibility without metadata column (minimal PGlite storage schema) still enforces object existence", async () => {
  const db = await bootstrapDatabase({ includeMetadataCol: false });
  try {
    await assert.rejects(
      asRole(db, "authenticated", ACTORS.applicant, () =>
        db.query(`select public.submit_tutor_application($1::jsonb, $2::jsonb)`, [
          JSON.stringify(makeAppPayload("APP-MIN-01")),
          JSON.stringify([makeCredential(ACTORS.applicant, "missing.pdf")]),
        ]),
      ),
      /Credential storage object not found/i,
    );
  } finally {
    await db.close();
  }
});
